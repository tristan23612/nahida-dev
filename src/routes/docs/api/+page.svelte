<script lang="ts">
  const recordExample = `{
  "nickname": "닉네임",
  "identifier": "abc123",
  "content": "[게시글] 제목",
  "reason": "사유",
  "duration": "1일",
  "dateTime": "2026.12.19 12:00",
  "manager": "관리자"
}`;
  const latestExample = `GET /api/v1/archive/latest?gallery=onshinproject
Authorization: Bearer nhd_<키 ID>.<비밀>

200
{ "status": "success", "latest": { ...기록... } }   // 기록이 없으면 "latest": null`;
  const searchExample = `GET /api/v1/archive/search?gallery=onshinproject&identifier=abc123
Authorization: Bearer nhd_<키 ID>.<비밀>

200
{
  "status": "success",
  "headers": ["갤러리", "닉네임", "식별코드", "게시글 / 댓글", "사유", "기간", "처리날짜", "처리자"],
  "rows": [ { "갤러리": "onshinproject", "닉네임": "...", ... } ]
}`;
  const dataExample = `GET /api/v1/archive/data?gallery=onshinproject
Authorization: Bearer nhd_<키 ID>.<비밀>
If-None-Match: "2026-12-19T12:00:00.000Z:onshinproject"   // 선택

200  (변경이 없으면 304, 본문 없음)
ETag: "2026-12-19T12:00:00.000Z:onshinproject"
{
  "updatedAt": "2026-12-19T12:00:00.000Z",
  "columns": [...],
  "rows": [ [갤러리, 닉네임, 식별코드, ...], ... ],   // 최신순
  "ids": [ ... ]
}`;
  const statusExample = `GET /api/v1/archive/status
Authorization: Bearer nhd_<키 ID>.<비밀>

200
{ ...마지막 갱신 상태... }   // 기록이 없으면 null`;
  const recordsExample = `POST /api/v1/archive/records?snapshot=true
Authorization: Bearer nhd_<키 ID>.<비밀>
Content-Type: application/json

{
  "galleryId": "onshinproject",
  "latest": { ...서버의 현재 최신 기록, 최초는 null... },
  "records": [ { ...기록... }, ... ]   // 최신순, 1~2000건
}

200
{
  "status": "success",
  "database": { "status": "updated", "inserted": 120 },
  "snapshot": { "status": "updated", "rows": 15432 }   // snapshot=true가 아니면 "skipped"
}`;
  const conflictExample = `409
{
  "status": "error",
  "code": "latest_mismatch",
  "message": "서버의 최신 기록이 요청의 latest와 다릅니다. ...",
  "latest": { ...서버의 현재 최신 기록... }
}`;
</script>

<svelte:head><title>API 안내 | Nahida Dev</title></svelte:head>

