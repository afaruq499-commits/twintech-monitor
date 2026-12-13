export const PROGRAM_LIBRARY_META_KIND = "twintech-program-meta-v1" as const;
export const PROGRAM_LIBRARY_PAYLOAD_KIND = "twintech-program-lib-v1" as const;

export type ProgramCategoryId =
  | "servo_motion"
  | "pneumatic"
  | "comm_sensor"
  | "safety_standard"
  | "hmi_project";

export type PlcPlatformId =
  | "mitsubishi_gx3"
  | "mitsubishi_gx2"
  | "keyence_kv"
  | "panasonic_fpwin"
  | "omron_sysmac"
  | "fatek_winpro"
  | "siemens_tia"
  | "universal_iec";

export type FbPinDirection = "INPUT" | "OUTPUT" | "IN_OUT";

export interface FbPinDefinition {
  name: string;
  direction: FbPinDirection;
  dataType: string;
  defaultValue?: string;
  description: string;
}

export interface ProgramLibraryMeta {
  schemaKind: typeof PROGRAM_LIBRARY_META_KIND;
  builtinSlug?: string;
  category: ProgramCategoryId;
  plcPlatform: PlcPlatformId;
  deviceBrand: string;
  deviceModel: string;
  protocol: string;
  fbName: string;
  fbVersion: string;
  summary: string;
  tags: string[];
  importSteps: string[];
  parameterNotes: string[];
  pins: FbPinDefinition[];
  codeSnippet: string;
  externalUrl?: string;
  hasBinaryPayload?: boolean;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
}

export interface ProgramLibraryPayload {
  schemaKind: typeof PROGRAM_LIBRARY_PAYLOAD_KIND;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  fileBase64?: string;
}

export interface ProgramLibraryItem {
  id: string;
  title: string;
  meta: ProgramLibraryMeta;
  authorName: string | null;
  userId: string | null;
  downloadCount: number;
  isBuiltin: boolean;
  hasDbRecord: boolean;
  createdAt: string;
  updatedAt: string;
}
