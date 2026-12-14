<script lang="ts">
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import favicon from '#lib/assets/favicon.svg';
  import type { LayoutProps } from './$types';
  import { authClient } from '../lib/features/auth/client';
  import '../app.css';

  let { children, data }: LayoutProps = $props();
  let theme = $state('light');
  let explicitTheme = $state<string | null>(null);
  let menuOpen = $state(false);
  const links = [{ href: '/archive', label: '아카이브' }];

  function setTheme(value: string, persist = false) {
    theme = value;
    document.documentElement.dataset.theme = value;
    if (persist) {
      explicitTheme = value;
      try { localStorage.setItem('dc-banlist-theme', value); } catch {}
    }
  }

  onMount(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('dc-banlist-theme'); } catch {}
    explicitTheme = saved === 'light' || saved === 'dark' ? saved : null;
    const systemTheme = matchMedia('(prefers-color-scheme: dark)');
    const applyPreference = () => setTheme(explicitTheme || (systemTheme.matches ? 'dark' : 'light'));
    applyPreference();
    const onSystemThemeChange = () => {
      if (explicitTheme === null) applyPreference();
    };
    systemTheme.addEventListener('change', onSystemThemeChange);
    return () => systemTheme.removeEventListener('change', onSystemThemeChange);
  });
</script>

<svelte:head>
  <title>Nahida</title>
  <meta name="description" content="개인 서비스 허브" />
  <link rel="icon" href={favicon} />
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin="anonymous" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard-gov@1.3.9/dist/web/static/pretendard-gov-dynamic-subset.min.css" />
</svelte:head>

<header class="site-header">
  <a class="brand" href="/" aria-label="Nahida 홈"><span class="brand-mark"><img class="brand-logo" src="/brand/logo.png" alt="" /></span><span>Nahida</span></a>
  <nav class:mobile-open={menuOpen} aria-label="주요 메뉴">
    {#each links as link}
      <a class:active={page.url.pathname.startsWith(link.href)} href={link.href} onclick={() => menuOpen = false}>{link.label}</a>
    {/each}
  </nav>
  <div class="header-actions">
    <button class="icon-button" onclick={() => setTheme(theme === 'dark' ? 'light' : 'dark', true)} aria-label={theme === 'dark' ? '라이트 테마로 변경' : '다크 테마로 변경'} title={theme === 'dark' ? '라이트 테마' : '다크 테마'}>
      {#if theme === 'dark'}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>
      {:else}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.463.402.807a6.5 6.5 0 0 0 8.268 8.268c.344-.215.829-.003.803.397Z"/></svg>
      {/if}
    </button>
    {#if data.user}
      <div class="user-menu">
        <a href="/account">{data.user.name}</a>
        {#if data.user.role === 'admin'}<a href="/admin">관리자</a>{/if}
        <button class="text-button" onclick={async () => { await authClient.signOut(); location.assign('/'); }}>로그아웃</button>
      </div>
    {:else}
      <a class="login" href={'/login?returnTo=' + encodeURIComponent(page.url.pathname + page.url.search)}>로그인</a>
    {/if}
    <button class="menu-toggle" onclick={() => menuOpen = !menuOpen} aria-label={menuOpen ? '메뉴 닫기' : '메뉴 열기'} aria-expanded={menuOpen}>
      {#if menuOpen}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>{:else}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>{/if}
    </button>
  </div>
</header>
<main>{@render children()}</main>
