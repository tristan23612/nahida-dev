import { env } from "cloudflare:workers";
import type { RequestEvent } from "@sveltejs/kit";
import { hasValidAccessCookie } from "./access-cookie";

/** IP별 분당 요청 제한. 한도를 넘으면 false. */
export async function consumeIpLimit(
  event: RequestEvent,
  name: string,
  limit: number,
) {
  const ip = event.request.headers.get("cf-connecting-ip") || "unknown";
  const minute = Math.floor(Date.now() / 60000);
  const bucket = await env.DB.prepare(
    `INSERT INTO request_limits(bucket,window_started,attempts) VALUES(?1,?2,1)
    ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window_started=?2 THEN attempts+1 ELSE 1 END,window_started=?2 RETURNING attempts`,
  )
    .bind(`${name}:${ip}`, minute)
    .first<{ attempts: number }>();
  return (bucket?.attempts ?? limit + 1) <= limit;
}

/** 웹 아카이브 열람 권한: 관리자·승인 계정의 세션, 또는 Turnstile을 통과해 발급된 접근 쿠키. */
export async function archiveAccess(
  event: RequestEvent,
): Promise<"granted" | "locked"> {
  const user = event.locals.user as
    { role?: string; archiveApproved?: boolean } | undefined;
  if (user?.role === "admin" || user?.archiveApproved === true)
    return "granted";
  return (await hasValidAccessCookie(event)) ? "granted" : "locked";
}
