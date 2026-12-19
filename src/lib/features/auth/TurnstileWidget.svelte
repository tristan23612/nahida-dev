<script lang="ts">
  import { onMount } from "svelte";
  import { renderTurnstile, resetTurnstile } from "./turnstile";

  let {
    siteKey,
    token = $bindable(""),
    onerror,
    onverified,
  }: {
    siteKey: string | null | undefined;
    token?: string;
    onerror?: (message: string) => void;
    onverified?: (token: string) => void;
  } = $props();

  let container = $state<HTMLDivElement>();
  // 사용자 확인이 필요해 위젯이 실제로 보여야 할 때만 true.
  let challenge = $state(false);
  let widgetId = "";

  /** 토큰은 한 번만 쓸 수 있으므로 요청 뒤에 호출해 새로 발급받는다. */
  export function reset() {
    token = "";
    resetTurnstile(widgetId);
  }

  onMount(() => {
    if (!siteKey) {
      onerror?.("Turnstile 공개 키 설정이 필요합니다.");
      return;
    }
    renderTurnstile(container!, {
      sitekey: siteKey,
      size: "normal",
      appearance: "interaction-only",
      callback: (value: string) => {
        token = value;
        onverified?.(value);
      },
      "expired-callback": () => (token = ""),
      "error-callback": () =>
        onerror?.("보안 확인에 실패했습니다. 페이지를 새로고침해 주세요."),
      "before-interactive-callback": () => (challenge = true),
      "after-interactive-callback": () => (challenge = false),
    })
      .then((id) => (widgetId = id))
      .catch(() =>
        onerror?.("Turnstile를 불러오지 못했습니다. 페이지를 새로고침해 주세요."),
      );
  });
</script>

<!-- 평소에는 레이아웃 밖에 두어 자리를 차지하지 않고, 챌린지가 필요할 때만 펼친다. -->
<div class="turnstile" class:idle={!challenge} bind:this={container}></div>

<style>
  .turnstile {
    display: flex;
    justify-content: center;
  }
  /* app.css의 전역 .turnstile(300x65, min-height 65px)보다 우선해 자리를 뺄다. */
  .turnstile.idle {
    position: absolute;
    width: 0;
    height: 0;
    min-height: 0;
    overflow: hidden;
  }
</style>
