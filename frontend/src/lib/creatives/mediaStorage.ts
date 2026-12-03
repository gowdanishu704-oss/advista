import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { StoredCreativeMetadata } from "./types";

// Local development storage directory outside frontend/src.
// NOTE: Intended for local development only; replace with S3/GCS/R2 in production.
const MEDIA_ROOT = path.join(process.cwd(), ".advista-media");
const CREATIVES_DIR = path.join(MEDIA_ROOT, "creatives");
const METADATA_FILE = path.join(MEDIA_ROOT, "creatives-metadata.json");

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function ensureStorageDirs() {
  if (!fs.existsSync(CREATIVES_DIR)) {
    fs.mkdirSync(CREATIVES_DIR, { recursive: true });
  }
}

function readMetadataStore(): Record<string, StoredCreativeMetadata> {
  ensureStorageDirs();
  if (!fs.existsSync(METADATA_FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(METADATA_FILE, "utf8")) as Record<
      string,
      StoredCreativeMetadata
    >;
  } catch {
    return {};
  }
}

function writeMetadataStore(store: Record<string, StoredCreativeMetadata>) {
  ensureStorageDirs();
  fs.writeFileSync(METADATA_FILE, JSON.stringify(store, null, 2), "utf8");
}

export function validateImageBuffer(buffer: Buffer, mimeType: string): void {
  if (!ALLOWED_MIME_TYPES[mimeType]) {
    throw new Error(`Unsupported image MIME type: ${mimeType}. Allowed: PNG, JPEG, WebP.`);
  }
  if (buffer.length === 0) {
    throw new Error("Image file is empty.");
  }
  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error(`Image exceeds maximum size of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.`);
  }
}

export function saveCreativeFile(params: {
  buffer: Buffer;
  mimeType: string;
  meta: Omit<StoredCreativeMetadata, "id" | "filePath" | "mimeType" | "sizeBytes" | "createdAt">;
}): StoredCreativeMetadata {
  validateImageBuffer(params.buffer, params.mimeType);
  ensureStorageDirs();

  const ext = ALLOWED_MIME_TYPES[params.mimeType];
  const id = `crt_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
  const safeFilename = `${id}.${ext}`;
  const filePath = path.join(CREATIVES_DIR, safeFilename);

  fs.writeFileSync(filePath, params.buffer);

  const record: StoredCreativeMetadata = {
    id,
    ...params.meta,
    filePath: safeFilename,
    mimeType: params.mimeType,
    sizeBytes: params.buffer.length,
    createdAt: new Date().toISOString(),
  };

  const store = readMetadataStore();
  store[id] = record;
  writeMetadataStore(store);

  return record;
}

export function getCreativeMetadata(id: string): StoredCreativeMetadata | null {
  if (!id || id.includes("..") || id.includes("/") || id.includes("\\")) {
    return null;
  }
  const store = readMetadataStore();
  return store[id] ?? null;
}

export function readCreativeFileBuffer(record: StoredCreativeMetadata): Buffer | null {
  const safeName = path.basename(record.filePath);
  const fullPath = path.join(CREATIVES_DIR, safeName);
  if (!fs.existsSync(fullPath)) return null;
  return fs.readFileSync(fullPath);
}
