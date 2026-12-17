<script lang="ts">
  import { onMount } from "svelte";
  import { authClient } from "../../lib/features/auth/client";

  let message = $state("");
  let passkeys = $state<any[]>([]);
  let sessions = $state<any[]>([]);
  let loading = $state(true);
  let confirmDelete = $state(false);
  let deletePhrase = $state("");
  let deleting = $state(false);
  let addingPasskey = $state(false);
  let passkeyName = $state("");
  let hasPassword = $state<boolean | null>(null);
  let currentPassword = $state("");
  let newPassword = $state("");
  let confirmPassword = $state("");
  let revokeOthers = $state(true);
  let changingPassword = $state(false);

  async function load() {
    loading = true;
    try {
      const [passkeyResult, sessionResult, accountResult] = await Promise.all([
        authClient.passkey.listUserPasskeys(),
        authClient.listSessions(),
        authClient.listAccounts(),
      ]);
      if (passkeyResult.data) passkeys = passkeyResult.data;
      if (sessionResult.data) sessions = sessionResult.data;
      if (accountResult.data)
        hasPassword = accountResult.data.some(
          (account) => account.providerId === "credential",
        );
      if (passkeyResult.error || sessionResult.error || accountResult.error)
        message = "계정 정보를 모두 불러오지 못했습니다.";
    } catch {
      message = "계정 정보를 불러오지 못했습니다. 다시 시도해 주세요.";
    } finally {
      loading = false;
    }
  }

  async function changePassword() {
    if (newPassword !== confirmPassword) {
      message = "새 비밀번호가 서로 일치하지 않습니다.";
      return;
    }
    changingPassword = true;
    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: revokeOthers,
      });
      if (result.error) {
        message = result.error.message || "비밀번호를 변경하지 못했습니다.";
        return;
      }
      currentPassword = newPassword = confirmPassword = "";
      await load();
      message = "비밀번호를 변경했습니다.";
    } catch {
      message = "비밀번호를 변경하지 못했습니다.";
    } finally {
      changingPassword = false;
    }
  }

  async function addPasskey() {
    const name = passkeyName.trim();
    if (!name) {
      message = "기기 이름을 입력해 주세요.";
      return;
    }
    addingPasskey = true;
    try {
      const result = await authClient.passkey.addPasskey({ name });
      message = result.error?.message || "패스키를 등록했습니다.";
      if (!result.error) {
        passkeyName = "";
        await load();
      }
    } catch {
      message = "패스키를 등록하지 못했습니다.";
    } finally {
      addingPasskey = false;
    }
  }

  async function removePasskey(id: string) {
    const result = await authClient.passkey.deletePasskey({ id });
    message = result.error?.message || "패스키를 삭제했습니다.";
    if (!result.error) await load();
  }

  async function endSession(token: string) {
    const result = await authClient.revokeSession({ token });
    if (result.error)
      message = result.error.message || "기기에서 로그아웃하지 못했습니다.";
    else {
      message = "선택한 기기에서 로그아웃했습니다.";
      await load();
    }
  }

  async function endAll() {
    const result = await authClient.revokeSessions();
    if (result.error)
      message =
        result.error.message || "모든 기기에서 로그아웃하지 못했습니다.";
    else {
      message = "모든 기기에서 로그아웃했습니다.";
      await load();
    }
  }

  async function logout() {
    await authClient.signOut();
    location.assign("/");
  }

  async function deleteAccount() {
    if (deletePhrase !== "DELETE") {
      message = "확인란에 DELETE를 입력해 주세요.";
      return;
    }
    deleting = true;
    const result = await authClient.deleteUser({});
    deleting = false;
    if (result.error) {
      message =
        result.error.message ||
        "계정을 삭제하지 못했습니다. 보안을 위해 다시 로그인한 뒤 시도해 주세요.";
      return;
    }
    location.assign("/");
  }

  onMount(() => {
    void load();
  });
</script>

<svelte:head><title>계정 설정 | Nahida Dev</title></svelte:head>

