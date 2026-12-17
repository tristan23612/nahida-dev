import { env } from "cloudflare:workers";
import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
export const load: PageServerLoad = async ({ locals }) => {
  const u = locals.user as { role?: string } | undefined;
  if (!u) redirect(303, "/login?returnTo=%2Fadmin");
  if (u.role !== "admin") error(403, "관리자 권한이 필요합니다.");
  const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
  const history = await env.DB.prepare(
    "SELECT id,job_type,started_at,finished_at,state,summary,actor FROM admin_job_history WHERE started_at>=?1 ORDER BY started_at DESC LIMIT 100",
  )
    .bind(cutoff)
    .all();
  let refresh = null;
  try {
    const raw = await env.KV.get("refresh-status");
    refresh = raw ? JSON.parse(raw) : null;
  } catch {}
  return { history: history.results, refresh };
};
