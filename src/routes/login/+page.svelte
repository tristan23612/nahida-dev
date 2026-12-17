<script lang="ts">
  import { authClient } from "../../lib/features/auth/client";
  import { renderTurnstile } from "../../lib/features/auth/turnstile";
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let email = $state("");
  let password = $state("");
  let message = $state("");
  let busy = $state(false);
  let captchaToken = $state("");
  let widget: HTMLDivElement;
  function safeNext(): string {
    const value = page.url.searchParams.get("returnTo");
    return value && value.startsWith("/") && !value.startsWith("//")
      ? value
      : "/";
  }
  async function loadTurnstile() {
    const sitekey = data.siteKey;
    if (!sitekey) {
      message = "Turnstile 공개 키 설정이 필요합니다.";
      return;
    }
    try {
      await renderTurnstile(widget, {
        sitekey,
        size: "normal",
        callback: (token: string) => (captchaToken = token),
        "expired-callback": () => (captchaToken = ""),
      });
    } catch {
      message = "Turnstile를 불러오지 못했습니다. 페이지를 새로고침해 주세요.";
    }
  }
  onMount(loadTurnstile);
  async function login() {
    busy = true;
    message = "";
    try {
      const r = await authClient.signIn.email({
        email,
        password,
        fetchOptions: { headers: { "x-captcha-response": captchaToken } },
      });
      if (r.error) throw new Error(r.error.message);
      window.location.assign(safeNext());
    } catch (e) {
      message = e instanceof Error ? e.message : "로그인에 실패했습니다.";
    } finally {
      busy = false;
    }
  }
  async function github() {
    await authClient.signIn.social({
      provider: "github",
      callbackURL: safeNext(),
      fetchOptions: { headers: { "x-captcha-response": captchaToken } },
    });
  }
  async function passkeyLogin() {
    const r = await authClient.signIn.passkey({
      fetchOptions: { headers: { "x-captcha-response": captchaToken } },
    });
    if (r.error) message = r.error.message || "패스키 로그인에 실패했습니다.";
    else window.location.assign(safeNext());
  }
</script>

