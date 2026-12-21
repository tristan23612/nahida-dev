<script lang="ts">
  import { authClient } from "../../lib/features/auth/client";
  import TurnstileWidget from "../../lib/features/auth/TurnstileWidget.svelte";
  import {
    turnstileWaitLabel,
    type TurnstileStatus,
  } from "../../lib/features/auth/turnstile";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let email = $state("");
  let message = $state("");
  let busy = $state(false);
  let token = $state("");
  let success = $state(false);
  let captchaStatus = $state<TurnstileStatus>("verifying");
  let turnstile: TurnstileWidget;
  async function submit() {
    busy = true;
    message = "";
    success = false;
    try {
      const r = await authClient.requestPasswordReset({
        email,
        redirectTo: "/reset-password",
        fetchOptions: { headers: { "x-captcha-response": token } },
      });
      if (r.error) throw new Error(r.error.message);
      success = true;
      message = "계정이 존재하면 비밀번호 재설정 메일을 보냈습니다.";
    } catch (e) {
      message = e instanceof Error ? e.message : "요청에 실패했습니다.";
    } finally {
      // Turnstile 토큰은 한 번만 쓸 수 있다.
      turnstile?.reset();
      busy = false;
    }
  }
</script>

<svelte:head><title>비밀번호 재설정 | Nahida Dev</title></svelte:head>
<section class="auth-card" aria-labelledby="forgot-heading">
  <header class="auth-heading">
    <p class="eyebrow">ACCOUNT</p>
    <h1 id="forgot-heading">비밀번호 재설정</h1>
    <p>가입한 이메일로 재설정 링크를 보내 드립니다.</p>
  </header>
  <form
    class="auth-form"
    onsubmit={(e) => {
      e.preventDefault();
      submit();
    }}
  >
    <label>이메일<input type="email" bind:value={email} required /></label>
    <TurnstileWidget
      bind:this={turnstile}
      siteKey={data.siteKey}
      bind:token
      bind:status={captchaStatus}
      onerror={(text) => (message = text)}
    />
    <button
      class="auth-submit"
      class:danger={captchaStatus === "error"}
      type={captchaStatus === "error" ? "button" : "submit"}
      disabled={busy || (!token && captchaStatus !== "error")}
      onclick={captchaStatus === "error" ? () => location.reload() : undefined}
    >
      {token ? "재설정 메일 보내기" : turnstileWaitLabel(captchaStatus)}
    </button>
  </form>
  {#if message}<p
      class="form-message"
      data-kind={success ? "success" : "error"}
      role={success ? "status" : "alert"}
    >
      {message}
    </p>{/if}
  <footer class="auth-footer">
    <a href="/login">로그인으로 돌아가기</a>
  </footer>
</section>
