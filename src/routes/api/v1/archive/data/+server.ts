import { authenticateApiKey } from "../../../../../lib/server/api-keys";
import { requireGallery } from "../../../../../lib/server/archive/records";
import { readArchiveSnapshot } from "../../../../../lib/server/archive/snapshot";
import type { RequestHandler } from "./$types";

const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "private, no-cache",
};

export const GET: RequestHandler = async (event) => {
  await authenticateApiKey(event, "archive:read");
  const galleryParam = event.url.searchParams.get("gallery");
  const galleryId = galleryParam ? requireGallery(galleryParam) : null;
  const raw = await readArchiveSnapshot();

  const updatedAt = /^\{"updatedAt":"([^"]+)"/.exec(raw)?.[1] ?? "";
  const etag = `"${updatedAt}${galleryId ? `:${galleryId}` : ""}"`;
  if (updatedAt && event.request.headers.get("If-None-Match") === etag)
    return new Response(null, { status: 304, headers: { ETag: etag } });

  let body = raw;
  if (galleryId) {
    const snapshot = JSON.parse(raw) as {
      rows: string[][];
      ids: number[];
      [key: string]: unknown;
    };
    const rows: string[][] = [];
    const ids: number[] = [];
    snapshot.rows.forEach((row, i) => {
      if (row[0] === galleryId) {
        rows.push(row);
        ids.push(snapshot.ids[i]);
      }
    });
    body = JSON.stringify({ ...snapshot, rows, ids });
  }
  return new Response(body, {
    headers: updatedAt ? { ...HEADERS, ETag: etag } : HEADERS,
  });
};
