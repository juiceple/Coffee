# 자취방 허브

커피 추출/시음 기록 + 음식 레시피를 모아두는 개인 허브. AI(MCP)로 레시피를 저장·검색할 수 있습니다.
(Next.js App Router + TypeScript, Supabase)

```bash
npm install
npm run dev     # http://localhost:3000
```

- `/` 허브 홈 · `/coffee` 커피 · `/food` 음식 레시피 · `/mcp` AI용 MCP 엔드포인트 · `/api/items` 사이트용 REST

## 저장 모드
기본값은 **localStorage**(`NEXT_PUBLIC_STORAGE=local`): 이 기기 브라우저에만 저장되며 AI는 접근할 수 없습니다.

## AI 연동 켜기
1. Supabase에 `supabase/migrations/0002_hub_items.sql` 적용 (냉장고·식단·생활·원두 재고를 쓰려면 `0003_more_kinds.sql`도 적용) (`coffee` 스키마의 `hub_items` 테이블, RLS 켜짐·정책 없음 → 서버 키로만 접근). 적용 후 Supabase 대시보드 Settings → API → **Exposed schemas**에 `coffee`를 추가하세요
2. 환경변수 설정 (로컬은 `.env.local`, 배포는 호스팅 서비스의 환경변수):
   `NEXT_PUBLIC_STORAGE=api`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `HUB_TOKEN`(16자 이상 비밀 문자열)
3. 사이트에 처음 들어가면 `HUB_TOKEN` 입력창이 뜹니다. 기존 커피 기록은 기록 탭 → 백업 내보내기/가져오기로 옮기세요.
4. AI 연결 (예: Claude Code):
   ```bash
   claude mcp add --transport http jachwi https://<내-사이트>/mcp --header "Authorization: Bearer <HUB_TOKEN>"
   ```
   헤더를 못 넣는 클라이언트는 `https://<내-사이트>/mcp?key=<HUB_TOKEN>` 도 됩니다(주소가 로그에 남을 수 있어 헤더 권장).

제공 도구: `search_recipes`, `get_recipe`, `save_food_recipe`, `save_coffee_recipe`, `delete_recipe`

> 보안: `SUPABASE_SERVICE_ROLE_KEY`는 서버에서만 쓰이며 브라우저로 나가지 않습니다. `HUB_TOKEN`이 없거나 16자 미만이면 모든 API/MCP 요청이 거부됩니다.
> 주의: 사이트 UI는 토큰을 브라우저 localStorage에 저장하므로 개인 기기에서만 사용하세요.

## 유튜브에서 레시피 가져오기
홈의 “유튜브에서 레시피 가져오기”에 영상 링크를 넣으면 자막(Supadata) → AI(Claude) 정리 → 음식/커피 레시피로 자동 저장됩니다. 환경변수 `SUPADATA_API_KEY`, `HUB_TOKEN`, 그리고 AI 키 `GEMINI_API_KEY`(Google AI Studio 무료 키) 또는 `ANTHROPIC_API_KEY`가 필요합니다. 둘 다 있으면 무료인 Gemini를 먼저 쓰고 실패 시 Claude로 넘어가며(`RECIPE_AI_PROVIDER`로 고정 가능, 모델은 `GEMINI_MODEL`), 또, 자막이 있는 영상만 지원합니다(AI 전사는 비용 때문에 하지 않음).

상세: 링크 여러 개/재생목록/채널 일괄 가져오기, 이미 저장한 영상 자동 건너뛰기, 영상 1개일 때 저장 전 미리보기·수정, 썸네일·제목·채널 저장, 음식 단계별 영상 시점 링크, 인분(배수) 조절, 🛒 장보기 목록, 커피 원두량 환산과 ⏱ 타이머 시작, MCP `import_youtube_recipe` 도구(링크만 주면 AI가 저장).

## 냉장고 · 식단 · 생활 · 원두 재고
- 🧊 `/pantry` 냉장고 재고(유통기한 임박 순) + **오늘 뭐 해먹지** 추천(저장한 레시피와 재고 비교, 기본 양념은 있다고 간주)
- 📅 `/plan` 주간 식단, 이 주 장보기(냉장고에 있는 재료는 제외), 먹음 체크 → 요리 기록
- 🍽 음식 탭의 "해먹었어요"로 별점·메모를 남기면 레시피에 횟수·평균이 표시
- 🏠 `/life` 고정지출(다음 결제일·월 합계) · 집안일 주기 · 물건/소모품(보증·교체 시기)
- ☕ 커피 → 원두 탭: 원두 재고(로스팅 후 경과일·남은 양) + 원두별 베스트 레시피 + "이 원두로 추출"
- 홈 상단 "오늘 챙길 것"에 임박·지연 항목 모음. MCP 도구: list_pantry · save_pantry_item · remove_pantry_item · suggest_meals · log_cooked
- 서버 저장 모드(`NEXT_PUBLIC_STORAGE=api`)에서는 `0003_more_kinds.sql`을 먼저 적용해야 새 종류가 저장됩니다. 로컬 모드는 바로 동작합니다.

## 영수증 · 자동 차감 · 알림 · 조리 모드 · 전체 백업
- 🧾 냉장고 화면 "영수증·장 본 사진으로 추가": 사진 → AI(Gemini 무료/Claude)가 식재료와 보관 일수를 추정 → 확인·수정 후 한꺼번에 추가
- 🍽 "해먹었어요"/식단의 "먹음" 뒤에 쓴 재료를 냉장고에서 뺄지 제안(단위가 같아 계산 가능한 것은 자동 계산, 나머지는 수동 확인)
- 👩‍🍳 레시피의 "조리 모드": 큰 글씨 단계별 화면, 화면 꺼짐 방지, 단계 속 시간("3분")으로 타이머
- 🔔 아침 알림: `/api/notify` + `vercel.json` 크론(매일 07:00 KST). `TELEGRAM_BOT_TOKEN`+`TELEGRAM_CHAT_ID` 또는 `NOTIFY_WEBHOOK_URL`, 그리고 `CRON_SECRET` 필요. 홈의 "아침 알림"에서 테스트 전송
- 💾 홈의 "백업 · 복원 (전체)": 모든 종류를 한 파일로 내보내기/가져오기(같은 항목은 덮어씀)
