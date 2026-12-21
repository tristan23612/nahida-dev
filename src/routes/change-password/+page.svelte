<script lang="ts">
  import { authClient } from "../../lib/features/auth/client";
  import TurnstileWidget from "../../lib/features/auth/TurnstileWidget.svelte";
  import {
    turnstileWaitLabel,
    type TurnstileStatus,
  } from "../../lib/features/auth/turnstile";
  import { onMount } from "svelte";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  let currentPassword = $state("");
  let newPassword = $state("");
  let confirmPassword = $state("");
  let revokeOthers = $state(true);
  let hasPassword = $state<boolean | null>(null);
  let loading = $state(true);
  let busy = $state(false);
  let success = $state(false);
  let message = $state("");
  let token = $state("");
  let captchaStatus = $state<TurnstileStatus>("verifying");
  let turnstile: TurnstileWidget | undefined = $state();

  async function setup() {
    try {
      const accounts = await authClient.listAccounts();
      if (!accounts.data) throw new Error();
      hasPassword = accounts.data.some(
        (account) => account.providerId === "credential",
      );
    } catch {
      message = "계정 정보를 불러오지 못했습니다. 페이지를 새로고침해 주세요.";
      return;
    } finally {
      loading = false;
    }
  }

  async function submit() {
    success = false;
    message = "";
    if (newPassword !== confirmPassword) {
      message = "새 비밀번호가 서로 일치하지 않습니다.";
      return;
    }
    busy = true;
    try {
      const r = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthers,
        fetchOptions: { headers: { "x-captcha-response": token } },
      });
      if (r.error) throw new Error(r.error.message);
      currentPassword = newPassword = confirmPassword = "";
      success = true;
      message = "비밀번호를 변경했습니다.";
    } catch (e) {
      message =
        e instanceof Error && e.message
          ? e.message
          : "비밀번호를 변경하지 못했습니다.";
    } finally {
      // Turnstile 토큰은 한 번만 쓸 수 있으므로 다시 발급받는다.
      turnstile?.reset();
      busy = false;
    }
  }

  onMount(() => {
    void setup();
  });
</script>

<svelte:head><title>비밀번호 변경 | Nahida Dev</title></svelte:head>
<section class="auth-card" aria-labelledby="change-heading">
  <header class="auth-heading">
    <p class="eyebrow">ACCOUNT</p>
    <h1 id="change-heading">비밀번호 변경</h1>
    <p>현재 비밀번호를 확인한 뒤 새 비밀번호를 설정합니다.</p>
  </header>

  {#if loading}
    <p role="status">계정 정보를 불러오는 중…</p>
  {:else if hasPassword}
    <form
      class="auth-form"
      onsubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label>
        현재 비밀번호<input
          type="password"
          bind:value={currentPassword}
          autocomplete="current-password"
          required
        />
      </label>
      <label>
        새 비밀번호<input
          type="password"
          bind:value={newPassword}
          autocomplete="new-password"
          minlength="8"
          required
        />
      </label>
      <label>
        새 비밀번호 확인<input
          type="password"
          bind:value={confirmPassword}
          autocomplete="new-password"
          minlength="8"
          required
        />
      </label>
      <label class="revoke-option">
        <input type="checkbox" bind:checked={revokeOthers} />
        다른 기기에서 로그아웃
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
        {busy
          ? "변경 중…"
          : token
            ? "비밀번호 변경"
            : turnstileWaitLabel(captchaStatus)}
      </button>
    </form>
  {:else if hasPassword === false}
    <p class="empty-state">
      비밀번호가 설정되지 않은 계정입니다. 연결된 로그인 방법을 이용해 주세요.
    </p>
  {/if}

  {#if message}<p
      class="form-message"
      data-kind={success ? "success" : "error"}
      role={success ? "status" : "alert"}
    >
      {message}
    </p>{/if}
  <footer class="auth-footer">
    <a href="/account">계정 설정으로 돌아가기</a>
  </footer>
</section>

<style>
  .auth-form .revoke-option {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 400;
  }
  .auth-form .revoke-option input {
    min-height: auto;
  }
</style>
