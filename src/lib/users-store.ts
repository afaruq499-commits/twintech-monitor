import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { prisma } from "./db";
import { getConfiguredAppPassword } from "./env";
import { hashPassword, isScryptHash, verifyPasswordHash } from "./password";
import {
  DEFAULT_USERS,
  SessionUser,
  SystemUser,
  toSessionUser,
  UserRole,
} from "./users";

const CREDENTIALS_FILE = path.join(
  process.cwd(),
  "prisma",
  "user-credentials.json"
);

// In-memory cache untuk fallback file/sinkron
let cachedUsers: SystemUser[] | null = null;

interface RawStoredUser {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  avatarText: string;
  warna: string;
  passwordHashes?: unknown;
  allowedPasswords?: unknown;
}

function normalizeStoredUser(raw: RawStoredUser): {
  user: SystemUser;
  migratedPlaintext: boolean;
} {
  let migratedPlaintext = false;
  const hashes: string[] = [];

  if (Array.isArray(raw.passwordHashes)) {
    for (const h of raw.passwordHashes) {
      if (typeof h === "string" && isScryptHash(h)) {
        hashes.push(h);
      }
    }
  }

  // Migrasi otomatis bila masih ada entry lama bertipe plaintext allowedPasswords
  if (Array.isArray(raw.allowedPasswords)) {
    for (const p of raw.allowedPasswords) {
      if (typeof p === "string" && p.trim().length > 0) {
        hashes.push(isScryptHash(p) ? p : hashPassword(p));
        migratedPlaintext = true;
      }
    }
  }

  return {
    migratedPlaintext,
    user: {
      id: raw.id,
      username: raw.username,
      nama: raw.nama,
      role: raw.role === "ADMIN" ? "ADMIN" : "MEMBER",
      jabatan: raw.jabatan,
      avatarText: raw.avatarText,
      warna: raw.warna,
      passwordHashes: hashes,
    },
  };
}

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyUserPassword(user: SystemUser, inputPass: string): boolean {
  if (!inputPass) return false;
  if (user.passwordHashes.some((h) => verifyPasswordHash(inputPass, h))) {
    return true;
  }
  const configuredAppPassword = getConfiguredAppPassword();
  if (configuredAppPassword && constantTimeEquals(inputPass, configuredAppPassword)) {
    return true;
  }
  return false;
}

export function loadUsers(): SystemUser[] {
  if (cachedUsers && cachedUsers.length > 0) {
    return cachedUsers;
  }

  try {
    if (fs.existsSync(CREDENTIALS_FILE)) {
      const raw = fs.readFileSync(CREDENTIALS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        let needsResave = false;
        const normalized: SystemUser[] = parsed.map((entry: RawStoredUser) => {
          const res = normalizeStoredUser(entry);
          if (res.migratedPlaintext) needsResave = true;
          return res.user;
        });
        cachedUsers = normalized;
        if (needsResave) {
          saveUsers(normalized);
        }
        return cachedUsers;
      }
    }
  } catch (err) {
    console.error("Gagal membaca user-credentials.json:", err);
  }

  cachedUsers = JSON.parse(JSON.stringify(DEFAULT_USERS));
  saveUsers(cachedUsers!);
  return cachedUsers!;
}

export function saveUsers(users: SystemUser[]): void {
  try {
    cachedUsers = users;
    const dir = path.dirname(CREDENTIALS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(
      CREDENTIALS_FILE,
      JSON.stringify(users, null, 2),
      "utf-8"
    );
  } catch {
    // Di serverless read-only filesystem (Vercel), simpan hanya di memory & DB
  }
}

function parseHashesJson(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string" && isScryptHash(x));
    }
  } catch {
    // abaikan
  }
  return [];
}

