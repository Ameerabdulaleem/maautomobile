import "server-only";
import { createHmac, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { readJson, sessionSecret, updateJson } from "./store";

/*
 * Login for the private invoice area.
 * - Passwords are hashed with scrypt and a random salt. The plain password is never stored or logged.
 * - The login cookie is HttpOnly, Secure, SameSite=Strict and signed with a random key kept in private storage.
 * - Each cookie names a user and their "session version". Removing a user or changing a password
 *   bumps or deletes that, which signs them out everywhere at once.
 * - Five wrong passwords lock that login for 15 minutes.
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const SCRYPT = { N: 2 ** 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const KEY_LEN = 64;

export const COOKIE = process.env.NODE_ENV === "production" ? "__Host-ma-invoice" : "ma-invoice";
const SESSION_HOURS = 12;
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

export type Role = "admin" | "user";

type StoredUser = {
  id: string;
  username: string;
  name: string;
  role: Role;
  salt: string;
  hash: string;
  version: number;
  failed: number;
  lockedUntil: number;
  createdAt: number;
};

type UsersFile = { users: StoredUser[] };

export type SessionUser = { id: string; username: string; name: string; role: Role };

const USERS = "users.json";

export function normaliseUsername(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 80) : "";
}

export function usernameProblem(username: string): string | null {
  if (username.length < 3) return "The username needs at least 3 characters.";
  if (!/^[a-z0-9][a-z0-9._@+-]{2,79}$/.test(username))
    return "Use letters, numbers and . _ @ + - only in the username, with no spaces.";
  return null;
}

export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string") return "Please type a password.";
  if (password.length < PASSWORD_MIN) return `The password needs at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX) return `The password can have at most ${PASSWORD_MAX} characters.`;
  if (/^(.)\1+$/.test(password) || /^(?:0123456789|1234567890|password123|qwertyuiop)/i.test(password))
    return "That password is too easy to guess. Please choose another.";
  return null;
}

async function hashPassword(password: string, salt?: Buffer): Promise<{ salt: string; hash: string }> {
  const s = salt ?? randomBytes(16);
  const key = await scrypt(password.normalize("NFKC"), s, KEY_LEN, SCRYPT);
  return { salt: s.toString("base64url"), hash: key.toString("base64url") };
}

async function passwordMatches(password: string, user: Pick<StoredUser, "salt" | "hash">): Promise<boolean> {
  const { hash } = await hashPassword(password, Buffer.from(user.salt, "base64url"));
  const a = Buffer.from(hash, "base64url");
  const b = Buffer.from(user.hash, "base64url");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Used for unknown usernames so a wrong name takes as long as a wrong password. */
const DUMMY = { salt: "c2FsdHNhbHRzYWx0c2FsdA", hash: "A".repeat(86) };

async function loadUsers(): Promise<StoredUser[]> {
  const { value } = await readJson<UsersFile>(USERS);
  return Array.isArray(value?.users) ? value.users : [];
}

export async function hasAnyAdmin(): Promise<boolean> {
  return (await loadUsers()).some((u) => u.role === "admin");
}

/* ---------- Cookies ---------- */

function sign(payload: string, key: Buffer): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

async function setSessionCookie(user: StoredUser): Promise<void> {
  const exp = Date.now() + SESSION_HOURS * 3600_000;
  const payload = Buffer.from(JSON.stringify({ u: user.id, v: user.version, exp })).toString("base64url");
  const value = `${payload}.${sign(payload, await sessionSecret())}`;
  (await cookies()).set(COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** The signed in user, checked against the store on every request. Null if not signed in. */
export async function currentUser(): Promise<SessionUser | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw || raw.length > 600) return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac) return null;
  const expected = Buffer.from(sign(payload, await sessionSecret()));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  let data: { u?: string; v?: number; exp?: number };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!data.u || typeof data.exp !== "number" || data.exp < Date.now()) return null;
  const user = (await loadUsers()).find((u) => u.id === data.u);
  if (!user || user.version !== data.v) return null;
  return { id: user.id, username: user.username, name: user.name, role: user.role };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect("/invoice/login");
  return user;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/invoice");
  return user;
}

/** Blocks form posts from other sites (on top of SameSite cookies and Next.js' own checks). */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/* ---------- Actions ---------- */

/**
 * First admin. Only possible while nobody has an account, and never on the live
 * production site: it is done on a protected preview that only the Vercel
 * account owner can open.
 */
export function setupAllowedHere(): boolean {
  return process.env.VERCEL_ENV !== "production";
}

/** The only login allowed to claim the first admin account, set privately in Vercel. */
function setupEmail(): string {
  return normaliseUsername(process.env.INVOICE_ADMIN_EMAIL ?? "");
}

