import { describe, expect, it } from "vitest";
import {
  computeChecklistProgress,
  deriveChecklistDetection,
  parseFileChecklistJson,
} from "../src/lib/project-checklist";

describe("Checklist detection lightweight boolean overrides", () => {
  it("produces identical checklist progress whether fed full blobs or lightweight DB boolean overrides", () => {
    const manual = parseFileChecklistJson(
      JSON.stringify({
        komponen_pr: { checked: true },
        schedule_pengerjaan: { checked: false },
      })
    );

    const fullDetection = deriveChecklistDetection({
      prStatus: "APPROVED",
      componentsCount: 25,
      lanesCount: 2,
      scheduleCellsCount: 14,
      plcAddressesJson: JSON.stringify([{ address: "X000", symbol: "PB_START" }]),
      panelLayoutJson: JSON.stringify({ main: { items: [{ id: "1" }] } }),
      flowSequenceJson: JSON.stringify({ nodes: [{ id: "n1" }], edges: [] }),
      wiringDiagramPdfUrl: "data:application/pdf;base64,JVBERi0xLjQK...",
      wiringDiagramPdfName: "MTM_DWG.pdf",
      plcProgramFileUrl: "data:application/zip;base64,UEsDBBQAAAAIA...",
      plcProgramFileName: "Main.gx3",
      hmiProgramFileUrl: "data:application/octet-stream;base64,AAAA...",
      hmiProgramFileName: "GOT.gtx",
    });

    const overrideDetection = deriveChecklistDetection({
      prStatus: "APPROVED",
      componentsCount: 25,
      lanesCount: 2,
      scheduleCellsCount: 14,
      wiringDiagramPdfName: "MTM_DWG.pdf",
      plcProgramFileName: "Main.gx3",
      hmiProgramFileName: "GOT.gtx",
      hasPlcAddressesOverride: true,
      hasFlowchartOverride: true,
      hasWiringPdfOverride: true,
      hasPlcProgramOverride: true,
      hasHmiProgramOverride: true,
    });

    expect(overrideDetection.hasPlcAddresses).toBe(fullDetection.hasPlcAddresses);
    expect(overrideDetection.hasFlowchart).toBe(fullDetection.hasFlowchart);
    expect(overrideDetection.hasWiringPdf).toBe(fullDetection.hasWiringPdf);
    expect(overrideDetection.hasPlcProgram).toBe(fullDetection.hasPlcProgram);
    expect(overrideDetection.hasHmiProgram).toBe(fullDetection.hasHmiProgram);

    const fullProgress = computeChecklistProgress(manual, fullDetection);
    const overrideProgress = computeChecklistProgress(manual, overrideDetection);

    expect(overrideProgress).toEqual(fullProgress);
  });

  it("correctly evaluates false boolean overrides without JSON fallbacks", () => {
    const detection = deriveChecklistDetection({
      prStatus: "DRAFT",
      componentsCount: 0,
      lanesCount: 0,
      scheduleCellsCount: 0,
      hasPlcAddressesOverride: false,
      hasFlowchartOverride: false,
      hasWiringPdfOverride: false,
      hasPlcProgramOverride: false,
      hasHmiProgramOverride: false,
    });

    expect(detection.hasPlcAddresses).toBe(false);
    expect(detection.hasFlowchart).toBe(false);
    expect(detection.hasWiringPdf).toBe(false);
    expect(detection.hasPlcProgram).toBe(false);
    expect(detection.hasHmiProgram).toBe(false);

    const progress = computeChecklistProgress({}, detection);
    expect(progress.completedCount).toBe(0);
    expect(progress.progressPct).toBe(0);
  });
});
