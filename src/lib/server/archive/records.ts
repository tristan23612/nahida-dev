import { env } from "cloudflare:workers";
import { error } from "@sveltejs/kit";

export const RECORD_KEYS = [
  "nickname",
  "identifier",
  "content",
  "reason",
  "duration",
  "dateTime",
  "manager",
] as const;
export type ArchiveRecord = Record<(typeof RECORD_KEYS)[number], string>;

const MAX_FIELD_LENGTH: Record<(typeof RECORD_KEYS)[number], number> = {
  nickname: 200,
  identifier: 200,
  content: 2000,
  reason: 500,
  duration: 100,
  dateTime: 100,
  manager: 100,
};

export const MAX_RECORDS_PER_REQUEST = 2000;
export const MAX_BODY_BYTES = 8 * 1024 * 1024;
export const NO_STORE = { headers: { "Cache-Control": "no-store" } };

/** 모바일 appendUntilDuplicate와 같은 규칙: 7개 필드가 모두 같아야 같은 기록이다. */
export function isSameEntry(
  left: Partial<ArchiveRecord> | null | undefined,
  right: Partial<ArchiveRecord> | null | undefined,
) {
  return RECORD_KEYS.every(
    (key) => String(left?.[key] ?? "") === String(right?.[key] ?? ""),
  );
}

export function parseRecord(value: unknown, label: string): ArchiveRecord {
  if (!value || typeof value !== "object" || Array.isArray(value))
    error(400, `${label}는 객체여야 합니다.`);
  const source = value as Record<string, unknown>;
  const record = {} as ArchiveRecord;
  for (const key of RECORD_KEYS) {
    const field = source[key];
    if (typeof field !== "string")
      error(400, `${label}.${key}는 문자열이어야 합니다.`);
    if (field.length > MAX_FIELD_LENGTH[key])
      error(
        400,
        `${label}.${key}가 최대 길이(${MAX_FIELD_LENGTH[key]}자)를 넘었습니다.`,
      );
    record[key] = field;
  }
  return record;
}

export function allowedGalleryIds(): string[] {
  try {
    const list = JSON.parse(env.GALLERIES_JSON || "[]");
    if (Array.isArray(list))
      return list.map((x: { id?: unknown }) => String(x?.id ?? "")).filter(Boolean);
  } catch {}
  error(500, "GALLERIES_JSON 설정을 읽을 수 없습니다.");
}

export function requireGallery(value: unknown): string {
  const galleryId = typeof value === "string" ? value.trim() : "";
  if (!galleryId) error(400, "갤러리 ID가 필요합니다.");
  if (!allowedGalleryIds().includes(galleryId))
    error(400, "허용되지 않은 갤러리입니다.");
  return galleryId;
}

/** 식별코드 검색어 정규화. 모바일과 같이 끝의 "+ IP"를 제거한다. */
export function normalizeIdentifier(value: unknown): string {
  const identifier =
    typeof value === "string"
      ? value.trim().replace(/\s*\+\s*IP\s*$/i, "").trim()
      : "";
  if (!identifier) error(400, "식별코드가 필요합니다.");
  if (identifier.length > MAX_FIELD_LENGTH.identifier)
    error(400, "식별코드가 너무 깁니다.");
  return identifier;
}
