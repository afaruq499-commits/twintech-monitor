import { describe, expect, it } from "vitest";
import {
  BUILT_IN_PROGRAM_TEMPLATES,
  getBuiltinTemplateBySlug,
  mergeBuiltinWithDbItems,
} from "@/lib/program-library-catalog";
import {
  deserializeProgramMeta,
  deserializeProgramPayload,
  detectPlcPlatformFromFileName,
  generateGxWorksLabelCsv,
  generatePlcOpenXml,
  generateStructuredTextFile,
  isProgramLibraryMetaJson,
  isProgramLibraryPayloadJson,
  serializeProgramMeta,
  serializeProgramPayload,
} from "@/lib/program-library-schema";
import {
  PROGRAM_LIBRARY_META_KIND,
  PROGRAM_LIBRARY_PAYLOAD_KIND,
} from "@/lib/program-library-types";

describe("Library Program & Function Block PLC (/program-library)", () => {
  it("memuat katalog bawaan lengkap termasuk Misumi Servo RS-485 & Pulse Train", () => {
    expect(BUILT_IN_PROGRAM_TEMPLATES.length).toBeGreaterThanOrEqual(8);

    const misumiRs485 = getBuiltinTemplateBySlug("misumi-servo-rs485");
    const misumiPulse = getBuiltinTemplateBySlug("misumi-servo-pulse");
    expect(misumiRs485).toBeDefined();
    expect(misumiPulse).toBeDefined();
    expect(misumiRs485?.meta.deviceBrand).toBe("MISUMI");
    expect(misumiRs485?.meta.fbName).toBe("FB_Misumi_Servo_Modbus");

    for (const tpl of BUILT_IN_PROGRAM_TEMPLATES) {
      expect(tpl.meta.pins.length).toBeGreaterThanOrEqual(4);
      expect(tpl.meta.importSteps.length).toBeGreaterThanOrEqual(2);
      expect(tpl.meta.codeSnippet.trim().length).toBeGreaterThan(10);
    }
  });

  it("menghasilkan file .ST, GX Works3 Label .CSV, dan PLCopen .XML yang valid serta aman escaping", () => {
    const misumi = getBuiltinTemplateBySlug("misumi-servo-rs485")!;

    const st = generateStructuredTextFile(misumi.title, misumi.meta);
    expect(st).toContain("FUNCTION_BLOCK FB_Misumi_Servo_Modbus");
    expect(st).toContain("VAR_INPUT");
    expect(st).toContain("i_ServoOn : BOOL := FALSE;");
    expect(st).toContain("VAR_OUTPUT");
    expect(st).toContain("q_InPosition : BOOL;");
    expect(st).toContain("END_FUNCTION_BLOCK");

    const csv = generateGxWorksLabelCsv(misumi.title, misumi.meta);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Class","Label Name","Data Type"');
    expect(csv).toContain('"VAR_INPUT","i_StartMove","BOOL"');
    expect(csv).toContain('"VAR_OUTPUT","q_CmdWord","WORD"');

    const xml = generatePlcOpenXml('Test & "Quoted" <FB>', misumi.meta);
    expect(xml).toContain('<project xmlns="http://www.plcopen.org/xml/tc6_0201">');
    expect(xml).toContain('pouType="functionBlock"');
    expect(xml).toContain('name="FB_Misumi_Servo_Modbus"');
    expect(xml).toContain("Test &amp; &quot;Quoted&quot; &lt;FB&gt;");
    // Operator "<>" di ST harus ter-escape di dalam XHTML XML
    expect(xml).toContain("&lt;&gt;");
  });

  it("mendeteksi platform software PLC dari ekstensi file & mendukung round-trip serialisasi DB + override bawaan", () => {
    expect(detectPlcPlatformFromFileName("Misumi_EXRS_FB.gx3")).toBe("mitsubishi_gx3");
    expect(detectPlcPlatformFromFileName("Misumi_Library.sul")).toBe("mitsubishi_gx3");
    expect(detectPlcPlatformFromFileName("Axis_KV8000.kvp")).toBe("keyence_kv");
    expect(detectPlcPlatformFromFileName("Panel_FPWIN.p7")).toBe("panasonic_fpwin");

    const misumi = getBuiltinTemplateBySlug("misumi-servo-rs485")!;
    const metaJson = serializeProgramMeta({
      ...misumi.meta,
      schemaKind: PROGRAM_LIBRARY_META_KIND,
      hasBinaryPayload: true,
      fileName: "FB_Misumi_Servo.sul",
      fileSize: 4096,
    });
    expect(isProgramLibraryMetaJson(metaJson)).toBe(true);
    const parsedMeta = deserializeProgramMeta(metaJson);
    expect(parsedMeta?.fbName).toBe("FB_Misumi_Servo_Modbus");
    expect(parsedMeta?.hasBinaryPayload).toBe(true);
    expect(parsedMeta?.fileName).toBe("FB_Misumi_Servo.sul");

    const payloadJson = serializeProgramPayload({
      schemaKind: PROGRAM_LIBRARY_PAYLOAD_KIND,
      fileName: "FB_Misumi_Servo.sul",
      fileSize: 4096,
      fileBase64: Buffer.from("binary-fb-test").toString("base64"),
    });
    expect(isProgramLibraryPayloadJson(payloadJson)).toBe(true);
    const parsedPayload = deserializeProgramPayload(payloadJson);
    expect(Buffer.from(parsedPayload!.fileBase64!, "base64").toString("utf8")).toBe(
      "binary-fb-test"
    );

    const merged = mergeBuiltinWithDbItems([
      {
        id: "db-override-1",
        nama: "FB Misumi Servo Official (.SUL Attached)",
        deskripsi: metaJson,
        authorName: "Faruq",
        userId: "user-faruq",
        nodeCount: 4096,
        edgeCount: 5,
        createdAt: new Date("2026-12-13T01:00:00Z"),
        updatedAt: new Date("2026-12-13T02:00:00Z"),
      },
    ]);

    expect(merged.length).toBe(BUILT_IN_PROGRAM_TEMPLATES.length);
    const overridden = merged.find((i) => i.meta.builtinSlug === "misumi-servo-rs485");
    expect(overridden?.id).toBe("db-override-1");
    expect(overridden?.meta.hasBinaryPayload).toBe(true);
    expect(overridden?.downloadCount).toBe(5);
    expect(overridden?.hasDbRecord).toBe(true);
  });
});
