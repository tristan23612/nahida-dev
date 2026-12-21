<script lang="ts">
  import { authClient } from "../../lib/features/auth/client";
  import TurnstileWidget from "../../lib/features/auth/TurnstileWidget.svelte";
  import {
    turnstileWaitLabel,
    type TurnstileStatus,
  } from "../../lib/features/auth/turnstile";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let name = $state("");
  let email = $state("");
  let password = $state("");
  let message = $state("");
  let busy = $state(false);
  let token = $state("");
  let success = $state(false);
  let captchaStatus = $state<TurnstileStatus>("verifying");
  let turnstile: TurnstileWidget;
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
      turnstile?.reset();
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
      {token ? "확인 메일 보내기" : turnstileWaitLabel(captchaStatus)}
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
    <span>이미 계정이 있으신가요?</span><a href="/login">로그인</a>
  </footer>
</section>
