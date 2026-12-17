import { getAuth } from "../../../../lib/server/auth/index";
import { env } from "cloudflare:workers";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";

const handle: RequestHandler = async ({ request }) => {
  const url = new URL(request.url);
  const guarded =
    request.method === "POST" &&
    [
      "/sign-up/email",
      "/sign-in/email",
      "/request-password-reset",
      "/sign-in/passkey",
      "/sign-in/social",
    ].some((path) => url.pathname.endsWith(path));
  if (guarded) {
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const minute = Math.floor(Date.now() / 60000);
    const entry = await env.DB.prepare(
      `INSERT INTO request_limits(bucket,window_started,attempts) VALUES(?1,?2,1)
      ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN window_started=?2 THEN attempts+1 ELSE 1 END,window_started=?2 RETURNING attempts`,
    )
      .bind(`auth:${ip}`, minute)
      .first<{ attempts: number }>();
    if ((entry?.attempts ?? 11) > 10)
      return json(
        { message: "요청이 많습니다. 잠시 후 다시 시도하세요." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.floor(60 - (Date.now() % 60000) / 1000)),
          },
        },
      );
  }
  return getAuth().handler(request);
};

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const OPTIONS = handle;
