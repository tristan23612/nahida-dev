<script lang="ts">
  import { page } from "$app/state";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  let token = $state("");
  const tokenUpdated = $derived(
    data.updatedAt ? new Date(data.updatedAt).toLocaleString("ko-KR") : "",
  );
</script>

<svelte:head><title>아카이브 관리 | Nahida Dev</title></svelte:head>

<section class="admin-page archive-admin-page">
  <header class="page-heading">
    <div>
      <p class="eyebrow">ADMIN / ARCHIVE</p>
      <h1>아카이브 관리</h1>
      <p class="page-description">
        공유 토큰, 스냅샷, 수집 작업과 계정별 열람 승인을 관리합니다.
      </p>
    </div>
  </header>

  <nav class="subnav" aria-label="관리자 메뉴">
    <a class:active={page.url.pathname === "/admin"} href="/admin">개요</a>
    <a
      class:active={page.url.pathname.startsWith("/admin/archive")}
      href="/admin/archive"
    >
      아카이브
    </a>
  </nav>

  {#if form?.message}
    <p
      class="feedback"
      data-kind={form.success ? "success" : "error"}
      role={form.success ? "status" : "alert"}
    >
      {form.message}
    </p>
  {/if}

  <div class="content-stack">
    <section class="panel" aria-labelledby="token-heading">
      <div class="panel-heading">
        <div>
          <h2 id="token-heading">공유 열람 토큰</h2>
          <p>
            토큰을 입력한 사람은 아카이브를 읽을 수 있습니다. 저장된 토큰 원문은
            다시 표시되지 않습니다.
          </p>
        </div>
        <span
          class="status-badge"
          data-state={data.tokenConfigured ? "success" : "unknown"}
        >
          {data.tokenConfigured ? "설정됨" : "미설정"}
        </span>
      </div>
      {#if tokenUpdated}<p class="panel-meta">
          마지막 변경: {tokenUpdated}
        </p>{/if}
      <form class="admin-form token-form" method="POST" action="?/setToken">
        <label for="archive-token">
          새 토큰 <span>영문자·숫자, 1~512자</span>
        </label>
        <div class="form-controls">
          <input
            id="archive-token"
            bind:value={token}
            name="token"
            pattern="[A-Za-z0-9]+"
            maxlength="512"
            required
            autocomplete="new-password"
          /><button>토큰 교체</button>
        </div>
      </form>
    </section>

    <div class="admin-action-grid">
      <section class="panel" aria-labelledby="snapshot-heading">
        <div class="panel-heading">
          <div>
            <h2 id="snapshot-heading">데이터 스냅샷</h2>
            <p>
              KV 스냅샷이 비었거나 새 KV를 연결했을 때 D1 기록으로 다시
              만듭니다.
            </p>
          </div>
        </div>
        <form method="POST" action="?/rebuildSnapshot">
          <button class="secondary">현재 D1에서 스냅샷 생성</button>
        </form>
      </section>
      <section class="panel" aria-labelledby="refresh-heading">
        <div class="panel-heading">
          <div>
            <h2 id="refresh-heading">아카이브 수집</h2>
            <p>새 차단 기록을 가져와 데이터와 스냅샷을 갱신합니다.</p>
          </div>
        </div>
        <form method="POST" action="?/refresh">
          <button>수동 수집 시작</button>
        </form>
      </section>
    </div>

    <section class="panel" aria-labelledby="approval-heading">
      <div class="panel-heading">
        <div>
          <h2 id="approval-heading">계정별 열람 승인</h2>
          <p>승인된 계정은 공유 토큰 없이 아카이브를 열람할 수 있습니다.</p>
        </div>
        <span class="status-badge count">{data.users.length}개 계정</span>
      </div>
      {#if data.users.length}
        <div class="table-wrap approval-table">
          <table>
            <thead>
              <tr>
                <th>계정</th><th>권한</th><th>아카이브 접근</th><th>변경</th>
              </tr>
            </thead>
            <tbody>
              {#each data.users as account (account.id)}
                <tr>
                  <td class="account-cell">
                    <span class="account-name">{account.name}</span><span
                      class="account-email"
                    >
                      {account.email}
                    </span>
                  </td>
                  <td data-label="권한">
                    {account.role === "admin" ? "관리자" : "사용자"}
                  </td>
                  <td data-label="아카이브 접근">
                    <span
                      class="status-badge"
                      data-state={account.archiveApproved
                        ? "success"
                        : "unknown"}
                    >
                      {account.archiveApproved ? "승인됨" : "미승인"}
                    </span>
                  </td>
                  <td data-label="변경">
                    <form method="POST" action="?/approve">
                      <input type="hidden" name="id" value={account.id} /><input
                        type="hidden"
                        name="approved"
                        value={account.archiveApproved ? "false" : "true"}
                      /><button class="secondary small-button">
                        {account.archiveApproved ? "승인 해제" : "승인"}
                      </button>
                    </form>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="empty-state">승인할 계정이 아직 없습니다.</p>
      {/if}
    </section>
  </div>
</section>

<style>
  .admin-page {
    max-width: 1120px;
    margin: 0 auto;
  }
  .subnav {
    margin: 0 0 20px;
  }
  .panel-meta {
    margin: -5px 0 14px;
    color: var(--text-muted);
    font-size: var(--font-size-sm);
  }
  .admin-form {
    display: grid;
    gap: 8px;
  }
  .admin-form label {
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .admin-form label span {
    margin-left: 6px;
    color: var(--text-muted);
    font-size: var(--font-size-xs);
    font-weight: 400;
  }
  .form-controls {
    display: flex;
    gap: 8px;
  }
  .form-controls input {
    flex: 1;
  }
  .admin-action-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
  .admin-action-grid .panel {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 18px;
  }
  .approval-table {
    border: 0;
    border-radius: 0;
  }
  .approval-table table {
    min-width: 640px;
  }
  .approval-table td {
    vertical-align: middle;
  }
  .approval-table td:first-child {
    min-width: 220px;
  }
  .approval-table td form {
    margin: 0;
  }
  .account-name,
  .account-email {
    display: block;
    max-width: 100%;
    overflow-wrap: anywhere;
  }
  .account-name {
    font-weight: 600;
  }
  .account-email {
    margin-top: 3px;
    color: var(--text-muted);
    font-size: var(--font-size-sm);
  }
  @media (max-width: 720px) {
    .admin-action-grid {
      grid-template-columns: 1fr;
    }
    .form-controls {
      align-items: stretch;
      flex-direction: column;
    }
    .approval-table {
      overflow: visible;
    }
    .approval-table table,
    .approval-table tbody {
      display: block;
      min-width: 0;
    }
    .approval-table thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      clip-path: inset(50%);
    }
    .approval-table tr {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 4px;
      margin-bottom: 12px;
      padding: 10px 12px;
      border: 1px solid var(--border-muted);
      border-radius: 7px;
    }
    .approval-table tr:last-child {
      margin-bottom: 0;
    }
    .approval-table td {
      grid-column: 1 / -1;
      display: flex;
      min-width: 0;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 5px 0;
      border: 0;
      text-align: right;
    }
    .approval-table td::before {
      flex: 0 0 auto;
      color: var(--text-muted);
      content: attr(data-label);
      font-size: var(--font-size-xs);
    }
    .approval-table td.account-cell {
      align-items: start;
      flex-direction: column;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border-muted);
      text-align: left;
    }
    .approval-table td.account-cell::before {
      content: none;
    }
    .approval-table td form {
      margin: 0;
    }
  }
</style>
