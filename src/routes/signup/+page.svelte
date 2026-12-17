<script lang="ts">
  import { authClient } from "../../lib/features/auth/client";
  import {
    renderTurnstile,
    resetTurnstile,
  } from "../../lib/features/auth/turnstile";
  import { onMount } from "svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let name = $state("");
  let email = $state("");
  let password = $state("");
  let message = $state("");
  let busy = $state(false);
  let token = $state("");
  let success = $state(false);
  let widget: HTMLDivElement;
  let widgetId = "";
  onMount(() => {
    void setup();
  });
  async function setup() {
    if (!data.siteKey) {
      message = "Turnstile 공개 키 설정이 필요합니다.";
      return;
    }
    try {
      widgetId = await renderTurnstile(widget, {
        sitekey: data.siteKey,
        size: "normal",
        callback: (v: string) => (token = v),
        "expired-callback": () => (token = ""),
      });
    } catch {
      message = "Turnstile를 불러오지 못했습니다. 페이지를 새로고침해 주세요.";
    }
  }
  async function signup() {
    busy = true;
    message = "";
    success = false;
    try {
      const r = await authClient.signUp.email({
        name,
        email,
        password,
        fetchOptions: { headers: { "x-captcha-response": token } },
      });
      if (r.error) throw new Error(r.error.message);
      success = true;
      message =
        "확인 메일을 보냈습니다. 이메일의 링크를 열어 가입을 완료하세요.";
    } catch (e) {
      message = e instanceof Error ? e.message : "가입에 실패했습니다.";
    } finally {
      // Turnstile 토큰은 한 번만 쓸 수 있다.
      token = "";
      resetTurnstile(widgetId);
      busy = false;
    }
  }
</script>

<svelte:head><title>회원가입 | Nahida Dev</title></svelte:head>
<section class="auth-card" aria-labelledby="signup-heading">
  <header class="auth-heading">
    <p class="eyebrow">ACCOUNT</p>
    <h1 id="signup-heading">계정 만들기</h1>
    <p>Nahida Dev 계정을 새로 만드세요.</p>
  </header>
  <form
    class="auth-form"
    onsubmit={(e) => {
      e.preventDefault();
      signup();
    }}
  >
    <label>
      이름<input bind:value={name} autocomplete="name" required />
    </label><label>
      이메일<input
        type="email"
        bind:value={email}
        autocomplete="email"
        required
      />
    </label><label>
      비밀번호<input
        type="password"
        bind:value={password}
        minlength="8"
        autocomplete="new-password"
        required
      />
    </label>
    <div class="turnstile" bind:this={widget}></div>
    <button class="auth-submit" disabled={busy || !token}>확인 메일 보내기</button>
  </form>
  {#if message}<p
      class="auth-message"
      data-kind={success ? "success" : "error"}
      role={success ? "status" : "alert"}
    >
      {message}
    </p>{/if}
  <footer class="auth-footer">
    <span>이미 계정이 있으신가요?</span><a href="/login">로그인</a>
  </footer>
</section>
