<script lang="ts">
  import { authClient } from "../../lib/features/auth/client";
  import { page } from "$app/state";
  let password = $state("");
  let message = $state("");
  let busy = $state(false);
  let success = $state(false);
  async function submit() {
    busy = true;
    message = "";
    const token = page.url.searchParams.get("token") || "";
    const r = await authClient.resetPassword({ newPassword: password, token });
    success = !r.error;
    message = r.error?.message || "비밀번호를 재설정했습니다. 로그인해 주세요.";
    busy = false;
  }
</script>

<svelte:head><title>새 비밀번호 설정 | Nahida Dev</title></svelte:head>
<section class="auth-card" aria-labelledby="reset-heading">
  <header class="auth-heading">
    <p class="eyebrow">ACCOUNT</p>
    <h1 id="reset-heading">새 비밀번호 설정</h1>
    <p>8자 이상의 새 비밀번호를 입력하세요.</p>
  </header>
  <form
    class="auth-form"
    onsubmit={(e) => {
      e.preventDefault();
      submit();
    }}
  >
    <label>
      새 비밀번호<input
        type="password"
        bind:value={password}
        minlength="8"
        autocomplete="new-password"
        required
      />
    </label><button class="auth-submit" disabled={busy}>비밀번호 변경</button>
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