<section class="account-page">
  <header class="page-heading">
    <div>
      <p class="eyebrow">ACCOUNT</p>
      <h1>계정 설정</h1>
      <p class="page-description">로그인 방법과 접속 중인 기기를 관리합니다.</p>
    </div>
  </header>

  {#if message}<p class="feedback" role="status">{message}</p>{/if}

  {#if loading}
    <div class="panel loading-panel" role="status">
      <span class="spinner"></span>계정 정보를 불러오는 중…
    </div>
  {:else}
    <div class="content-stack">
      <section class="panel" aria-labelledby="password-heading">
        <div class="panel-heading">
          <div>
            <h2 id="password-heading">비밀번호</h2>
            <p>로그인에 사용하는 비밀번호를 변경합니다.</p>
          </div>
        </div>
        {#if hasPassword}
          <form
            class="password-form"
            onsubmit={(event) => {
              event.preventDefault();
              void changePassword();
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
            <button disabled={changingPassword}>
              {changingPassword ? "변경 중…" : "비밀번호 변경"}
            </button>
          </form>
        {:else if hasPassword === false}
          <p class="empty-state">
            비밀번호가 설정되지 않은 계정입니다. 연결된 로그인 방법을 이용해 주세요.
          </p>
        {:else}
          <p class="empty-state">비밀번호 설정 여부를 확인하지 못했습니다.</p>
        {/if}
      </section>

      <section class="panel" aria-labelledby="passkeys-heading">
        <div class="panel-heading">
          <div>
            <h2 id="passkeys-heading">패스키</h2>
            <p>비밀번호 없이 로그인할 수 있는 기기를 관리합니다.</p>
          </div>
        </div>
        <form
          class="passkey-form"
          onsubmit={(event) => {
            event.preventDefault();
            void addPasskey();
          }}
        >
          <label for="passkey-name">
            새 기기 이름<input
              id="passkey-name"
              bind:value={passkeyName}
              maxlength="80"
              autocomplete="off"
              placeholder="예: 개인 노트북"
            />
          </label>
          <button disabled={addingPasskey || !passkeyName.trim()}>
            {addingPasskey ? "등록 중…" : "패스키 등록"}
          </button>
        </form>
        {#if passkeys.length}
          <div class="panel-list">
            {#each passkeys as key (key.id)}
              <div class="list-row">
                <div class="list-main">
                  <span class="list-title">{key.name || "패스키"}</span><span
                    class="list-meta"
                  >
                    등록된 패스키
                  </span>
                </div>
                <div class="row-actions">
                  <button
                    class="secondary small-button danger-outline"
                    onclick={() => removePasskey(key.id)}
                  >
                    삭제
                  </button>
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <p class="empty-state">
            등록된 패스키가 없습니다. 자주 쓰는 기기에 패스키를 등록해 두면 더
            간편하게 로그인할 수 있어요.
          </p>
        {/if}
      </section>

      <section class="panel" aria-labelledby="sessions-heading">
        <div class="panel-heading">
          <div>
            <h2 id="sessions-heading">로그인 기기</h2>
            <p>현재 계정으로 로그인된 세션입니다.</p>
          </div>
          {#if sessions.length > 1}<button class="secondary" onclick={endAll}>
              모든 기기 로그아웃
            </button>{/if}
        </div>
        {#if sessions.length}
          <div class="panel-list">
            {#each sessions as session (session.token)}
              <div class="list-row">
                <div class="list-main">
                  <span class="list-title">
                    {session.userAgent || "기기 정보 없음"}
                  </span>
                  <span class="list-meta">
                    최근 활동 {new Date(session.updatedAt).toLocaleString(
                      "ko-KR",
                    )}
                  </span>
                </div>
                <div class="row-actions">
                  <button
                    class="secondary small-button"
                    onclick={() => endSession(session.token)}
                  >
                    로그아웃
                  </button>
                </div>
              </div>
            {/each}
          </div>
        {:else}
          <p class="empty-state">표시할 로그인 세션이 없습니다.</p>
        {/if}
      </section>

      <section class="panel danger-panel" aria-labelledby="danger-heading">
        <div class="panel-heading">
          <div>
            <h2 id="danger-heading">계정 삭제</h2>
            <p>계정과 로그인 정보가 즉시 삭제됩니다.</p>
          </div>
          {#if !confirmDelete}<button
              class="danger"
              onclick={() => (confirmDelete = true)}
            >
              계정 삭제
            </button>{/if}
        </div>
        {#if confirmDelete}
          <div class="delete-confirmation">
            <p>
              이 작업은 되돌릴 수 없습니다. 계속하려면 아래에 <strong>
                DELETE
              </strong>를 입력해 주세요.
            </p>
            <form
              onsubmit={(event) => {
                event.preventDefault();
                void deleteAccount();
              }}
            >
              <label for="delete-phrase">확인 문구</label>
              <input
                id="delete-phrase"
                bind:value={deletePhrase}
                autocomplete="off"
                spellcheck="false"
              />
              <div class="row-actions">
                <button
                  type="button"
                  class="secondary"
                  onclick={() => {
                    confirmDelete = false;
                    deletePhrase = "";
                  }}
                >
                  취소
                </button>
                <button
                  class="danger"
                  disabled={deleting || deletePhrase !== "DELETE"}
                >
                  {deleting ? "삭제 중…" : "영구 삭제"}
                </button>
              </div>
            </form>
          </div>
        {/if}
      </section>

      <div class="account-footer">
        <button class="text-button" onclick={logout}>
          이 기기에서 로그아웃
        </button>
      </div>
    </div>
  {/if}
</section>

<style>
  .account-page {
    max-width: 820px;
    margin: 0 auto;
  }
  .account-footer {
    display: flex;
    justify-content: flex-end;
    padding: 4px 2px;
  }
  .account-footer .text-button {
    color: var(--text-muted);
  }
  .loading-panel {
    display: flex;
    min-height: 160px;
    align-items: center;
    justify-content: center;
    gap: 10px;
    color: var(--text-muted);
  }
  .passkey-form {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
    gap: 10px;
    margin-bottom: 12px;
  }
  .passkey-form label {
    display: grid;
    gap: 7px;
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .password-form {
    display: grid;
    max-width: 420px;
    gap: 10px;
  }
  .password-form label {
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .password-form .revoke-option {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 400;
  }
  .revoke-option input {
    min-height: auto;
  }
  .delete-confirmation {
    padding-top: 4px;
    border-top: 1px solid var(--border-muted);
  }
  .delete-confirmation p {
    color: var(--text-muted);
  }
  .delete-confirmation form {
    display: grid;
    max-width: 420px;
    gap: 8px;
  }
  .delete-confirmation label {
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .delete-confirmation .row-actions {
    justify-content: flex-end;
    margin-top: 4px;
  }
  @media (max-width: 720px) {
    .passkey-form {
      grid-template-columns: 1fr;
    }
    .passkey-form button {
      width: 100%;
    }
    .list-row {
      gap: 10px;
    }
    .list-row .row-actions button {
      white-space: nowrap;
    }
  }
</style>
