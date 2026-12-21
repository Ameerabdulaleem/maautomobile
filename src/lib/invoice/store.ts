import "server-only";
import { randomBytes } from "node:crypto";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

/*
 * Tiny private JSON store on Vercel Blob (private access only).
 * Every read skips the CDN cache, and every write uses the ETag it read, so two
 * people saving at the same moment can never overwrite each other silently.
 */

const PREFIX = "invoice-admin/";

export function storeConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

type Loaded<T> = { value: T | null; etag: string | null };

export async function readJson<T>(name: string): Promise<Loaded<T>> {
  const result = await get(`${PREFIX}${name}`, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return { value: null, etag: null };
  const text = await new Response(result.stream).text();
  try {
    return { value: JSON.parse(text) as T, etag: result.blob.etag };
  } catch {
    return { value: null, etag: result.blob.etag };
  }
}

async function writeJson(name: string, value: unknown, etag: string | null): Promise<void> {
  await put(`${PREFIX}${name}`, JSON.stringify(value), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    // A new file must not already exist; an existing file must not have changed since we read it.
    allowOverwrite: etag !== null,
    ...(etag ? { ifMatch: etag } : {}),
    cacheControlMaxAge: 60,
  });
}

/**
 * Reads, changes and saves one file, retrying if someone else saved in between.
 * The change function may throw to cancel the save.
 */
export async function updateJson<T>(name: string, change: (current: T | null) => T): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const { value, etag } = await readJson<T>(name);
    const next = change(value);
    try {
      await writeJson(name, next, etag);
      return next;
    } catch (error) {
      const conflict =
        error instanceof BlobPreconditionFailedError ||
        (error instanceof Error && /already exists|precondition/i.test(error.message));
      if (!conflict || attempt === 3) throw error;
    }
  }
  throw new Error("Could not save, please try again.");
}

/** The key that signs login cookies. Made once at random and kept in the private store. */
let cachedSecret: Buffer | null = null;
export async function sessionSecret(): Promise<Buffer> {
  if (cachedSecret) return cachedSecret;
  const existing = await readJson<{ key: string }>("secret.json");
  if (existing.value?.key) {
    cachedSecret = Buffer.from(existing.value.key, "base64url");
    return cachedSecret;
  }
  const saved = await updateJson<{ key: string }>("secret.json", (current) =>
    current?.key ? current : { key: randomBytes(32).toString("base64url") },
  );
  cachedSecret = Buffer.from(saved.key, "base64url");
  return cachedSecret;
}
