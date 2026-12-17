import { json } from "@sveltejs/kit";
import { getArchiveData } from "../../../../lib/server/archive/access";
import type { RequestHandler } from "./$types";
export const GET: RequestHandler = async (event) =>
  json(JSON.parse(await getArchiveData(event)), {
    headers: { "Cache-Control": "no-store" },
  });
