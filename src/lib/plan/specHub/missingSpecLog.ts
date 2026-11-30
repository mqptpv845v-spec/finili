import { promises as fs } from "node:fs";
import path from "node:path";
import { get, put } from "@vercel/blob";
import { CategoryTag, DimensionUnit } from "@/types/mediaPlan";
import { MissingSpecEntry } from "@/lib/plan/specHub/types";

const BLOB_PATHNAME = "spec-hub/missing-specs.json";
const MAX_STORED_ENTRIES = 1000;

function isBlobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function getLocalFilePath(): string {
  return path.join(process.cwd(), ".data", "missing-specs.json");
}

function makeFingerprint(publisher: string, formatName: string, dimensions?: string): string {
  return `${publisher}|${formatName}|${dimensions || ""}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

async function readExistingEntries(): Promise<MissingSpecEntry[]> {
  if (isBlobEnabled()) {
    try {
      const res = await get(BLOB_PATHNAME, { access: "public" });
      if (!res || res.statusCode !== 200 || !res.stream) return [];
      const raw = await new Response(res.stream).text();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as MissingSpecEntry[]) : [];
    } catch {
      return [];
    }
  }

  try {
    const raw = await fs.readFile(getLocalFilePath(), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MissingSpecEntry[]) : [];
  } catch {
    return [];
  }
}

async function writeEntries(entries: MissingSpecEntry[]): Promise<void> {
  const serialized = JSON.stringify(entries.slice(0, MAX_STORED_ENTRIES), null, 2);

  if (isBlobEnabled()) {
    await put(BLOB_PATHNAME, serialized, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    return;
  }

  const filePath = getLocalFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, serialized, "utf8");
}

export interface MissingSpecInput {
  publisher: string;
  formatName: string;
  categoryTag: CategoryTag;
  dimensions?: string;
  unit?: DimensionUnit;
  specsUrl?: string;
  sampleFileName?: string;
}

export async function logMissingSpecs(items: MissingSpecInput[]): Promise<number> {
  if (!Array.isArray(items) || items.length === 0) return 0;

  try {
    const existing = await readExistingEntries();
    const byKey = new Map<string, MissingSpecEntry>();
    for (const entry of existing) {
      if (entry?.fingerprint) {
        byKey.set(entry.fingerprint, entry);
      }
    }

    const now = new Date().toISOString();
    let loggedCount = 0;

    for (const item of items) {
      const publisher = item.publisher.trim();
      const formatName = item.formatName.trim();
      if (!publisher && !formatName) continue;

      const fingerprint = makeFingerprint(publisher, formatName, item.dimensions);
      const prev = byKey.get(fingerprint);

      if (prev) {
        byKey.set(fingerprint, {
          ...prev,
          occurrences: (prev.occurrences || 1) + 1,
          lastSeenAt: now,
          specsUrl: prev.specsUrl || item.specsUrl,
          sampleFileName: item.sampleFileName || prev.sampleFileName,
        });
      } else {
        byKey.set(fingerprint, {
          fingerprint,
          publisher,
          formatName,
          categoryTag: item.categoryTag,
          dimensions: item.dimensions,
          unit: item.unit,
          specsUrl: item.specsUrl,
          sampleFileName: item.sampleFileName,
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
