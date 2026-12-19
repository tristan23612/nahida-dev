import { json } from "@sveltejs/kit";
import { authenticateApiKey } from "../../../../../lib/server/api-keys";
import { NO_STORE } from "../../../../../lib/server/archive/records";
import { readArchiveRefreshStatus } from "../../../../../lib/server/archive/snapshot";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  await authenticateApiKey(event, "archive:read");
  return json(await readArchiveRefreshStatus(), NO_STORE);
};
