<script lang="ts">
import { authClient } from '../../lib/features/auth/client';
import { page } from '$app/state';
import { onMount } from 'svelte';
import type { PageProps } from './$types';
let { data }: PageProps = $props();
let email = $state(''); let password = $state(''); let name = $state(''); let message = $state(''); let busy = $state(false);
let captchaToken = $state(''); let widget: HTMLDivElement;
const next = $derived<string>(page.url.searchParams.get('returnTo') || '/');
function safeNext(): string { const value = page.url.searchParams.get('returnTo'); return value && value.startsWith('/') && !value.startsWith('//') ? value : '/'; }
function loadTurnstile() {
  const sitekey = data.siteKey;
  if (!sitekey) { message = 'Turnstile 공개 키 설정이 필요합니다.'; return; }
  const render = () => { const w = (window as any).turnstile; if (w && widget) w.render(widget, {sitekey, callback:(token:string)=>captchaToken=token, 'expired-callback':()=>captchaToken='' }); };
  if ((window as any).turnstile) render(); else { const script=document.createElement('script'); script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; script.onload=render; document.head.appendChild(script); }
}
onMount(loadTurnstile);
async function login() { busy=true; message=''; try { const r=await authClient.signIn.email({email,password,fetchOptions:{headers:{'x-captcha-response':captchaToken}}}); if(r.error) throw new Error(r.error.message); window.location.assign(safeNext()); } catch(e){message=e instanceof Error?e.message:'로그인에 실패했습니다.';} finally{busy=false;} }
async function github() { await authClient.signIn.social({provider:'github',callbackURL:safeNext(),fetchOptions:{headers:{'x-captcha-response':captchaToken}}}); }
async function passkeyLogin() { const r=await authClient.signIn.passkey({fetchOptions:{headers:{'x-captcha-response':captchaToken}}}); if(r.error)message=r.error.message || '패스키 로그인에 실패했습니다.'; else window.location.assign(safeNext()); }
</script>
<svelte:head><title>로그인 | Nahida</title><meta name="turnstile-site-key" content={data.siteKey}/><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script></svelte:head>
<section class="auth-card"><p class="eyebrow">ACCOUNT</p><h1>로그인</h1><form onsubmit={(e)=>{e.preventDefault();login()}}><label>이메일<input type="email" bind:value={email} autocomplete="email" required/></label><label>비밀번호<input type="password" bind:value={password} autocomplete="current-password" required/></label><div class="turnstile" bind:this={widget}></div><button disabled={busy||!captchaToken}>이메일로 로그인</button></form><button class="secondary" onclick={github}>GitHub로 로그인</button><button class="secondary" onclick={passkeyLogin}>패스키로 로그인</button>{#if message}<p role="alert">{message}</p>{/if}<p><a href="/signup">계정 만들기</a> · <a href="/forgot-password">비밀번호 찾기</a></p></section>

