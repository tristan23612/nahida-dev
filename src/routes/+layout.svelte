<script lang="ts">
  import { page } from "$app/state";
  import { onMount, tick } from "svelte";
  import type { LayoutProps } from "./$types";
  import { authClient } from "../lib/features/auth/client";
  import "../app.css";

  let { children, data }: LayoutProps = $props();
  let theme = $state("light");
  let explicitTheme = $state<string | null>(null);
  let menuOpen = $state(false);
  let accountMenuOpen = $state(false);
  const links = [
    { href: "/", label: "홈" },
    { href: "/archive", label: "아카이브" },
    { href: "/docs/api", label: "API" },
  ];

  function setTheme(value: string, persist = false, animate = false) {
    const root = document.documentElement;
    const apply = async () => {
      theme = value;
      root.dataset.theme = value;
      // 아이콘 교체 같은 DOM 갱신까지 끝난 뒤에 새 화면을 캡처한다.
      await tick();
    };
    const motion =
      animate && !matchMedia("(prefers-reduced-motion: reduce)").matches;
    // 터치 기기에서는 주소창 등으로 뷰포트 크기가 변해 스냅샷이 찌그러지므로 View Transitions를 쓰지 않는다.
    if (
      motion &&
      "startViewTransition" in document &&
      !matchMedia("(pointer: coarse)").matches
    ) {
      // 개별 요소의 색 전환이 화면 전체 크로스페이드와 어긋나지 않게 잠시 끈다.
      root.classList.add("theme-switching");
      document
        .startViewTransition(apply)
        .finished.finally(() => root.classList.remove("theme-switching"));
    } else if (motion) {
      // 색 변수를 :root에서 한 번에 전환해 모든 요소를 동기화한다.
      root.classList.add("theme-fade");
      void apply();
      setTimeout(() => root.classList.remove("theme-fade"), 300);
    } else void apply();
    if (persist) {
      explicitTheme = value;
      try {
        localStorage.setItem("dc-banlist-theme", value);
      } catch {}
    }
  }

  function closeAccountMenuOnOutside(event: MouseEvent) {
    if (
      accountMenuOpen &&
      event.target instanceof Element &&
      !event.target.closest(".account-menu-wrap")
    )
      accountMenuOpen = false;
  }

  function closeAccountMenuOnEscape(event: KeyboardEvent) {
    if (event.key === "Escape" && accountMenuOpen) {
      accountMenuOpen = false;
      document.getElementById("account-menu-toggle")?.focus();
    }
  }

  async function signOut() {
    await authClient.signOut();
    location.assign("/");
  }

  onMount(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("dc-banlist-theme");
    } catch {}
    explicitTheme = saved === "light" || saved === "dark" ? saved : null;
    const systemTheme = matchMedia("(prefers-color-scheme: dark)");
    const applyPreference = () =>
      setTheme(explicitTheme || (systemTheme.matches ? "dark" : "light"));
    applyPreference();
    const onSystemThemeChange = () => {
      if (explicitTheme === null) applyPreference();
    };
    systemTheme.addEventListener("change", onSystemThemeChange);
    return () => systemTheme.removeEventListener("change", onSystemThemeChange);
  });
</script>

<svelte:head>
  <title>Nahida Dev</title>
  <meta
    name="description"
    content="Tristan의 개인 공간에 오신 것을 환영합니다."
  />
  <link rel="icon" type="image/jpeg" href="/brand/logo.png" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Nahida Dev" />
  <meta property="og:title" content="Nahida Dev" />
  <meta
    property="og:description"
    content="Tristan의 개인 공간에 오신 것을 환영합니다."
  />
  <meta property="og:url" content={page.url.origin + page.url.pathname} />
  <meta property="og:image" content={page.url.origin + "/brand/logo.png"} />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:width" content="1382" />
  <meta property="og:image:height" content="1221" />
  <meta property="og:image:alt" content="Nahida Dev 일러스트" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Nahida Dev" />
  <meta
    name="twitter:description"
    content="Tristan의 개인 공간에 오신 것을 환영합니다."
  />
  <meta name="twitter:image" content={page.url.origin + "/brand/logo.png"} />
  <link
    rel="preconnect"
    href="https://cdn.jsdelivr.net"
    crossorigin="anonymous"
  />
  <link
    rel="stylesheet"
    href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-gov-dynamic-subset.min.css"
  />