async function loadUsersFromDbOrFallback(): Promise<SystemUser[]> {
  try {
    const dbRows = await prisma.appUser.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
    });

    if (dbRows.length > 0) {
      return dbRows.map((row) => ({
        id: row.id,
        username: row.username,
        nama: row.nama,
        role: row.role === "ADMIN" ? "ADMIN" : "MEMBER",
        jabatan: row.jabatan,
        avatarText: row.avatarText,
        warna: row.warna,
        passwordHashes: parseHashesJson(row.passwordHashesJson),
      }));
    }

    // Jika tabel app_users sudah ada tetapi masih kosong, seed dari hash awal secara aman
    const localUsers = loadUsers();
    for (const u of localUsers) {
      await prisma.appUser.upsert({
        where: { id: u.id },
        update: {},
        create: {
          id: u.id,
          username: u.username,
          nama: u.nama,
          role: u.role,
          jabatan: u.jabatan,
          avatarText: u.avatarText,
          warna: u.warna,
          passwordHashesJson: JSON.stringify(u.passwordHashes),
          isActive: true,
        },
      });
    }
    return localUsers;
  } catch {
    // Jika tabel app_users belum dimigrasi di DB, fallback aman ke store lokal
    return loadUsers();
  }
}

export function getAllUsers(): SystemUser[] {
  return loadUsers();
}

export async function getAllUsersAsync(): Promise<SystemUser[]> {
  return loadUsersFromDbOrFallback();
}

export function getUserByUsername(username: string): SystemUser | null {
  const clean = username.trim().toLowerCase();
  const users = loadUsers();
  return users.find((u) => u.username.toLowerCase() === clean) || null;
}

export function getUserById(id: string): SystemUser | null {
  const users = loadUsers();
  return users.find((u) => u.id === id) || null;
}

export async function getUserByIdAsync(id: string): Promise<SystemUser | null> {
  const users = await loadUsersFromDbOrFallback();
  return users.find((u) => u.id === id) || null;
}

function resolveTargetUser(
  users: SystemUser[],
  usernameOrRole: string,
  expectedRole?: UserRole
): SystemUser | undefined {
  const cleanIdentifier = (usernameOrRole || "").trim().toLowerCase();
  if (!cleanIdentifier) return undefined;

  let target = users.find((u) => u.username.toLowerCase() === cleanIdentifier);

  // Alias kompatibilitas layar login Admin ("admin" -> akun ADMIN utama)
  if (!target && cleanIdentifier === "admin" && (!expectedRole || expectedRole === "ADMIN")) {
    target = users.find((u) => u.role === "ADMIN");
  }

  return target;
}

export function authenticateUser(
  usernameOrRole: string,
  password?: string,
  expectedRole?: UserRole
): SystemUser | null {
  const inputPass = (password || "").trim();
  if (!inputPass) return null;

  const users = loadUsers();
  const targetUser = resolveTargetUser(users, usernameOrRole, expectedRole);
  if (!targetUser) return null;
  if (expectedRole && targetUser.role !== expectedRole) return null;

  return verifyUserPassword(targetUser, inputPass) ? targetUser : null;
}

export async function authenticateUserAsync(
  usernameOrRole: string,
  password?: string,
  expectedRole?: UserRole
): Promise<SystemUser | null> {
  const inputPass = (password || "").trim();
  if (!inputPass) return null;

  const users = await loadUsersFromDbOrFallback();
  const targetUser = resolveTargetUser(users, usernameOrRole, expectedRole);
  if (!targetUser) return null;
  if (expectedRole && targetUser.role !== expectedRole) return null;

  return verifyUserPassword(targetUser, inputPass) ? targetUser : null;
}

