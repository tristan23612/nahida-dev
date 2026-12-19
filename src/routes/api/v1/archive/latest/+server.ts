import { json } from "@sveltejs/kit";
import { authenticateApiKey } from "../../../../../lib/server/api-keys";
import { NO_STORE, requireGallery } from "../../../../../lib/server/archive/records";
import { getLatestData } from "../../../../../lib/server/archive/repository";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  await authenticateApiKey(event, "archive:read");
  const galleryId = requireGallery(event.url.searchParams.get("gallery"));
  return json(
    { status: "success", latest: await getLatestData(galleryId) },
    NO_STORE,
  );
};
