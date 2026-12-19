import { authenticateApiKey } from "../../../../../lib/server/api-keys";
import { ingestApiRecords } from "../../../../../lib/server/archive/ingest";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async (event) => {
  const key = await authenticateApiKey(event, "archive:write");
  return ingestApiRecords(event, key);
};