export async function createFirstAdmin(username: string, name: string, password: string): Promise<string | null> {
  if (!setupAllowedHere()) return "Setup is switched off on the live site.";
  const allowed = setupEmail();
  if (!allowed) return "Setup is not ready yet. The owner's email has not been set.";
  if (username !== allowed) return "Only the owner's email can set up the first admin login.";
  const problem = usernameProblem(username) ?? passwordProblem(password);
  if (problem) return problem;
  const { salt, hash } = await hashPassword(password);
  let blocked = false;
  const saved = await updateJson<UsersFile>(USERS, (current) => {
    const users = current?.users ?? [];
    if (users.some((u) => u.role === "admin")) {
      blocked = true;
      return { users };
    }
    return {
      users: [
        ...users,
        { id: randomUUID(), username, name, role: "admin", salt, hash, version: 1, failed: 0, lockedUntil: 0, createdAt: Date.now() },
      ],
    };
  });
  if (blocked) return "An admin account already exists. Please sign in instead.";
  const admin = saved.users.find((u) => u.username === username);
  if (admin) await setSessionCookie(admin);
  return null;
}

const GENERIC_LOGIN_ERROR = "That username and password don't match.";

export async function login(username: string, password: string): Promise<string | null> {
  if (!username || typeof password !== "string" || !password || password.length > PASSWORD_MAX)
    return GENERIC_LOGIN_ERROR;
  const user = (await loadUsers()).find((u) => u.username === username);
  if (!user) {
    await passwordMatches(password, DUMMY);
    return GENERIC_LOGIN_ERROR;
  }
  if (user.lockedUntil > Date.now()) {
    return `Too many wrong tries. This login is paused for up to ${LOCK_MINUTES} minutes.`;
  }
  const ok = await passwordMatches(password, user);
  const updated = await updateJson<UsersFile>(USERS, (current) => {
    const users = (current?.users ?? []).map((u) => {
      if (u.id !== user.id) return u;
      if (ok) return { ...u, failed: 0, lockedUntil: 0 };
      const failed = u.failed + 1;
      return failed >= MAX_FAILS
        ? { ...u, failed: 0, lockedUntil: Date.now() + LOCK_MINUTES * 60_000 }
        : { ...u, failed };
    });
    return { users };
  });
  if (!ok) return GENERIC_LOGIN_ERROR;
  const fresh = updated.users.find((u) => u.id === user.id);
  if (!fresh) return GENERIC_LOGIN_ERROR;
  await setSessionCookie(fresh);
  return null;
}

export type PublicUser = { id: string; username: string; name: string; role: Role; createdAt: number };

export async function listUsers(): Promise<PublicUser[]> {
  return (await loadUsers()).map(({ id, username, name, role, createdAt }) => ({ id, username, name, role, createdAt }));
}

export async function addUser(username: string, name: string, password: string, role: Role): Promise<string | null> {
  const problem = usernameProblem(username) ?? passwordProblem(password);
  if (problem) return problem;
  const { salt, hash } = await hashPassword(password);
  let taken = false;
  await updateJson<UsersFile>(USERS, (current) => {
    const users = current?.users ?? [];
    if (users.some((u) => u.username === username)) {
      taken = true;
      return { users };
    }
    if (users.length >= 20) throw new Error("There are already 20 accounts.");
    return {
      users: [
        ...users,
        { id: randomUUID(), username, name, role, salt, hash, version: 1, failed: 0, lockedUntil: 0, createdAt: Date.now() },
      ],
    };
  });
  return taken ? "That username is already in use." : null;
}

/** Sets a new password and signs that user out everywhere. Keeps the current user signed in when it is their own. */
export async function setPassword(userId: string, password: string, keepSignedIn: boolean): Promise<string | null> {
  const problem = passwordProblem(password);
  if (problem) return problem;
  const { salt, hash } = await hashPassword(password);
  let found = false;
  const saved = await updateJson<UsersFile>(USERS, (current) => ({
    users: (current?.users ?? []).map((u) => {
      if (u.id !== userId) return u;
      found = true;
      return { ...u, salt, hash, version: u.version + 1, failed: 0, lockedUntil: 0 };
    }),
  }));
  if (!found) return "That account no longer exists.";
  if (keepSignedIn) {
    const me = saved.users.find((u) => u.id === userId);
    if (me) await setSessionCookie(me);
  }
  return null;
}

export async function checkOwnPassword(userId: string, password: string): Promise<boolean> {
  const user = (await loadUsers()).find((u) => u.id === userId);
  if (!user || typeof password !== "string" || password.length > PASSWORD_MAX) return false;
  return passwordMatches(password, user);
}

export async function removeUser(userId: string, byUserId: string): Promise<string | null> {
  if (userId === byUserId) return "You can't remove your own account.";
  let found = false;
  await updateJson<UsersFile>(USERS, (current) => {
    const users = current?.users ?? [];
    found = users.some((u) => u.id === userId);
    return { users: users.filter((u) => u.id !== userId) };
  });
  return found ? null : "That account no longer exists.";
}
