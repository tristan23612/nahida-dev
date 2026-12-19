import { json } from "@sveltejs/kit";
import { authenticateApiKey } from "../../../../../lib/server/api-keys";
import { COLS } from "../../../../../lib/server/archive/constants";
import {
  NO_STORE,
  normalizeIdentifier,
  requireGallery,
} from "../../../../../lib/server/archive/records";
import { searchIdentifier } from "../../../../../lib/server/archive/repository";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async (event) => {
  await authenticateApiKey(event, "archive:read");
  const galleryId = requireGallery(event.url.searchParams.get("gallery"));
  const identifier = normalizeIdentifier(event.url.searchParams.get("identifier"));
  return json(
    {
      status: "success",
      headers: COLS,
      rows: await searchIdentifier(galleryId, identifier),
    },
    NO_STORE,
  );
};
