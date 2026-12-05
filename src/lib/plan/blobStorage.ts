import { get, put } from "@vercel/blob";

type PrivateStore = { storeId: string };

/**
 * The private store holds shared plans and the missing-spec log. Vercel sets
 * BLOB_STORE_ID when a private store is connected; PLANS_BLOB_STORE_ID wins if
 * the project needs a custom name. Auth comes from Vercel OIDC.
 */
function privateStore(): PrivateStore | null {
  const storeId = (process.env.PLANS_BLOB_STORE_ID || process.env.BLOB_STORE_ID || "").trim();
  return storeId ? { storeId } : null;
}

export function isBlobStorageEnabled(): boolean {
  return Boolean(privateStore());
}

async function readFrom(store: PrivateStore, pathname: string): Promise<string | null> {
  const res = await get(pathname, { access: "private", storeId: store.storeId, useCache: false });
  if (!res || res.statusCode !== 200 || !res.stream) return null;
  return new Response(res.stream).text();
}

async function writeTo(store: PrivateStore, pathname: string, body: string): Promise<void> {
  await put(pathname, body, {
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
    access: "private",
    storeId: store.storeId,
  });
}

/**
 * Reads a JSON blob from the private store. Returns null when the store is not
 * configured or the blob is missing.
 */
export async function readJsonBlob<T>(
  pathname: string,
  options?: { sanitize?: (value: unknown) => T }
): Promise<T | null> {
  const store = privateStore();
  if (!store) return null;
  const sanitize = options?.sanitize ?? ((value: unknown) => value as T);

  try {
    const raw = await readFrom(store, pathname);
    if (raw === null) return null;
    return sanitize(JSON.parse(raw));
  } catch (err) {
    console.error(`[blob] Read failed for ${pathname}`, err);
    return null;
  }
}

export async function writeJsonBlob(pathname: string, value: unknown): Promise<void> {
  const store = privateStore();
  if (!store) throw new Error("Blob storage is not configured");
  await writeTo(store, pathname, JSON.stringify(value));
}
