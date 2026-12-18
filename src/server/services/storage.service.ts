import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Private photo storage.
 * - Supabase Storage (private bucket) when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set.
 * - Otherwise, in development only: a local folder `.data/uploads` (git-ignored, NOT under public/).
 * Photos are never publicly listed; they are served later through authorised server code only.
 */

const LOCAL_ROOT = path.join(process.cwd(), ".data", "uploads");

let supabase: SupabaseClient | null | undefined;

function getSupabase(): SupabaseClient | null {
  if (supabase !== undefined) return supabase;
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, NODE_ENV, STORAGE_DRIVER } = env();
  if (STORAGE_DRIVER === "local") {
    supabase = null;
    return supabase;
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    if (NODE_ENV === "production" || STORAGE_DRIVER === "supabase") {
      throw new Error("Supabase Storage is not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)");
    }
    supabase = null;
    return supabase;
  }
  supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabase;
}

/** Server-generated object key — never derived from user input. */
function newPhotoKey(): string {
  const now = new Date();
  return `registrations/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.webp`;
}

function localPath(key: string): string {
  const full = path.resolve(LOCAL_ROOT, key);
  if (!full.startsWith(LOCAL_ROOT + path.sep)) throw new Error("Invalid storage key");
  return full;
}

/** Store a processed WebP photo. Returns the object key saved in `registrations.photoPath`. */
export async function savePhoto(data: Buffer): Promise<string> {
  const key = newPhotoKey();
  const client = getSupabase();
  if (client) {
    const { error } = await client.storage
      .from(env().SUPABASE_PHOTO_BUCKET)
      .upload(key, data, { contentType: "image/webp", upsert: false, cacheControl: "3600" });
    if (error) throw new Error(`Photo upload failed: ${error.message}`);
    return key;
  }
  const file = localPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data, { flag: "wx" });
  return key;
}

/** Best-effort delete (used to clean up when the registration could not be saved). */
export async function deletePhoto(key: string): Promise<void> {
  const client = getSupabase();
  if (client) {
    await client.storage.from(env().SUPABASE_PHOTO_BUCKET).remove([key]);
    return;
  }
  await rm(localPath(key), { force: true });
}

/** Read a stored photo (for the photo card / admin view in later phases). */
export async function readPhoto(key: string): Promise<Buffer | null> {
  const client = getSupabase();
  if (client) {
    const { data, error } = await client.storage.from(env().SUPABASE_PHOTO_BUCKET).download(key);
    if (error || !data) return null;
    return Buffer.from(await data.arrayBuffer());
  }
  try {
    return await readFile(localPath(key));
  } catch {
    return null;
  }
}
