import { del, get, put } from "@vercel/blob";

type PrivateStore = { access: "private"; storeId: string };
type PublicStore = { access: "public"; token: string };
type BlobStore = PrivateStore | PublicStore;

/**
 * The private store holds shared plans and the missing-spec log. Vercel sets
 * BLOB_STORE_ID when a private store is connected; PLANS_BLOB_STORE_ID wins if
 * the project needs a custom name. Auth comes from Vercel OIDC.
 */
function privateStore(): PrivateStore | null {
  const storeId = (process.env.PLANS_BLOB_STORE_ID || process.env.BLOB_STORE_ID || "").trim();
  return storeId ? { access: "private", storeId } : null;
}

/**
 * The original public store. While a private store exists it is only read, so
 * links created before the move keep working until their plan has moved.
 * The token is always passed explicitly: with OIDC and BLOB_STORE_ID present,
 * the SDK would otherwise route these calls to the private store.
 */
function legacyPublicStore(): PublicStore | null {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  return token ? { access: "public", token } : null;
}

export function isBlobStorageEnabled(): boolean {
  return Boolean(privateStore() || legacyPublicStore());
}

let warnedMissingPrivateStore = false;

/**
 * Says out loud that the private store is not connected, since the fallback is
 * otherwise silent: plans keep saving to the public store and stay reachable
 * by URL. Logged once per process to keep the noise down.
 */
function warnMissingPrivateStore(): void {
  if (warnedMissingPrivateStore || privateStore() || !legacyPublicStore()) return;
  warnedMissingPrivateStore = true;
  console.warn(
    "[blob] No private store configured (set PLANS_BLOB_STORE_ID or BLOB_STORE_ID); " +
      "falling back to the public blob store, so plans remain reachable by URL."
  );
}

async function readFrom(store: BlobStore, pathname: string): Promise<string | null> {
  const res =
    store.access === "private"
      ? await get(pathname, { access: "private", storeId: store.storeId, useCache: false })
      : await get(pathname, { access: "public", token: store.token });
  if (!res || res.statusCode !== 200 || !res.stream) return null;
  return new Response(res.stream).text();
}

async function writeTo(store: BlobStore, pathname: string, body: string): Promise<void> {
  const options = {
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  };
  if (store.access === "private") {
    await put(pathname, body, { ...options, access: "private", storeId: store.storeId });
  } else {
    await put(pathname, body, { ...options, access: "public", token: store.token });
  }
}

/**
 * Reads a JSON blob. When a private store is configured, a blob found only in
 * the public store is copied to the private one and then deleted from the
 * public one, so it stops being reachable by URL.
 */
export async function readJsonBlob<T>(
  pathname: string,
  options?: { sanitize?: (value: unknown) => T }
): Promise<T | null> {
  const sanitize = options?.sanitize ?? ((value: unknown) => value as T);
  const target = privateStore();
  const legacy = legacyPublicStore();
  let canMove = false;

  if (target) {
    try {
      const raw = await readFrom(target, pathname);
      canMove = true;
      if (raw !== null) return sanitize(JSON.parse(raw));
    } catch (err) {
      console.error(`[blob] Private read failed for ${pathname}`, err);
    }
  }

  if (!legacy) return null;
  const raw = await readFrom(legacy, pathname);
  if (raw === null) return null;
  const value = sanitize(JSON.parse(raw));

  if (target && canMove) {
    try {
      await writeTo(target, pathname, JSON.stringify(value));
      await del(pathname, { token: legacy.token });
    } catch (err) {
      console.error(`[blob] Could not move ${pathname} to the private store`, err);
    }
  }

  return value;
}

export async function writeJsonBlob(pathname: string, value: unknown): Promise<void> {
  const store = privateStore() ?? legacyPublicStore();
  if (!store) throw new Error("Blob storage is not configured");
  if (store.access === "public") warnMissingPrivateStore();
  await writeTo(store, pathname, JSON.stringify(value));
}
