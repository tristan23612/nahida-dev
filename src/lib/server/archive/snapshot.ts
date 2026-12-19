import { error } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { REFRESH_STATUS_KEY, SNAPSHOT_KEY } from "./constants";

/** 스냅샷 JSON 문자열. 아직 없으면 null. */
export function readArchiveSnapshotRaw(): Promise<string | null> {
  return env.KV.get(SNAPSHOT_KEY);
}

export async function readArchiveSnapshot(): Promise<string> {
  const snapshot = await readArchiveSnapshotRaw();
  if (snapshot === null) error(503, "아직 스냅샷이 없습니다.");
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
