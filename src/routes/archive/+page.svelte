<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import type { PageProps } from "./$types";
  import { stateLabel } from "../../lib/status";
  import { renderTurnstile } from "../../lib/features/auth/turnstile";

  type Snapshot = {
    updatedAt?: string;
    columns: string[];
    rows: string[][];
    ids: number[];
  };
  type ArchiveRow = { row: string[]; id: number; sourceIndex: number };
  type ScopeOption = {
    label: string;
    value?: string;
    action?: "newer" | "older";
    disabled?: boolean;
  };
  type ReturnState = {
    query: string;
    scope: string;
    gallery: string;
    limit: number;
    selectedId: number;
  };
  type ContextView = {
    gallery: string;
    rows: ArchiveRow[];
    targetId: number;
    targetPosition: number;
    start: number;
    end: number;
    returnState: ReturnState;
  };

  let { data, form }: PageProps = $props();
  const snapshot = $derived<Snapshot | null>(
    data.state === "granted" && data.snapshotJson
      ? JSON.parse(data.snapshotJson)
      : null,
  );
  const status = $derived<any>(data.state === "granted" ? data.status : null);
  const sortedGalleries = (rows: string[][]) =>
    [...new Set(rows.map((row) => row[0]).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }),
    );
  let message = $state("");
  let query = $state("");
  let gallery = $state(
    untrack(() => sortedGalleries(snapshot?.rows || [])[0] ?? ""),
  );
  // 잠금 화면(Turnstile 확인)
  let tokenValue = $state(
    untrack(() =>
      data.state === "locked" ? data.token || form?.token || "" : "",
    ),
  );
  let lockedMessage = $state(untrack(() => form?.message || ""));
  let captcha = $state("");
  let busy = $state(false);
  let challenge = $state(false);
  let widgetEl = $state<HTMLDivElement>();
  let formEl = $state<HTMLFormElement>();
  // 토큰이 붙은 링크로 처음 들어온 경우에만 입력 없이 자동으로 확인한다.
  const autoMode = untrack(
    () => data.state === "locked" && !!data.token && !form,
  );
  let scope = $state("all");
  let limit = $state(100);
  let selectedId = $state<number | null>(null);
  let context = $state<ContextView | null>(null);
  let scopeOpen = $state(false);
  let activeOption = $state(0);
  const columnRatios = [3, 3, 6, 3, 2, 4, 4];
  const totalColumnRatio = columnRatios.reduce((sum, ratio) => sum + ratio, 0);

  const allRows = $derived<ArchiveRow[]>(
    (snapshot?.rows || []).map((row, sourceIndex) => ({
      row,
      id: snapshot?.ids[sourceIndex] ?? sourceIndex,
      sourceIndex,
    })),
  );
  const galleries = $derived(
    [...new Set(allRows.map((item) => item.row[0]).filter(Boolean))].sort(
      (a, b) =>
        a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }),
    ),
  );
  const galleryRows = $derived(
    allRows.filter((item) => item.row[0] === gallery),
  );
  const filtered = $derived(
    allRows.filter(
      ({ row }) =>
        (!gallery || row[0] === gallery) &&
        (!query ||
          String(
            scope === "all"
              ? row.slice(1).join("\t")
              : row[Number(scope) + 1] || "",
          )
            .toLowerCase()
            .includes(query.trim().toLowerCase())),
    ),
  );
  const shown = $derived(
    context
      ? context.rows.slice(context.start, context.end)
      : filtered.slice(0, limit),
  );
  const selected = $derived(shown.find((item) => item.id === selectedId));
  const scopeLabel = $derived(
    context
      ? "불러오기"
      : scope === "all"
        ? "전체"
        : snapshot?.columns[Number(scope) + 1] || "전체",
  );
  const scopeOptions = $derived<ScopeOption[]>(
    context
      ? [
          {
            label: "최신 기록",
            action: "newer",
            disabled: context.start === 0,
          },
          {
            label: "오래된 기록",
            action: "older",
            disabled: context.end >= context.rows.length,
          },
        ]
      : [
          { label: "전체", value: "all" },
          ...(snapshot?.columns
            .slice(1)
            .map((label, index) => ({ label, value: String(index) })) || []),
        ],
  );
  const anchor = $derived.by(() => {
    const current = context;
    return current
      ? current.rows.find((item) => item.id === current.targetId)
      : undefined;
  });
  const anchorDate = $derived.by(() => {
    if (!context || !snapshot || !anchor) return "";
    const dateIndex = snapshot.columns.findIndex((name) =>
      /date|time|날짜|일시|시간/i.test(name),
    );
    return anchor.row[dateIndex >= 0 ? dateIndex : 1] || "날짜 미상";
  });
  const statusLabel = $derived(stateLabel(status?.state, "알 수 없음"));

  function closeScopeOnOutside(event: MouseEvent) {
    if (
      scopeOpen &&
      event.target instanceof Element &&
      !event.target.closest(".scope-picker")
    )
      scopeOpen = false;
  }

  async function copy() {
    try {
      const rows = selected ? [selected] : shown;
      const text = rows.map((item) => item.row.slice(1).join("\t")).join("\n");
      await navigator.clipboard.writeText(text);
      message = selected
        ? "선택한 기록을 복사했습니다."
        : context
          ? "주변 기록을 복사했습니다."
          : "현재 결과를 복사했습니다.";
    } catch {
      message = "클립보드에 복사하지 못했습니다.";
    }
  }

  async function enterContext() {
    if (!selected) return;
    const targetGallery = selected.row[0];
    const rows = allRows.filter((item) => item.row[0] === targetGallery);
    const targetPosition = rows.findIndex((item) => item.id === selected.id);
    if (targetPosition < 0) return;
    context = {
      gallery: targetGallery,
      rows,
      targetId: selected.id,
      targetPosition,
      start: Math.max(0, targetPosition - 50),
      end: Math.min(rows.length, targetPosition + 51),
      returnState: { query, scope, gallery, limit, selectedId: selected.id },
    };
    gallery = targetGallery;
    scopeOpen = false;
    document.getElementById("scope-toggle")?.focus();
    await tick();
    document
      .querySelector("tr.time-anchor")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function leaveContext() {
    if (!context) return;
    const previous = context.returnState;
    context = null;
    query = previous.query;
    scope = previous.scope;
    gallery = previous.gallery;
    limit = previous.limit;
    selectedId = previous.selectedId;
  }

  function chooseScope(option: ScopeOption) {
    if (option.disabled) return;
    if ("action" in option && context) {
      if (option.action === "newer")
        context = { ...context, start: Math.max(0, context.start - 50) };
      if (option.action === "older")
        context = {
          ...context,
          end: Math.min(context.rows.length, context.end + 50),
        };
    } else if (option.value !== undefined) {
      scope = option.value;
      limit = 100;
    }
    scopeOpen = false;
  }

  function handleScopeKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (scopeOpen) {
        scopeOpen = false;
        document.getElementById("scope-toggle")?.focus();
      }
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!scopeOpen) {
        scopeOpen = true;
        activeOption = 0;
      }
      activeOption =
        (activeOption +
          (event.key === "ArrowDown" ? 1 : scopeOptions.length - 1)) %
        scopeOptions.length;
      requestAnimationFrame(() =>
        document.getElementById("scope-option-" + activeOption)?.focus(),
      );
    }
  }

  function selectGallery(value: string) {
    gallery = value;
    selectedId = null;
    limit = 100;
  }

  async function startTurnstile(siteKey: string) {
    await tick();
    if (!widgetEl) return;
    try {
      await renderTurnstile(widgetEl, {
        sitekey: siteKey,
        size: "normal",
        // 자동 확인은 의심스러울 때만 보이고, 직접 입력할 때는 항상 보인다.
        appearance: autoMode ? "interaction-only" : "always",
        callback: (value: string) => {
          captcha = value;
          if (autoMode) void submitVerified();
        },
        "expired-callback": () => (captcha = ""),
        "before-interactive-callback": () => (challenge = true),
        "after-interactive-callback": () => (challenge = false),
      });
    } catch {
      lockedMessage =
        "Turnstile를 불러오지 못했습니다. 페이지를 새로고침해 주세요.";
    }
  }

  async function submitVerified() {
    await tick();
    formEl?.requestSubmit();
  }

  onMount(() => {
    if (data.state !== "locked") return;
    if (!data.siteKey) {
      lockedMessage = "Turnstile 공개 키 설정이 필요합니다.";
      return;
    }
    void startTurnstile(data.siteKey);
  });
