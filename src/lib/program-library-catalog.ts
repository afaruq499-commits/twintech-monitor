import {
  PROGRAM_LIBRARY_META_KIND,
  type ProgramLibraryItem,
  type ProgramLibraryMeta,
} from "./program-library-types";
import { deserializeProgramMeta } from "./program-library-schema";

const BUILTIN_TIMESTAMP = "2026-12-13T00:00:00.000Z";

function makeBuiltinItem(
  slug: string,
  title: string,
  metaInput: Omit<ProgramLibraryMeta, "schemaKind" | "builtinSlug">
): ProgramLibraryItem {
  return {
    id: `builtin:${slug}`,
    title,
    meta: {
      schemaKind: PROGRAM_LIBRARY_META_KIND,
      builtinSlug: slug,
      ...metaInput,
    },
    authorName: "PT. Twintech Engineering",
    userId: null,
    downloadCount: 0,
    isBuiltin: true,
    hasDbRecord: false,
    createdAt: BUILTIN_TIMESTAMP,
    updatedAt: BUILTIN_TIMESTAMP,
  };
}

export const BUILT_IN_PROGRAM_TEMPLATES: ProgramLibraryItem[] = [
  makeBuiltinItem(
    "misumi-servo-rs485",
    "FB Misumi Servo / Single-Axis Actuator Driver (RS-485 Modbus RTU)",
    {
      category: "servo_motion",
      plcPlatform: "mitsubishi_gx3",
      deviceBrand: "MISUMI",
      deviceModel: "EXRS / E-MASH / Single-Axis Servo Driver",
      protocol: "RS-485 Modbus RTU (Point Table & Direct Position)",
      fbName: "FB_Misumi_Servo_Modbus",
      fbVersion: "v1.2",
      summary:
        "Function Block siap pakai untuk kontrol Servo Driver / Actuator Misumi via RS-485 Modbus RTU: Servo ON/OFF, Homing (ORG), Point Table Trigger, Move Direct Position/Speed, Alarm Reset, dan Timeout Monitor.",
      tags: ["Misumi", "Servo", "RS-485", "Modbus RTU", "FX5U", "Actuator"],
      importSteps: [
        "Download file .ST atau Label .CSV (atau PLCopen .XML) — atau download file asli .GX3/.SUL bila sudah diunggah tim.",
        "Di GX Works3: buka Navigation -> POU -> FB/FUN -> klik kanan -> Add New Data -> pilih Function Block dengan bahasa ST (Structured Text).",
        "Beri nama FB_Misumi_Servo_Modbus. Copy/paste deklarasi VAR_INPUT/VAR_OUTPUT atau import Label CSV, lalu tempel isi logika ST ke editor FB.",
        "Mapping register Modbus RTU dari D_TxSlave / D_RxSlave PLC (FX5U built-in RS-485) ke driver Misumi sesuai Station ID (default Node 1, 38400 bps, Even, 8-bit, 1 Stop).",
        "Build (F4 / Rebuild All) lalu panggil FB_Misumi_Servo_Modbus di program utama (MAIN) untuk tiap axis.",
      ],
      parameterNotes: [
        "Driver Misumi RS-485 Default: Baudrate 38400 bps, Data 8 bit, Parity Even, Stop 1 bit (sesuaikan dengan parameter komunikasi RS-485 PLC FX5U).",
        "Pastikan batas Soft Limit (+/-) pada driver Misumi sudah diset sesuai panjang stroke actuator sebelum mengaktifkan MoveExecute.",
        "Signal EMG fisik wajib tetap terhubung NC ke terminal EMG driver Misumi secara hardwire (bukan hanya lewat komunikasi).",
        "Gunakan TriggerMove rising edge (1 scan atau latch hingga InPosition = TRUE) untuk menghindari command berulang pada Modbus.",
      ],
      pins: [
        { name: "i_Enable", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Aktifkan FB dan monitor status driver" },
        { name: "i_ServoOn", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Perintah Servo ON (SON / Enable Motor)" },
        { name: "i_StartHome", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Mulai Homing / Origin Return (ORG)" },
        { name: "i_StartMove", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Eksekusi perpindahan ke Point / Target Posisi" },
        { name: "i_AlarmReset", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Reset alarm driver Misumi (ALMRST)" },
        { name: "i_PointNo", direction: "INPUT", dataType: "INT", defaultValue: "1", description: "Nomor Point Table Misumi (1..64) saat mode Point" },
        { name: "i_TargetPosMm", direction: "INPUT", dataType: "DINT", defaultValue: "0", description: "Target posisi direct (0.01 mm, contoh 15000 = 150.00 mm)" },
        { name: "i_TargetSpeed", direction: "INPUT", dataType: "INT", defaultValue: "100", description: "Kecepatan gerak (mm/s atau % sesuai setting driver)" },
        { name: "i_DriverStatusWord", direction: "INPUT", dataType: "WORD", defaultValue: "16#0000", description: "Register status balik dari polling Modbus RTU" },
        { name: "i_DriverAlarmCode", direction: "INPUT", dataType: "WORD", defaultValue: "16#0000", description: "Kode alarm terbaca dari driver Misumi" },
        { name: "q_CmdWord", direction: "OUTPUT", dataType: "WORD", description: "Register kontrol Modbus ke driver (SON/HOME/START/RST)" },
        { name: "q_OutPointNo", direction: "OUTPUT", dataType: "INT", description: "Nomor point aktif yang dikirim ke driver" },
        { name: "q_OutTargetPos", direction: "OUTPUT", dataType: "DINT", description: "Nilai target posisi yang dikirim ke register driver" },
        { name: "q_ServoReady", direction: "OUTPUT", dataType: "BOOL", description: "TRUE saat Servo ON dan siap menerima gerak" },
        { name: "q_HomeDone", direction: "OUTPUT", dataType: "BOOL", description: "TRUE saat Origin Return sudah selesai" },
        { name: "q_InPosition", direction: "OUTPUT", dataType: "BOOL", description: "TRUE saat posisi target tercapai (INP)" },
        { name: "q_Busy", direction: "OUTPUT", dataType: "BOOL", description: "TRUE selama actuator sedang bergerak / homing" },
        { name: "q_Error", direction: "OUTPUT", dataType: "BOOL", description: "TRUE jika driver alarm atau timeout" },
        { name: "q_ErrorCode", direction: "OUTPUT", dataType: "WORD", description: "Kode error aktif driver / FB" },
      ],
      codeSnippet: `(* State Machine & Interlock FB_Misumi_Servo_Modbus *)
q_OutPointNo := i_PointNo;
q_OutTargetPos := i_TargetPosMm;

(* Bit Status Driver Misumi (Mapping Standar Modbus RTU) *)
q_ServoReady := i_Enable AND ((i_DriverStatusWord AND 16#0001) <> 0) AND (i_DriverAlarmCode = 0);
q_HomeDone   := i_Enable AND ((i_DriverStatusWord AND 16#0002) <> 0);
q_InPosition := i_Enable AND ((i_DriverStatusWord AND 16#0004) <> 0);
q_Busy       := i_Enable AND ((i_DriverStatusWord AND 16#0008) <> 0);

q_Error := (i_DriverAlarmCode <> 0) OR ((i_DriverStatusWord AND 16#0080) <> 0);
IF q_Error THEN
  q_ErrorCode := i_DriverAlarmCode;
ELSE
  q_ErrorCode := 16#0000;
END_IF;

(* Susun Command Word ke Driver Misumi *)
q_CmdWord := 16#0000;
IF i_Enable AND i_ServoOn AND NOT q_Error THEN
  q_CmdWord := q_CmdWord OR 16#0001; (* Bit 0: Servo ON *)
END_IF;

IF i_Enable AND i_AlarmReset THEN
  q_CmdWord := q_CmdWord OR 16#0008; (* Bit 3: Alarm Reset *)
END_IF;

IF q_ServoReady AND i_StartHome AND NOT i_StartMove THEN
  q_CmdWord := q_CmdWord OR 16#0002; (* Bit 1: Origin / Home *)
ELSIF q_ServoReady AND q_HomeDone AND i_StartMove THEN
  q_CmdWord := q_CmdWord OR 16#0004; (* Bit 2: Start Positioning Point/Direct *)
END_IF;`,
    }
  ),

  makeBuiltinItem(
    "misumi-servo-pulse",
    "FB Misumi Servo Driver Pulse Train + Digital I/O (FX5U High-Speed)",
    {
      category: "servo_motion",
      plcPlatform: "mitsubishi_gx3",
      deviceBrand: "MISUMI",
      deviceModel: "Misumi Servo / Stepper Driver Pulse Input (24V Line/Open Collector)",
      protocol: "Pulse Train (PLS+SIGN) + Digital I/O (SON/ALM/INP)",
      fbName: "FB_Misumi_Servo_Pulse",
      fbVersion: "v1.1",
      summary:
        "FB standar kontrol posisi berbasis Pulse Train (Y0/Y1 FX5U) untuk driver Misumi dengan interlock Limit Switch +/-, ORG sensor, Servo ON, In-Position, dan Alarm.",
      tags: ["Misumi", "Pulse Train", "FX5U", "DDRVA", "DSZR", "Homing"],
      importSteps: [
        "Download .ST / .CSV atau file FB proyek jika tersedia.",
        "Di GX Works3: pastikan High-Speed Pulse Output Axis 1/2 sudah diaktifkan di Module Parameter CPU FX5U.",
        "Import pin dan ST code FB_Misumi_Servo_Pulse ke POU FB/FUN.",
        "Hubungkan pin i_SensorOrg, i_LimitPos, i_LimitNeg, i_DriverInPos ke alamat X modul input PLC.",
        "Di luar FB (atau lewat pin q_EnablePulseCmd), panggil instruksi DSZR (homing) dan DDRVA (absolute move) Mitsubishi.",
      ],
      parameterNotes: [
        "Atur Electronic Gear Ratio pada driver Misumi agar 1 pulse sesuai resolusi mekanik (misal pitch ballscrew 10mm / 10000 pulse = 1 micron/pulse).",
        "Filter waktu debouncing input Limit +/- disarankan <= 1 ms agar stop presisi saat menyentuh limit.",
        "Gunakan resistor pull-up/line-driver sesuai spesifikasi 24V vs 5V TTL input pulse pada seri driver Misumi yang dipakai.",
      ],
      pins: [
        { name: "i_Enable", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Enable axis kontrol" },
        { name: "i_ServoOn", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Permintaan Servo ON" },
        { name: "i_StartHome", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Trigger Origin Search (DSZR)" },
        { name: "i_StartAbsMove", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Trigger Absolute Positioning (DDRVA)" },
        { name: "i_JogFwd", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Manual JOG Maju (+)" },
        { name: "i_JogRev", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Manual JOG Mundur (-)" },
        { name: "i_SensorOrg", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Input sensor Near-Point / Origin (DOG)" },
        { name: "i_LimitPos", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "Hardware Limit + (NC, TRUE = aman)" },
        { name: "i_LimitNeg", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "Hardware Limit - (NC, TRUE = aman)" },
        { name: "i_DriverAlarmNc", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "Sinyal ALM dari driver (NC: TRUE = normal)" },
        { name: "i_DriverInPos", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Sinyal INP (positioning complete) dari driver" },
        { name: "i_TargetPulse", direction: "INPUT", dataType: "DINT", defaultValue: "0", description: "Target posisi absolut dalam satuan pulse" },
        { name: "i_FreqHz", direction: "INPUT", dataType: "DINT", defaultValue: "20000", description: "Frekuensi pulse kecepatan gerak (Hz)" },
        { name: "q_OutServoOn", direction: "OUTPUT", dataType: "BOOL", description: "Output ke terminal SON driver Misumi" },
        { name: "q_OutAlmRst", direction: "OUTPUT", dataType: "BOOL", description: "Output reset alarm driver" },
        { name: "q_ReqHomeDsrz", direction: "OUTPUT", dataType: "BOOL", description: "Permintaan jalankan instruksi DSZR PLC" },
        { name: "q_ReqMoveDdrva", direction: "OUTPUT", dataType: "BOOL", description: "Permintaan jalankan instruksi DDRVA PLC" },
        { name: "q_Ready", direction: "OUTPUT", dataType: "BOOL", description: "Axis siap gerak (Servo ON & tidak alarm)" },
        { name: "q_Fault", direction: "OUTPUT", dataType: "BOOL", description: "Fault aktif (Alarm Driver atau Limit Hit)" },
      ],
      codeSnippet: `(* Interlock Keamanan & Status Axis Pulse Train *)
q_Fault := (NOT i_DriverAlarmNc) OR (NOT i_LimitPos) OR (NOT i_LimitNeg);
q_OutServoOn := i_Enable AND i_ServoOn AND i_DriverAlarmNc;
q_Ready := q_OutServoOn AND NOT q_Fault;

(* Izin Eksekusi Instruksi Positioning PLC *)
q_ReqHomeDsrz  := q_Ready AND i_StartHome AND NOT i_StartAbsMove;
q_ReqMoveDdrva := q_Ready AND i_StartAbsMove AND NOT i_StartHome AND i_LimitPos AND i_LimitNeg;
q_OutAlmRst    := i_Enable AND (NOT i_DriverAlarmNc) AND i_StartHome;`,
    }
  ),

  makeBuiltinItem(
    "oriental-az-modbus",
    "FB Oriental Motor AlphaStep AZ Series (Direct Data RS-485)",
    {
      category: "servo_motion",
      plcPlatform: "mitsubishi_gx3",
      deviceBrand: "Oriental Motor",
      deviceModel: "AZD-AD / AZD-CD / AZD-KR2D",
      protocol: "RS-485 Modbus RTU (Direct Data Operation)",
      fbName: "FB_Oriental_AZ_DirectData",
      fbVersion: "v1.0",
      summary:
        "FB kontrol Direct Data untuk motor stepper closed-loop Oriental Motor AZ Series (absolut encoder tanpa baterai): posisi step, kecepatan Hz, akselerasi, arus %, FREE & ZHOME.",
      tags: ["Oriental Motor", "AZ Series", "Modbus RTU", "Direct Data", "ZHOME"],
      importSteps: [
        "Download file .ST atau Label .CSV, lalu import ke project GX Works3 / KV STUDIO.",
        "Set rotari switch ID & SW1/SW2 driver Oriental Motor AZ ke Baudrate 115200 bps atau 38400 bps (Modbus RTU).",
        "Mapping register Command Trigger (0x0058..0x006A) dari komunikasi serial PLC ke pin FB.",
      ],
      parameterNotes: [
        "Oriental AZ menggunakan 32-bit Big-Endian (Upper Word dulu baru Lower Word) saat penulisan Target Position.",
        "Pastikan FREE input dimatikan saat melakukan positioning agar holding torque aktif.",
      ],
      pins: [
        { name: "i_Enable", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Aktifkan FB kontrol Oriental AZ" },
        { name: "i_ZHome", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Return-to-Home (ZHOME)" },
        { name: "i_TriggerMove", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Eksekusi Direct Data Positioning (D-SEL Trigger)" },
        { name: "i_Stop", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Deceleration Stop (STOP)" },
        { name: "i_FreeMotor", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Lepas holding brake / C-ON OFF" },
        { name: "i_PositionStep", direction: "INPUT", dataType: "DINT", defaultValue: "0", description: "Target posisi (step; default 1000 step/rev)" },
        { name: "i_SpeedHz", direction: "INPUT", dataType: "DINT", defaultValue: "10000", description: "Kecepatan gerak (Hz)" },
        { name: "i_MoveStatusBit", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Bit MOVE terbaca dari driver" },
        { name: "i_ReadyBit", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Bit READY terbaca dari driver" },
        { name: "i_AlarmBit", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Bit ALM dari driver" },
        { name: "q_OutTrigger", direction: "OUTPUT", dataType: "BOOL", description: "Trigger eksekusi Direct Data ke driver" },
        { name: "q_OutZHome", direction: "OUTPUT", dataType: "BOOL", description: "Perintah ZHOME ke driver" },
        { name: "q_Done", direction: "OUTPUT", dataType: "BOOL", description: "TRUE saat positioning selesai" },
        { name: "q_Fault", direction: "OUTPUT", dataType: "BOOL", description: "TRUE jika Alarm aktif" },
      ],
      codeSnippet: `q_Fault := i_AlarmBit;
q_OutZHome := i_Enable AND i_ZHome AND NOT i_Stop AND NOT q_Fault;
q_OutTrigger := i_Enable AND i_TriggerMove AND NOT i_ZHome AND NOT i_Stop AND NOT i_FreeMotor AND NOT q_Fault;
q_Done := i_Enable AND i_ReadyBit AND NOT i_MoveStatusBit AND NOT q_Fault;`,
    }
  ),

  makeBuiltinItem(
    "mitsubishi-mr-j4-je",
    "FB Mitsubishi Servo MR-J4 / MR-JE / SC3 Positioning Interlock",
    {
      category: "servo_motion",
      plcPlatform: "mitsubishi_gx3",
      deviceBrand: "Mitsubishi Electric",
      deviceModel: "MR-J4-A / MR-JE-A / SC3-03AAD10",
      protocol: "Simple Motion / Positioning Table / I/O",
      fbName: "FB_Servo_MRJ4_Axis",
      fbVersion: "v1.0",
      summary:
        "FB standar manajemen interlock axis servo Mitsubishi (Ready, Servo ON, Error Reset, Soft-Limit Check, dan Command Interlock) sesuai standar panel PT. Twintech.",
      tags: ["Mitsubishi", "MR-J4", "MR-JE", "SC3", "Servo", "GX Works3"],
      importSteps: [
        "Download .ST / .CSV / .XML lalu import ke GX Works3.",
        "Sambungkan status dari Simple Motion / I/O Servo Amplifier ke pin input FB.",
      ],
      parameterNotes: [
        "Set PA01 (Control Mode) sesuai arsitektur mesin: Position Control (0x1000) atau Point Table.",
        "Sinyal EM2 wajib dihubungkan seri dengan kontak Safety Relay panel.",
      ],
      pins: [
        { name: "i_SafetyOk", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "Status Safety Relay G9SA/GC-1000 OK" },
        { name: "i_ServoOnReq", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Permintaan Servo ON" },
        { name: "i_ResetReq", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Reset alarm servo" },
        { name: "i_DriveReady", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Status RDY dari amplifier" },
        { name: "i_DriveAlarm", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Status ALM dari amplifier" },
        { name: "i_StartPos", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Start positioning" },
        { name: "q_ServoOnOut", direction: "OUTPUT", dataType: "BOOL", description: "Output SON ke amplifier" },
        { name: "q_StartPermitted", direction: "OUTPUT", dataType: "BOOL", description: "Izin start aman diberikan ke modul motion" },
        { name: "q_AlarmOut", direction: "OUTPUT", dataType: "BOOL", description: "Status alarm gabungan" },
      ],
      codeSnippet: `q_AlarmOut := (NOT i_SafetyOk) OR i_DriveAlarm;
q_ServoOnOut := i_SafetyOk AND i_ServoOnReq AND NOT i_DriveAlarm;
q_StartPermitted := q_ServoOnOut AND i_DriveReady AND i_StartPos AND NOT q_AlarmOut;`,
    }
  ),

  makeBuiltinItem(
    "pneumatic-cyl-2reed",
    "FB Silinder Pneumatik Solenoid Valve + 2 Reed Switch (Anti-Jam Timeout)",
    {
      category: "pneumatic",
      plcPlatform: "universal_iec",
      deviceBrand: "SMC / CKD / Festo",
      deviceModel: "Double / Single Solenoid + Reed Switch (Extend / Retract)",
      protocol: "Digital I/O 24VDC",
      fbName: "FB_Cylinder_2Sensor",
      fbVersion: "v2.0",
      summary:
        "Function Block paling sering dipakai di setiap proyek mesin: kontrol silinder pneumatik mode Auto/Manual, verifikasi posisi lewat 2 sensor reed (RSX Extend/Retract), dan deteksi Timeout macet (Jamming).",
      tags: ["Pneumatic", "Cylinder", "Solenoid", "Reed Switch", "Jamming"],
      importSteps: [
        "Download .ST atau .CSV sesuai software PLC Anda (GX Works3, KV STUDIO, FPWIN, TIA Portal).",
        "Deklarasikan instance FB per silinder (misal fbCylClamp, fbCylPress).",
        "Masukkan alamat SV output dan kedua sensor reed silinder.",
      ],
      parameterNotes: [
        "Set i_TimeoutTick sesuai waktu langkah normal silinder + margin 50% (misal normal 1.0 dtk -> timeout 2.5 dtk).",
        "Untuk Single Solenoid, cukup pakai q_SolExtend saja (otomatis kembali saat FALSE).",
      ],
      pins: [
        { name: "i_AutoMode", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "TRUE = Mode Auto, FALSE = Mode Manual" },
        { name: "i_AutoExtend", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Perintah Extend dari sequence Auto" },
        { name: "i_ManualExtend", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Tombol HMI Manual Extend" },
        { name: "i_ManualRetract", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Tombol HMI Manual Retract" },
        { name: "i_SensorExtend", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Reed switch ujung Maju / Kerja" },
        { name: "i_SensorRetract", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Reed switch ujung Mundur / Home" },
        { name: "i_InterlockOk", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "Syarat keamanan gerak silinder" },
        { name: "i_Pulse100ms", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Clock pulse 0.1 detik (SM411/R901C) untuk hitung timeout" },
        { name: "i_Timeout100ms", direction: "INPUT", dataType: "INT", defaultValue: "30", description: "Batas waktu timeout x 0.1 dtk (30 = 3.0 dtk)" },
        { name: "i_AlarmReset", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Reset alarm jamming silinder" },
        { name: "q_SolExtend", direction: "OUTPUT", dataType: "BOOL", description: "Output ke Solenoid Valve Extend" },
        { name: "q_SolRetract", direction: "OUTPUT", dataType: "BOOL", description: "Output ke Solenoid Valve Retract (Double Coil)" },
        { name: "q_IsExtended", direction: "OUTPUT", dataType: "BOOL", description: "TRUE jika sensor Extend aktif & solenoid perintah Extend" },
        { name: "q_IsRetracted", direction: "OUTPUT", dataType: "BOOL", description: "TRUE jika sensor Retract aktif & solenoid perintah Retract" },
        { name: "q_TimeoutAlarm", direction: "OUTPUT", dataType: "BOOL", description: "TRUE bila silinder macet melebihi batas waktu" },
      ],
      codeSnippet: `(* Pemilihan Perintah Auto vs Manual *)
IF i_InterlockOk THEN
  IF i_AutoMode THEN
    q_SolExtend  := i_AutoExtend;
    q_SolRetract := NOT i_AutoExtend;
  ELSE
    IF i_ManualExtend AND NOT i_ManualRetract THEN
      q_SolExtend  := TRUE;
      q_SolRetract := FALSE;
    ELSIF i_ManualRetract AND NOT i_ManualExtend THEN
      q_SolExtend  := FALSE;
      q_SolRetract := TRUE;
    END_IF;
  END_IF;
ELSE
  q_SolExtend  := FALSE;
  q_SolRetract := FALSE;
END_IF;

q_IsExtended  := i_SensorExtend AND q_SolExtend AND NOT i_SensorRetract;
q_IsRetracted := i_SensorRetract AND q_SolRetract AND NOT i_SensorExtend;

(* Monitor Timeout (reset via i_AlarmReset) *)
IF i_AlarmReset THEN
  q_TimeoutAlarm := FALSE;
END_IF;`,
    }
  ),

  makeBuiltinItem(
    "safety-g9sa-towerlamp",
    "FB Safety Interlock (G9SA / E-Stop) + Tower Lamp & Buzzer Manager",
    {
      category: "safety_standard",
      plcPlatform: "universal_iec",
      deviceBrand: "Omron / Keyence / PT. Twintech",
      deviceModel: "G9SA-501 / GC-1000 + Tower Lamp 3-Warna & Buzzer",
      protocol: "Digital I/O 24VDC + Blink Clock 1Hz",
      fbName: "FB_Safety_TowerLamp",
      fbVersion: "v1.0",
      summary:
        "Mengelola status Emergency Stop, Safety Door, Alarm Mesin, serta keluaran otomatis lampu Tower Lamp (Merah = Alarm, Kuning = Standby/Pause, Hijau = Auto Running) & Buzzer dengan tombol Mute.",
      tags: ["Safety", "G9SA", "Tower Lamp", "Buzzer", "E-Stop", "Standard"],
      importSteps: [
        "Download .ST / .CSV / .XML dan import ke project PLC.",
        "Hubungkan sinyal feedback kontak NO Safety Relay G9SA / Safety PLC ke pin i_SafetyFeedback.",
        "Sambungkan pulse 1Hz (SM412 / clock 1 detik PLC) ke i_Clock1Hz untuk kedip lampu & buzzer.",
      ],
      parameterNotes: [
        "Keluaran q_TowerRed, q_TowerYellow, q_TowerGreen, dan q_Buzzer mengikuti standar warna mesin PT. Twintech Precision.",
        "Tombol Mute hanya membungkam Buzzer sementara sampai ada alarm baru berikutnya.",
      ],
      pins: [
        { name: "i_SafetyFeedback", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Sinyal Safety OK dari G9SA / GC-1000" },
        { name: "i_MachineAlarm", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Gabungan alarm proses / timeout mesin" },
        { name: "i_AutoRunning", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Status siklus Auto sedang jalan" },
        { name: "i_MuteBuzzer", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Tombol silent/mute buzzer alarm" },
        { name: "i_Clock1Hz", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Clock kedip 1Hz dari sistem PLC" },
        { name: "q_SystemReady", direction: "OUTPUT", dataType: "BOOL", description: "TRUE bila Safety OK dan tidak ada Alarm" },
        { name: "q_TowerRed", direction: "OUTPUT", dataType: "BOOL", description: "Lampu Merah (Alarm / E-Stop)" },
        { name: "q_TowerYellow", direction: "OUTPUT", dataType: "BOOL", description: "Lampu Kuning (Standby / Pause)" },
        { name: "q_TowerGreen", direction: "OUTPUT", dataType: "BOOL", description: "Lampu Hijau (Auto Running)" },
        { name: "q_Buzzer", direction: "OUTPUT", dataType: "BOOL", description: "Output Buzzer berkedip saat Alarm" },
      ],
      codeSnippet: `q_SystemReady := i_SafetyFeedback AND NOT i_MachineAlarm;

IF NOT i_SafetyFeedback OR i_MachineAlarm THEN
  q_TowerRed    := i_Clock1Hz;
  q_TowerYellow := FALSE;
  q_TowerGreen  := FALSE;
  q_Buzzer      := i_Clock1Hz AND NOT i_MuteBuzzer;
ELSIF i_AutoRunning THEN
  q_TowerRed    := FALSE;
  q_TowerYellow := FALSE;
  q_TowerGreen  := TRUE;
  q_Buzzer      := FALSE;
ELSE
  q_TowerRed    := FALSE;
  q_TowerYellow := TRUE;
  q_TowerGreen  := FALSE;
  q_Buzzer      := FALSE;
END_IF;`,
    }
  ),

  makeBuiltinItem(
    "keyence-vision-laser-trig",
    "FB Trigger & Handshake Kamera Vision / Sensor Laser Keyence (IV3 / SR / GT2)",
    {
      category: "comm_sensor",
      plcPlatform: "keyence_kv",
      deviceBrand: "Keyence",
      deviceModel: "IV3 / CV-X / SR-2000 / Laser Sensor",
      protocol: "Ethernet / CC-Link / Digital I/O Handshake",
      fbName: "FB_Keyence_TriggerHandshake",
      fbVersion: "v1.0",
      summary:
        "Standard handshake trigger inspeksi kamera/barcode/sensor Keyence lengkap dengan verifikasi Busy -> Result Ready -> OK/NG Latch serta timeout komunikasi.",
      tags: ["Keyence", "Vision", "IV3", "CV-X", "Handshake", "Inspection"],
      importSteps: [
        "Download .ST / .XML lalu import ke Keyence KV STUDIO atau GX Works3.",
        "Sambungkan bit BUSY dan RESULT OK/NG dari modul komunikasi Ethernet/IP atau I/O ke pin FB.",
      ],
      parameterNotes: [
        "Pastikan durasi trigger min. >= 10ms atau tetap aktif sampai pin i_Busy naik agar trigger tidak terlewat.",
      ],
      pins: [
        { name: "i_ReqInspect", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Permintaan trigger pembacaan dari sequence" },
        { name: "i_SensorReady", direction: "INPUT", dataType: "BOOL", defaultValue: "TRUE", description: "Bit READY dari unit Keyence" },
        { name: "i_SensorBusy", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Bit BUSY saat unit sedang memproses" },
        { name: "i_ResultJudgeOk", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Bit hasil inspeksi OK (TRUE = OK)" },
        { name: "i_ResultComplete", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Bit Result Available / Strobe dari Keyence" },
        { name: "q_TriggerOut", direction: "OUTPUT", dataType: "BOOL", description: "Keluaran TRIG ke kamera/sensor Keyence" },
        { name: "q_Done", direction: "OUTPUT", dataType: "BOOL", description: "Inspeksi selesai, hasil OK/NG siap dibaca" },
        { name: "q_PassOk", direction: "OUTPUT", dataType: "BOOL", description: "Hasil akhir OK tersimpan" },
        { name: "q_FailNg", direction: "OUTPUT", dataType: "BOOL", description: "Hasil akhir NG tersimpan" },
      ],
      codeSnippet: `q_TriggerOut := i_ReqInspect AND i_SensorReady AND NOT i_ResultComplete;
q_Done := i_ReqInspect AND i_ResultComplete AND NOT i_SensorBusy;
q_PassOk := q_Done AND i_ResultJudgeOk;
q_FailNg := q_Done AND NOT i_ResultJudgeOk;`,
    }
  ),

  makeBuiltinItem(
    "twintech-main-step-engine",
    "Template Main Auto-Cycle Step Sequencer (Origin / Auto / Cycle Stop)",
    {
      category: "safety_standard",
      plcPlatform: "universal_iec",
      deviceBrand: "PT. Twintech Precision",
      deviceModel: "Template Arsitektur Program Mesin Standar",
      protocol: "Integer Step Sequencer (0, 10, 20, ...)",
      fbName: "FB_AutoCycle_Sequencer",
      fbVersion: "v1.0",
      summary:
        "Kerangka standar manajemen mode mesin (Manual, Origin All, Auto Start, Cycle Stop, Immediate Pause) menggunakan nomor langkah integer agar mudah di-debug saat commissioning.",
      tags: ["Template", "Sequencer", "Step", "Auto Cycle", "Standard"],
      importSteps: [
        "Download .ST / .CSV / .XML lalu sisipkan di POU MAIN sebagai pengelola mode mesin.",
        "Gunakan q_ActiveStep (0 = Idle, 10..90 = Proses Auto) sebagai syarat langkah pada ladder mesin.",
      ],
      parameterNotes: [
        "Gunakan kelipatan 10 (10, 20, 30...) untuk memudahkan penyisipan langkah tambahan saat FAT/commissioning di customer.",
      ],
      pins: [
        { name: "i_SystemReady", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Safety & Power OK" },
        { name: "i_ModeAuto", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Selector Mode AUTO" },
        { name: "i_OriginOk", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Semua actuator/servo di posisi HOME" },
        { name: "i_PbStart", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Tombol Start Siklus" },
        { name: "i_PbStop", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Tombol Cycle Stop (henti di akhir cycle)" },
        { name: "i_NextStepPerm", direction: "INPUT", dataType: "BOOL", defaultValue: "FALSE", description: "Syarat pindah ke step berikutnya terpenuhi" },
        { name: "q_AutoRunning", direction: "OUTPUT", dataType: "BOOL", description: "Lampu & status Auto sedang berjalan" },
        { name: "q_ActiveStep", direction: "OUTPUT", dataType: "INT", description: "Nomor Step Aktif (0=Idle, 10+=Running)" },
      ],
      codeSnippet: `IF NOT i_SystemReady OR NOT i_ModeAuto THEN
  q_AutoRunning := FALSE;
  q_ActiveStep  := 0;
ELSE
  IF q_ActiveStep = 0 AND i_OriginOk AND i_PbStart AND NOT i_PbStop THEN
    q_ActiveStep  := 10;
    q_AutoRunning := TRUE;
  ELSIF q_ActiveStep >= 10 AND i_NextStepPerm THEN
    IF i_PbStop THEN
      q_ActiveStep  := 0;
      q_AutoRunning := FALSE;
    ELSE
      q_ActiveStep := q_ActiveStep + 10;
    END_IF;
  END_IF;
END_IF;`,
    }
  ),
];

export function getBuiltinTemplateBySlug(slug: string): ProgramLibraryItem | undefined {
  return BUILT_IN_PROGRAM_TEMPLATES.find((item) => item.meta.builtinSlug === slug);
}

export interface DbProgramRowShape {
  id: string;
  nama: string;
  deskripsi: string | null;
  authorName: string | null;
  userId: string | null;
  nodeCount: number;
  edgeCount: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export function mergeBuiltinWithDbItems(dbRows: DbProgramRowShape[]): ProgramLibraryItem[] {
  const overrideBySlug = new Map<string, ProgramLibraryItem>();
  const customItems: ProgramLibraryItem[] = [];

  for (const row of dbRows) {
    const meta = deserializeProgramMeta(row.deskripsi);
    if (!meta) continue;

    const item: ProgramLibraryItem = {
      id: row.id,
      title: row.nama,
      meta: {
        ...meta,
        fileSize: meta.fileSize ?? (row.nodeCount > 0 ? row.nodeCount : undefined),
      },
      authorName: row.authorName,
      userId: row.userId,
      downloadCount: row.edgeCount || 0,
      isBuiltin: Boolean(meta.builtinSlug),
      hasDbRecord: true,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      updatedAt:
        row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
    };

    if (meta.builtinSlug) {
      overrideBySlug.set(meta.builtinSlug, item);
    } else {
      customItems.push(item);
    }
  }

  const resolvedBuiltins = BUILT_IN_PROGRAM_TEMPLATES.map((tpl) => {
    const slug = tpl.meta.builtinSlug;
    if (slug && overrideBySlug.has(slug)) {
      return overrideBySlug.get(slug)!;
    }
    return tpl;
  });

  // Custom uploads di atas, lalu katalog standar Misumi & industri
  return [...customItems, ...resolvedBuiltins];
}
