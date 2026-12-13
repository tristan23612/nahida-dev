<script lang="ts">
import { page } from '$app/state';
import { onMount } from 'svelte';
import favicon from '#lib/assets/favicon.svg';
import type { LayoutProps } from './$types';
import { authClient } from '../lib/features/auth/client';
import '../app.css';
let { children, data }: LayoutProps = $props();
let theme=$state('light');
const links = [{ href: '/archive', label: '아카이브' }];
function setTheme(value:string){theme=value;document.documentElement.dataset.theme=value;try{localStorage.setItem('dc-banlist-theme',value)}catch{}}
onMount(()=>{let saved='light';try{saved=localStorage.getItem('dc-banlist-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}setTheme(saved)});
</script>
<svelte:head><title>Nahida</title><meta name="description" content="개인 서비스 허브"/><link rel="icon" href={favicon}/></svelte:head>
<header class="site-header"><a class="brand" href="/" aria-label="홈">✿</a><nav aria-label="주요 메뉴">{#each links as link}<a class:active={page.url.pathname.startsWith(link.href)} href={link.href}>{link.label}</a>{/each}</nav><div class="header-actions"><button class="theme-toggle" onclick={()=>setTheme(theme==='dark'?'light':'dark')} aria-label="테마 전환">{theme==='dark'?'라이트 모드':'다크 모드'}</button>{#if data.user}<div class="user-menu"><a href="/account">{data.user.name}</a>{#if data.user.role==="admin"}<a href="/admin">관리자</a>{/if}<button class="text-button" onclick={async()=>{await authClient.signOut();location.assign("/")}}>로그아웃</button></div>{:else}<a class="login" href={"/login?returnTo="+encodeURIComponent(page.url.pathname+page.url.search)}>로그인</a>{/if}</div></header>
<main>{@render children()}</main>

