import type { RequestEvent } from "@sveltejs/kit";
import { hmacHex, sameString, shareTokenVersion } from "./share-token";

export const ACCESS_COOKIE = "archive_access";
const ACCESS_TTL_SECONDS = 12 * 60 * 60;

const sign = (expires: number, version: string) =>
  hmacHex(`archive-access:${expires}:${version}`);

/** Turnstile과 공유 토큰을 통과한 브라우저에 발급하는 서명된 접근 쿠키. */
export async function issueAccessCookie(event: RequestEvent) {
  const version = await shareTokenVersion();
  if (!version) throw new Error("공유 토큰이 설정되지 않았습니다.");
  const expires = Math.floor(Date.now() / 1000) + ACCESS_TTL_SECONDS;
  event.cookies.set(ACCESS_COOKIE, `${expires}.${await sign(expires, version)}`, {
    path: "/archive",
    httpOnly: true,
    secure: event.url.protocol === "https:",
    sameSite: "lax",
    maxAge: ACCESS_TTL_SECONDS,
  });
}

/** 만료 전이고, 발급 이후 공유 토큰이 교체되지 않았을 때만 유효하다. */
export async function hasValidAccessCookie(event: RequestEvent) {
  const raw = event.cookies.get(ACCESS_COOKIE);
  if (!raw) return false;
  const [expiresText, signature] = raw.split(".");
  const expires = Number(expiresText);
  if (!Number.isInteger(expires) || expires <= Date.now() / 1000 || !signature)
    return false;
  const version = await shareTokenVersion();
  if (!version) return false;
  return sameString(await sign(expires, version), signature);
}