</script>

<svelte:head>
  <title>차단 기록 아카이브 | Nahida Dev</title>
  <meta name="robots" content="noindex,nofollow" />
  <meta name="referrer" content="same-origin" />
</svelte:head>
<svelte:window onclick={closeScopeOnOutside} />

<section class="archive">
  <div class="archive-heading">
    <div>
      <p class="eyebrow">ARCHIVE</p>
      <h1>차단 기록 아카이브</h1>
    </div>
    {#if snapshot}<span class="updated">
        갱신 {snapshot.updatedAt
          ? new Date(snapshot.updatedAt).toLocaleString("ko-KR")
          : "기록 없음"}
      </span>{/if}
  </div>

  {#if data.state === "locked"}
    <div class="verify-screen">
      <div class="access-panel" class:verifying={autoMode}>
        <div class="lock-icon" aria-hidden="true">⌑</div>
        <h2>{autoMode ? "보안 확인 중…" : "아카이브 열기"}</h2>
        {#if autoMode}
          <p class:token-error={!!lockedMessage} role="status">
            {lockedMessage ||
              "잠시만 기다려 주세요. 확인이 끝나면 자동으로 열립니다."}
          </p>
        {:else}
          <p class:token-error={!!lockedMessage} role="status">
            {lockedMessage ||
              (data.loggedIn
                ? "이 계정은 아직 열람이 승인되지 않았습니다. 열람 토큰으로 열 수 있습니다."
                : "열람 토큰을 입력하거나 승인된 계정으로 로그인하세요.")}
          </p>
        {/if}
        <form
          bind:this={formEl}
          method="POST"
          action="?/unlock"
          onsubmit={() => (busy = true)}
        >
          <input type="hidden" name="cf-turnstile-response" value={captcha} />
          {#if autoMode}
            <input type="hidden" name="token" value={tokenValue} />
          {:else}
            <label for="archive-token">열람 토큰</label><input
              id="archive-token"
              name="token"
              bind:value={tokenValue}
              aria-invalid={form?.code === "token"}
              pattern="[A-Za-z0-9]+"
              maxlength="512"
              required
              autocomplete="off"
              spellcheck="false"
            />
          {/if}
          <div
            class="turnstile"
            class:floating={autoMode}
            class:challenge={autoMode && challenge}
            bind:this={widgetEl}
          ></div>
          {#if autoMode}
            <span class="spinner" aria-hidden="true"></span>
          {:else}
            <button disabled={!captcha || busy}>토큰으로 열기</button>
          {/if}
        </form>
        {#if autoMode}
          {#if lockedMessage}
            <p class="access-login">
              <a href="/archive" data-sveltekit-reload>직접 입력하기</a>
            </p>
          {/if}
        {:else}
          <p class="access-login">
            <a href="/login?returnTo=%2Farchive">로그인</a>
          </p>
        {/if}
      </div>
    </div>
  {:else if !snapshot}
    <div class="access-panel">
      <div class="lock-icon" aria-hidden="true">⌑</div>
      <h2>아직 스냅샷이 없습니다</h2>
      <p>관리자에게 스냅샷 생성을 요청하세요.</p>
    </div>
  {:else}
    {#if status}<div class="status">
        <span class="status-badge" data-state={status.state}>
          {statusLabel}
        </span>{#if status.message}<span class="status-message">
            {status.message}
          </span>{/if}{#if status.startedAt}<span class="status-time">
            시작 {new Date(status.startedAt).toLocaleString("ko-KR")}
          </span>{/if}
      </div>{/if}
    <div
      class="search"
      class:context-mode={context}
      role="group"
      aria-label="아카이브 검색 및 보기"
    >
      <div class="scope-picker">
        <button
          id="scope-toggle"
          class="scope-toggle"
          type="button"
          aria-label="검색 범위"
          aria-haspopup="listbox"
          aria-expanded={scopeOpen}
          onclick={() => {
            scopeOpen = !scopeOpen;
            activeOption = 0;
          }}
          onkeydown={handleScopeKeydown}
        >
          <span>{scopeLabel}</span><svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <path d="m7 10 5 5 5-5" />
          </svg>
        </button>
        {#if scopeOpen}
          <div
            class="scope-menu"
            role="listbox"
            tabindex="-1"
            aria-label={context ? "주변 기록 이동" : "검색 범위"}
            onkeydown={handleScopeKeydown}
          >
            {#each scopeOptions as option, i}
              <button
                id={"scope-option-" + i}
                class="scope-option"
                class:selected-option={i === activeOption}
                role="option"
                aria-selected={"value" in option
                  ? option.value === scope
                  : false}
                aria-disabled={option.disabled || undefined}
                disabled={option.disabled}
                onclick={() => chooseScope(option)}
              >
                {option.label}{"value" in option && option.value === scope
                  ? " ✓"
                  : ""}
              </button>
            {/each}
          </div>
        {/if}
      </div>
      {#if context}
        <div class="search-context">
          <strong>{context.gallery} · {anchorDate}</strong><span>
            선택 기록 기준 주변 기록
          </span>
        </div>
      {:else}
        <input
          class="archive-query"
          bind:value={query}
          placeholder="기록 검색…"
          aria-label="기록 검색"
        />
      {/if}
      <div class="search-actions">
        <button class="secondary copy-button" onclick={copy}>
          {selected ? "선택 복사" : context ? "주변 복사" : "결과 복사"}
        </button>
        {#if !context}<button
            class="secondary context-open"
            disabled={!selected}
            onclick={enterContext}
          >
            이 시점 보기
          </button>{/if}
        {#if context}<button
            class="secondary context-back"
            onclick={leaveContext}
          >
            검색으로 돌아가기
          </button>{/if}
      </div>
    </div>

    <div
      class="gallery-tabs"
      role="tablist"
      aria-label="갤러리"
      inert={!!context}
    >
      {#each galleries as name}<button
          class:active={gallery === name}
          role="tab"
          aria-selected={gallery === name}
          onclick={() => selectGallery(name)}
        >
          {name}
        </button>{/each}
    </div>

    <div class="table-wrap" class:context-table={context}>
      <table>
        <colgroup>
          {#each snapshot.columns.slice(1) as _, index}<col
              style={`width: ${((columnRatios[index] ?? 1) / totalColumnRatio) * 100}%`}
            />{/each}
        </colgroup><thead>
          <tr>
            {#each snapshot.columns.slice(1) as column}<th>{column}</th>{/each}
          </tr>
        </thead>
        <tbody>
          {#each shown as item (item.id)}
            <tr
              class:selected={selectedId === item.id}
              class:time-anchor={context?.targetId === item.id}
              aria-selected={selectedId === item.id}
              onclick={() =>
                (selectedId = selectedId === item.id ? null : item.id)}
              onkeydown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  selectedId = selectedId === item.id ? null : item.id;
                }
              }}
              tabindex="0"
            >
              {#each item.row.slice(1) as cell}<td title={cell}>
                  <span>{cell}</span>
                </td>{/each}
            </tr>
          {:else}
            <tr>
              <td
                class="empty-row"
                colspan={Math.max(1, snapshot.columns.length - 1)}
              >
                조건에 맞는 기록이 없습니다.
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if !context && limit < filtered.length}<button
        class="secondary more"
        onclick={() => (limit += 100)}
      >
        더 보기 <span>
          ({Math.min(limit, filtered.length).toLocaleString()} / {filtered.length.toLocaleString()})
        </span>
      </button>{/if}
    {#if message}<p class="inline-message" role="status">{message}</p>{/if}
  {/if}
</section>

<style>
  .archive {
    --archive-surface: var(--canvas);
    --archive-hover: var(--surface-hover);
    --archive-border: var(--border);
    min-width: 0;
  }
  .archive-heading {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 18px;
    border-bottom: 1px solid var(--border-muted);
  }
  .archive-heading h1 {
    margin-bottom: 0;
    font-size: clamp(1.6875rem, 3.6vw, 2.25rem);
  }
  .updated {
    color: var(--text-muted);
    font-size: var(--font-size-sm);
  }
  .search {
    position: sticky;
    z-index: 10;
    top: 60px;
    display: grid;
    grid-template-columns: 132px minmax(0, 1fr) auto;
    grid-template-areas: "scope query actions";
    min-height: 56px;
    align-items: center;
    gap: 8px;
    padding: 8px 0;
    border-bottom: 1px solid var(--border);
    background: var(--canvas);
  }
  .scope-picker {
    position: relative;
    grid-area: scope;
    width: 132px;
  }
  .scope-toggle {
    display: flex;
    width: 100%;
    min-height: 38px;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 9px;
    border: 1px solid var(--border);
    border-radius: 7px;
    background: var(--surface);
    color: var(--text);
    font-size: var(--font-size-md);
    font-weight: 500;
  }
  .scope-toggle span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .scope-toggle svg {
    color: var(--text-muted);
  }
  .scope-menu {
    position: absolute;
    z-index: 30;
    top: calc(100% + 5px);
    left: 0;
    display: grid;
    width: 100%;
    max-height: min(320px, 60vh);
    gap: 2px;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 5px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow);
    transform-origin: top left;
    animation: scope-menu-in 140ms ease-out both;
  }
  .scope-option {
    min-width: 0;
    min-height: 35px;
    overflow: hidden;
    padding: 7px 6px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--text);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 450;
  }
  .scope-option:hover,
  .scope-option.selected-option {
    background: var(--surface-hover);
  }
  .scope-option[aria-disabled="true"] {
    color: var(--text-muted);
    opacity: 0.5;
  }
  .archive-query,
  .search-context {
    grid-area: query;
    width: 100%;
    min-width: 0;
    height: 38px;
  }
  .search-context {
    display: grid;
    align-content: center;
    gap: 1px;
    line-height: 1.2;
    animation: search-mode-in 150ms ease-out both;
  }
  .search-context strong,
  .search-context span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .search-context span {
    color: var(--text-muted);
    font-size: var(--font-size-xs);
  }
  .search-actions {
    grid-area: actions;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .copy-button,
  .context-open,
  .context-back {
    flex: 0 0 auto;
    white-space: nowrap;
  }
  .context-open,
  .context-back {
    width: 150px;
  }
  .gallery-tabs {
    display: flex;
    gap: 4px;
    overflow-x: auto;
    margin: 8px 0 14px;
    border-bottom: 1px solid var(--border);
    scrollbar-width: thin;
  }
  .gallery-tabs button {
    flex: 0 0 auto;
    min-height: 42px;
    padding: 8px 12px;
    border: 0;
    border-bottom: 2px solid transparent;
    border-radius: 0;
    background: transparent;
    color: var(--text-muted);
    font-weight: 500;
    transition:
      color 0.16s ease,
      background-color 0.16s ease,
      border-color 0.16s ease;
  }
  .gallery-tabs button:hover {
    background: var(--surface-hover);
  }
  .gallery-tabs button.active {
    border-bottom-color: #fd8c73;
    color: var(--text);
    font-weight: 650;
  }
  .gallery-tabs[inert] {
    opacity: 0.48;
  }
  .status {
    display: grid;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr) auto auto;
    grid-template-areas: "message time badge";
    align-items: center;
    gap: 8px 10px;
    margin: 12px 0;
    padding: 10px 12px;
    border: 1px solid var(--border-muted);
    border-radius: 7px;
    background: var(--surface-subtle);
    color: var(--text-muted);
    font-size: var(--font-size-sm);
  }
  .status-badge {
    grid-area: badge;
    justify-self: end;
    flex: 0 0 auto;
  }
  .status-message {
    grid-area: message;
    min-width: 0;
    overflow-wrap: anywhere;
    line-height: 1.4;
  }
  .status-time {
    grid-area: time;
    justify-self: end;
    white-space: nowrap;
  }
  .table-wrap {
    overflow: auto;
    border-radius: 8px;
  }
  table {
    min-width: 1200px;
    table-layout: fixed;
  }
  th {
    position: sticky;
    z-index: 2;
    top: 0;
    border-bottom-color: var(--border);
  }
  td {
    overflow: hidden;
  }
  td span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.45;
  }
  tbody tr {
    cursor: pointer;
    transition:
      background-color 0.16s ease,
      outline-color 0.16s ease;
  }
  tbody tr:hover {
    background: var(--surface-hover);
  }
  tbody tr.selected {
    background: var(--accent-subtle);
  }
  tbody tr.time-anchor {
    outline: 2px solid var(--accent);
    outline-offset: -2px;
    animation: anchor-in 220ms ease-out both;
  }
  .empty-row {
    padding: 40px 16px;
    color: var(--text-muted);
    text-align: center;
  }
  .more {
    display: flex;
    min-width: 180px;
    justify-content: center;
    gap: 6px;
    margin: 16px auto;
  }
  .more span {
    color: var(--text-muted);
    font-weight: 400;
  }
  .inline-message {
    color: var(--text-muted);
    font-size: var(--font-size-sm);
  }
  .spinner {
    width: 18px;
    height: 18px;
    border: 2px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
  .access-panel {
    max-width: 480px;
    margin: 46px auto;
    padding: 28px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--surface);
    text-align: center;
  }
  .lock-icon {
    display: grid;
    width: 42px;
    height: 42px;
    margin: 0 auto 16px;
    place-items: center;
    border: 1px solid var(--border);
    border-radius: 50%;
    color: var(--text-muted);
    font-size: var(--font-size-xl);
  }
  .access-panel h2 {
    margin: 0 0 8px;
  }
  .access-panel > p {
    color: var(--text-muted);
    font-size: var(--font-size-md);
  }
  .access-panel > p.token-error {
    color: var(--danger);
  }
  .access-panel input[aria-invalid="true"] {
    border-color: var(--danger);
    background: color-mix(in srgb, var(--danger) 6%, var(--canvas));
  }
  .access-panel form {
    display: grid;
    gap: 10px;
    margin-top: 22px;
    text-align: left;
  }
  .access-panel form label {
    margin: 0;
    font-size: var(--font-size-md);
    font-weight: 600;
  }
  .access-login {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    margin-bottom: 0;
  }
  .verify-screen {
    display: grid;
    place-items: start center;
    padding-top: 28px;
  }
  .verify-screen .access-panel {
    width: min(100%, 480px);
    margin: 0 auto;
  }
  .access-panel.verifying form {
    justify-items: center;
    gap: 0;
    margin-top: 16px;
  }
  .turnstile {
    display: flex;
    justify-content: center;
  }
  /* 자동 확인 중에는 위젯을 레이아웃 밖에 둔다. 챌린지가 필요할 때만 패널 안에 펼친다. */
  .turnstile.floating {
    position: absolute;
    width: 0;
    height: 0;
    overflow: hidden;
  }
  .turnstile.floating.challenge {
    position: static;
    width: auto;
    height: auto;
    margin-bottom: 14px;
    overflow: visible;
  }
  @keyframes scope-menu-in {
    from {
      opacity: 0;
      transform: translateY(-4px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
  @keyframes search-mode-in {
    from {
      opacity: 0;
      transform: translateY(3px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  @keyframes anchor-in {
    from {
      outline-color: transparent;
    }
    to {
      outline-color: var(--accent);
    }
  }
  @media (max-width: 720px) {
    .archive-heading {
      align-items: start;
      flex-direction: column;
      gap: 8px;
    }
    .search {
      top: 60px;
      grid-template-columns: 92px minmax(0, 1fr);
      grid-template-areas: "scope actions" "query query";
      row-gap: 7px;
    }
    .scope-picker {
      width: 92px;
    }
    .search-actions {
      justify-content: flex-end;
      gap: 4px;
    }
    .copy-button {
      width: 68px;
      padding: 6px 4px;
      font-size: var(--font-size-xs);
    }
    .context-open,
    .context-back {
      width: 120px;
      padding: 6px 4px;
      font-size: var(--font-size-xs);
    }
    .search-context {
      padding: 0 2px;
    }
    .status {
      grid-template-columns: minmax(0, 1fr) auto;
      grid-template-areas: "time badge" "message message";
      align-items: center;
    }
    .status:not(:has(.status-message)) {
      grid-template-areas: "time badge";
    }
    .status-time {
      justify-self: start;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .access-panel {
      margin: 28px auto;
      padding: 22px;
    }
  }
  @media (max-width: 380px) {
    .search {
      grid-template-columns: 80px minmax(0, 1fr);
    }
    .scope-picker {
      width: 80px;
    }
    .search-actions {
      gap: 4px;
    }
    .copy-button {
      width: 62px;
      font-size: var(--font-size-xs);
    }
    .context-open,
    .context-back {
      width: 108px;
      padding-inline: 2px;
      font-size: var(--font-size-xs);
    }
  }
</style>
