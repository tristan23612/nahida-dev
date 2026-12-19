import { env } from "cloudflare:workers";

const encoder = new TextEncoder();

export async function hmacHex(message: string) {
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
    encoder.encode(message),
  );
  return [...new Uint8Array(signature)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function sameString(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++)
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

async function readTokenSetting() {
  const setting = await env.DB.prepare(
    "SELECT value FROM app_settings WHERE key='archive_token_hash'",
  ).first<{ value: string }>();
  if (!setting) return null;
  const parts = setting.value.split(":");
  if (parts.length !== 3 || parts[0] !== "hmac-v1") return null;
  const [, salt, hash] = parts;
  return salt && hash ? { salt, hash } : null;
}

export async function validShareToken(token: string) {
  if (!token || !/^[A-Za-z0-9]{1,512}$/.test(token)) return false;
  const setting = await readTokenSetting();
  if (!setting) return false;
  return sameString(await hmacHex(`${setting.salt}:${token}`), setting.hash);
}

/** 공유 토큰을 교체할 때마다 바뀌는 값. 접근 쿠키를 토큰 교체와 함께 무효화하는 데 쓴다. */
export async function shareTokenVersion() {
  return (await readTokenSetting())?.salt ?? null;
}
