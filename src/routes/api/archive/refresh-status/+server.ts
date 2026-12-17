import { json } from "@sveltejs/kit";
import { getArchiveStatus } from "../../../../lib/server/archive/access";
import type { RequestHandler } from "./$types";
export const GET: RequestHandler = async (event) =>
  json(await getArchiveStatus(event), {
    headers: { "Cache-Control": "no-store" },
  });
