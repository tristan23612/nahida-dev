<script lang="ts">
import { authClient } from '../../lib/features/auth/client';
let message=$state('');let passkeys=$state<any[]>([]);let sessions=$state<any[]>([]);let loading=$state(true);let confirmDelete=$state(false);let deletePhrase=$state('');let deleting=$state(false);
async function load(){loading=true;const [p,s]=await Promise.all([authClient.passkey.listUserPasskeys(),authClient.listSessions()]);if(p.data)passkeys=p.data;if(s.data)sessions=s.data;loading=false}
async function addPasskey(){const r=await authClient.passkey.addPasskey({name:`기기 ${new Date().toLocaleDateString('ko-KR')}`});message=r.error?.message||'패스키를 등록했습니다.';await load()}
async function removePasskey(id:string){const r=await authClient.passkey.deletePasskey({id});message=r.error?.message||'패스키를 삭제했습니다.';await load()}
async function endSession(token:string){await authClient.revokeSession({token});await load()}
async function endAll(){await authClient.revokeSessions();await load()}
async function logout(){await authClient.signOut();location.assign('/')}
async function deleteAccount(){if(deletePhrase!=='DELETE'){message='확인란에 DELETE를 입력해 주세요.';return}deleting=true;const r=await authClient.deleteUser({});deleting=false;if(r.error){message=r.error.message||'계정을 삭제하지 못했습니다. 보안을 위해 다시 로그인한 뒤 시도해 주세요.';return}location.assign('/')}
load();
</script>
<svelte:head><title>계정 설정 | Nahida</title></svelte:head>
<section><p class="eyebrow">ACCOUNT</p><h1>계정 설정</h1>{#if loading}<p>불러오는 중…</p>{:else}<h2>패스키</h2><button onclick={addPasskey}>패스키 등록</button>{#each passkeys as key}<p>{key.name||'패스키'} <button onclick={()=>removePasskey(key.id)}>삭제</button></p>{/each}<h2>로그인 기기</h2>{#each sessions as session}<p>{session.userAgent||'기기 정보 없음'} · {new Date(session.updatedAt).toLocaleString('ko-KR')} <button onclick={()=>endSession(session.token)}>로그아웃</button></p>{/each}<button class="secondary" onclick={endAll}>모든 기기에서 로그아웃</button><button onclick={logout}>로그아웃</button><h2>Danger Zone</h2><p>계정과 로그인 정보를 즉시 삭제합니다. 아카이브 기록은 유지됩니다.</p>{#if !confirmDelete}<button class="danger" onclick={()=>confirmDelete=true}>계정 삭제</button>{:else}<div class="notice"><p>삭제하면 계정과 로그인 정보가 즉시 삭제됩니다. 이 작업은 되돌릴 수 없습니다.</p><label>확인을 위해 DELETE 입력<input bind:value={deletePhrase} autocomplete="off"/></label><button class="danger" disabled={deleting} onclick={deleteAccount}>{deleting?'삭제 중…':'영구 삭제'}</button><button class="secondary" onclick={()=>{confirmDelete=false;deletePhrase=''}}>취소</button></div>{/if}{/if}{#if message}<p role="status">{message}</p>{/if}</section>
