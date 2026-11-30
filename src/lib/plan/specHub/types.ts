import {
  CategoryTag,
  DimensionUnit,
  SectionCategory,
} from "@/types/mediaPlan";

export interface MediaSpecRecord {
  id: string;
  schemaVersion: 1;
  publisher: string;
  publisherAliases: string[];
  country?: string;
  formatName: string;
  formatAliases: string[];
  categoryTag: CategoryTag;
  sectionCategory: SectionCategory;
  width: number;
  height: number;
  unit: DimensionUnit;
  bleedMm: number;
  safeMarginMm: number;
  safeZone: string;
  fileType: string;
  colorProfile: string;
  minDpi?: number;
  maxFileSizeMb?: number;
  durationSec?: number[];
  specsLabel: string;
  specsUrl: string;
  verifiedAt: string;
  source?: "curated" | "agent-discovered";
  notes?: string;
}

export interface SpecQueryInput {
  publisher?: string;
  formatName?: string;
  channelHint?: string;
  categoryTag?: CategoryTag;
  width?: number;
  height?: number;
  unit?: DimensionUnit;
  limit?: number;
}

export interface SpecCandidate {
  spec: MediaSpecRecord;
  score: number;
  pubHit: boolean;
  formatHit: boolean;
  distinctiveFormatHit: boolean;
  exactDimHit: boolean;
  reasons: string[];
}

export interface MissingSpecEntry {
  fingerprint: string;
  publisher: string;
  formatName: string;
  categoryTag: CategoryTag;
  dimensions?: string;
  unit?: DimensionUnit;
  /** Site of the spec link only, never the full URL. */
  specsUrl?: string;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface SpecRepository {
  listAll: () => MediaSpecRecord[];
  getById: (id: string) => MediaSpecRecord | undefined;
  findCandidates: (query: SpecQueryInput) => SpecCandidate[];
}
