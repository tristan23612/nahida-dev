// @ts-nocheck
// 브라우저 값(navigator.userAgent)으로 교체해 두면 차단 가능성이 더 낮아진다.
// sec-ch-ua의 버전 숫자는 아래 User-Agent의 Chrome 버전과 맞춰야 한다.
export const BROWSER_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const SEC_CH_UA =
  '"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"';

// 모든 요청에 공통인 헤더(브라우저의 페이지 이동 요청 모양).
// Referer, Origin, Content-Type과 Sec-Fetch-Site는 호출하는 쪽에서 덧붙인다.
// Sec-Fetch-Site 기본값 "none"은 주소창에 직접 입력한 요청이다.
export function browserHeaders(extra = {}) {
  return {
    "User-Agent": BROWSER_USER_AGENT,
    Accept:
      "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7",
    "Accept-Language": "ko,en-US;q=0.9,en;q=0.8,ko-KR;q=0.7",
    "Cache-Control": "max-age=0",
    Priority: "u=0, i",
    "Upgrade-Insecure-Requests": "1",
    "sec-ch-ua": SEC_CH_UA,
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": '"Windows"',
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    ...extra,
  };
}