<section class="docs-page">
  <header class="page-heading">
    <div>
      <p class="eyebrow">DOCS</p>
      <h1>API 안내</h1>
      <p class="page-description">
        모바일 앱이 수집한 차단 기록을 업로드하고 조회하는 API입니다. API 키는
        관리자가 발급합니다.
      </p>
    </div>
  </header>

  <div class="content-stack">
    <section class="panel">
      <h2>인증</h2>
      <p>
        모든 요청에 <code>Authorization: Bearer &lt;API 키&gt;</code> 헤더를
        보냅니다. 쿼리 문자열로 보낸 키는 허용하지 않습니다. 키는
        <code>nhd_</code>로 시작하며, 발급할 때 선택한 권한만 사용할 수 있습니다.
      </p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>권한</th><th>허용 엔드포인트</th></tr></thead>
          <tbody>
            <tr>
              <td><code>archive:read</code></td>
              <td>
                <code>GET latest</code>, <code>GET search</code>,
                <code>GET data</code>, <code>GET status</code>
              </td>
            </tr>
            <tr>
              <td><code>archive:write</code></td>
              <td><code>POST records</code></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>키마다 분당 120회까지 요청할 수 있습니다.</p>
    </section>

    <section class="panel">
      <h2>기록 형식</h2>
      <p>
        모든 값은 문자열이며 7개 필드가 모두 있어야 합니다. 필드 길이 제한은
        nickname·identifier 200자, content 2000자, reason 500자, duration·dateTime·manager
        100자입니다.
      </p>
      <pre><code>{recordExample}</code></pre>
    </section>

    <section class="panel">
      <h2>GET /api/v1/archive/latest</h2>
      <p>
        갤러리의 가장 최근 기록을 돌려줍니다. 모바일은 이 기록을 만날 때까지만
        차단 목록을 수집합니다.
      </p>
      <pre><code>{latestExample}</code></pre>
    </section>

    <section class="panel">
      <h2>GET /api/v1/archive/search</h2>
      <p>
        식별코드가 정확히 일치하는 기록을 최신순으로 최대 500건 돌려줍니다.
        끝의 <code>+ IP</code>는 무시하고, IP 병기 기록도 함께 찾습니다.
      </p>
      <pre><code>{searchExample}</code></pre>
    </section>

    <section class="panel">
      <h2>GET /api/v1/archive/data</h2>
      <p>
        웹 아카이브와 같은 전체 스냅샷을 돌려줍니다. <code>gallery</code>를 주면 해당
        갤러리의 행만 돌려줍니다. 응답의 <code>ETag</code>를
        <code>If-None-Match</code>로 보내면 변경이 없을 때 304를 받습니다.
      </p>
      <pre><code>{dataExample}</code></pre>
    </section>

    <section class="panel">
      <h2>GET /api/v1/archive/status</h2>
      <p>마지막 스냅샷 갱신 상태를 돌려줍니다.</p>
      <pre><code>{statusExample}</code></pre>
    </section>

    <section class="panel">
      <h2>POST /api/v1/archive/records</h2>
      <p>
        수집한 기록을 저장합니다. <code>latest</code>는 클라이언트가 기준으로 삼은
        서버의 최신 기록이며, 서버의 현재 최신과 다르면 아무것도 저장하지 않고
        409를 돌려줍니다. 응답이 유실돼 같은 요청을 다시 보내도 중복 저장되지
        않습니다. <code>?snapshot=true</code>를 붙이면 저장 후 웹 스냅샷을 다시
        만듭니다. 마지막 묶음에만 붙이세요.
      </p>
      <pre><code>{recordsExample}</code></pre>
      <h3>대량 업로드</h3>
      <p>
        한 번에 2000건을 넘으면 <strong>오래된 묶음부터</strong> 나눠 보냅니다.
        묶음 안의 순서는 최신순 그대로입니다. 첫 묶음의 <code>latest</code>는 서버의
        현재 최신(없으면 null)이고, 이후 묶음의 <code>latest</code>는 직전에 보낸
        묶음에서 가장 최신인 기록입니다. 중간에 실패해도 다시 실행하면 서버의
        최신 기록 이후로 빠진 기록만 수집해 올립니다.
      </p>
      <pre><code>{conflictExample}</code></pre>
    </section>

    <section class="panel">
      <h2>오류</h2>
      <p>오류 응답은 <code>{`{ "message": "..." }`}</code> 형태입니다.</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>HTTP</th><th>의미</th></tr></thead>
          <tbody>
            <tr><td>400</td><td>요청 형식 오류, 허용되지 않은 갤러리, 필드 길이 초과</td></tr>
            <tr><td>401</td><td>키가 없거나 잘못됨, 폐기됨, 만료됨</td></tr>
            <tr><td>403</td><td>키에 필요한 권한이 없음</td></tr>
            <tr><td>409</td><td><code>latest_mismatch</code> 또는 <code>operation_locked</code>(다른 작업 실행 중)</td></tr>
            <tr><td>413</td><td>요청 본문이 8MB를 넘음</td></tr>
            <tr><td>429</td><td>요청 제한 초과</td></tr>
            <tr><td>500</td><td>서버 저장 실패</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="panel">
      <h2>모바일 수집 흐름</h2>
      <ol>
        <li><code>GET latest</code>로 서버의 최신 기록을 가져옵니다.</li>
        <li>
          차단 목록을 최신순으로 읽으며 최신 기록과 7개 필드가 모두 같은 행을 만나면
          멈춥니다. 최신 기록이 null이면 전체를 수집합니다.
        </li>
        <li>
          수집한 기록을 2000건 단위로 나눠 오래된 묶음부터
          <code>POST records</code>로 보냅니다. 마지막 묶음에는
          <code>?snapshot=true</code>를 붙입니다.
        </li>
      </ol>
    </section>
  </div>
</section>

<style>
  .docs-page {
    max-width: var(--page-width-default);
    margin: 0 auto;
  }
  h2 {
    margin-top: 0;
  }
  h3 {
    margin: 18px 0 6px;
  }
  pre {
    margin: 12px 0 0;
    padding: 14px 16px;
    overflow-x: auto;
    border: 1px solid var(--border-muted);
    border-radius: 7px;
    font-size: var(--font-size-sm);
    line-height: 1.55;
  }
  code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 0.92em;
  }
  ol {
    margin: 0;
    padding-left: 20px;
    line-height: 1.7;
  }
</style>
