// @ts-nocheck
// 브라우저 값(navigator.userAgent)으로 교체해 두면 차단 가능성이 더 낮아진다.
export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

// 모든 요청에 공통인 헤더. Referer, Origin, Content-Type은 호출하는 쪽에서 덧붙인다.
export function browserHeaders(extra = {}) {
  return {
    "User-Agent": BROWSER_USER_AGENT,
    Accept: "text/html,application/xhtml+xml",
    "Accept-Language": "ko-KR,ko;q=0.9",
    ...extra,
  };
}
