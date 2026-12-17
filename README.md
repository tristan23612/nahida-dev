# Nahida

Tristan의 개인 공간에 오신 것을 환영합니다.
SvelteKit 3, Svelte 5, TypeScript, Better Auth, Cloudflare Workers를 사용합니다. 웹 화면과 `/api/*` 엔드포인트는 `nahida-dev` Worker에 배포하고, 정기 아카이브 수집은 `nahida-archive-cron` Worker가 처리합니다.

## 페이지

- `/`: 홈
- `/archive`: 차단 기록, 갤러리별 보기, 열별 검색, 복사 및 기록 탐색
- `/login`, `/signup`, `/forgot-password`, `/reset-password`: 이메일·비밀번호, GitHub, 패스키 인증
- `/account`: 패스키, 로그인 기기, 계정 삭제
- `/admin`: 관리자 대시보드와 최근 30일 작업 내역
- `/admin/archive`: 열람 승인, 공유 토큰, 초기 스냅샷, 수동 수집
- `/api/archive/data`, `/api/archive/refresh-status`: 권한 또는 공유 토큰으로 보호되는 JSON API

## Cloudflare 리소스

`cloudflare.config.ts`와 `wrangler.jsonc`는 아래 기존 리소스를 사용하도록 설정되어 있습니다.

| Binding | Cloudflare 리소스            | 용도                                     |
| ------- | ---------------------------- | ---------------------------------------- |
| `DB`    | `nahida-dev-db`              | `archive_data`와 계정·세션·관리자 데이터 |
| `KV`    | `nahida-dev-archive-data-kv` | `snapshot`, `refresh-status`             |

현재 `nahida-dev-db`에는 기존 아카이브 기록을 `archive_data`로 가져왔고, 계정 및 관리자 테이블 마이그레이션도 적용했습니다. 새 환경을 만들 때는 D1을 확인한 뒤 다음을 실행합니다.

```powershell
npx.cmd wrangler d1 migrations apply nahida-dev-db --remote
```

기존 D1의 `archive_data`와 `worker_operation_lock`은 `IF NOT EXISTS`로 보존됩니다. 운영 DB를 새로 만들거나 마이그레이션을 다시 적용하기 전에는 대상 D1 이름과 ID를 확인하세요.

## 웹 앱 배포

1. GitHub에 이 저장소를 올리고 Cloudflare Workers Builds에서 연결합니다.
2. 저장소 루트 디렉터리, 빌드 명령 `npm run build`, 배포 명령 `npx cf deploy --prebuilt --force`를 지정합니다. 패키지 설치는 `npm ci`를 사용합니다. 이 프로젝트는 `.cloudflare/output`을 생성하므로 배포에는 Wrangler가 아니라 Cloudflare CLI(`cf`)를 사용합니다. `cloudflare.config.ts`를 Worker 설정의 기준으로 사용합니다.
3. 최초 배포 전 또는 Cloudflare Worker 설정에서 아래 앱 변수와 Secrets를 입력합니다.
4. `nahida.dev`를 앱 Worker에 연결하고, 그 HTTPS 주소를 `BETTER_AUTH_URL`에 설정해 앱을 배포합니다. 이 설정은 `workers.dev` 및 버전 미리보기 주소를 비활성화합니다.
5. GitHub OAuth callback URL, Turnstile 허용 호스트, Resend 발신 도메인이 배포 주소와 일치하는지 확인합니다.

### 앱 변수

Cloudflare Worker의 Variables and Secrets에 일반 변수로 등록합니다.

| 이름                        | 값                                                                      |
| --------------------------- | ----------------------------------------------------------------------- |
| `BETTER_AUTH_URL`           | 앱의 실제 HTTPS origin. 예: `https://nahida-dev.<계정>.workers.dev`     |
| `GITHUB_CLIENT_ID`          | GitHub OAuth App의 Client ID                                            |
| `RESEND_FROM`               | Resend에서 검증한 발신 주소                                             |
| `PUBLIC_TURNSTILE_SITE_KEY` | Turnstile Site Key                                                      |
| `GALLERIES_JSON`            | 수집 갤러리 설정. 기본값은 `[{"id":"onshinproject","path":"mgallery"}]` |
| `MAX_CRAWL_PAGES`           | 갱신 시 확인할 최대 페이지 수. 기본값 `20`                              |

### 앱 Secrets

Cloudflare에서 **Secret** 유형으로 등록합니다. 값은 저장소에 올리거나 공유하지 마세요.

