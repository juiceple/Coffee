# 프로젝트 규칙

## DB
- 이 저장소에서 만드는 모든 DB 객체(테이블, 뷰, 함수, 인덱스 등)는 반드시 **`coffee` 스키마** 안에 만든다. `public` 스키마에는 만들지 않는다.
- 마이그레이션은 `create schema if not exists coffee;`로 시작하고, 객체 이름은 `coffee.<이름>`처럼 스키마를 명시한다.
- 서버 코드의 Supabase 클라이언트는 `db: { schema: 'coffee' }`를 사용한다 (`lib/server/items.ts` 참고).
- `coffee` 스키마는 Supabase 대시보드 Settings → API → Exposed schemas에 추가되어 있어야 API로 접근된다.
