import { NextResponse } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-error";
import { recordAuditLog } from "@/lib/audit-log";
import { requireUser } from "@/lib/auth-guard";
import {
  PROJECT_PRIORITIES,
  SCHEDULE_CELL_STATUSES,
  WORK_TYPES,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { fromIsoDateStr, todayIsoLocal } from "@/lib/date-utils";

export const dynamic = "force-dynamic";

const commitImportSchema = z.object({
  targetMode: z.enum(["NEW_PROJECT", "EXISTING_PROJECT"]),
  existingProjectId: z.string().trim().max(80).optional(),
  replaceExistingLanes: z.boolean().optional(),
  newProject: z
    .object({
      kode: z.string().trim().max(100).optional().nullable(),
      nama: z.string().trim().min(1, "Nama proyek baru wajib diisi.").max(300),
      client: z.string().trim().max(300).optional(),
      prioritas: z.enum(PROJECT_PRIORITIES).optional(),
      warna: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
      pic: z.string().trim().max(200).optional().nullable(),
      bolehParalel: z.boolean().optional(),
      tanggalMulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
      deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
    })
    .optional(),
  lanes: z
    .array(
      z.object({
        laneNama: z.string().trim().max(200),
        subjudul: z.string().trim().max(300).optional(),
        tanggalMulai: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        jumlahHari: z.coerce.number().int().min(1).max(90),
        pic: z.string().trim().max(200).optional().nullable(),
        deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
        workItems: z
          .array(
            z.object({
              urutan: z.coerce.number().int().min(1).max(1000).optional(),
              judul: z.string().trim().max(400),
              jenis: z.enum(WORK_TYPES).default("COMMISSIONING"),
              pic: z.string().trim().max(200).optional().nullable(),
              deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
              subScopes: z
                .array(
                  z.object({
                    urutan: z.coerce.number().int().min(1).max(1000).optional(),
                    judul: z.string().trim().max(400),
                    details: z
                      .array(
                        z.object({
                          urutan: z.coerce.number().int().min(1).max(1000).optional(),
                          teks: z.string().trim().max(2000),
                        })
                      )
                      .max(200),
                  })
                )
                .max(100)
                .default([]),
              scheduleCells: z
                .array(
                  z.object({
                    tanggal: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
                    status: z.enum(SCHEDULE_CELL_STATUSES).default("TARGET"),
                    warnaCustom: z
                      .string()
                      .trim()
                      .regex(/^#[0-9a-fA-F]{6}$/)
                      .optional()
                      .nullable(),
                    catatan: z.string().trim().max(1000).optional().nullable(),
                    subScopeUrutan: z.coerce.number().int().optional().nullable(),
                  })
                )
                .max(1000)
                .default([]),
            })
          )
          .max(200),
      })
    )
    .min(1, "Data lane jadwal yang akan diimport tidak boleh kosong.")
    .max(50),
});

export async function POST(request: Request) {
  try {
    const auth = await requireUser();
    if (auth.response) return auth.response;

    const rawBody = await request.json().catch(() => null);
    const parsed = commitImportSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Data lane jadwal yang akan diimport tidak valid.",
        },
        { status: 400 }
      );
    }

    const body = parsed.data;

    if (body.targetMode === "NEW_PROJECT" && !body.newProject?.nama?.trim()) {
      return NextResponse.json(
        { error: "Nama proyek baru wajib diisi." },
        { status: 400 }
      );
    }

    if (body.targetMode === "EXISTING_PROJECT" && !body.existingProjectId) {
      return NextResponse.json(
        { error: "Pilih proyek tujuan yang sudah ada terlebih dahulu." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        let projectId = body.existingProjectId ?? "";

        if (body.targetMode === "NEW_PROJECT") {
          const np = body.newProject!;
          const firstLaneDate = body.lanes[0]?.tanggalMulai || todayIsoLocal();

          const createdProject = await tx.project.create({
            data: {
              kode: np.kode?.trim() || null,
              nama: np.nama.trim(),
              client: np.client?.trim() || "Internal / Client",
              prioritas: np.prioritas || "SEDANG",
              warna: np.warna || "#2563eb",
              pic: np.pic?.trim() || null,
              status: "PLANNING",
              prStatus: "DRAFT",
              bolehParalel: !!np.bolehParalel,
              tanggalMulai: fromIsoDateStr(np.tanggalMulai || firstLaneDate),
              deadline: fromIsoDateStr(np.deadline),
            },
          });
          projectId = createdProject.id;
        } else {
          const proj = await tx.project.findUnique({
            where: { id: projectId },
          });
          if (!proj) {
            throw new Error("Proyek tujuan tidak ditemukan.");
          }
        }

        if (body.replaceExistingLanes && body.targetMode === "EXISTING_PROJECT") {
          await tx.lane.deleteMany({
            where: { projectId },
          });
        }

        const existingLanesCount = await tx.lane.count({
          where: { projectId },
        });

        const createdLaneIds: string[] = [];

        for (let lIdx = 0; lIdx < body.lanes.length; lIdx++) {
          const l = body.lanes[lIdx];
          const jumlahHari = Math.max(1, l.jumlahHari || 6);

          const createdLane = await tx.lane.create({
            data: {
              projectId,
              urutan: existingLanesCount + lIdx + 1,
              nama: l.laneNama.trim() || `Lane ${existingLanesCount + lIdx + 1}`,
              subjudul: l.subjudul || "(Timeline Onsite & Commissioning)",
              tanggalMulai: fromIsoDateStr(l.tanggalMulai || todayIsoLocal())!,
              jumlahHari,
              pic: l.pic?.trim() || null,
              deadline: fromIsoDateStr(l.deadline),
            },
          });

          createdLaneIds.push(createdLane.id);

          for (let wiIdx = 0; wiIdx < l.workItems.length; wiIdx++) {
            const wi = l.workItems[wiIdx];

            const createdWi = await tx.workItem.create({
              data: {
                laneId: createdLane.id,
                urutan: wi.urutan || wiIdx + 1,
                judul: wi.judul.trim() || `Pekerjaan ${wiIdx + 1}`,
                jenis: wi.jenis || "COMMISSIONING",
                pic: wi.pic?.trim() || l.pic?.trim() || null,
                deadline: fromIsoDateStr(wi.deadline),
              },
            });

            const subScopeMap = new Map<number, string>();
            for (let ssIdx = 0; ssIdx < wi.subScopes.length; ssIdx++) {
              const ss = wi.subScopes[ssIdx];
              const ssUrutan = ss.urutan || ssIdx + 1;
              const createdSs = await tx.subScope.create({
                data: {
                  workItemId: createdWi.id,
                  urutan: ssUrutan,
                  judul: ss.judul || "-",
                  details: {
                    create: ss.details.map((det, detIdx) => ({
                      urutan: det.urutan || detIdx + 1,
                      teks: det.teks || "-",
                    })),
                  },
                },
              });
              subScopeMap.set(ssUrutan, createdSs.id);
            }

            for (const sc of wi.scheduleCells) {
              const assignedSubScopeId = sc.subScopeUrutan
                ? subScopeMap.get(sc.subScopeUrutan) || null
                : null;

              await tx.scheduleCell.create({
                data: {
                  workItemId: createdWi.id,
                  subScopeId: assignedSubScopeId,
                  tanggal: fromIsoDateStr(sc.tanggal)!,
                  status: sc.status || "TARGET",
                  warnaCustom: sc.warnaCustom || null,
                  catatan: sc.catatan?.trim() || null,
                },
              });
            }
          }
        }

        return {
          projectId,
          laneIds: createdLaneIds,
          firstLaneId: createdLaneIds[0] || null,
        };
      },
      {
        maxWait: 15000,
        timeout: 60000,
      }
    );

    await recordAuditLog({
      user: auth.user,
      action: "COMMIT_IMPORT_SCHEDULE",
      entity: "project",
      entityId: result.projectId,
      request,
      metadata: {
        lanesCount: result.laneIds.length,
        replaceExistingLanes: Boolean(body.replaceExistingLanes),
      },
    });

    return NextResponse.json({ ok: true, ...result }, { status: 201 });
  } catch (err: unknown) {
    return apiErrorResponse(
      "POST /api/schedule/commit-import",
      err,
      "Gagal mengimpor schedule ke database."
    );
  }
}