| 이름                        | 용도                                             |
| --------------------------- | ------------------------------------------------ |
| `AUTH_SECRET`               | Better Auth 서명·암호화 키. 무작위 값, 최소 32자 |
| `GITHUB_CLIENT_SECRET`      | GitHub OAuth App의 Client Secret                 |
| `RESEND_API_KEY`            | 인증 메일 전송                                   |
| `TURNSTILE_SECRET_KEY`      | Turnstile 서버 검증                              |
| `DC_USER_ID`, `DC_PASSWORD` | 아카이브 수집 로그인                             |

GitHub OAuth callback은 다음 주소입니다.

```text
${BETTER_AUTH_URL}/api/auth/callback/github
```

Turnstile은 회원가입·로그인·비밀번호 재설정 같은 계정 인증에 적용합니다. 아카이브 조회에는 적용하지 않습니다.

## 예약 수집 Worker 배포

SvelteKit Cloudflare 어댑터는 `scheduled()` handler를 생성하지 않으므로 예약 수집은 별도 Worker로 구성했습니다. `cron/wrangler.jsonc`는 매일 `15:00 UTC`(한국 시간 자정)에 실행되며, 앱과 같은 D1 잠금을 사용합니다.

PowerShell에서 Wrangler에 로그인하고 Cron Worker 전용으로 수집 계정 Secrets를 등록한 다음 배포합니다.

```powershell
npx.cmd wrangler login
npx.cmd wrangler secret put DC_USER_ID --config cron/wrangler.jsonc
npx.cmd wrangler secret put DC_PASSWORD --config cron/wrangler.jsonc
npm run deploy:cron
```

이 Secrets는 웹 앱 Worker에도 별도로 등록해야 수동 수집이 동작합니다. 기존 `dcbanlist-worker`의 Cron은 새 예약 Worker를 켜기 직전에 끄세요. 두 DB는 별도 잠금을 쓰므로 Cron을 동시에 실행하면 중복 수집될 수 있습니다. 이전 D1/KV는 전환을 확인할 때까지 보존합니다.

## 최초 관리자 지정 및 첫 실행

1. 사이트에 가입해 본인 계정을 만듭니다. 이메일·비밀번호 가입은 확인 메일 인증을 마치고, GitHub 가입은 본인 GitHub 계정으로 로그인합니다.
2. Cloudflare 대시보드에서 `nahida-dev-db`의 D1 Console을 열고 먼저 계정을 확인합니다.

   ```sql
   SELECT id, email, role, emailVerified FROM user;
   ```

3. 본인 계정의 ID와 이메일이 맞는지 확인한 다음 그 계정만 관리자로 지정합니다. `<USER_ID>`와 `<YOUR_EMAIL>`을 실제 값으로 바꿔 실행합니다.

   ```sql
   UPDATE user
   SET role = 'admin', updatedAt = CAST(strftime('%s', 'now') AS INTEGER) * 1000
   WHERE id = '<USER_ID>' AND email = '<YOUR_EMAIL>' AND emailVerified = 1;
   ```

4. 변경된 행이 1개인지 확인하고 로그아웃한 뒤 다시 로그인합니다. `/admin`에 접속해 관리자 권한을 확인합니다. 가입자가 먼저 생겨도 기본 권한은 `user`이며, 관리자 권한은 위와 같이 운영자가 지정합니다.
5. `/admin/archive`에서 **현재 D1에서 스냅샷 생성**을 실행합니다. 새 KV에 기존 기록을 복사할 필요는 없습니다. 스냅샷은 D1에서 다시 만듭니다.
6. 같은 화면에서 공유 열람 토큰을 설정합니다. 토큰 원문은 다시 볼 수 없으며 D1에는 해시만 저장됩니다.
7. 필요하면 열람 계정을 승인하고 수동 수집을 실행해 상태를 확인합니다.
8. 예약 Worker를 활성화하고 기존 Worker의 Cron을 중단합니다.

## 개발 및 점검

`.dev.vars.example`을 참고해 `.dev.vars`를 만들고 로컬 값을 설정합니다. `.dev.vars`는 Git에서 제외됩니다. 비밀값은 로컬과 운영에 서로 다른 값을 사용하세요.

```sh
npm ci
npm run dev
npm run check
npm run build
```

## 데이터 및 운영 정책

- 조회 API 응답은 캐시하지 않습니다. KV 스냅샷은 수집 성공 후 갱신합니다.
- 공유 토큰은 URL 쿼리에 유지되며 서버 세션이나 쿠키로 저장하지 않습니다.
- 관리자 작업 이력은 최근 30일만 보관합니다.
- 계정 삭제는 즉시 처리됩니다.
