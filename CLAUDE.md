# 심야 책방 (독서 기록 PWA)

- 기획서와 디자인 규칙: https://claude.ai/artifact/PWZCUzfhTwdzE4phYLKHuw
- 화면 시안: https://claude.ai/artifact/HvEJbcNAZCtt7ntZ625hhD

## 개발 규칙

- 한 번에 한 기능씩 구현하고, 동작을 확인받은 뒤 다음으로 넘어간다.
- 설계를 바꾸거나 라이브러리를 추가할 때는 이유를 먼저 설명하고 확인받는다.
- 데이터 처리 함수는 `process`, 이벤트 처리 함수는 `handle`로 시작한다.
- 불필요한 추상화보다 단순한 인라인 로직을 우선한다.
- 도서 API(YES24)는 서버에서만 호출한다. 비밀값은 환경변수로만 넣고 커밋하지 않는다.
- 날짜 집계는 Asia/Seoul 기준이다.
- 모든 조회와 수정은 로그인한 사람의 `userId`로 거른다.
- 테이블을 추가하는 마이그레이션에는 `ENABLE ROW LEVEL SECURITY`를 함께 넣는다. Supabase의 자동 API로 데이터가 열리는 것을 막기 위해서다.