</svelte:head>

<header class="site-header">
  <a class="brand" href="/" aria-label="Nahida Dev 홈">
    <span class="brand-mark">
      <img class="brand-logo" src="/brand/logo.png" alt="" />
    </span><span>Nahida Dev</span>
  </a>
  <nav class:mobile-open={menuOpen} aria-label="주요 메뉴">
    {#each links as link}
      <a
        data-sveltekit-reload={link.href === "/archive" ? "" : undefined}
        class:active={link.href === "/"
          ? page.url.pathname === "/"
          : page.url.pathname.startsWith(link.href)}
        href={link.href}
        onclick={() => (menuOpen = false)}
      >
        {link.label}
      </a>
    {/each}
  </nav>
  <div class="header-actions">
    <button
      class="icon-button"
      onclick={() =>
        setTheme(theme === "dark" ? "light" : "dark", true, true)}
      aria-label={theme === "dark" ? "라이트 테마로 변경" : "다크 테마로 변경"}
      title={theme === "dark" ? "라이트 테마" : "다크 테마"}
    >
      {#if theme === "dark"}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" /><path
            d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
          />
        </svg>
      {:else}
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path
            d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.463.402.807a6.5 6.5 0 0 0 8.268 8.268c.344-.215.829-.003.803.397Z"
          />
        </svg>
      {/if}
    </button>
    <div class="account-menu-wrap">
      <button
        id="account-menu-toggle"
        class="icon-button account-menu-toggle"
        aria-label={accountMenuOpen ? "계정 메뉴 닫기" : "계정 메뉴 열기"}
        aria-haspopup="true"
        aria-expanded={accountMenuOpen}
        aria-controls="account-popover"
        onclick={() => (accountMenuOpen = !accountMenuOpen)}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M20 21a8 8 0 0 0-16 0" /><circle cx="12" cy="8" r="5" />
        </svg>
      </button>
      {#if accountMenuOpen}
        <div
          id="account-popover"
          class="account-popover"
          aria-label="계정 메뉴"
        >
          {#if data.user}
            <div class="account-identity">
              <strong>{data.user.name}</strong><span>{data.user.email}</span>
            </div>
            <div class="account-menu-links">
              <a href="/account" onclick={() => (accountMenuOpen = false)}>
                계정 설정
              </a>
              {#if data.user.role === "admin"}
                <a href="/admin" onclick={() => (accountMenuOpen = false)}>
                  관리자 대시보드
                </a>
                <a
                  href="/admin/archive"
                  onclick={() => (accountMenuOpen = false)}
                >
                  아카이브 관리
                </a>
                <a href="/admin/api" onclick={() => (accountMenuOpen = false)}>
                  API 키 관리
                </a>
              {/if}
            </div>
            <button class="account-logout" onclick={signOut}>로그아웃</button>
          {:else}
            <div class="account-identity">
              <strong>계정</strong><span>로그인하거나 새 계정을 만드세요.</span>
            </div>
            <div class="account-menu-links">
              <a
                href={"/login?returnTo=" +
                  encodeURIComponent(page.url.pathname + page.url.search)}
                onclick={() => (accountMenuOpen = false)}
              >
                로그인
              </a>
              <a href="/signup" onclick={() => (accountMenuOpen = false)}>
                계정 만들기
              </a>
            </div>
          {/if}
        </div>
      {/if}
    </div>
    <button
      class="menu-toggle"
      onclick={() => (menuOpen = !menuOpen)}
      aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}
      aria-expanded={menuOpen}
    >
      {#if menuOpen}<svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="m18 6-12 12M6 6l12 12" />
        </svg>{:else}<svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>{/if}
    </button>
  </div>
</header>
<svelte:window
  onclick={closeAccountMenuOnOutside}
  onkeydown={closeAccountMenuOnEscape}
/>
<main>{@render children()}</main>
