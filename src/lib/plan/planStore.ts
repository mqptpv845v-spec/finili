import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  BlobStorageNotConfiguredError,
  isBlobStorageEnabled,
  readJsonBlob,
  writeJsonBlob,
} from "@/lib/plan/blobStorage";
import {
  MAX_STORED_EDITS,
  MediaPlanDocument,
  PlanEditInfo,
  PlanEditSource,
  PlanPatchPayload,
  StoredPlanRecord,
  normalizePlanDocument,
} from "@/types/mediaPlan";
import {
  sanitizeDeliveryNotes,
  sanitizeMediaFormatArray,
} from "@/lib/plan/planValidation";

const ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789";
const VALID_ID_REGEX = /^[a-z0-9]{6,20}$/;

function generateShortId(length = 10): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return out;
}

function generateEditToken(): string {
  return randomBytes(24).toString("base64url");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function verifyToken(token: string, expectedHash: string): boolean {
  if (!token || !expectedHash) return false;
  const candidate = Buffer.from(hashToken(token), "utf8");
  const expected = Buffer.from(expectedHash, "utf8");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

function getLocalFilePath(id: string): string {
  return path.join(process.cwd(), ".data", "plans", `${id}.json`);
}

function getBlobPathname(id: string): string {
  return `plans/${id}.json`;
}

/**
 * Serialises read-modify-write cycles per plan id inside this server process.
 * Without it, two saves arriving at the same time both read version N and the
 * second silently overwrites the first. (Cross-instance races are still possible
 * on Vercel Blob; the version check in updateSharedPlan narrows that window.)
 */
const planWriteQueues = new Map<string, Promise<unknown>>();

function withPlanLock<T>(id: string, task: () => Promise<T>): Promise<T> {
  const previous = planWriteQueues.get(id) ?? Promise.resolve();
  const next = previous.then(task, task);
  // Keep the chain alive even when a task rejects, and clean up when idle.
  const chain = next.then(
    () => undefined,
    () => undefined
  );
  planWriteQueues.set(id, chain);
  void next.finally(() => {
    if (planWriteQueues.get(id) === chain) planWriteQueues.delete(id);
  });
  return next;
}

function normalizeSource(source: unknown): PlanEditSource | undefined {
  return source === "desktop" || source === "mobile" || source === "tablet"
    ? source
    : undefined;
}

function isStoredPlanRecord(value: unknown): value is StoredPlanRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string") return false;
  if (typeof record.editTokenHash !== "string") return false;
  if (
    !record.document ||
    typeof record.document !== "object" ||
    Array.isArray(record.document)
  ) {
    return false;
  }
  return true;
}

async function readRecord(id: string): Promise<StoredPlanRecord | null> {
  if (!VALID_ID_REGEX.test(id)) return null;

  if (isBlobStorageEnabled()) {
    try {
      const record = await readJsonBlob<unknown>(getBlobPathname(id));
      return isStoredPlanRecord(record) ? record : null;
    } catch {
      return null;
    }
  }

  try {
    const raw = await fs.readFile(getLocalFilePath(id), "utf8");
    const record: unknown = JSON.parse(raw);
    return isStoredPlanRecord(record) ? record : null;
  } catch {
    return null;
  }
}

async function writeRecord(id: string, record: StoredPlanRecord): Promise<void> {
  if (!VALID_ID_REGEX.test(id)) {
    throw new Error("Invalid plan identifier");
  }

  if (isBlobStorageEnabled()) {
    await writeJsonBlob(getBlobPathname(id), record);
    return;
  }

  // Serverless deployments have a read-only filesystem, so the local fallback
  // can only ever be a local-development convenience.
  if (process.env.VERCEL) throw new BlobStorageNotConfiguredError();

  const filePath = getLocalFilePath(id);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(record), "utf8");
}

export function getStorageMode(): "vercel-blob" | "local-fs" {
  return isBlobStorageEnabled() ? "vercel-blob" : "local-fs";
}

export async function createSharedPlan(doc: MediaPlanDocument): Promise<{
  id: string;
  editToken: string;
  document: MediaPlanDocument;
  storageMode: "vercel-blob" | "local-fs";
}> {
  const id = generateShortId(10);
  const editToken = generateEditToken();
  const now = new Date().toISOString();

  const normalized = normalizePlanDocument(doc);
  const document: MediaPlanDocument = {
    ...normalized,
    id,
    version: 1,
    schemaVersion: 2,
    createdAt: normalized.createdAt || now,
    updatedAt: now,
  };

  const record: StoredPlanRecord = {
    id,
    editTokenHash: hashToken(editToken),
    document,
    edits: [{ at: now, version: 1 }],
  };

  await writeRecord(id, record);

  return {
    id,
    editToken,
    document,
    storageMode: getStorageMode(),
  };
}

