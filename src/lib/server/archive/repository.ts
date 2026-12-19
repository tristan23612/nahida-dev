import { env } from "cloudflare:workers";
import { COLS, SNAPSHOT_KEY } from "./constants";
const INSERT_SQL =
  "INSERT INTO archive_data(gallery_id,nickname,identifier,content,reason,duration,date_time,manager) SELECT ?1,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),json_extract(value,'$[3]'),json_extract(value,'$[4]'),json_extract(value,'$[5]'),json_extract(value,'$[6]') FROM json_each(?2) ORDER BY key";
export async function getLatestData(galleryId: string) {
  const r = await env.DB.prepare(
    "SELECT nickname,identifier,content,reason,duration,date_time,manager FROM archive_data WHERE gallery_id=?1 ORDER BY id DESC LIMIT 1",
  )
    .bind(galleryId)
    .first<any>();
  return r
    ? {
        nickname: r.nickname,
        identifier: r.identifier,
        content: r.content,
        reason: r.reason,
        duration: r.duration,
        dateTime: r.date_time,
        manager: r.manager,
      }
    : null;
}
export async function ingestGalleryRecords(
  galleries: { galleryId: string; records: any[] }[],
) {
  const jobs = [];
  for (const { galleryId, records } of galleries) {
    const values = records
      .map((r) =>
        [
          r.nickname,
          r.identifier,
          r.content,
          r.reason,
          r.duration,
          r.dateTime,
          r.manager,
        ].map((v) => (v == null ? "" : String(v))),
      )
      .reverse();
    for (let i = 0; i < values.length; i += 200)
      jobs.push(
        env.DB.prepare(INSERT_SQL).bind(
          galleryId,
          JSON.stringify(values.slice(i, i + 200)),
        ),
      );
  }
  let inserted = 0;
  if (jobs.length) {
    const result = await env.DB.batch(jobs);
    inserted = result.reduce((n, r) => n + (r.meta.changes || 0), 0);
  }
  return { inserted };
}
export async function rebuildSnapshot() {
  const { results } = await env.DB.prepare(
    "SELECT id,gallery_id,nickname,identifier,content,reason,duration,date_time,manager FROM archive_data ORDER BY id DESC",
  ).all<any>();
  if (!results.length) {
    await env.KV.delete(SNAPSHOT_KEY);
    return { rows: 0, updatedAt: null };
  }
  const snapshot = {
    updatedAt: new Date().toISOString(),
    columns: COLS,
    rows: results.map((r) => [
      r.gallery_id,
      r.nickname,
      r.identifier,
      r.content,
      r.reason,
      r.duration,
      r.date_time,
      r.manager,
    ]),
    ids: results.map((r) => r.id),
  };
  await env.KV.put(SNAPSHOT_KEY, JSON.stringify(snapshot));
  return { rows: results.length, updatedAt: snapshot.updatedAt };
}
export async function searchIdentifier(
  galleryId: string,
  identifier: string,
  limit = 500,
) {
  // 파서는 IP 병기 식별코드를 "<코드> + IP"로 저장하므로 두 형태를 모두 찾는다.
  const { results } = await env.DB.prepare(
    "SELECT gallery_id,nickname,identifier,content,reason,duration,date_time,manager FROM archive_data WHERE gallery_id=?1 AND identifier IN (?2,?3) ORDER BY id DESC LIMIT ?4",
  )
    .bind(galleryId, identifier, `${identifier} + IP`, limit)
    .all<any>();
  return results.map((r) => {
    const values = [
      r.gallery_id,
      r.nickname,
      r.identifier,
      r.content,
      r.reason,
      r.duration,
      r.date_time,
      r.manager,
    ];
    return Object.fromEntries(COLS.map((name, i) => [name, values[i]]));
  });
}
