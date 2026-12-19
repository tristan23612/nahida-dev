// @ts-nocheck
import { createAuthenticatedSession } from "./session.js";
import { hasBlockListRows } from "./parser.js";
import { browserHeaders } from "./headers.js";

const BASE = "https://gall.dcinside.com";

export async function createBlockListClient(env) {
  const session = await createAuthenticatedSession(env);
  return {
    async fetchPage(gallery, page) {
      const path = String(gallery.path || "mgallery").replace(/^\/+|\/+$/g, "");
      const id = encodeURIComponent(String(gallery.id));
      const url = `${BASE}/${path}/management/block?id=${id}&p=${page}`;
      // 1페이지는 갤러리 메인에서 들어온 것처럼, 이후는 이전 페이지에서 넘어온 것처럼 보낸다.
      const referer =
        page <= 1
          ? `${BASE}/${path}/board/lists?id=${id}`
          : `${BASE}/${path}/management/block?id=${id}&p=${page - 1}`;
      const response = await session.fetch(url, {
        headers: browserHeaders({
          Referer: referer,
          "Sec-Fetch-Site": "same-origin",
        }),
      });
      if (!response.ok) {
        let detail = "";
        if (response.status === 403) {
          // 진단용: 쿠키 이름(값 제외), 주요 헤더, 차단 페이지의 제목·코드·본문만 남긴다.
          const names = [...session.cookies.values()]
            .map((cookie) => cookie.name)
            .join(",");
          const body = await response.text();
          const stripped = body.replace(/<!--[\s\S]*?-->/g, "");
          const title = stripped.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
          const code = stripped.match(/\b(?:Error\s*)?(10\d{2})\b/i)?.[1];
          const ray = stripped.match(
            /Ray ID:?\s*(?:<[^>]+>\s*)*([0-9a-f]{16})/i,
          )?.[1];
          const text = stripped
            .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
            .replace(/<[^>]+>/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 500);
          const headers = ["server", "cf-ray", "cf-mitigated", "content-type"]
            .map((name) => `${name}=${response.headers.get(name) ?? "-"}`)
            .join(" ");
          detail =
            ` 쿠키:[${names}] 헤더:[${headers}]` +
            ` 제목:${(title || "-").replace(/\s+/g, " ").trim()}` +
            ` 코드:${code || "-"} Ray:${ray || "-"} 본문:${text}`;
        }
        throw new Error(
          `${gallery.id} ${page}페이지 요청 실패 (HTTP ${response.status})${detail}`,
        );
      }
      const html = await response.text();
      if (html.length > 2_000_000)
        throw new Error(
          `${gallery.id} ${page}페이지 응답이 비정상적으로 큽니다.`,
        );
      if (!hasBlockListRows(html)) {
        if (/sign\.dcinside\.com\/login|name=["']user_id["']/i.test(html))
          throw new Error("DCInside 로그인 세션이 유지되지 않았습니다.");
        throw new Error(
          `${gallery.id} ${page}페이지에서 차단 목록을 찾지 못했습니다.`,
        );
      }
      return html;
    },
  };
}
