<script lang="ts">
  import { page } from "$app/state";
  import type { PageProps } from "./$types";
  import LocalTime from "../../../lib/LocalTime.svelte";
  import Select from "../../../lib/Select.svelte";

  let { data, form }: PageProps = $props();
  const scopeLabels: Record<string, string> = {
    "archive:read": "아카이브 읽기",
    "archive:write": "아카이브 쓰기",
  };
  const expiryOptions = [
    { label: "만료 없음", value: "0" },
    { label: "30일", value: "30" },
    { label: "90일", value: "90" },
    { label: "1년", value: "365" },
  ];
  let expiry = $state("0");
  let copied = $state(false);

  function keyState(key: (typeof data.keys)[number]) {
    if (key.revokedAt) return { label: "폐기됨", state: "failed" };
    if (key.expiresAt && Date.parse(key.expiresAt) <= Date.now())
      return { label: "만료됨", state: "unknown" };
    return { label: "사용 중", state: "success" };
  }

  async function copyKey(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {}
  }
</script>

<svelte:head><title>API 키 | Nahida Dev</title></svelte:head>

<section class="admin-page">
  <header class="page-heading">
    <div>
      <p class="eyebrow">ADMIN / API</p>
      <h1>API 키 관리</h1>
      <p class="page-description">
        모바일 앱 등 외부 클라이언트가 사용할 API 키를 발급하고 폐기합니다.
        사용법은 <a href="/docs/api">API 안내</a>에서 확인할 수 있습니다.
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
    <a class:active={page.url.pathname.startsWith("/admin/api")} href="/admin/api">
      API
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
    {#if form?.newKey}
      {@const newKey = form.newKey}
      <section class="panel" aria-labelledby="new-key-heading">
        <div class="panel-heading">
          <div>
            <h2 id="new-key-heading">새 API 키: {newKey.name}</h2>
            <p>
              이 화면을 벗어나면 키 원문을 다시 볼 수 없습니다. 지금 복사해
              안전한 곳에 보관하세요.
            </p>
          </div>
        </div>
        <div class="form-controls">
          <input
            class="key-value"
            readonly
            value={newKey.value}
            aria-label="발급된 API 키"
            onfocus={(event) => event.currentTarget.select()}
          />
          <button type="button" onclick={() => copyKey(newKey.value)}>
            {copied ? "복사됨" : "복사"}
          </button>
        </div>
      </section>
    {/if}

    <section class="panel" aria-labelledby="create-heading">
      <div class="panel-heading">
        <div>
          <h2 id="create-heading">키 발급</h2>
          <p>필요한 권한만 선택하세요. 권한은 발급 후 바꿀 수 없습니다.</p>
        </div>
      </div>
      <form class="admin-form" method="POST" action="?/create">
        <label for="key-name">이름</label>
        <input
          id="key-name"
          name="name"
          maxlength="60"
          required
          autocomplete="off"
          placeholder="예: 내 휴대폰"
        />
        <fieldset class="scope-group">
          <legend>권한</legend>
          {#each data.scopes as scope (scope)}
            <label class="scope-option">
              <input type="checkbox" name="scope" value={scope} />
              <span>{scopeLabels[scope] ?? scope}</span>
              <code>{scope}</code>
            </label>
          {/each}
        </fieldset>
        <label for="key-expiry">만료</label>
        <Select
          id="key-expiry"
          name="expiresInDays"
          options={expiryOptions}
          bind:value={expiry}
        />
        <div><button>키 발급</button></div>
      </form>
    </section>

    <section class="panel" aria-labelledby="keys-heading">
      <div class="panel-heading">
        <div>
          <h2 id="keys-heading">발급된 키</h2>
          <p>키 원문은 저장하지 않으므로 목록에는 표시되지 않습니다.</p>
        </div>
        <span class="status-badge count">{data.keys.length}개 키</span>
      </div>
      {#if data.keys.length}
        <div class="table-wrap keys-table">
          <table>
            <thead>
              <tr>
                <th>이름</th><th>권한</th><th>마지막 사용</th><th>만료</th><th>
                  상태
                </th><th>변경</th>
              </tr>
            </thead>
            <tbody>
              {#each data.keys as key (key.id)}
                {@const info = keyState(key)}
                <tr>
                  <td>
                    <span class="key-name">{key.name}</span>
                    <span class="key-id">{key.id}</span>
                  </td>
                  <td>
                    {key.scopes.map((s) => scopeLabels[s] ?? s).join(", ") ||
                      "—"}
                  </td>
                  <td>
                    {#if key.lastUsedAt}<LocalTime
                        value={key.lastUsedAt}
                      />{:else}사용 기록 없음{/if}
                  </td>
                  <td>
                    {#if key.expiresAt}<LocalTime
                        value={key.expiresAt}
                      />{:else}없음{/if}
                  </td>
                  <td>
                    <span class="status-badge" data-state={info.state}>
                      {info.label}
                    </span>
                  </td>
                  <td>
                    {#if !key.revokedAt}
                      <form method="POST" action="?/revoke">
                        <input type="hidden" name="id" value={key.id} />
                        <button class="secondary small-button">폐기</button>
                      </form>
                    {:else}
                      <span class="key-id"><LocalTime value={key.revokedAt} /></span>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {:else}
        <p class="empty-state">발급된 API 키가 없습니다.</p>
      {/if}
    </section>
  </div>
</section>

<style>
  .admin-page {
    max-width: var(--page-width-default);
    margin: 0 auto;
  }
  .subnav {
    margin: 0 0 20px;
  }
  .admin-form {
    display: grid;
    gap: 8px;
    max-width: 520px;
  }
  .admin-form label,
  .scope-group legend {
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .scope-group {
    display: grid;
    gap: 8px;
    margin: 4px 0;
    padding: 0;
    border: 0;
  }
  .scope-option {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: var(--canvas);
    font-weight: 400;
    cursor: pointer;
    transition:
      background-color 0.16s ease,
      border-color 0.16s ease;
  }
  .scope-option:hover {
    background: var(--surface-hover);
  }
  .scope-option:has(input:checked) {
    border-color: var(--accent);
    background: var(--accent-subtle);
  }
  /* 전역 input 스타일(높이 38px, 안쪽 여백, 테두리)이 체크박스에 적용되지 않게 되돌린다. */
  .scope-option input[type="checkbox"] {
    width: 16px;
    height: 16px;
    min-height: 0;
    flex: 0 0 auto;
    margin: 0;
    padding: 0;
    accent-color: var(--accent);
  }
  .scope-option code {
    margin-left: auto;
    color: var(--text-muted);
    font-size: var(--font-size-xs);
  }
  .form-controls {
    display: flex;
    gap: 8px;
  }
  .form-controls input {
    flex: 1;
  }
  .key-value {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  }
  .keys-table {
    border: 0;
    border-radius: 0;
  }
  .keys-table table {
    min-width: 760px;
  }
  .keys-table td {
    vertical-align: middle;
  }
  .keys-table td form {
    margin: 0;
  }
  .key-name,
  .key-id {
    display: block;
    overflow-wrap: anywhere;
  }
  .key-name {
    font-weight: 600;
  }
  .key-id {
    margin-top: 3px;
    color: var(--text-muted);
    font-size: var(--font-size-xs);
  }
  @media (max-width: 720px) {
    .form-controls {
      align-items: stretch;
      flex-direction: column;
    }
  }
</style>
