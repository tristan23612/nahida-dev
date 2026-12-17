import { env } from "cloudflare:workers";
export async function acquireOperationLock(
  trigger: string,
  runId = crypto.randomUUID(),
) {
  const now = Date.now();
  const r = await env.DB.prepare(
    "INSERT INTO worker_operation_lock(id,run_id,trigger,expires_at) VALUES(1,?1,?2,?3) ON CONFLICT(id) DO UPDATE SET run_id=excluded.run_id,trigger=excluded.trigger,expires_at=excluded.expires_at WHERE worker_operation_lock.expires_at<=?4",
  )
    .bind(runId, trigger, now + 30 * 60 * 1000, now)
    .run();
  if (r.meta.changes > 0) return { acquired: true, runId };
  const active = await env.DB.prepare(
    "SELECT run_id AS runId,trigger,expires_at AS expiresAt FROM worker_operation_lock WHERE id=1",
  ).first();
  return { acquired: false, active };
}
export async function releaseOperationLock(runId: string) {
  await env.DB.prepare(
    "DELETE FROM worker_operation_lock WHERE id=1 AND run_id=?1",
  )
    .bind(runId)
    .run();
}
