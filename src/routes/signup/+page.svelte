<script lang="ts">
import { authClient } from '../../lib/features/auth/client';
import { onMount } from 'svelte';
import type { PageProps } from './$types';
let { data }: PageProps = $props();
let name=$state('');let email=$state('');let password=$state('');let message=$state('');let busy=$state(false);let token=$state('');let widget:HTMLDivElement;
function setup(){const sitekey=document.querySelector('meta[name="turnstile-site-key"]')?.getAttribute('content')||'';const render=()=>{const ts=(window as any).turnstile;if(ts&&widget)ts.render(widget,{sitekey,size:matchMedia('(max-width: 480px)').matches?'compact':'flexible',callback:(v:string)=>token=v,'expired-callback':()=>token=''})};if((window as any).turnstile)render();else{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=render;document.head.appendChild(s)}}
onMount(setup);
async function signup(){busy=true;try{const r=await authClient.signUp.email({name,email,password,fetchOptions:{headers:{'x-captcha-response':token}}});if(r.error)throw new Error(r.error.message);message='확인 메일을 보냈습니다. 이메일의 링크를 열어 가입을 완료하세요.'}catch(e){message=e instanceof Error?e.message:'가입에 실패했습니다.'}finally{busy=false}}
</script>
<svelte:head><title>회원가입 | Nahida</title><meta name="turnstile-site-key" content={data.siteKey}/><script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script></svelte:head>
<section class="auth-card"><p class="eyebrow">ACCOUNT</p><h1>계정 만들기</h1><form onsubmit={(e)=>{e.preventDefault();signup()}}><label>이름<input bind:value={name} autocomplete="name" required/></label><label>이메일<input type="email" bind:value={email} autocomplete="email" required/></label><label>비밀번호<input type="password" bind:value={password} minlength="8" autocomplete="new-password" required/></label><div class="turnstile" bind:this={widget}></div><button disabled={busy||!token}>확인 메일 보내기</button></form>{#if message}<p role="status">{message}</p>{/if}<p><a href="/login">로그인으로 돌아가기</a></p></section>
