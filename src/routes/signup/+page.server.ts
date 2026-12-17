import { env } from "cloudflare:workers";
import type { PageServerLoad } from "./$types";
export const load: PageServerLoad = () => ({
  siteKey: env.PUBLIC_TURNSTILE_SITE_KEY || "",
});
