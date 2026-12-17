import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "nahida-dev",
    compatibilityDate: "2026-12-13",
    workersDev: false,
    previewUrls: false,
    env: {
      DB: bindings.d1({
        id: "43ca13d2-8364-42de-999d-741a294f1c6d",
        name: "nahida-dev-db",
        dev: { remote: false },
      }),
      KV: bindings.kv({
        id: "52d56f6cd97b41f2ab948079f37b2dd3",
        dev: { remote: false },
      }),
      AUTH_SECRET: bindings.secret(),
      BETTER_AUTH_URL: bindings.text("https://nahida.dev"),
      GITHUB_CLIENT_ID: bindings.text("Ov23liy5nx1XpUgqpp8T"),
      GITHUB_CLIENT_SECRET: bindings.secret(),
      RESEND_API_KEY: bindings.secret(),
      RESEND_FROM: bindings.text("Nahida-dev <noreply@nahida.dev>"),
      TURNSTILE_SECRET_KEY: bindings.secret(),
      PUBLIC_TURNSTILE_SITE_KEY: bindings.text("0x4AAAAAAGt3poqurNkZxz90"),
      DC_USER_ID: bindings.secret(),
      DC_PASSWORD: bindings.secret(),
      GALLERIES_JSON: bindings.text(
        '[{"id":"onshinproject","path":"mgallery"}]',
      ),
      MAX_CRAWL_PAGES: bindings.text("20"),
    },
    observability: { enabled: true },
  },
});
