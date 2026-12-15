<script lang="ts">
import { authClient } from '../../lib/features/auth/client';
import { onMount } from 'svelte';
import type { PageProps } from './$types';
let { data }: PageProps = $props();
let email=$state('');let message=$state('');let busy=$state(false);let token=$state('');let widget:HTMLDivElement;
function setup(){const key=document.querySelector('meta[name="turnstile-site-key"]')?.getAttribute('content')||'';const render=()=>{const ts=(window as any).turnstile;if(ts&&widget)ts.render(widget,{sitekey:key,size:matchMedia('(max-width: 480px)').matches?'compact':'flexible',callback:(v:string)=>token=v,'expired-callback':()=>token=''})};if((window as any).turnstile)render();else{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=render;document.head.appendChild(s)}}
onMount(setup);
async function submit(){busy=true;try{const r=await authClient.requestPasswordReset({email,redirectTo:'/reset-password',fetchOptions:{headers:{'x-captcha-response':token}}});if(r.error)throw new Error(r.error.message);message='계정이 존재하면 비밀번호 재설정 메일을 보냈습니다.'}catch(e){message=e instanceof Error?e.message:'요청에 실패했습니다.'}finally{busy=false}}
</script>
<svelte:head><title>비밀번호 재설정 | Nahida</title><meta name="turnstile-site-key" content={data.siteKey}/><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script></svelte:head>
<section class="auth-card"><h1>비밀번호 재설정</h1><form onsubmit={(e)=>{e.preventDefault();submit()}}><label>이메일<input type="email" bind:value={email} required/></label><div class="turnstile" bind:this={widget}></div><button disabled={busy||!token}>재설정 메일 보내기</button></form>{#if message}<p role="status">{message}</p>{/if}<a href="/login">로그인으로 돌아가기</a></section>
