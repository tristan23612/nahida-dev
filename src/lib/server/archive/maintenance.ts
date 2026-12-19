import { env } from "cloudflare:workers";

/** 작업 내역 30일 보관, 만료된 요청 제한 버킷 삭제. 실패해도 요청 처리에는 영향을 주지 않는다. */
export async function purgeExpiredRows() {
  try {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM admin_job_history WHERE started_at < ?1").bind(
        new Date(Date.now() - 30 * 86400000).toISOString(),
      ),
      env.DB.prepare("DELETE FROM request_limits WHERE window_started < ?1").bind(
        Math.floor(Date.now() / 60000) - 2,
      ),
    ]);
  } catch (e) {
    console.error(
      JSON.stringify({
        component: "archive-maintenance",
        error: e instanceof Error ? e.message : String(e),
      }),
    );
  }
}