export async function getSharedPlan(id: string): Promise<MediaPlanDocument | null> {
  const record = await readRecord(id);
  if (!record?.document) return null;
  try {
    return normalizePlanDocument(record.document);
  } catch {
    return null;
  }
}

export interface SharedPlanWithHistory {
  plan: MediaPlanDocument;
  edits: PlanEditInfo[];
}

/**
 * Plan plus its recent save history. If a record predates edit tracking we
 * synthesise a single entry from the document itself, so the UI always has
 * something truthful to show.
 */
export async function getSharedPlanWithHistory(
  id: string
): Promise<SharedPlanWithHistory | null> {
  const record = await readRecord(id);
  if (!record?.document) return null;
  let plan: MediaPlanDocument;
  try {
    plan = normalizePlanDocument(record.document);
  } catch {
    return null;
  }
  const edits =
    Array.isArray(record.edits) && record.edits.length > 0
      ? record.edits.slice(-MAX_STORED_EDITS)
      : [
          {
            at: plan.updatedAt || plan.createdAt || new Date(0).toISOString(),
            version: plan.version || 1,
          } satisfies PlanEditInfo,
        ];
  return { plan, edits };
}

export type UpdatePlanResult =
  | { ok: true; document: MediaPlanDocument; latest: MediaPlanDocument }
  | { ok: false; status: 400 | 401 | 403 | 404 | 409; error: string; latest?: MediaPlanDocument };

export async function updateSharedPlan(
  id: string,
  editToken: string,
  patch: PlanPatchPayload
): Promise<UpdatePlanResult> {
  if (!editToken) {
    return { ok: false, status: 401, error: "Missing edit token" };
  }

  return withPlanLock(id, () => updateLocked(id, editToken, patch));
}

async function updateLocked(
  id: string,
  editToken: string,
  patch: PlanPatchPayload
): Promise<UpdatePlanResult> {
  const existing = await readRecord(id);
  if (!existing) {
    return { ok: false, status: 404, error: "Plan not found" };
  }

  if (!verifyToken(editToken, existing.editTokenHash)) {
    return { ok: false, status: 403, error: "Invalid edit token" };
  }

  const latest = normalizePlanDocument(existing.document);
  const expectedVersion =
    typeof patch.expectedVersion === "number" && Number.isFinite(patch.expectedVersion)
      ? patch.expectedVersion
      : null;

  if (expectedVersion !== null && expectedVersion !== latest.version) {
    return {
      ok: false,
      status: 409,
      error: "Someone else saved this plan while you were editing it.",
      latest,
    };
  }

  let nextFormats = Array.isArray(existing.document.formats)
    ? existing.document.formats
    : [];
  if (Array.isArray(patch.formats)) {
    const validated = sanitizeMediaFormatArray(patch.formats, { min: 0 });
    if (!validated.ok) {
      return { ok: false, status: 400, error: validated.error };
    }
    nextFormats = validated.value;
  }

  let nextDeliveryNotes = existing.document.deliveryNotes;
  if (Array.isArray(patch.deliveryNotes)) {
    nextDeliveryNotes = sanitizeDeliveryNotes(patch.deliveryNotes) ?? [];
  }

  const now = new Date().toISOString();
  const nextDoc: MediaPlanDocument = {
    ...existing.document,
    clientName:
      typeof patch.clientName === "string" && patch.clientName.trim()
        ? patch.clientName.trim().slice(0, 120)
        : existing.document.clientName,
    campaignName:
      typeof patch.campaignName === "string" && patch.campaignName.trim()
        ? patch.campaignName.trim().slice(0, 160)
        : existing.document.campaignName,
    sourceFileName:
      typeof patch.sourceFileName === "string"
        ? patch.sourceFileName.slice(0, 260)
        : existing.document.sourceFileName,
    parseReport: patch.parseReport ?? existing.document.parseReport,
    formats: nextFormats,
    deliveryNotes: nextDeliveryNotes,
    version: (latest.version || 1) + 1,
    schemaVersion: 2,
    updatedAt: now,
  };

  const historyEntry: PlanEditInfo = {
    at: now,
    version: nextDoc.version,
    editor: typeof patch.editor === "string" ? patch.editor.trim().slice(0, 60) || undefined : undefined,
    source: normalizeSource(patch.source),
  };

  const existingEdits = Array.isArray(existing.edits) ? existing.edits : [];
  const record: StoredPlanRecord = {
    ...existing,
    document: nextDoc,
    edits: [...existingEdits, historyEntry].slice(-MAX_STORED_EDITS),
  };

  await writeRecord(id, record);

  return { ok: true, document: nextDoc, latest: nextDoc };
}
