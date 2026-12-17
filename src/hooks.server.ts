import { building } from "$app/env";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { getAuth } from "./lib/server/auth/index";
import type { Handle } from "@sveltejs/kit/hooks";
export const handle: Handle = async ({ event, resolve }) => {
  if (building) return resolve(event);
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: event.request.headers });
  if (session) {
    event.locals.user = session.user;
    event.locals.session = session.session;
  }
  return svelteKitHandler({ event, resolve, auth, building });
};
