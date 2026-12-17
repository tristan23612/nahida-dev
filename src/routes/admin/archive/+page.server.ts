import { env } from "cloudflare:workers";
import { waitUntil } from "cloudflare:workers";
import { error, fail, redirect } from "@sveltejs/kit";
import {
  queueDailyRefresh,
  runDailyRefresh,
} from "../../../lib/server/archive/jobs";
import { rebuildSnapshot } from "../../../lib/server/archive/repository";
import {
  acquireOperationLock,
  releaseOperationLock,
} from "../../../lib/server/archive/lock";
import type { Actions, PageServerLoad } from "./$types";
export const load: PageServerLoad = async ({ locals }) => {
  const user = locals.user as { role?: string } | undefined;
  if (!user) redirect(303, "/login?returnTo=%2Fadmin%2Farchive");
  if (user.role !== "admin") error(403, "관리자 권한이 필요합니다.");
  const setting = await env.DB.prepare(
    "SELECT updated_at FROM app_settings WHERE key='archive_token_hash'",
  ).first<{ updated_at: string }>();
  const users = await env.DB.prepare(
    "SELECT id,name,email,archiveApproved,role FROM user ORDER BY createdAt DESC LIMIT 200",
  ).all();
  return {
    tokenConfigured: !!setting,
    updatedAt: setting?.updated_at || null,
    users: users.results,
  };
};
export const actions: Actions = {
  rebuildSnapshot: async ({ locals }) => {
    const user = locals.user as { id: string; role?: string } | undefined;
    if (user?.role !== "admin") error(403);
    const runId = crypto.randomUUID();
    const lock = await acquireOperationLock("snapshot-rebuild", runId);
    if (!lock.acquired)
      return fail(409, {
        message: "다른 데이터 작업이 실행 중입니다. 잠시 후 다시 시도하세요.",
      });
    try {
      const snapshot = await rebuildSnapshot();
      return {
        success: true,
        message: `현재 D1 기록 ${snapshot.rows.toLocaleString()}건으로 KV 스냅샷을 만들었습니다.`,
      };
    } finally {
      await releaseOperationLock(runId);
    }
  },
  refresh: async ({ locals }) => {
    const user = locals.user as { id: string; role?: string } | undefined;
    if (user?.role !== "admin") error(403);
    const queued = await queueDailyRefresh("manual");
    if (!queued.started)
      return fail(409, { message: "다른 수집 작업이 이미 실행 중입니다." });
    waitUntil(runDailyRefresh("manual", queued.runId));
    return { success: true, message: "수동 수집 작업을 시작했습니다." };
  },
  setToken: async ({ request, locals }) => {
    const user = locals.user as { id: string; role?: string } | undefined;
    if (user?.role !== "admin") error(403);
    const form = await request.formData();
    const token = String(form.get("token") || "");
    if (!/^[A-Za-z0-9]{1,512}$/.test(token))
      return fail(400, {
        message: "토큰은 영문자와 숫자만 입력하세요. (1~512자)",
      });
    const secret = env.AUTH_SECRET;
    if (!secret) error(500, "AUTH_SECRET이 설정되지 않았습니다.");
    const salt = crypto.randomUUID() + crypto.randomUUID();
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`${salt}:${token}`),
    );
    const hash = [...new Uint8Array(signature)]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    await env.DB.prepare(
      "INSERT INTO app_settings(key,value,updated_at) VALUES('archive_token_hash',?1,?2) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at",
    )
      .bind(`hmac-v1:${salt}:${hash}`, new Date().toISOString())
      .run();
    return {
      success: true,
      message: "공유 토큰을 교체했습니다. 이전 토큰은 즉시 무효화됐습니다.",
    };
  },
  approve: async ({ request, locals }) => {
    const user = locals.user as { role?: string } | undefined;
    if (user?.role !== "admin") error(403);
    const form = await request.formData();
    const id = String(form.get("id") || "");
    const approved = form.get("approved") === "true";
    if (!id) return fail(400, { message: "계정 ID가 필요합니다." });
    await env.DB.prepare(
      "UPDATE user SET archiveApproved=?1,updatedAt=?2 WHERE id=?3",
    )
      .bind(approved ? 1 : 0, Date.now(), id)
      .run();
    return { success: true };
  },
};
