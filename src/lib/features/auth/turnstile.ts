/** verifying: 백그라운드 확인 중, challenge: 사용자 확인 필요, verified: 통과, error: 실패 */
export type TurnstileStatus = "verifying" | "challenge" | "verified" | "error";

/** 토큰을 기다리는 동안 비활성 버튼에 넣을 문구. */
export function turnstileWaitLabel(status: TurnstileStatus): string {
  if (status === "challenge") return "아래 확인을 완료해 주세요";
  if (status === "error") return "보안 확인 실패 · 다시 시도";
  return "보안 확인 중…";
}

type TurnstileRenderOptions = {
  sitekey: string;
  size: "normal";
  /** interaction-only: 평소에는 숨겨 두고 사용자 확인이 필요할 때만 표시한다. */
  appearance?: "always" | "execute" | "interaction-only";
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback"?: () => void;
  /** 사용자 확인이 필요해 위젯이 표시되기 직전에 호출된다. */
  "before-interactive-callback"?: () => void;
  /** 사용자 확인이 끝나 위젯이 다시 숨겨질 때 호출된다. */
  "after-interactive-callback"?: () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  reset: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileApiPromise: Promise<TurnstileApi> | undefined;

function loadTurnstileApi(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (turnstileApiPromise) return turnstileApiPromise;

  turnstileApiPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("Turnstile를 불러오지 못했습니다."));
    };
    script.onerror = () => {
      turnstileApiPromise = undefined;
      reject(new Error("Turnstile를 불러오지 못했습니다."));
    };
    document.head.appendChild(script);
  });

  return turnstileApiPromise;
}

export function resetTurnstile(widgetId: string) {
  if (widgetId) window.turnstile?.reset(widgetId);
}

export async function renderTurnstile(
  container: HTMLElement,
  options: TurnstileRenderOptions,
): Promise<string> {
  const turnstile = await loadTurnstileApi();
  return turnstile.render(container, options);
}
