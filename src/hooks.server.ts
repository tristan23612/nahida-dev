import { building } from "$app/env";
import { svelteKitHandler } from "better-auth/svelte-kit";
import { getAuth } from "./lib/server/auth/index";
import type { Handle } from "@sveltejs/kit/hooks";
export const handle: Handle = async ({ event, resolve }) => {
  if (building) return resolve(event);
  // 아카이브 데이터는 페이지(HTML)로만 내려간다. __data.json을 직접 열어 받는 경로는 막는다.
  if (event.isDataRequest && event.url.pathname.startsWith("/archive"))
    return new Response("Not found", { status: 404 });
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: event.request.headers });
  if (session) {
    event.locals.user = session.user;
    event.locals.session = session.session;
  }
  return svelteKitHandler({ event, resolve, auth, building });
};
