/* =============================================================
   성애원 아동자치회 공식 통합 관리 앱 · 설정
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
  APP_SUB: "공식 통합 관리 시스템",
  YEAR: "2027년"
};

/* 6단계 사용자 권한 */
window.SC_ROLES = {
  child: { label: "일반 아동", short: "아동", desc: "공지 열람 · 일정 확인 · 회의 결과 확인 · 생활규칙 확인 · 의견/건의 제출 · 설문/투표 참여" },
  president: { label: "자치회장", short: "회장", desc: "전체 자치회 운영 관리 · 안건 및 회의 관리 · 문서 검토 및 승인 요청 · 임원단 관리" },
  vice_president: { label: "부회장", short: "부회장", desc: "회장 업무 보조 · 회의 및 행사 운영 지원" },
  secretary: { label: "서기", short: "서기", desc: "회의록 작성 · 회의 자료 정리 · 문서 관리" },
  treasurer: { label: "회계", short: "회계", desc: "수입 및 지출 관리 · 후원금 관리 · 회계 보고서 작성" },
  admin: { label: "담당 선생님·관리자", short: "관리자", desc: "문서 검토 · 승인 및 반려 · 사용자 권한 관리 · 전체 운영 현황 확인" }
};

window.SC_ROLE_ORDER = ["child", "president", "vice_president", "secretary", "treasurer", "admin"];

/* 5단계 결재 절차 */
window.SC_APPROVAL_STEPS = ["담당 선생님", "자치회장", "과장", "국장", "원장"];

/* 문서 자료실 9개 고정 분류 */
window.SC_CATEGORIES = [
  { id: 1, name: "성애원 아동 자치회의록 [22~현재]", short: "자치회의록 (22~현재)" },
  { id: 2, name: "성애원 아동 자치회의록 [게시용]", short: "자치회의록 [게시용]" },
  { id: 3, name: "성애원 아동생활 규칙 [개정안 및 시행]", short: "아동생활 규칙" },
  { id: 4, name: "아동 자치회칙 [개정안 및 시행]", short: "아동 자치회칙" },
  { id: 5, name: "임원서류 및 후보", short: "임원서류 및 후보" },
  { id: 6, name: "통장정리 및 사용 내역", short: "통장정리 및 사용 내역" },
  { id: 7, name: "자치회 결과", short: "자치회 결과" },
  { id: 8, name: "컴패션 해외 후원 사업 - 에토", short: "컴패션 에토" },
  { id: 9, name: "프로그램 계획서 및 보고서", short: "프로그램 계획서·보고서" }
];

/* 메뉴별 관리(작성·수정·삭제) 권한 — DB RLS와 같은 기준 */
window.SC_PERMS = {
  notices: ["admin", "president", "vice_president", "secretary"],
  events: ["admin", "president", "vice_president", "secretary"],
  meetings: ["admin", "president", "vice_president", "secretary"],
  minutes: ["admin", "president", "vice_president", "secretary"],
  attendance: ["admin", "president", "vice_president", "secretary"],
  rules: ["admin", "president", "secretary"],
  docs: ["admin", "president", "vice_president", "secretary"],
  officers: ["admin", "president", "vice_president", "secretary"],
  duties: ["admin", "president", "vice_president", "secretary"],
  officerNotices: ["admin", "president", "vice_president", "secretary"],
  officerMeetings: ["admin", "president", "vice_president", "secretary"],
  officerHistory: ["admin", "president", "vice_president", "secretary"],
  finance: ["admin", "president", "treasurer"],
  donations: ["admin", "president", "treasurer"],
  programs: ["admin", "president", "vice_president", "secretary"],
  photos: ["admin", "president", "vice_president", "secretary"],
  suggestionsManage: ["admin", "president", "vice_president", "secretary"],
  surveys: ["admin", "president", "secretary"],
  approvalsCreate: ["admin", "president", "vice_president", "secretary", "treasurer"],
  approveStep2: ["admin", "president"],
  approveOther: ["admin"],
  agendaManage: ["admin", "president", "vice_president", "secretary"],
  roles: ["admin"]
};

/* 8개 메뉴 정의 */
window.SC_MENUS = [
  { id: "home", label: "홈", icon: "i-home", desc: "대시보드 · 공지 · 일정 · 알림 · 결재" },
  { id: "meetings", label: "자치회 운영", icon: "i-hall", desc: "회의 · 안건 · 회의록 · 참석" },
  { id: "rules", label: "회칙 및 규정", icon: "i-charter", desc: "자치회칙 · 아동생활규칙" },
  { id: "docs", label: "문서 자료실", icon: "i-archive", desc: "9개 분류 · 업로드 · 미리보기" },
  { id: "officers", label: "임원단 관리", icon: "i-badge", desc: "2027~2028 임원단 · 업무 · 이력" },
  { id: "finance", label: "회계 및 후원 관리", icon: "i-wallet", desc: "수입 · 지출 · 잔액 · 후원" },
  { id: "programs", label: "활동 및 프로그램", icon: "i-plan", desc: "계획 · 진행 · 사진 · 보고서" },
  { id: "board", label: "알림 및 의견", icon: "i-megaphone", desc: "공지 · 건의 · 제안 · 설문투표" }
];
