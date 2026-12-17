<script lang="ts">
  import { page } from "$app/state";
  import type { PageProps } from "./$types";
  let { data }: PageProps = $props();
  type JobHistory = {
    id: string;
    job_type: string;
    state: string;
    started_at: string;
    finished_at: string | null;
    actor: string | null;
    summary: string | null;
  };
  const history = $derived(data.history as JobHistory[]);

  const stateLabel = (state: string | undefined) =>
    ({
      success: "완료",
      completed: "완료",
      failed: "실패",
      running: "진행 중",
      queued: "대기 중",
    })[state || ""] ||
    state ||
    "미기록";
</script>

<svelte:head><title>관리자 개요 | Nahida Dev</title></svelte:head>

<section class="admin-page">
  <header class="page-heading">
    <div>
      <p class="eyebrow">ADMIN</p>
      <h1>관리자 대시보드</h1>
      <p class="page-description">
        아카이브 상태와 최근 관리 작업을 확인합니다.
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

  <div class="content-stack">
    <section class="panel" aria-labelledby="refresh-heading">
      <div class="panel-heading">
        <div>
          <h2 id="refresh-heading">최근 수집 상태</h2>
          <p>예약 또는 수동으로 실행된 가장 최근 작업입니다.</p>
        </div>
        <span
          class="status-badge"
          data-state={data.refresh?.state || "unknown"}
        >
          {stateLabel(data.refresh?.state)}
        </span>
      </div>
      <p class="refresh-message">
        {data.refresh?.message || "최근 수집 상태가 없습니다."}
      </p>
      {#if data.refresh?.startedAt}
        <dl class="refresh-details">
          <div>
            <dt>시작</dt>
            <dd>{new Date(data.refresh.startedAt).toLocaleString("ko-KR")}</dd>
          </div>
          {#if data.refresh.finishedAt}<div>
              <dt>완료</dt>
              <dd>
                {new Date(data.refresh.finishedAt).toLocaleString("ko-KR")}
              </dd>
            </div>{/if}
        </dl>
      {/if}
    </section>

    <section class="panel" aria-labelledby="history-heading">
      <div class="panel-heading">
        <div>
          <h2 id="history-heading">최근 30일 작업 내역</h2>
          <p>최근 작업 최대 100건을 표시합니다.</p>
        </div>
      </div>
      {#if history.length}
        <div class="table-wrap admin-history-table">
          <table>
            <thead>
              <tr>
                <th>작업</th><th>상태</th><th>시작</th><th>완료</th><th>
                  실행 주체
                </th><th>요약</th>
              </tr>
            </thead>
            <tbody>
              {#each history as item (item.id)}
                <tr>
                  <td>{item.job_type}</td>
                  <td>
                    <span class="status-badge" data-state={item.state}>
                      {stateLabel(item.state)}
                    </span>
                  </td>
                  <td>{new Date(item.started_at).toLocaleString("ko-KR")}</td>
                  <td>
                    {item.finished_at
                      ? new Date(item.finished_at).toLocaleString("ko-KR")
                      : "진행 중"}
                  </td>
                  <td>{item.actor || "—"}</td>
                  <td class="history-summary">{item.summary || "—"}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="empty-state">최근 30일 동안 기록된 작업이 없습니다.</p>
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
  .refresh-message {
    margin: 0;
    font-size: var(--font-size-base);
    line-height: 1.6;
  }
  .refresh-details {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 28px;
    margin: 18px 0 0;
    padding-top: 14px;
    border-top: 1px solid var(--border-muted);
  }
  .refresh-details div {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    font-size: var(--font-size-sm);
  }
  .refresh-details dt {
    color: var(--text-muted);
  }
  .refresh-details dd {
    margin: 0;
    font-weight: 550;
  }
  .admin-history-table {
    border: 0;
    border-radius: 0;
  }
  .admin-history-table table {
    min-width: 820px;
  }
  .admin-history-table td {
    vertical-align: middle;
  }
  .history-summary {
    min-width: 200px;
    white-space: normal;
  }
  @media (max-width: 720px) {
    .panel-heading .status-badge {
      align-self: start;
    }
  }
</style>
