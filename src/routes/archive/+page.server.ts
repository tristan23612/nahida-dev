import { env } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import { issueAccessCookie } from "../../lib/server/archive/access-cookie";
import {
  archiveAccess,
  consumeIpLimit,
} from "../../lib/server/archive/access";
import { validShareToken } from "../../lib/server/archive/share-token";
import {
  readArchiveRefreshStatus,
  readArchiveSnapshotRaw,
} from "../../lib/server/archive/snapshot";
import { verifyTurnstile } from "../../lib/server/turnstile";
import type { Actions, PageServerLoad } from "./$types";

const TOKEN_PATTERN = /^[A-Za-z0-9]{1,512}$/;

export const load: PageServerLoad = async (event) => {
  event.setHeaders({ "Cache-Control": "private, no-store" });
  if (!(await consumeIpLimit(event, "archive", 60)))
    error(429, "요청이 많습니다. 잠시 후 다시 시도하세요.");
  if ((await archiveAccess(event)) === "granted") {
    return {
      state: "granted" as const,
      // 파싱·재직렬화 없이 KV의 JSON 문자열을 그대로 내려보낸다.
      snapshotJson: await readArchiveSnapshotRaw(),
      status: (await readArchiveRefreshStatus()) as Record<string, any> | null,
    };
  }
  const token = event.url.searchParams.get("token") ?? "";
  return {
    state: "locked" as const,
    token: TOKEN_PATTERN.test(token) ? token : "",
    siteKey: env.PUBLIC_TURNSTILE_SITE_KEY || "",
    loggedIn: !!event.locals.user,
  };
};

export const actions: Actions = {
  unlock: async (event) => {
    if (!(await consumeIpLimit(event, "archive-unlock", 10)))
      return fail(429, {
        code: "limit",
        token: "",
        message: "시도가 너무 많습니다. 잠시 후 다시 시도하세요.",
      });
    const form = await event.request.formData();
    const token = String(form.get("token") || "").trim();
    const captcha = String(form.get("cf-turnstile-response") || "");
    if (!TOKEN_PATTERN.test(token))
      return fail(400, {
        code: "token",
        token: "",
        message: "토큰은 영문자와 숫자만 입력할 수 있습니다.",
      });
    // 토큰 검사 전에 Turnstile을 먼저 확인해, 토큰 대입이 보안 확인 없이 진행되지 않게 한다.
    const ip = event.request.headers.get("cf-connecting-ip") || "";
    if (!(await verifyTurnstile(captcha, ip)))
      return fail(400, {
        code: "captcha",
        token,
        message: "보안 확인에 실패했습니다. 다시 시도하세요.",
      });
    let valid = false;
    try {
      valid = await validShareToken(token);
    } catch {
      return fail(503, {
        code: "unavailable",
        token,
        message: "아카이브 접근 설정을 사용할 수 없습니다.",
      });
    }
    if (!valid)
      return fail(403, {
        code: "token",
        token,
        message: "열람 토큰이 올바르지 않거나 변경되었습니다. 최신 토큰을 확인하세요.",
      });
    await issueAccessCookie(event);
    redirect(303, "/archive");
  },
};