<svelte:head><title>로그인 | Nahida Dev</title></svelte:head>
<section class="auth-card login-card" aria-labelledby="login-heading">
  <header class="login-heading">
    <p class="eyebrow">ACCOUNT</p>
    <h1 id="login-heading">로그인</h1>
    <p>Nahida Dev 계정으로 계속하세요.</p>
  </header>

  <form
    class="login-form"
    onsubmit={(event) => {
      event.preventDefault();
      void login();
    }}
  >
    <label for="login-email">
      이메일<input
        id="login-email"
        type="email"
        bind:value={email}
        autocomplete="email"
        inputmode="email"
        required
      />
    </label>
    <label for="login-password">
      비밀번호<input
        id="login-password"
        type="password"
        bind:value={password}
        autocomplete="current-password"
        required
      />
    </label>
    <div class="forgot-row">
      <a href="/forgot-password">비밀번호를 잊으셨나요?</a>
    </div>
    <div class="turnstile" bind:this={widget}></div>
    <button class="email-submit" disabled={busy || !captchaToken}>
      {busy ? "로그인 중…" : "이메일로 로그인"}
    </button>
  </form>

  <div class="auth-divider" aria-hidden="true"><span>또는</span></div>
  <div class="provider-actions" aria-label="다른 로그인 방법">
    <button type="button" class="secondary provider-button" onclick={github}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.08c-3.1.67-3.76-1.32-3.76-1.32-.5-1.29-1.24-1.63-1.24-1.63-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15.99 1.7 2.59 1.21 3.22.92.1-.72.39-1.21.7-1.49-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.15a10.6 10.6 0 0 1 5.55 0c2.12-1.44 3.05-1.15 3.05-1.15.61 1.54.23 2.68.12 2.96.71.78 1.14 1.78 1.14 3 0 4.29-2.62 5.23-5.11 5.51.4.35.75 1.03.75 2.08v3.07c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z"
        />
      </svg>
      GitHub
    </button>
    <button
      type="button"
      class="secondary provider-button"
      onclick={passkeyLogin}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="8" cy="15" r="5" /><path
          d="m11.5 11.5 9-9M17 6l2 2m-5 1 2 2"
        />
      </svg>
      패스키
    </button>
  </div>

  {#if message}<p class="login-message" role="alert">{message}</p>{/if}
  <footer class="login-footer">
    <span>아직 계정이 없으신가요?</span><a href="/signup">계정 만들기</a>
  </footer>
</section>

<style>
  .login-card {
    width: 100%;
    max-width: 460px;
    margin: clamp(24px, 7vh, 72px) auto;
    padding: 32px;
    box-shadow: 0 12px 34px rgb(31 35 40 / 7%);
  }
  :global(html[data-theme="dark"]) .login-card {
    box-shadow: 0 12px 34px rgb(1 4 9 / 28%);
  }
  .login-heading {
    margin-bottom: 24px;
  }
  .login-heading h1 {
    margin: 7px 0 6px;
    font-size: var(--font-size-2xl);
  }
  .login-heading > p:last-child {
    margin: 0;
    color: var(--text-muted);
    font-size: var(--font-size-md);
  }
  .login-form {
    display: grid;
    gap: 13px;
  }
  .login-form label {
    display: grid;
    gap: 7px;
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .login-form input {
    min-height: 42px;
  }
  .forgot-row {
    display: flex;
    justify-content: flex-end;
    margin-top: -5px;
    font-size: var(--font-size-sm);
  }
  .forgot-row a,
  .login-footer a {
    color: var(--accent);
    text-decoration: none;
  }
  .forgot-row a:hover,
  .login-footer a:hover {
    text-decoration: underline;
  }
  .login-form .turnstile {
    height: 65px;
    min-height: 65px;
  }
  .email-submit {
    width: 100%;
    min-height: 42px;
  }
  .auth-divider {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 20px 0 14px;
    color: var(--text-muted);
    font-size: var(--font-size-xs);
  }
  .auth-divider::before,
  .auth-divider::after {
    height: 1px;
    flex: 1;
    background: var(--border-muted);
    content: "";
  }
  .provider-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .provider-button {
    display: inline-flex;
    min-height: 42px;
    align-items: center;
    justify-content: center;
    gap: 9px;
  }
  .provider-button svg {
    width: 17px;
    height: 17px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }
  .login-message {
    margin: 16px 0 0;
    padding: 10px 12px;
    border: 1px solid color-mix(in srgb, var(--danger) 35%, var(--border));
    border-radius: 7px;
    background: color-mix(in srgb, var(--danger) 6%, var(--surface));
    color: var(--danger);
    font-size: var(--font-size-sm);
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
  .login-footer {
    display: flex;
    justify-content: center;
    gap: 7px;
    margin-top: 22px;
    padding-top: 18px;
    border-top: 1px solid var(--border-muted);
    color: var(--text-muted);
    font-size: var(--font-size-sm);
  }
  .login-footer a {
    font-weight: 650;
  }
  @media (max-width: 480px) {
    .login-card {
      margin: 18px auto;
      padding: 22px 18px;
      box-shadow: none;
    }
    :global(html[data-theme="dark"]) .login-card {
      box-shadow: none;
    }
    .login-heading {
      margin-bottom: 20px;
    }
    .login-heading h1 {
      font-size: 1.6875rem;
    }
    .login-form {
      gap: 12px;
    }
    .login-form input,
    .email-submit,
    .provider-button {
      min-height: 46px;
    }
    .login-form .turnstile {
      height: 65px;
      min-height: 65px;
    }
    .provider-actions {
      grid-template-columns: 1fr;
      gap: 8px;
    }
    .auth-divider {
      margin: 14px 0 12px;
    }
    .login-footer {
      margin-top: 18px;
      padding-top: 16px;
    }
  }
  @media (max-width: 380px) {
    .login-card {
      width: calc(100% + 28px);
      margin-right: -14px;
      margin-left: -14px;
      padding-inline: 8px;
    }
  }
</style>
