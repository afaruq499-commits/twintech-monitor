export type UserRole = "ADMIN" | "MEMBER";

export interface SystemUser {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  avatarText: string;
  warna: string;
  /** Hash scrypt ("scrypt$salt$hash") — jangan pernah menyimpan password plaintext */
  passwordHashes: string[];
}

export interface SessionUser {
  id: string;
  username: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  avatarText: string;
  warna: string;
}

export const DEFAULT_USERS: SystemUser[] = [
  {
    id: "user-faruq",
    username: "faruq",
    nama: "Faruq",
    role: "ADMIN",
    jabatan: "Admin / Project & Electrical Lead",
    avatarText: "FQ",
    warna: "#F05232",
    passwordHashes: [
      "scrypt$7b6b182bc3af518370d3531c56b697a0$70afe3afcebd2a6f3f6ee3674941662b3eaef500fb06999adff7dd18ce7b9d6241c8da94c2c4ae2f406bf91a18359f21f097ece73704bc27fb71d03e1e231bb5",
      "scrypt$1df617de46d9225db44dc6d262335d92$3722d75469f74b39bd248b62a79e9c9ae73d7054abd532f0c73131f85dbac6e7dba10dbc162f1adec0d10e57bd70e8713debaede9437dc9fe761f1b3f333737a",
      "scrypt$fb2e8894aa8ca06c0ffd9d347ffa23df$ec055fe3e692710f7fede3c775f32fd4c48bc6e9b33509e556d4d536ad7187e3793fcd4387035031c64f892fa088e682ffd1118f7849134996a991c8580ab289",
    ],
  },
  {
    id: "user-apip",
    username: "apip",
    nama: "Apip",
    role: "MEMBER",
    jabatan: "Member / Automation & PLC Engineer",
    avatarText: "AP",
    warna: "#0284c7",
    passwordHashes: [
      "scrypt$39e299b440685789eec5cd428f0f171d$94b0df0361645f444a4f7a7343dac6d211734339077c78581ce419f5bd41ae05d6c54ea445944d9b1fb994104ee3256b955119c0c7b91989e5f14dc556fdda4c",
      "scrypt$866fae324b441cbca267a33e22dab997$897845d83de606a944b6d31195c9cfd6c905559202683e131b064ed04e0243ffb48fc7741e81799b88f230b640bd34e8d78a4bc28b12dc5202dc1b24c202c0f7",
    ],
  },
  {
    id: "user-ijlal",
    username: "ijlal",
    nama: "Ijlal",
    role: "MEMBER",
    jabatan: "Member / Electrical & Wiring Engineer",
    avatarText: "IJ",
    warna: "#059669",
    passwordHashes: [
      "scrypt$24a904f772fa6630dd1b82407149f13a$4181398eb21a77cfa291b42b5aa3543a87e46c890ac752835d849c4d5f3787b3eaf7e23a3f266695e9ba5c06cb5633947439cc122a78a63851dc44e067bd1fe9",
      "scrypt$35541a47376480553e33e239a931e15f$e53aa015a4b5e97d6154b0db3eb6c99b2a493f1ba9c5c283618b2990b3913fab20835ab75725cf5073f1274b9a6742c82822cc7f65238131286d7fd86d07ca47",
    ],
  },
];

export const SYSTEM_USERS = DEFAULT_USERS;

export const SYSTEM_PICS = [
  {
    value: "Faruq",
    label: "Faruq (Admin)",
    role: "ADMIN" as UserRole,
    color: "#F05232",
    description: "Lead Engineer / Penjadwalan & Pengerjaan",
  },
  {
    value: "Apip",
    label: "Apip (Member)",
    role: "MEMBER" as UserRole,
    color: "#0284c7",
    description: "Automation & PLC Engineer",
  },
  {
    value: "Ijlal",
    label: "Ijlal (Member)",
    role: "MEMBER" as UserRole,
    color: "#059669",
    description: "Electrical & Wiring Engineer",
  },
] as const;

export function toSessionUser(user: Pick<SystemUser, "id" | "username" | "nama" | "role" | "jabatan" | "avatarText" | "warna">): SessionUser {
  return {
    id: user.id,
    username: user.username,
    nama: user.nama,
    role: user.role,
    jabatan: user.jabatan,
    avatarText: user.avatarText,
    warna: user.warna,
  };
}

/**
 * Cek apakah sebuah pekerjaan atau cell ditugaskan kepada user tertentu.
 * Contoh: pic "Apip", "Apip Dimas", "Faruq", dll.
 */
export function isTaskAssignedToUser(
  taskPic: string | null | undefined,
  userNamaOrUsername: string
): boolean {
  if (!taskPic) return false;
  const target = userNamaOrUsername.trim().toLowerCase();
  const haystack = taskPic.trim().toLowerCase();

  if (haystack === target) return true;
  // Periksa word boundary (contoh: "Apip Dimas" mencocokkan "Apip")
  const words = haystack.split(/[\s,+/&|_-]+/);
  return words.some((w) => w === target);
}
