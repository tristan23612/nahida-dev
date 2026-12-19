import { env } from "cloudflare:workers";
import { error, json } from "@sveltejs/kit";
import type { RequestEvent } from "@sveltejs/kit";
import type { ApiKeyContext } from "../api-keys";
import { acquireOperationLock, releaseOperationLock } from "./lock";
import { purgeExpiredRows } from "./maintenance";
import {
  MAX_BODY_BYTES,
  MAX_RECORDS_PER_REQUEST,
  NO_STORE,
  isSameEntry,
  parseRecord,
  requireGallery,
} from "./records";
import {
  getLatestData,
  ingestGalleryRecords,
  rebuildSnapshot,
} from "./repository";
import { writeRefreshStatus } from "./status";

/**
 * 모바일이 수집한 기록을 저장한다.
 * - latest: 모바일이 기준으로 삼은 서버 최신 기록(최초는 null). 현재 서버 최신과 다르면 409.
 * - records: 최신순. 큰 수집은 오래된 묶음부터 나눠 보낸다.
 */
export async function ingestApiRecords(event: RequestEvent, key: ApiKeyContext) {
  const length = Number(event.request.headers.get("content-length") || 0);
  if (length > MAX_BODY_BYTES) error(413, "요청 본문이 너무 큽니다.");
  let body: any;
  try {
    body = await event.request.json();
  } catch {
    error(400, "JSON 본문이 필요합니다.");
  }
  const galleryId = requireGallery(body?.galleryId);
  const latest = body?.latest == null ? null : parseRecord(body.latest, "latest");
  if (
    !Array.isArray(body?.records) ||
    body.records.length < 1 ||
    body.records.length > MAX_RECORDS_PER_REQUEST
  )
    error(400, `records는 1~${MAX_RECORDS_PER_REQUEST}건이어야 합니다.`);
  const records = body.records.map((r: unknown, i: number) =>
    parseRecord(r, `records[${i}]`),
  );
  const wantSnapshot = event.url.searchParams.get("snapshot") === "true";

  const runId = crypto.randomUUID();
  const started = Date.now();
  const startedAt = new Date(started).toISOString();
  const lock = await acquireOperationLock("api", runId);
  if (!lock.acquired)
    return json(
      {
        status: "error",
        code: "operation_locked",
        message: "다른 데이터 작업이 실행 중입니다. 잠시 후 다시 시도하세요.",
      },
      { status: 409, ...NO_STORE },
    );

  const actor = `API: ${key.name}`;
  const finish = async (
    state: "success" | "failed",
    message: string,
    extra: Record<string, unknown> = {},
  ) => {
    const finishedAt = new Date().toISOString();
    try {
      await writeRefreshStatus({
        state,
        trigger: "api",
        runId,
        startedAt,
        finishedAt,
        durationMs: Date.now() - started,
        stage: "complete",
        galleryId,
        collected: records.length,
        message,
        ...extra,
      });
      await env.DB.prepare(
        "INSERT INTO admin_job_history(id,job_type,started_at,finished_at,state,summary,actor,run_id) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)",
      )
        .bind(runId, "archive-ingest", startedAt, finishedAt, state, message, actor, runId)
        .run();
    } catch (e) {
      console.error(
        JSON.stringify({
          component: "archive-ingest",
          runId,
          stage: "bookkeeping",
          error: e instanceof Error ? e.message : String(e),
        }),
      );
    }
  };

  try {
    const current = await getLatestData(galleryId);
    const matches =
      latest === null
        ? current === null
        : current !== null && isSameEntry(latest, current);
    if (!matches)
      return json(
        {
          status: "error",
          code: "latest_mismatch",
          message:
            "서버의 최신 기록이 요청의 latest와 다릅니다. 최신 기록을 다시 조회한 뒤 시도하세요.",
          latest: current,
        },
        { status: 409, ...NO_STORE },
      );

    let inserted = 0;
    try {
      inserted = (await ingestGalleryRecords([{ galleryId, records }])).inserted;
    } catch (e) {
      await finish("failed", "기록 저장에 실패했습니다.", {
        stage: "database",
      });
      console.error(
        JSON.stringify({
          component: "archive-ingest",
          runId,
          stage: "database",
          error: e instanceof Error ? e.message : String(e),
        }),
      );
      error(500, "기록 저장에 실패했습니다.");
    }

    const database = { status: inserted ? "updated" : "skipped", inserted };
    let snapshot: { status: string; rows?: number; message?: string } = {
      status: "skipped",
    };
    if (wantSnapshot) {
      try {
        const rebuilt = await rebuildSnapshot();
        snapshot = { status: "updated", rows: rebuilt.rows };
      } catch (e) {
        snapshot = {
          status: "failed",
          message: "데이터베이스는 갱신됐지만 스냅샷을 갱신하지 못했습니다.",
        };
        console.error(
          JSON.stringify({
            component: "archive-ingest",
            runId,
            stage: "snapshot",
            error: e instanceof Error ? e.message : String(e),
          }),
        );
      }
    }
    await finish(
      snapshot.status === "failed" ? "failed" : "success",
      snapshot.status === "failed"
        ? snapshot.message!
        : `API 수집: ${galleryId} ${inserted}건 저장` +
            (snapshot.status === "updated" ? `, 스냅샷 ${snapshot.rows}건` : ""),
      { database, snapshot },
    );
    return json({ status: "success", database, snapshot }, NO_STORE);
  } finally {
    await releaseOperationLock(runId);
    await purgeExpiredRows();
  }
}
