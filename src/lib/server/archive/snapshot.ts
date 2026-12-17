import { error } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { REFRESH_STATUS_KEY, SNAPSHOT_KEY } from "./constants";

export async function readArchiveSnapshot(): Promise<string> {
  const snapshot = await env.KV.get(SNAPSHOT_KEY);
  if (snapshot === null) error(503, "Archive snapshot is not available.");
  return snapshot;
}

export async function readArchiveRefreshStatus(): Promise<unknown> {
  const raw = await env.KV.get(REFRESH_STATUS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
