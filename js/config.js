/* =============================================================
   성애원 아동자치회 공식 운영 앱 (v2 · 네이비 · 13메뉴) · 설정
   - Supabase 프로젝트: doc-manager-cloud (서울 리전)
   - 이 앱 전용 표: sc_* / 버킷: sc-files (비공개, 서명 URL)
   - 아래 publishable 키는 공개되어도 되는 키입니다.
   ============================================================= */
window.SC_CONFIG = {
  SUPABASE_URL: "https://cscpxqyvtdypttyrlfrz.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_u7v0ZJnps83muvhT73sfew_En8o6PDY",
  BUCKET: "sc-files",
  APP_NAME: "성애원 아동자치회",
  APP_EN: "SEONGAEWON CHILDREN’S COUNCIL",
  APP_SUB: "공식 운영 관리 시스템",
  YEAR: "2027년",
  VERSION: "20261225a"
};

/* 6단계 사용자 역할 */
window.SC_ROLES = {
  admin: { label: "담당 선생님", short: "담당 선생님", desc: "전체 앱 관리 · 계정 관리 · 권한 설정 · 모든 자료 관리" },
  president: { label: "자치회장", short: "회장", desc: "공지사항 · 임원단 · 회의록 · 일정 및 자치회 운영 자료 관리" },
  vice_president: { label: "부회장", short: "부회장", desc: "허용된 운영 자료 열람 및 관리" },
  secretary: { label: "서기", short: "서기", desc: "회의록 작성 및 관리 · 회의 관련 자료 관리" },
  treasurer: { label: "회계", short: "회계", desc: "회계 자료 · 수입 및 지출 · 후원사업 관련 자료 관리" },
  child: { label: "일반 아동", short: "아동", desc: "공개된 공지사항 · 일정 · 게시용 회의록 · 현행 회칙 및 생활규칙 열람" }
};

window.SC_ROLE_ORDER = ["admin", "president", "vice_president", "secretary", "treasurer", "child"];

window.SC_ACTIONS = [["view", "열람"], ["create", "등록"], ["update", "수정"], ["delete", "삭제"]];

/* 전체 13개 메뉴 */
window.SC_MENUS = [
  { id: "home", label: "홈", icon: "i-home", desc: "자치회 환영 · 최신 공지 · 다가오는 일정 · 운영 현황" },
  { id: "notices", label: "공지사항", icon: "i-megaphone", desc: "공지 작성 · 중요 공지 상단 고정 · 파일 첨부" },
  { id: "officers", label: "임원단", icon: "i-badge", desc: "회장 · 부회장 · 서기 · 회계 · 역대 임원 · 임명장" },
  { id: "minutes", label: "회의록", icon: "i-clipboard", desc: "회의 차수 · 참석자 · 안건별 논의 및 결과 · 게시용 구분" },
  { id: "charter", label: "회칙 관리", icon: "i-book", desc: "현행 회칙 · 개정안 · 개정 이력 · 이전 버전" },
  { id: "life", label: "생활규칙 관리", icon: "i-listcheck", desc: "현행 생활규칙 · 개정안 · 시행일 · 개정 이력" },
  { id: "calendar", label: "일정 관리", icon: "i-calendar", desc: "월별 달력 · 정기 자치회의 · 행사 · 프로그램 일정" },
  { id: "docs", label: "자료실", icon: "i-archive", desc: "9개 고정 분류 · 업로드 · 다운로드 · 미리보기 · 검색" },
  { id: "programs", label: "프로그램 관리", icon: "i-plan", desc: "프로그램 계획서 · 활동 사진 · 결과 보고서" },
  { id: "finance", label: "회계 관리", icon: "i-wallet", desc: "수입 · 지출 · 잔액 자동 계산 · 통장 사용 내역" },
  { id: "sponsorship", label: "후원사업 관리", icon: "i-heart", desc: "컴패션 해외 아동 후원사업 - 에토" },
  { id: "elections", label: "선거 관리", icon: "i-ballot", desc: "후보자 명단 · 선거 일정 · 찬반 투표 결과 · 역대 기록" },
  { id: "members", label: "회원 및 권한 관리", icon: "i-shield", desc: "계정 관리 · 역할별 메뉴 접근·등록·수정·삭제 권한 설정" }
];

/* 자료실 9개 고정 분류 */
window.SC_CATEGORIES = [
  { id: 1, name: "성애원 아동자치회의록 [22~현재]", short: "자치회의록 (22~현재)" },
  { id: 2, name: "성애원 아동자치회의록 [게시용]", short: "자치회의록 [게시용]" },
  { id: 3, name: "성애원 아동생활 규칙 [개정안 및 시행]", short: "아동생활 규칙" },
  { id: 4, name: "아동 자치회칙 [개정안 및 시행]", short: "아동 자치회칙" },
  { id: 5, name: "임원서류 및 후보", short: "임원서류 및 후보" },
  { id: 6, name: "통장정리 사용 내역", short: "통장정리 사용 내역" },
  { id: 7, name: "자치회 결과", short: "자치회 결과" },
  { id: 8, name: "컴패션 해외 후원 사업 - 에토", short: "컴패션 에토" },
  { id: 9, name: "프로그램 계획서 및 보고서", short: "프로그램 계획서·보고서" }
];

/* 분류 6·8 은 각각 회계·후원 열람 권한이 있어야 보인다(DB RLS 와 같은 기준) */
window.SC_CAT_LINK = { 6: "finance", 8: "sponsorship" };

window.SC_POSITIONS = ["회장", "부회장", "서기", "회계"];
window.SC_EVENT_KINDS = ["정기 자치회의", "행사", "프로그램", "교육", "기타"];
window.SC_RULE_STATUS = ["현행", "개정안", "이전"];
