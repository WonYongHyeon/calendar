# 해블린 캘린더

해블린의 방송 상태와 일정을 확인하고, 소개 페이지·노래책·방송용 룰렛을 이용하는 팬 사이트예요. Next.js App Router로 만들었고 Cloudflare Workers에 배포해요.

## 로컬에서 실행하기

```bash
npm install
npm run dev
```

개발 서버는 기본적으로 [http://localhost:3000](http://localhost:3000)에서 열려요. 로컬 환경변수는 프로젝트 루트의 `.env.local`에 넣어 주세요. 이 파일은 Git에 포함되지 않아요.

```dotenv
POSTGRES_URL=postgresql://...
LIVE_CHECK=치지직_채널_ID
YOUTUBE_API_KEY=유튜브_API_키
SONGBOOK_PUBLISHED_CSV_URL=https://docs.google.com/spreadsheets/d/e/.../pub?output=csv
SONGBOOK_APPS_SCRIPT_URL=https://script.google.com/macros/s/.../exec
SONGBOOK_WRITE_SECRET=같은_비밀키를_Apps_Script에도_저장
```

`SONGBOOK_PUBLISHED_CSV_URL`은 생략하면 코드에 지정된 공개 CSV 주소를 사용해요. 노래 추가 기능을 쓰려면 `SONGBOOK_APPS_SCRIPT_URL`과 `SONGBOOK_WRITE_SECRET`도 설정해야 해요.

## 데이터 연결

- **일정·관리자·홈 이미지:** PostgreSQL 데이터베이스를 사용해요. `POSTGRES_URL`에 연결 문자열을 설정해 주세요.
- **방송 상태:** 치지직 채널 ID를 `LIVE_CHECK`에 설정해요.
- **방송 제목 이력:** Cloudflare Cron Worker가 매분 방송 상태와 방제를 확인해요. 방제가 바뀌거나 방송이 시작·종료되면 Neon의 `broadcast_title_history` 테이블에 기록하고, 직전 상태는 Workers KV에 저장해요. 준비 방법은 아래를 참고해 주세요.
- **주간 방송 영상:** YouTube Data API 키를 `YOUTUBE_API_KEY`에 설정해요.
- **노래책:** Google 시트의 공개 CSV를 읽고, 관리자 등록은 Apps Script 웹 앱을 통해 시트에 추가해요. Apps Script 코드는 [`scripts/songbook-google-apps-script.js`](scripts/songbook-google-apps-script.js)에 있어요. 시트 열은 `분류 / 가수 / 제목 / 비고 / 이미지 주소` 순서로 사용해요.
- **홈 이미지 테이블:** 새 데이터베이스에는 [`sql/create_home_gallery_items.sql`](sql/create_home_gallery_items.sql)을 적용해요. 기존 테이블을 최신 구조로 바꿀 때는 [`sql/migrate_home_gallery_nickname_to_registered_at.sql`](sql/migrate_home_gallery_nickname_to_registered_at.sql)을 한 번 실행해요. 이 마이그레이션은 기존 닉네임 열을 삭제하고 등록일 열을 추가해요.

## Cloudflare 배포

Cloudflare 프로젝트의 **Settings → Variables and Secrets**에 운영용 변수를 등록해 주세요. 비밀값은 Secret으로 저장하고 저장소에는 올리지 마세요. Cloudflare 런타임 변수 변경 후에는 새 배포가 필요해요.

```bash
npm run deploy
```

이 명령은 OpenNext 빌드 후 Wrangler로 배포해요. Cloudflare 배포 권한이 설정된 환경에서 실행해 주세요.

## 방송 제목 변경 기록 설정

1. 새 데이터베이스에서는 Neon SQL Editor에서 [`sql/create_broadcast_title_history.sql`](sql/create_broadcast_title_history.sql)을 실행해요. 기존 테이블을 쓰고 있다면 [`sql/migrate_broadcast_title_history_lifecycle_events.sql`](sql/migrate_broadcast_title_history_lifecycle_events.sql)과 [`sql/migrate_broadcast_title_history_category.sql`](sql/migrate_broadcast_title_history_category.sql)을 실행해 `event_type` 및 `live_category` 열을 추가해요.
2. 터미널에서 KV 네임스페이스를 만들어요.

   ```bash
   npx wrangler kv namespace create TITLE_STATE
   ```

   출력된 ID를 `wrangler.broadcast-monitor.jsonc`의 `REPLACE_WITH_KV_NAMESPACE_ID` 자리에 넣어요. 이 KV는 마지막 방송 상태 한 건만 기억해요.

3. 별도 Worker에 치지직 채널 ID와 Neon 연결 주소를 Secret으로 등록하고 배포해요.

   ```bash
   npx wrangler secret put LIVE_CHECK --config wrangler.broadcast-monitor.jsonc
   npx wrangler secret put POSTGRES_URL --config wrangler.broadcast-monitor.jsonc
   npm run deploy:title-monitor
   ```

   Secret 등록 시 기존 Cloudflare 앱에서 사용하는 `LIVE_CHECK` 채널 ID와 Neon의 `POSTGRES_URL` 값을 입력해요. 배포 후 Cron Trigger가 매분 실행돼요. 방송 시작·종료, 방제 변경, 카테고리 변경을 DB에 기록하고, 오프라인이면 KV 상태를 초기화해 다음 방송의 같은 제목도 새 기록으로 남겨요. 홈 화면에는 최근 기록 6개를 표시해요.

## 프로젝트 구조

- `components/MainLanding.js`: 상단 탭과 홈·프로필·일정표·노래책·방송도구 화면
- `components/Calendar.js`, `components/ScheduleModal.js`: 월간 일정표와 일정 편집
- `components/RouletteTool.js`, `components/RouletteControls.js`, `components/RouletteCanvas.js`: 방송용 룰렛
- `src/app/api/`: 로그인, 일정, 방송 상태, 노래책, 홈 이미지 API
- `src/app/main.module.css`, `components/*.module.css`: 각 화면의 스타일
- `src/app/globals.css`: 전역 스타일과 공통 디자인 토큰
- `sql/`: 데이터베이스 테이블 생성 및 마이그레이션 SQL

## 화면 스타일 수정

전역 색상, 간격, 둥근 모서리 값은 `src/app/globals.css`의 `:root` 토큰에서 관리해요. 예를 들면 `--color-brand`, `--space-4`, `--radius-card`를 바꾸면 해당 토큰을 사용하는 화면의 스타일이 함께 바뀌어요.

## 네이버 카페 대문에 주간 일정표 넣기

주간 일정 이미지는 네이버의 `cafe_wa740` 출력 폭에 맞춰 740×300px로 만들어요. 표시 폭도 740px로 고정해 카페 HTML 영역의 폭에 따라 작아지지 않게 합니다. 카페 대문 HTML에 아래 코드를 넣어 주세요.

```html
<div style="width:100%;max-width:828px;margin:0 auto;background:#f7f8ff;text-align:center">
  <img
    id="weekly-schedule"
    src="https://calendar.haevelyn.workers.dev/week/image?format=png"
    width="740"
    alt="주간 일정표"
    style="display:block;width:740px;height:auto;margin:0 auto"
  >
</div>
```

일정표를 수정한 뒤에는 PNG 갱신 워크플로가 740×300 PNG를 Cloudflare KV에 올려요. 운영 주소가 PNG를 반환하는지 확인하려면 `/week/image?format=png`를 열고 응답의 `Content-Type`이 `image/png`인지 확인해 주세요.
