import { promises as fs } from "node:fs";
import path from "node:path";
import { CategoryTag, DimensionUnit } from "@/types/mediaPlan";
import { MissingSpecEntry } from "@/lib/plan/specHub/types";
import { isBlobStorageEnabled, readJsonBlob, writeJsonBlob } from "@/lib/plan/blobStorage";

const BLOB_PATHNAME = "spec-hub/missing-specs.json";
const MAX_STORED_ENTRIES = 1000;

function getLocalFilePath(): string {
  return path.join(process.cwd(), ".data", "missing-specs.json");
}

function makeFingerprint(publisher: string, formatName: string, dimensions?: string): string {
  return `${publisher}|${formatName}|${dimensions || ""}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Paths and query strings on spec links can carry share tokens, so only the site is kept. */
function specsSite(url?: string): string | undefined {
  if (!url?.trim()) return undefined;
  try {
    const { protocol, host } = new URL(url.trim());
    return protocol === "http:" || protocol === "https:" ? `${protocol}//${host}` : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Only the fields below are ever stored. Older entries also carried the
 * uploaded file name, which usually names the client and campaign.
 */
function sanitizeEntries(raw: unknown): MissingSpecEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry): entry is MissingSpecEntry =>
      Boolean(entry && typeof entry === "object" && (entry as MissingSpecEntry).fingerprint)
    )
    .map((entry) => ({
      fingerprint: entry.fingerprint,
      publisher: entry.publisher,
      formatName: entry.formatName,
      categoryTag: entry.categoryTag,
      dimensions: entry.dimensions,
      unit: entry.unit,
      specsUrl: specsSite(entry.specsUrl),
      occurrences: entry.occurrences,
      firstSeenAt: entry.firstSeenAt,
      lastSeenAt: entry.lastSeenAt,
    }));
}

async function readExistingEntries(): Promise<MissingSpecEntry[]> {
  if (isBlobStorageEnabled()) {
    try {
      return (await readJsonBlob(BLOB_PATHNAME, { sanitize: sanitizeEntries })) ?? [];
    } catch {
      return [];
    }
  }

  try {
    const raw = await fs.readFile(getLocalFilePath(), "utf8");
    return sanitizeEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}

async function writeEntries(entries: MissingSpecEntry[]): Promise<void> {
  const kept = entries.slice(0, MAX_STORED_ENTRIES);

  if (isBlobStorageEnabled()) {
    await writeJsonBlob(BLOB_PATHNAME, kept);
    return;
  }

  const filePath = getLocalFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(kept, null, 2), "utf8");
}

export interface MissingSpecInput {
  publisher: string;
  formatName: string;
  categoryTag: CategoryTag;
  dimensions?: string;
  unit?: DimensionUnit;
  specsUrl?: string;
}

export async function logMissingSpecs(items: MissingSpecInput[]): Promise<number> {
  if (!Array.isArray(items) || items.length === 0) return 0;

  try {
    const existing = await readExistingEntries();
    const byKey = new Map<string, MissingSpecEntry>();
    for (const entry of existing) {
      byKey.set(entry.fingerprint, entry);
    }

    const now = new Date().toISOString();
    let loggedCount = 0;

    for (const item of items) {
      const publisher = item.publisher.trim();
      const formatName = item.formatName.trim();
      if (!publisher && !formatName) continue;

      const fingerprint = makeFingerprint(publisher, formatName, item.dimensions);
      const prev = byKey.get(fingerprint);
      const site = specsSite(item.specsUrl);

      if (prev) {
        byKey.set(fingerprint, {
          ...prev,
          occurrences: (prev.occurrences || 1) + 1,
          lastSeenAt: now,
          specsUrl: prev.specsUrl || site,
        });
      } else {
        byKey.set(fingerprint, {
          fingerprint,
          publisher,
          formatName,
          categoryTag: item.categoryTag,
          dimensions: item.dimensions,
          unit: item.unit,
          specsUrl: site,
          occurrences: 1,
          firstSeenAt: now,
          lastSeenAt: now,
        });
      }
      loggedCount++;
    }

    const merged = Array.from(byKey.values()).sort((a, b) =>
      b.lastSeenAt.localeCompare(a.lastSeenAt)
    );
    await writeEntries(merged);
    return loggedCount;
  } catch {
    return 0;
  }
}
