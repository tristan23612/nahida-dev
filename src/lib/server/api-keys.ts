import { env } from "cloudflare:workers";
import { error } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";

export const API_SCOPES = ["archive:read", "archive:write"] as const;
export type ApiScope = (typeof API_SCOPES)[number];
export const API_SCOPE_LABELS: Record<ApiScope, string> = {
  "archive:read": "아카이브 읽기",
  "archive:write": "아카이브 쓰기",
};

export type ApiKeyContext = { id: string; name: string; scopes: ApiScope[] };
export type ApiKeyRow = {
  id: string;
  name: string;
  scopes: ApiScope[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
};

const KEY_PATTERN = /^nhd_([a-f0-9]{16})\.([A-Za-z0-9_-]{43})$/;
const RATE_LIMIT_PER_MINUTE = 120;
const LAST_USED_INTERVAL_MS = 60_000;
const encoder = new TextEncoder();

export function isApiScope(value: string): value is ApiScope {
  return (API_SCOPES as readonly string[]).includes(value);
}

function toHex(bytes: Uint8Array) {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomBytes(length: number) {
  return crypto.getRandomValues(new Uint8Array(length));
}

async function hashSecret(secret: string) {
  if (!env.AUTH_SECRET) throw new Error("AUTH_SECRET이 설정되지 않았습니다.");
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(env.AUTH_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`api-key:${secret}`),
  );
  return toHex(new Uint8Array(signature));
}

function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++)
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function parseScopes(value: string): ApiScope[] {
  return value.split(",").filter(isApiScope);
}

export async function createApiKey(input: {
  name: string;
  scopes: ApiScope[];
  createdBy: string;
  expiresAt: string | null;
}) {
  const id = toHex(randomBytes(8));
  const secret = toBase64Url(randomBytes(32));
  const hash = await hashSecret(secret);
  await env.DB.prepare(
    "INSERT INTO api_keys(id,name,key_hash,scopes,created_by,created_at,expires_at) VALUES(?1,?2,?3,?4,?5,?6,?7)",
  )
    .bind(
      id,
      input.name,
      hash,
      input.scopes.join(","),
      input.createdBy,
      new Date().toISOString(),
      input.expiresAt,
    )
    .run();
  return { id, key: `nhd_${id}.${secret}` };
}

export async function listApiKeys(): Promise<ApiKeyRow[]> {
  const { results } = await env.DB.prepare(
    "SELECT id,name,scopes,created_at,last_used_at,expires_at,revoked_at FROM api_keys ORDER BY created_at DESC LIMIT 200",
  ).all<{
    id: string;
    name: string;
    scopes: string;
    created_at: string;
    last_used_at: string | null;
    expires_at: string | null;
    revoked_at: string | null;
  }>();
  return results.map((r) => ({
    id: r.id,
    name: r.name,
    scopes: parseScopes(r.scopes),
    createdAt: r.created_at,
    lastUsedAt: r.last_used_at,
    expiresAt: r.expires_at,
    revokedAt: r.revoked_at,
  }));
}

export async function revokeApiKey(id: string) {
  const result = await env.DB.prepare(
    "UPDATE api_keys SET revoked_at=?1 WHERE id=?2 AND revoked_at IS NULL",
  )
    .bind(new Date().toISOString(), id)
    .run();
  return result.meta.changes > 0;
}

async function consumeKeyLimit(keyId: string) {
  const minute = Math.floor(Date.now() / 60000);
  const bucket = await env.DB.prepare(
    `INSERT INTO request_limits(bucket,window_started,attempts) VALUES(?1,?2,1)
    ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window_started=?2 THEN attempts+1 ELSE 1 END,window_started=?2 RETURNING attempts`,
  )
    .bind(`apikey:${keyId}`, minute)
    .first<{ attempts: number }>();
  if ((bucket?.attempts ?? RATE_LIMIT_PER_MINUTE + 1) > RATE_LIMIT_PER_MINUTE)
    error(429, "요청이 많습니다. 잠시 후 다시 시도하세요.");
}

/** Authorization: Bearer 헤더의 API 키만 허용한다. 쿼리 문자열은 읽지 않는다. */
export async function authenticateApiKey(
  event: RequestEvent,
  scope: ApiScope,
): Promise<ApiKeyContext> {
  const header = event.request.headers.get("authorization") || "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  const parsed = match ? KEY_PATTERN.exec(match[1]) : null;
  if (!parsed) error(401, "유효한 API 키가 필요합니다.");
  const [, id, secret] = parsed;
  const row = await env.DB.prepare(
    "SELECT id,name,key_hash,scopes,last_used_at,expires_at,revoked_at FROM api_keys WHERE id=?1",
  )
    .bind(id)
    .first<{
      id: string;
      name: string;
      key_hash: string;
      scopes: string;
      last_used_at: string | null;
      expires_at: string | null;
      revoked_at: string | null;
    }>();
  const valid =
    !!row && sameString(await hashSecret(secret), row.key_hash);
  if (!row || !valid) error(401, "유효한 API 키가 필요합니다.");
  if (row.revoked_at) error(401, "폐기된 API 키입니다.");
  if (row.expires_at && Date.parse(row.expires_at) <= Date.now())
    error(401, "만료된 API 키입니다.");
  const scopes = parseScopes(row.scopes);
  if (!scopes.includes(scope)) error(403, `이 API 키에 ${scope} 권한이 없습니다.`);
  await consumeKeyLimit(row.id);
  const lastUsed = row.last_used_at ? Date.parse(row.last_used_at) : 0;
  if (Date.now() - lastUsed > LAST_USED_INTERVAL_MS)
    await env.DB.prepare("UPDATE api_keys SET last_used_at=?1 WHERE id=?2")
      .bind(new Date().toISOString(), row.id)
      .run();
  return { id: row.id, name: row.name, scopes };
}
