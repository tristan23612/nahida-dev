import { redirect } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ locals, url }) => {
  if (!locals.user)
    redirect(303, `/login?returnTo=${encodeURIComponent(url.pathname)}`);
  return { siteKey: env.PUBLIC_TURNSTILE_SITE_KEY || "" };
};