export function updateSelfCredentials({
  userId,
  currentPassword,
  newUsername,
  newNama,
  newPassword,
}: {
  userId: string;
  currentPassword?: string;
  newUsername?: string;
  newNama?: string;
  newPassword?: string;
}): { success: boolean; user?: SessionUser; error?: string } {
  const users = loadUsers();
  const targetIndex = users.findIndex((u) => u.id === userId);
  if (targetIndex === -1) {
    return { success: false, error: "Pengguna tidak ditemukan." };
  }

  const current = users[targetIndex];
  const requiresPasswordCheck = Boolean(newPassword?.trim() || newUsername?.trim());
  const curPass = (currentPassword || "").trim();

  if (requiresPasswordCheck) {
    if (!curPass) {
      return { success: false, error: "Password saat ini wajib diisi untuk mengubah username atau password." };
    }
    if (!verifyUserPassword(current, curPass)) {
      return { success: false, error: "Password saat ini salah." };
    }
  }

  if (newUsername && newUsername.trim()) {
    const cleanUser = newUsername.trim().toLowerCase();
    const existing = users.find(
      (u) => u.id !== userId && u.username.toLowerCase() === cleanUser
    );
    if (existing) {
      return { success: false, error: `Username "${newUsername}" sudah digunakan akun lain.` };
    }
    current.username = cleanUser;
  }

  if (newNama && newNama.trim()) {
    current.nama = newNama.trim();
    current.avatarText = current.nama.slice(0, 2).toUpperCase();
  }

  if (newPassword && newPassword.trim()) {
    const pass = newPassword.trim();
    if (pass.length < 8) {
      return { success: false, error: "Password baru minimal 8 karakter." };
    }
    current.passwordHashes = [hashPassword(pass)];
  }

  users[targetIndex] = current;
  saveUsers(users);
  return { success: true, user: toSessionUser(current) };
}

export async function updateSelfCredentialsAsync({
  userId,
  currentPassword,
  newUsername,
  newNama,
  newPassword,
}: {
  userId: string;
  currentPassword?: string;
  newUsername?: string;
  newNama?: string;
  newPassword?: string;
}): Promise<{ success: boolean; user?: SessionUser; error?: string }> {
  const users = await loadUsersFromDbOrFallback();
  const targetIndex = users.findIndex((u) => u.id === userId);
  if (targetIndex === -1) {
    return { success: false, error: "Pengguna tidak ditemukan." };
  }

  const current = { ...users[targetIndex] };
  const requiresPasswordCheck = Boolean(newPassword?.trim() || newUsername?.trim());
  const curPass = (currentPassword || "").trim();

  if (requiresPasswordCheck) {
    if (!curPass) {
      return {
        success: false,
        error: "Password saat ini wajib diisi untuk mengubah username atau password.",
      };
    }
    if (!verifyUserPassword(current, curPass)) {
      return { success: false, error: "Password saat ini salah." };
    }
  }

  if (newUsername && newUsername.trim()) {
    const cleanUser = newUsername.trim().toLowerCase();
    const existing = users.find(
      (u) => u.id !== userId && u.username.toLowerCase() === cleanUser
    );
    if (existing) {
      return {
        success: false,
        error: `Username "${newUsername}" sudah digunakan akun lain.`,
      };
    }
    current.username = cleanUser;
  }

  if (newNama && newNama.trim()) {
    current.nama = newNama.trim();
    current.avatarText = current.nama.slice(0, 2).toUpperCase();
  }

  if (newPassword && newPassword.trim()) {
    const pass = newPassword.trim();
    if (pass.length < 8) {
      return { success: false, error: "Password baru minimal 8 karakter." };
    }
    current.passwordHashes = [hashPassword(pass)];
  }

  users[targetIndex] = current;
  saveUsers(users);

  try {
    await prisma.appUser.upsert({
      where: { id: current.id },
      update: {
        username: current.username,
        nama: current.nama,
        avatarText: current.avatarText,
        passwordHashesJson: JSON.stringify(current.passwordHashes),
      },
      create: {
        id: current.id,
        username: current.username,
        nama: current.nama,
        role: current.role,
        jabatan: current.jabatan,
        avatarText: current.avatarText,
        warna: current.warna,
        passwordHashesJson: JSON.stringify(current.passwordHashes),
        isActive: true,
      },
    });
  } catch {
    // Fallback in-memory/file bila app_users belum dimigrasi
  }

  return { success: true, user: toSessionUser(current) };
}

