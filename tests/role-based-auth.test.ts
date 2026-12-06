import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  isTaskAssignedToUser,
  SYSTEM_PICS,
  toSessionUser,
} from "../src/lib/users";
import {
  authenticateUser,
  getAllUsers,
  getUserByUsername,
  updateSelfCredentials,
  updateTeamUserByAdmin,
} from "../src/lib/users-store";
import {
  createSessionToken,
  parseSessionToken,
} from "../src/lib/auth";

const CREDENTIALS_PATH = path.join(process.cwd(), "prisma", "user-credentials.json");
let originalCredentialsSnapshot = "";

describe("Sistem Otentikasi & Role Pengguna (Admin vs Member)", () => {
  beforeAll(() => {
    originalCredentialsSnapshot = fs.readFileSync(CREDENTIALS_PATH, "utf-8");
  });

  afterAll(() => {
    if (originalCredentialsSnapshot) {
      fs.writeFileSync(CREDENTIALS_PATH, originalCredentialsSnapshot, "utf-8");
    }
  });

  it("memiliki akun default Admin (Faruq) dan Member (Apip & Ijlal) tanpa password plaintext", () => {
    const users = getAllUsers();
    expect(users.length).toBeGreaterThanOrEqual(3);

    const faruq = users.find((u) => u.username === "faruq");
    expect(faruq).toBeDefined();
    expect(faruq?.role).toBe("ADMIN");
    expect(faruq?.passwordHashes.every((h) => h.startsWith("scrypt$"))).toBe(true);

    const apip = users.find((u) => u.username === "apip");
    expect(apip).toBeDefined();
    expect(apip?.role).toBe("MEMBER");

    const ijlal = users.find((u) => u.username === "ijlal");
    expect(ijlal).toBeDefined();
    expect(ijlal?.role).toBe("MEMBER");
  });

  it("dapat memverifikasi login Admin dengan password yang sesuai", () => {
    const auth1 = authenticateUser("faruq", "faruq123", "ADMIN");
    expect(auth1).not.toBeNull();
    expect(auth1?.role).toBe("ADMIN");

    // Login sebagai Admin dengan alias username 'admin'
    const auth2 = authenticateUser("admin", "admin123", "ADMIN");
    expect(auth2).not.toBeNull();
    expect(auth2?.role).toBe("ADMIN");

    // Password salah atau kosong harus ditolak
    expect(authenticateUser("faruq", "wrongpass", "ADMIN")).toBeNull();
    expect(authenticateUser("faruq", "", "ADMIN")).toBeNull();
    expect(authenticateUser("", "faruq123", "ADMIN")).toBeNull();
  });

  it("dapat memverifikasi login Member dengan password yang sesuai", () => {
    const apip = authenticateUser("apip", "apip123", "MEMBER");
    expect(apip).not.toBeNull();
    expect(apip?.role).toBe("MEMBER");

    const ijlal = authenticateUser("ijlal", "ijlal123", "MEMBER");
    expect(ijlal).not.toBeNull();
    expect(ijlal?.role).toBe("MEMBER");

    // Salah password atau salah role
    expect(authenticateUser("apip", "salah", "MEMBER")).toBeNull();
    expect(authenticateUser("ijlal", "salah", "MEMBER")).toBeNull();
    expect(authenticateUser("apip", "apip123", "ADMIN")).toBeNull();
  });

  it("mewajibkan currentPassword dan minimal 8 karakter saat mengubah kredensial sendiri", () => {
    const apip = getUserByUsername("apip")!;
    expect(apip).toBeDefined();

    // Tanpa currentPassword -> wajib ditolak!
    const missingPassRes = updateSelfCredentials({
      userId: apip.id,
      newPassword: "apip_password_baru",
    });
    expect(missingPassRes.success).toBe(false);

    // currentPassword salah -> wajib ditolak!
    const failRes = updateSelfCredentials({
      userId: apip.id,
      currentPassword: "password_salah",
      newPassword: "apip_password_baru",
    });
    expect(failRes.success).toBe(false);

    // Password baru < 8 karakter -> ditolak!
    const shortRes = updateSelfCredentials({
      userId: apip.id,
      currentPassword: "apip123",
      newPassword: "short",
    });
    expect(shortRes.success).toBe(false);

    // currentPassword benar & password baru >= 8 karakter -> berhasil
    const successRes = updateSelfCredentials({
      userId: apip.id,
      currentPassword: "apip123",
      newPassword: "apip_password_baru",
    });
    expect(successRes.success).toBe(true);

    const loginNew = authenticateUser("apip", "apip_password_baru", "MEMBER");
    expect(loginNew).not.toBeNull();
  });

  it("Admin dapat mengatur/mereset password anggota tim (min 8 karakter)", () => {
    const ijlal = getUserByUsername("ijlal")!;
    expect(ijlal).toBeDefined();

    const resetRes = updateTeamUserByAdmin({
      targetUserId: ijlal.id,
      newPassword: "ijlal_reset_admin",
    });
    expect(resetRes.success).toBe(true);

    const loginAfterReset = authenticateUser("ijlal", "ijlal_reset_admin", "MEMBER");
    expect(loginAfterReset).not.toBeNull();
  });

  it("menyediakan SYSTEM_PICS untuk delegasi pengerjaan oleh Admin", () => {
    expect(SYSTEM_PICS).toHaveLength(3);
    const picValues = SYSTEM_PICS.map((p) => p.value);
    expect(picValues).toContain("Faruq");
    expect(picValues).toContain("Apip");
    expect(picValues).toContain("Ijlal");
  });

  it("mencocokkan penugasan tugas (isTaskAssignedToUser) dengan tepat", () => {
    expect(isTaskAssignedToUser("Apip", "Apip")).toBe(true);
    expect(isTaskAssignedToUser("Apip Dimas", "Apip")).toBe(true);
    expect(isTaskAssignedToUser("Faruq & Apip", "Apip")).toBe(true);
    expect(isTaskAssignedToUser("Faruq / Tim Elektrik", "Faruq")).toBe(true);
    expect(isTaskAssignedToUser("Ijlal", "Ijlal")).toBe(true);
    expect(isTaskAssignedToUser("Dedi", "Apip")).toBe(false);
  });

  it("membuat dan membaca kembali Session Token JWT dengan benar tanpa fallback Admin", async () => {
    const apipUser = getUserByUsername("apip")!;
    const token = await createSessionToken(toSessionUser(apipUser));
    expect(typeof token).toBe("string");

    const parsed = await parseSessionToken(token);
    expect(parsed).not.toBeNull();
    expect(parsed?.username).toBe("apip");
    expect(parsed?.role).toBe("MEMBER");

    expect(await parseSessionToken("invalid.token.value")).toBeNull();
    expect(await parseSessionToken(null)).toBeNull();
  });
});
