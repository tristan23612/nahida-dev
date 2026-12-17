import { env } from "cloudflare:workers";
import { STATUS_KEY } from "./constants";
export async function readRefreshStatus() {
  const raw = await env.KV.get(STATUS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
export async function writeRefreshStatus(status: any) {
  const summary = { ...status };
  if (Array.isArray(summary.logs)) summary.logs = summary.logs.slice(-10);
  else delete summary.logs;
  await env.KV.put(
    STATUS_KEY,
    JSON.stringify({ ...summary, updatedAt: new Date().toISOString() }),
  );
}
