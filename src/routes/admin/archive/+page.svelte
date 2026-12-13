<script lang="ts">
import type { PageProps } from './$types';
let {data,form}:PageProps=$props();let token=$state('');
const tokenUpdated = $derived(data.updatedAt ? new Date(data.updatedAt).toLocaleString('ko-KR') : '');
</script>
<svelte:head><title>아카이브 관리 | Nahida</title></svelte:head>
<section><p class="eyebrow">ADMIN / ARCHIVE</p><h1>아카이브 관리</h1><nav class="subnav"><a href="/admin">개요</a><a href="/admin/archive">아카이브</a></nav>
{#if form?.message}<p role={form.success?'status':'alert'}>{form.message}</p>{/if}
<h2>열람 토큰</h2><p>{data.tokenConfigured ? '설정됨' : '아직 설정되지 않음'} {#if tokenUpdated}· 마지막 변경 {tokenUpdated}{/if} · 저장된 토큰 원문은 다시 표시되지 않습니다.</p><form method="POST" action="?/setToken"><label>새 토큰 (영문자·숫자, 1~512자)<input bind:value={token} name="token" pattern="[A-Za-z0-9]+" maxlength="512" required autocomplete="new-password"/></label><button>토큰 교체</button></form>
<h2>데이터 스냅샷</h2><p>새 KV를 연결했거나 스냅샷이 비어 있으면 D1 기록으로 초기 스냅샷을 만듭니다.</p><form method="POST" action="?/rebuildSnapshot"><button class="secondary">현재 D1에서 스냅샷 생성</button></form>
<h2>수집 작업</h2><form method="POST" action="?/refresh"><button>수동 수집 시작</button></form>
<h2>열람 승인 계정</h2><div class="table-wrap"><table><thead><tr><th>이름</th><th>이메일</th><th>권한</th><th>승인</th><th>변경</th></tr></thead><tbody>{#each data.users as account}<tr><td>{account.name}</td><td>{account.email}</td><td>{account.role}</td><td>{account.archiveApproved?'승인됨':'미승인'}</td><td><form method="POST" action="?/approve"><input type="hidden" name="id" value={account.id}/><input type="hidden" name="approved" value={account.archiveApproved?'false':'true'}/><button>{account.archiveApproved?'승인 해제':'승인'}</button></form></td></tr>{/each}</tbody></table></div></section>
