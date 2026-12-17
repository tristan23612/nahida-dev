import { createBlockListClient } from "./crawl/client.js";
import { parseBlockListPage, isSameEntry } from "./crawl/parser.js";
import {
  getLatestData,
  ingestGalleryRecords,
  rebuildSnapshot,
} from "./repository";
import { writeRefreshStatus } from "./status";
import { acquireOperationLock, releaseOperationLock } from "./lock";
import { env } from "cloudflare:workers";

function galleries() {
  const list = JSON.parse(env.GALLERIES_JSON || "[]");
  if (!Array.isArray(list) || !list.length)
    throw new Error("GALLERIES_JSON 수집 설정이 없습니다.");
  return list.map((x: any) => ({
    id: String(x.id),
    path: String(x.path || "mgallery"),
  }));
}
export async function runDailyRefresh(
  trigger = "manual",
  runId = crypto.randomUUID(),
) {
  const started = Date.now(),
    startedAt = new Date(started).toISOString();
  let stage = "initializing";
  let collected = 0;
  const batches: any[] = [];
  const update = async (state: string, message: string, extra: any = {}) =>
    writeRefreshStatus({
      state,
      trigger,
      runId,
      startedAt,
      ...extra,
      stage,
      message,
      logs: [],
    });
  try {
    const client = await createBlockListClient(env);
    const targets = galleries();
    for (const gallery of targets) {
      stage = "crawl";
      const latest = await getLatestData(gallery.id);
      const batch: any[] = [];
      let matched = !latest;
      const limit = latest
        ? Math.max(1, Math.min(100, Number(env.MAX_CRAWL_PAGES) || 20))
        : 1;
      for (let page = 1; page <= limit; page++) {
        await update(
          "running",
          `${gallery.id} ${page}/${limit}페이지 수집 중`,
          {
            galleryId: gallery.id,
            page,
            pageLimit: limit,
            galleries: [
              ...batches.map((b: any) => ({
                galleryId: b.galleryId,
                collected: b.records.length,
              })),
              { galleryId: gallery.id, collected: batch.length },
            ],
          },
        );
        const html = await client.fetchPage(gallery, page);
        const records = parseBlockListPage(html);
        for (const record of records) {
          if (latest && isSameEntry(record, latest)) {
            matched = true;
            break;
          }
          batch.push(record);
        }
        if (matched || records.length === 0) break;
      }
      if (!matched)
        throw new Error(
          `${gallery.id}: 기존 최신 기록을 찾지 못했습니다. 부분 수집 데이터는 저장하지 않았습니다.`,
        );
      batches.push({ galleryId: gallery.id, records: batch });
      collected += batch.length;
    }
    stage = "database";
    await update("running", `신규 기록 ${collected}건을 저장합니다.`);
    const db = await ingestGalleryRecords(batches);
    stage = "snapshot";
    await update("running", "KV 스냅샷을 갱신합니다.", {
      database: {
        status: db.inserted ? "updated" : "skipped",
        inserted: db.inserted,
      },
    });
    const snapshot = await rebuildSnapshot();
    const complete = {
      state: "success",
      trigger,
      runId,
      startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      stage: "complete",
      collected,
      database: {
        status: db.inserted ? "updated" : "skipped",
        inserted: db.inserted,
      },
      snapshot: { status: "updated", rows: snapshot.rows },
      message: `수집 완료: ${db.inserted}건 저장, 스냅샷 ${snapshot.rows}건`,
    };
    await writeRefreshStatus(complete);
    await env.DB.prepare(
      "INSERT INTO admin_job_history(id,job_type,started_at,finished_at,state,summary,actor,run_id) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)",
    )
      .bind(
        runId,
        "archive-refresh",
        startedAt,
        complete.finishedAt,
        "success",
        complete.message,
        trigger === "cron" ? "예약 실행" : "관리자",
        runId,
      )
      .run();
  } catch (e) {
    const message =
      stage === "snapshot"
        ? "데이터베이스는 갱신됐지만 공개 스냅샷을 갱신하지 못했습니다."
        : stage === "database"
          ? "기록 저장에 실패했습니다."
          : "수집 작업에 실패했습니다.";
    const failed = {
      state: "failed",
      trigger,
      runId,
      startedAt,
      finishedAt: new Date().toISOString(),
      durationMs: Date.now() - started,
      stage,
      collected,
      message,
    };
    await writeRefreshStatus(failed);
    await env.DB.prepare(
      "INSERT INTO admin_job_history(id,job_type,started_at,finished_at,state,summary,actor,run_id) VALUES(?1,?2,?3,?4,?5,?6,?7,?8)",
    )
      .bind(
        crypto.randomUUID(),
        "archive-refresh",
        startedAt,
        failed.finishedAt,
        "failed",
        message,
        trigger === "cron" ? "예약 실행" : "관리자",
        runId,
      )
      .run();
    console.error(
      JSON.stringify({
        component: "archive-refresh",
        runId,
        stage,
        error: e instanceof Error ? e.message : String(e),
      }),
    );
  } finally {
    await releaseOperationLock(runId);
    await env.DB.prepare("DELETE FROM admin_job_history WHERE started_at < ?1")
      .bind(new Date(Date.now() - 30 * 86400000).toISOString())
      .run();
    await env.DB.prepare("DELETE FROM request_limits WHERE window_started < ?1")
      .bind(Math.floor(Date.now() / 60000) - 2)
      .run();
  }
}
export async function queueDailyRefresh(trigger = "manual") {
  const runId = crypto.randomUUID();
  const lock = await acquireOperationLock(trigger, runId);
  if (!lock.acquired) return { started: false, active: lock.active };
  const startedAt = new Date().toISOString();
  await writeRefreshStatus({
    state: "queued",
    trigger,
    runId,
    startedAt,
    stage: "queued",
    message: "수집 작업을 시작합니다.",
  });
  return { started: true, runId };
}
