import { env } from "cloudflare:workers";
import { error } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import { readArchiveRefreshStatus, readArchiveSnapshot } from "./snapshot";

const encoder = new TextEncoder();
async function validShareToken(token: string) {
  if (!token || !/^[A-Za-z0-9]{1,512}$/.test(token)) return false;
  const setting = await env.DB.prepare(
    "SELECT value FROM app_settings WHERE key='archive_token_hash'",
  ).first<{ value: string }>();
  if (!setting) return false;
  const parts = setting.value.split(":");
  if (parts.length !== 3 || parts[0] !== "hmac-v1") return false;
  const [, salt, expected] = parts;
  if (!salt || !expected || !env.AUTH_SECRET) return false;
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
    encoder.encode(`${salt}:${token}`),
  );
  const actual = [...new Uint8Array(signature)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  if (actual.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < actual.length; i++)
    mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return mismatch === 0;
}
async function withinLimit(event: RequestEvent) {
  const ip = event.request.headers.get("cf-connecting-ip") || "unknown";
  const minute = Math.floor(Date.now() / 60000);
  const bucket = await env.DB.prepare(
    `INSERT INTO request_limits(bucket,window_started,attempts) VALUES(?1,?2,1)
    ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window_started=?2 THEN attempts+1 ELSE 1 END,window_started=?2 RETURNING attempts`,
  )
    .bind(`archive:${ip}`, minute)
    .first<{ attempts: number }>();
  if ((bucket?.attempts ?? 61) > 60)
    error(429, "요청이 많습니다. 잠시 후 다시 시도하세요.");
}
export async function authorizeArchive(event: RequestEvent) {
  const user = event.locals.user as
    { role?: string; archiveApproved?: boolean } | undefined;
  if (user?.role === "admin" || user?.archiveApproved === true) return;
  const token = new URL(event.request.url).searchParams.get("token") || "";
  try {
    if (await validShareToken(token)) return;
  } catch {
    error(503, "아카이브 접근 설정을 사용할 수 없습니다.");
  }
  if (user) error(403, "아카이브 열람 승인이 필요합니다.");
  error(401, "로그인 또는 유효한 열람 토큰이 필요합니다.");
}
export async function getArchiveData(event: RequestEvent) {
  await withinLimit(event);
  await authorizeArchive(event);
  return readArchiveSnapshot();
}
export async function getArchiveStatus(event: RequestEvent) {
  await withinLimit(event);
  await authorizeArchive(event);
  return readArchiveRefreshStatus();
}