export function updateTeamUserByAdmin({
  targetUserId,
  newUsername,
  newNama,
  newJabatan,
  newPassword,
}: {
  targetUserId: string;
  newUsername?: string;
  newNama?: string;
  newJabatan?: string;
  newPassword?: string;
}): { success: boolean; user?: SessionUser; error?: string } {
  const users = loadUsers();
  const targetIndex = users.findIndex((u) => u.id === targetUserId);
  if (targetIndex === -1) {
    return { success: false, error: "Pengguna target tidak ditemukan." };
  }

  const target = users[targetIndex];

  if (newUsername && newUsername.trim()) {
    const cleanUser = newUsername.trim().toLowerCase();
    const existing = users.find(
      (u) => u.id !== targetUserId && u.username.toLowerCase() === cleanUser
    );
    if (existing) {
      return { success: false, error: `Username "${newUsername}" sudah digunakan akun lain.` };
    }
    target.username = cleanUser;
  }

  if (newNama && newNama.trim()) {
    target.nama = newNama.trim();
    target.avatarText = target.nama.slice(0, 2).toUpperCase();
  }

  if (newJabatan && newJabatan.trim()) {
    target.jabatan = newJabatan.trim();
  }

  if (newPassword && newPassword.trim()) {
    const pass = newPassword.trim();
    if (pass.length < 8) {
      return { success: false, error: "Password baru minimal 8 karakter." };
    }
    target.passwordHashes = [hashPassword(pass)];
  }

  users[targetIndex] = target;
  saveUsers(users);
  return { success: true, user: toSessionUser(target) };
}

export async function updateTeamUserByAdminAsync({
  targetUserId,
  newUsername,
  newNama,
  newJabatan,
  newPassword,
}: {
  targetUserId: string;
  newUsername?: string;
  newNama?: string;
  newJabatan?: string;
  newPassword?: string;
}): Promise<{ success: boolean; user?: SessionUser; error?: string }> {
  const users = await loadUsersFromDbOrFallback();
  const targetIndex = users.findIndex((u) => u.id === targetUserId);
  if (targetIndex === -1) {
    return { success: false, error: "Pengguna target tidak ditemukan." };
  }

  const target = { ...users[targetIndex] };

  if (newUsername && newUsername.trim()) {
    const cleanUser = newUsername.trim().toLowerCase();
    const existing = users.find(
      (u) => u.id !== targetUserId && u.username.toLowerCase() === cleanUser
    );
    if (existing) {
      return {
        success: false,
        error: `Username "${newUsername}" sudah digunakan akun lain.`,
      };
    }
    target.username = cleanUser;
  }

  if (newNama && newNama.trim()) {
    target.nama = newNama.trim();
    target.avatarText = target.nama.slice(0, 2).toUpperCase();
  }

  if (newJabatan && newJabatan.trim()) {
    target.jabatan = newJabatan.trim();
  }

  if (newPassword && newPassword.trim()) {
    const pass = newPassword.trim();
    if (pass.length < 8) {
      return { success: false, error: "Password baru minimal 8 karakter." };
    }
    target.passwordHashes = [hashPassword(pass)];
  }

  users[targetIndex] = target;
  saveUsers(users);

  try {
    await prisma.appUser.upsert({
      where: { id: target.id },
      update: {
        username: target.username,
        nama: target.nama,
        jabatan: target.jabatan,
        avatarText: target.avatarText,
        passwordHashesJson: JSON.stringify(target.passwordHashes),
      },
      create: {
        id: target.id,
        username: target.username,
        nama: target.nama,
        role: target.role,
        jabatan: target.jabatan,
        avatarText: target.avatarText,
        warna: target.warna,
        passwordHashesJson: JSON.stringify(target.passwordHashes),
        isActive: true,
      },
    });
  } catch {
    // Fallback in-memory/file bila app_users belum dimigrasi
  }

  return { success: true, user: toSessionUser(target) };
}
