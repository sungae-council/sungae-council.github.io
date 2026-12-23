/* =============================================================
   화면 ① 홈(대시보드 · 결재 문서함 · 구성원 관리) + ② 자치회 운영
   ============================================================= */
window.Views = window.Views || {};

/* ---------------- 공통 표시 도우미 ---------------- */
window.V = (function () {
  const U = window.U;
  const parseD = (s) => {
    if (!s) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s));
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(s);
    return isNaN(d) ? null : d;
  };
  const pad = (n) => String(n).padStart(2, "0");
  const V = { parseD };
  V.koDay = (s) => {
    const d = parseD(s);
    return d ? `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.` : "";
  };
  V.koDT = (s) => {
    const d = parseD(s);
    if (!d) return "";
    const src = String(s);
    const hasTime = /\d{2}:\d{2}/.test(src.slice(11));
    if (!hasTime) return `${d.getFullYear()}. ${pad(d.getMonth() + 1)}. ${pad(d.getDate())}`;
    return `${d.getFullYear()}. ${pad(d.getMonth() + 1)}. ${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };
  V.ago = (s) => {
    const d = parseD(s);
    if (!d) return "";
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return "방금";
    if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`;
    return V.koDay(s);
  };
  V.todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  V.monthKey = (s) => String(s || "").slice(0, 7);
  V.money = (n) => (Number(n) || 0).toLocaleString("ko-KR");
  V.badge = (text, cls) => `<span class="badge ${cls || ""}">${U.esc(text)}</span>`;
  V.empty = (title, desc, btn) => `<div class="empty"><b>${U.esc(title)}</b>${desc ? U.esc(desc) : ""}${btn ? `<div>${btn}</div>` : ""}</div>`;
  V.opt = (list, val) => list.map((o) => {
    const v = typeof o === "string" ? o : o.v;
    const l = typeof o === "string" ? o : o.l;
    return `<option value="${U.attr(v)}"${String(val) === String(v) ? " selected" : ""}>${U.esc(l)}</option>`;
  }).join("");
  V.field = (label, html) => `<label class="form-label">${U.esc(label)}</label>${html}`;
  V.filterText = (...parts) => U.attr(parts.filter(Boolean).join(" ").toLowerCase());
  V.wireFilter = (root) => {
    root.querySelectorAll("[data-filter-input]").forEach((inp) => {
      const scope = inp.closest("[data-filter-scope]") || root;
      const sel = inp.dataset.filterTarget || ".js-filter";
      inp.addEventListener("input", () => {
        const q = inp.value.trim().toLowerCase();
        scope.querySelectorAll(sel).forEach((it) => {
          it.hidden = !!q && !(it.dataset.filterText || "").includes(q);
        });
      });
    });
    root.querySelectorAll("[data-filter-select]").forEach((sel) => {
      const scope = sel.closest("[data-filter-scope]") || root;
      const target = sel.dataset.filterTarget || ".js-filter";
      sel.addEventListener("change", () => {
        const v = sel.value;
        const key = sel.dataset.filterKey;
        scope.querySelectorAll(target).forEach((it) => {
          const val = key ? (it.dataset[key] || "") : "";
          it.hidden = v !== "전체" && val !== v;
        });
      });
    });
  };
  V.roleBadge = (r) => {
    const cls = r === "admin" ? "solid" : (r === "child" ? "gray" : "green");
    return V.badge(store.roleLabel(r), cls);
  };
  V.statusBadge = (s) => {
    const map = {
      "예정": "blue", "완료": "green", "취소": "gray", "진행중": "amber", "승인완료": "green", "반려": "red",
      "가결": "green", "부결": "red", "보류": "amber", "심의중": "blue", "제안": "gray",
      "재임": "green", "퇴임": "gray", "공석": "amber",
      "접수": "blue", "검토중": "amber", "처리완료": "green", "마감": "gray",
      "계획": "blue", "진행": "amber", "중단": "red", "참석": "green", "불참": "red", "지각": "amber", "결석": "gray"
    };
    return V.badge(s, map[s] || "gray");
  };
  return V;
})();

(function () {
  const U = window.U;
  const V = window.V;
  const $ = U.$;
  const esc = U.esc;

  const reload = () => App.render();

  /* =====================================================================
     공지 상세 보기 (공용)
     ===================================================================== */
  const openNotice = (n) => {
    U.modal({
      title: n.title, wide: true,
      body: `<div class="row-sub" style="margin-bottom:10px">${V.badge(n.category === "공지" ? "공지사항" : n.category, n.category === "일정변경" ? "amber" : "green")} ${n.is_pinned ? V.badge("중요", "red") : ""} <span>${esc(n.author_name || "")}</span><span>${V.koDT(n.created_at)}</span></div>
        <div class="appr-body">${esc(n.body || "")}</div>`,
      buttons: [{ label: "닫기" }]
    });
  };
  window.openNoticeModal = openNotice;

  /* ---------------- 일정(이벤트) 등록·수정 ---------------- */
  const openEventForm = (e) => {
    if (!store.can("events")) { U.toast("일정을 등록할 권한이 없습니다."); return; }
    U.modal({
      title: e ? "주요 일정 수정" : "주요 일정 등록", wide: true,
      body: `${V.field("일정명", `<input class="input" id="evTitle" value="${U.attr(e ? e.title : "")}" placeholder="예: 자치회 체육대회">`)}
        <div class="form-row">${V.field("날짜", `<input class="input" type="date" id="evDate" value="${U.attr(e && e.event_date ? e.event_date : V.todayStr())}">`)}${V.field("종류", `<select class="input" id="evKind">${V.opt(["행사", "회의", "프로그램", "교육", "기타"], e ? e.kind : "행사")}</select>`)}</div>
        <div class="form-row-3">${V.field("시작 시간", `<input class="input" type="time" id="evStart" value="${U.attr(e ? e.start_time || "" : "")}">`)}${V.field("종료 시간", `<input class="input" type="time" id="evEnd" value="${U.attr(e ? e.end_time || "" : "")}">`)}${V.field("장소", `<input class="input" id="evLoc" value="${U.attr(e ? e.location || "" : "")}" placeholder="장소">`)}</div>
        ${V.field("설명", `<textarea class="input" id="evDesc" rows="3" placeholder="일정 안내">${esc(e ? e.description || "" : "")}</textarea>`)}`,
      buttons: [
        ...(e ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.confirm("이 일정을 삭제할까요?"))) return false; try { await store.remove("sc_events", e.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (err) { U.toast(err.message, "error"); return false; } } }] : []),
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const title = $("#evTitle").value.trim();
          if (!title) { U.toast("일정명을 입력해 주세요.", "error"); return false; }
          const row = { title, event_date: $("#evDate").value, start_time: $("#evStart").value, end_time: $("#evEnd").value, location: $("#evLoc").value.trim(), kind: $("#evKind").value, description: $("#evDesc").value.trim() };
          try { if (e) await store.update("sc_events", e.id, row); else await store.insert("sc_events", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
          catch (err) { U.toast(err.message, "error"); return false; }
        } }
      ]
    });
  };
  window.openEventForm = openEventForm;

  /* =====================================================================
     ① 홈
     ===================================================================== */
  Views.home = async (root) => {
    const tab = App.state.tabs.home;
    const tabs = [["dash", "대시보드"], ["approvals", "결재 문서함"]].concat(store.can("roles") ? [["members", "구성원 관리"]] : []);
    root.innerHTML = `<div class="tabs" role="tablist">${tabs.map(([id, l]) => `<button type="button" class="tab${tab === id ? " active" : ""}" data-htab="${id}">${l}</button>`).join("")}</div><div id="homeBody"></div>`;
    root.querySelectorAll("[data-htab]").forEach((b) => b.addEventListener("click", () => App.setTab("home", b.dataset.htab)));
    const body = $("#homeBody");
    if (tab === "approvals") return Views.homeApprovals(body);
    if (tab === "members") return Views.homeMembers(body);
    return Views.homeDash(body);
  };

  /* ---------------- 홈 · 대시보드 ---------------- */
  Views.homeDash = async (root) => {
    const [notices, events, meetings, minutes, approvals, steps, docs] = await Promise.all([
      store.list("sc_notices", { order: "created_at" }),
      store.list("sc_events", { order: "event_date", asc: true }),
      store.list("sc_meetings", { order: "meeting_date", asc: true }),
      store.list("sc_minutes", { order: "created_at", limit: 30 }),
      store.list("sc_approvals", { order: "created_at" }),
      store.list("sc_approval_steps", { order: "step", asc: true }),
      store.list("sc_docs", { order: "created_at", limit: 30 })
    ]);
    const now = new Date();
    const today = V.todayStr();
    const thisMonthEvents = events.filter((e) => { const d = V.parseD(e.event_date); return d && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); });
    const upcoming = meetings.filter((m) => m.status === "예정" && String(m.meeting_date) >= today).sort((a, b) => String(a.meeting_date).localeCompare(String(b.meeting_date)));
    const pending = approvals.filter((a) => a.status === "진행중");
    const recentNotices = notices.slice().sort((a, b) => (Number(b.is_pinned) - Number(a.is_pinned)) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 5);
    const stepLabel = (a) => window.SC_APPROVAL_STEPS[(a.current_step || 1) - 1];
    const stepDone = (a) => steps.filter((s) => s.approval_id === a.id && s.status === "승인").length;

    const miniNotice = (n) => `<button type="button" class="mini-item" data-notice="${n.id}"><span class="mini-ico"><svg class="ic"><use href="#i-megaphone"/></svg></span><span class="t">${esc(n.title)}</span><span class="d">${V.koDay(n.created_at)}</span></button>`;
    const miniEvent = (e) => `<button type="button" class="mini-item" data-event="${e.id}"><span class="mini-ico"><svg class="ic"><use href="#i-calendar"/></svg></span><span class="t">${esc(e.title)}</span><span class="d">${V.koDay(e.event_date)}${e.location ? " · " + esc(e.location) : ""}</span></button>`;
    const miniMeeting = (m) => `<div class="mini-item" style="cursor:default"><span class="mini-ico"><svg class="ic"><use href="#i-hall"/></svg></span><span class="t">${esc(m.title)}</span><span class="d">${V.koDay(m.meeting_date)} ${esc(m.start_time || "")}</span></div>`;
    const miniMinute = (m) => `<div class="mini-item" style="cursor:default"><span class="mini-ico"><svg class="ic"><use href="#i-doc"/></svg></span><span class="t">${esc(m.title)}</span><span class="d">${V.koDay(m.meeting_date || m.created_at)}</span></div>`;
    const miniAppr = (a) => `<button type="button" class="mini-item" data-appr="${a.id}"><span class="mini-ico"><svg class="ic"><use href="#i-send"/></svg></span><span class="t">${esc(a.title)}</span><span class="d">${esc(stepLabel(a))} ${stepDone(a)}/5</span></button>`;

    const alerts = [];
    recentNotices.slice(0, 4).forEach((n) => alerts.push({ ico: "i-megaphone", text: `[공지] ${n.title}`, date: n.created_at, kind: "notice", id: n.id }));
    pending.forEach((a) => alerts.push({ ico: "i-send", text: `[결재 대기] ${a.title} · ${stepLabel(a)}`, date: a.created_at, kind: "appr", id: a.id }));
    docs.slice(0, 4).forEach((d) => alerts.push({ ico: "i-archive", text: `[문서] ${d.title}`, date: d.created_at, kind: "doc" }));
    alerts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const alertList = alerts.slice(0, 8).map((x) =>
      `<div class="mini-item"${x.kind === "notice" ? ` data-notice="${x.id}" style="cursor:pointer"` : x.kind === "appr" ? ` data-appr="${x.id}" style="cursor:pointer"` : ""}>
        <span class="mini-ico"><svg class="ic"><use href="#${x.ico}"/></svg></span><span class="t">${esc(x.text)}</span><span class="d">${V.ago(x.date)}</span></div>`).join("");

    const q = [
      { icon: "i-megaphone", label: store.can("notices") ? "공지 작성" : "공지사항", act: store.can("notices") ? "newNotice" : "goBoard" },
      { icon: "i-doc", label: store.can("minutes") ? "회의록 작성" : "회의록 보기", act: store.can("minutes") ? "newMinute" : "goMinutes" },
      { icon: "i-upload", label: (store.can("docs") || store.role() === "treasurer") ? "문서 업로드" : "문서 자료실", act: "goDocs" },
      { icon: "i-wallet", label: store.can("finance") ? "지출 등록" : "회계 내역", act: store.can("finance") ? "newExpense" : "goFinance" },
      { icon: "i-send", label: store.can("approvalsCreate") ? "결재 문서 작성" : "결재 문서함", act: store.can("approvalsCreate") ? "newApproval" : "goApprovals" },
      { icon: "i-inbox", label: "건의하기", act: "newSuggestion" },
      { icon: "i-ballot", label: "설문·투표", act: "goSurveys" },
      { icon: "i-badge", label: "임원단", act: "goOfficers" }
    ].map((x) => `<button type="button" class="quick-btn" data-quick="${x.act}"><svg class="ic"><use href="#${x.icon}"/></svg>${x.label}</button>`).join("");

    root.innerHTML = `
      <div class="welcome">
        <span class="emblem" id="homeEmblem"></span>
        <div>
          <h2>환영합니다, ${esc(store.displayName())}님<span class="role-chip">${esc(store.roleLabel())}</span></h2>
          <p>2027년 성애원 아동자치회 · SEONGAEWON CHILDREN’S COUNCIL 공식 통합 관리 시스템</p>
        </div>
        <div class="welcome-date">${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 ${["일", "월", "화", "수", "목", "금", "토"][now.getDay()]}요일</div>
      </div>

      <div class="stat-grid">
        <button type="button" class="stat" data-go-tab="approvals"><div class="stat-top"><svg class="ic"><use href="#i-send"/></svg>승인 대기 문서</div><div class="stat-num">${pending.length}<small>건</small></div></button>
        <button type="button" class="stat" data-quick="goEvents"><div class="stat-top"><svg class="ic"><use href="#i-calendar"/></svg>이번 달 주요 일정</div><div class="stat-num">${thisMonthEvents.length}<small>건</small></div></button>
        <button type="button" class="stat" data-quick="goMeetings"><div class="stat-top"><svg class="ic"><use href="#i-hall"/></svg>다가오는 자치회의</div><div class="stat-num">${upcoming.length}<small>건</small></div></button>
        <button type="button" class="stat" data-go-tab="approvals"><div class="stat-top"><svg class="ic"><use href="#i-check-circle"/></svg>최종 승인 문서</div><div class="stat-num">${approvals.filter((a) => a.status === "승인완료").length}<small>건</small></div></button>
      </div>

      <div class="dash-grid">
        <div class="col">
          <section class="card" id="secNotices">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-megaphone"/></svg>최근 공지사항</h3><button type="button" class="card-more" data-quick="goBoard">전체 보기 ›</button></div>
            <div class="mini-list">${recentNotices.length ? recentNotices.map(miniNotice).join("") : `<div class="empty">등록된 공지사항이 없습니다.</div>`}</div>
          </section>
          <section class="card" id="secEvents">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-calendar"/></svg>이번 달 주요 일정</h3>${store.can("events") ? `<button type="button" class="card-more" data-quick="newEvent">+ 일정 등록</button>` : ""}</div>
            <div class="mini-list">${thisMonthEvents.length ? thisMonthEvents.map(miniEvent).join("") : `<div class="empty">이번 달(${now.getMonth() + 1}월) 등록된 주요 일정이 없습니다.</div>`}</div>
          </section>
          <section class="card" id="secMeetings">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-hall"/></svg>다가오는 자치회의</h3><button type="button" class="card-more" data-quick="goMeetings">자치회 운영 ›</button></div>
            <div class="mini-list">${upcoming.length ? upcoming.slice(0, 5).map(miniMeeting).join("") : `<div class="empty">예정된 자치회의가 없습니다.</div>`}</div>
          </section>
          <section class="card">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-doc"/></svg>최근 등록된 회의록</h3><button type="button" class="card-more" data-quick="goMinutes">회의록 ›</button></div>
            <div class="mini-list">${minutes.length ? minutes.slice(0, 5).map(miniMinute).join("") : `<div class="empty">등록된 회의록이 없습니다.</div>`}</div>
          </section>
        </div>
        <div class="col">
          <section class="card" id="secApprovals">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-send"/></svg>승인 대기 문서</h3><button type="button" class="card-more" data-go-tab="approvals">결재 문서함 ›</button></div>
            <div class="mini-list">${pending.length ? pending.slice(0, 5).map(miniAppr).join("") : `<div class="empty">승인을 기다리는 문서가 없습니다.</div>`}</div>
          </section>
          <section class="card">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-bell"/></svg>알림센터</h3></div>
            <div class="mini-list">${alertList || `<div class="empty">새 알림이 없습니다.</div>`}</div>
          </section>
          <section class="card">
            <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-more"/></svg>자주 사용하는 메뉴 바로가기</h3></div>
            <div class="quick-grid">${q}</div>
          </section>
        </div>
      </div>`;

    const em = $("#homeEmblem"); if (em) em.innerHTML = App.emblemSVG();

    root.querySelectorAll("[data-notice]").forEach((b) => b.addEventListener("click", () => { const n = notices.find((x) => x.id === b.dataset.notice); if (n) openNotice(n); }));
    root.querySelectorAll("[data-event]").forEach((b) => b.addEventListener("click", () => { const e = events.find((x) => x.id === b.dataset.event); if (e) openEventForm(e); }));
    const evBtn = root.querySelector('[data-quick="newEvent"]'); if (evBtn) evBtn.addEventListener("click", () => openEventForm(null));
    root.querySelectorAll("[data-appr]").forEach((b) => b.addEventListener("click", () => { const a = approvals.find((x) => x.id === b.dataset.appr); if (a) openApproval(a); }));
    root.querySelectorAll("[data-go-tab]").forEach((b) => b.addEventListener("click", () => App.setTab("home", b.dataset.goTab)));
    root.querySelectorAll("[data-quick]").forEach((b) => b.addEventListener("click", () => App.quickAction(b.dataset.quick)));

    /* 최초 1회: 일정·회의록·결재 모달 연결을 위해 전역 참조 */
    App._cache.home = { notices, events, meetings, minutes, approvals, steps, docs };
  };

  /* ---------------- 결재 문서함 ---------------- */
  Views.homeApprovals = async (root) => {
    const st = App.state.homeApproval || (App.state.homeApproval = { status: "전체", q: "" });
    const [approvals, steps, profiles] = await Promise.all([
      store.list("sc_approvals", { order: "created_at" }),
      store.list("sc_approval_steps", { order: "step", asc: true }),
      store.list("sc_profiles", { select: "id,display_name,email,role" })
    ]);
    App._cache.approvals = { approvals, steps, profiles };

    const stat = { "전체": approvals.length, "진행중": approvals.filter((a) => a.status === "진행중").length, "승인완료": approvals.filter((a) => a.status === "승인완료").length, "반려": approvals.filter((a) => a.status === "반려").length };
    const tabs = ["전체", "진행중", "승인완료", "반려"].map((s) =>
      `<button type="button" class="tab${st.status === s ? " active" : ""}" data-appr-status="${s}">${s === "승인완료" ? "최종 승인 문서" : s} (${stat[s]})</button>`).join("");

    const stepBar = (a) => {
      const ss = steps.filter((s) => s.approval_id === a.id).sort((x, y) => x.step - y.step);
      return `<div class="stepper">${window.SC_APPROVAL_STEPS.map((label, i) => {
        const s = ss.find((x) => x.step === i + 1);
        let cls = "";
        if (s && s.status === "승인") cls = "done";
        else if (s && s.status === "반려") cls = "rej";
        else if (a.status === "진행중" && a.current_step === i + 1) cls = "cur";
        return `<div class="step ${cls}"><div class="dot"></div>${esc(label)}</div>`;
      }).join("")}</div>`;
    };

    const rows = approvals
      .filter((a) => st.status === "전체" || a.status === st.status)
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .map((a) => `
        <div class="row-item clickable js-filter" data-appr-open="${a.id}" data-filter-text="${V.filterText(a.title, a.author_name, a.category, a.status)}">
          <div class="row-main">
            <div class="row-title">${esc(a.title)} ${V.statusBadge(a.status)} ${V.badge(a.category || "일반", "gray")}</div>
            <div class="row-sub"><span>기안 ${esc(a.author_name || "")}</span><span>${V.koDT(a.created_at)}</span>${a.status === "진행중" ? `<span>현재 단계: <b>${esc(window.SC_APPROVAL_STEPS[(a.current_step || 1) - 1])}</b></span>` : a.completed_at ? `<span>완료 ${V.koDT(a.completed_at)}</span>` : ""}</div>
            ${stepBar(a)}
          </div>
          <div class="row-actions"><button type="button" class="btn sm" data-appr-open="${a.id}"><svg class="ic"><use href="#i-eye"/></svg>열람</button></div>
        </div>`).join("");

    root.innerHTML = `
      <div class="page-head">
        <div><h1 class="page-title">결재 문서함</h1><p class="page-desc">5단계 결재 — 담당 선생님 → 자치회장 → 과장 → 국장 → 원장</p></div>
        <div class="page-actions">${store.can("approvalsCreate") ? `<button type="button" class="btn primary" id="newApprovalBtn"><svg class="ic"><use href="#i-plus"/></svg>결재 문서 작성</button>` : ""}</div>
      </div>
      <div class="tabs" role="tablist">${tabs}</div>
      <div class="toolbar"><div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" id="apprQ" placeholder="제목·기안자·분류 검색" value="${U.attr(st.q || "")}" data-filter-input data-filter-target=".js-filter"></div></div>
      <div class="list" data-filter-scope>${rows || V.empty("결재 문서가 없습니다", "문서를 작성해 결재를 올리면 이곳에 표시됩니다.")}</div>`;

    root.querySelectorAll("[data-appr-status]").forEach((b) => b.addEventListener("click", () => { st.status = b.dataset.apprStatus; reload(); }));
    root.querySelectorAll("[data-appr-open]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const a = approvals.find((x) => x.id === b.dataset.apprOpen); if (a) openApproval(a); }));
    const nb = $("#newApprovalBtn"); if (nb) nb.addEventListener("click", openApprovalForm);
    const qi = $("#apprQ"); if (qi) { qi.addEventListener("input", () => { st.q = qi.value; V.wireFilter(root); qi.focus(); }); V.wireFilter(root); }
    if (st.q) { root.querySelectorAll(".js-filter").forEach((it) => { it.hidden = !(it.dataset.filterText || "").includes(String(st.q).toLowerCase()); }); }
  };

  /* ---------------- 결재 상세 모달 ---------------- */
  const openApproval = async (a) => {
    let steps;
    try { steps = await store.list("sc_approval_steps", { eq: { approval_id: a.id }, order: "step", asc: true }); }
    catch (e) { U.toast(e.message, "error"); return; }
    if (!steps.length) steps = window.SC_APPROVAL_STEPS.map((label, i) => ({ step: i + 1, role_label: label, status: "대기" }));
    const cur = a.current_step || 1;
    const canAct = a.status === "진행중" && (cur === 2 ? store.can("approveStep2") : store.can("approveOther"));
    const curStep = steps.find((s) => s.step === cur);
    const canDel = store.role() === "admin" || (store.session && a.author_id === store.session.user.id && a.status === "진행중");

    const line = `<table class="appr-line"><thead><tr>${window.SC_APPROVAL_STEPS.map((l, i) => `<th>${i + 1}단계<br>${esc(l)}</th>`).join("")}</tr></thead>
      <tbody><tr>${steps.map((s) => {
        const st = s.status === "승인" ? `<span class="badge green">승인</span>` : s.status === "반려" ? `<span class="badge red">반려</span>` : (a.status === "진행중" && s.step === cur ? `<span class="badge amber">진행중</span>` : `<span class="badge gray">대기</span>`);
        return `<td>${st}<div style="font-size:11.5px;color:var(--muted);margin-top:4px">${esc(s.actor_name || "")}</div><div style="font-size:10.5px;color:var(--muted-2)">${s.acted_at ? V.koDT(s.acted_at) : ""}</div></td>`;
      }).join("")}</tr></tbody></table>`;

    const logs = steps.filter((s) => s.status !== "대기" || s.comment).map((s) =>
      `<div class="row-sub" style="display:block;border-top:1px solid var(--line);padding:6px 0">
        <b>${s.step}단계 ${esc(s.role_label)}</b> · ${esc(s.actor_name || "")} · ${V.koDT(s.acted_at)} ${s.status === "반려" ? V.badge("반려", "red") : V.badge("승인", "green")}
        ${s.comment ? `<div style="color:var(--text);margin-top:2px;white-space:pre-wrap">사유·의견: ${esc(s.comment)}</div>` : ""}</div>`).join("");

    U.modal({
      title: `결재 문서 — ${a.title}`, wide: true,
      body: `
        <div class="row-sub" style="margin-bottom:6px">${V.statusBadge(a.status)} ${V.badge(a.category || "일반", "gray")}<span>기안자 ${esc(a.author_name || "")}</span><span>상신 ${V.koDT(a.created_at)}</span>${a.completed_at ? `<span>완료 ${V.koDT(a.completed_at)}</span>` : ""}</div>
        ${line}
        <div class="appr-body">${esc(a.content || "(내용 없음)")}</div>
        ${logs ? `<div style="margin-top:10px"><div class="form-label" style="margin-top:0">결재 기록</div>${logs}</div>` : ""}
        ${a.status === "진행중" ? `<div class="appr-actions">
          ${canAct ? `<textarea class="input" id="apprComment" placeholder="${cur === 2 ? "자치회장 의견 (반려 시 사유 필수)" : "검토 의견 (반려 시 사유 필수)"}" rows="2"></textarea>
            <button type="button" class="btn primary" id="apprApprove"><svg class="ic"><use href="#i-check"/></svg>승인</button>
            <button type="button" class="btn danger" id="apprReject"><svg class="ic"><use href="#i-x"/></svg>반려</button>`
          : `<span class="form-hint">현재 ${esc(curStep ? curStep.role_label : window.SC_APPROVAL_STEPS[cur - 1])} 단계입니다. 이 단계는 ${cur === 2 ? "자치회장 또는 관리자" : "관리자(담당 선생님)"}만 처리할 수 있습니다.</span>`}
        </div>` : ""}`,
      buttons: [
        ...(canDel ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.confirm("이 결재 문서를 삭제할까요?"))) return false; try { await store.approvalDelete(a.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { U.toast(e.message, "error"); return false; } } }] : []),
        { label: "닫기" }
      ],
      onMount: () => {
        const ap = $("#apprApprove"), rj = $("#apprReject");
        const act = async (action) => {
          const c = ($("#apprComment") || {}).value || "";
          if (action === "reject" && !c.trim()) { U.toast("반려 사유를 입력해 주세요.", "error"); return; }
          try {
            ap && (ap.disabled = true); rj && (rj.disabled = true);
            await store.approvalAct(a.id, action, c);
            U.toast(action === "approve" ? "승인했습니다." : "반려했습니다.", "ok");
            U.closeModal();
            reload();
          } catch (e) { U.toast(e.message || String(e), "error"); ap && (ap.disabled = false); rj && (rj.disabled = false); }
        };
        if (ap) ap.addEventListener("click", () => act("approve"));
        if (rj) rj.addEventListener("click", () => act("reject"));
      }
    });
  };
  window.openApprovalModal = openApproval;

  const openApprovalForm = () => {
    const cats = ["일반", "회의록", "지출결의", "프로그램 계획", "프로그램 결과", "공지", "회칙 개정", "기타"];
    U.modal({
      title: "결재 문서 작성", wide: true,
      body: `${V.field("제목", `<input class="input" id="apTitle" placeholder="문서 제목">`)}
        ${V.field("분류", `<select class="input" id="apCat">${V.opt(cats, "일반")}</select>`)}
        ${V.field("내용", `<textarea class="input" id="apContent" rows="9" placeholder="결재받을 내용을 작성하세요."></textarea>`)}
        <p class="form-hint">제출하면 <b>담당 선생님 → 자치회장 → 과장 → 국장 → 원장</b> 순서로 5단계 결재가 진행됩니다.</p>`,
      buttons: [
        { label: "취소" },
        { label: "제출", primary: true, onClick: async () => {
          const title = $("#apTitle").value.trim();
          if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
          try {
            await store.approvalCreate(title, $("#apContent").value, $("#apCat").value);
            U.toast("결재를 제출했습니다.", "ok");
            reload();
          } catch (e) { U.toast(e.message || String(e), "error"); return false; }
        } }
      ]
    });
  };
  window.openApprovalForm = openApprovalForm;

  /* ---------------- 구성원 권한 관리 (관리자) ---------------- */
  Views.homeMembers = async (root) => {
    if (!store.can("roles")) { root.innerHTML = V.empty("접근 권한이 없습니다", "구성원 관리는 관리자만 볼 수 있습니다."); return; }
    const profiles = await store.loadProfiles();
    const roleOpts = (cur) => window.SC_ROLE_ORDER.map((r) => `<option value="${r}"${r === cur ? " selected" : ""}>${esc(store.roleLabel(r))}</option>`).join("");
    const rows = profiles.map((p) => `
      <tr data-pid="${p.id}">
        <td><input class="input" data-name value="${U.attr(p.display_name || "")}" style="min-width:110px"></td>
        <td style="font-size:12.5px;color:var(--muted)">${esc(p.email || "")}</td>
        <td><select class="input" data-role style="min-width:150px">${roleOpts(p.role)}</select></td>
        <td style="font-size:12px;color:var(--muted)">${V.koDay(p.created_at)}</td>
        <td><button type="button" class="btn sm primary" data-save="${p.id}">저장</button></td>
      </tr>`).join("");
    root.innerHTML = `
      <div class="page-head">
        <div><h1 class="page-title">구성원 관리</h1><p class="page-desc">가입한 구성원의 이름과 권한(역할)을 변경합니다. 신규 가입자는 기본 <b>일반 아동</b>입니다.</p></div>
      </div>
      <div class="table-wrap"><table class="tbl">
        <thead><tr><th>이름</th><th>이메일</th><th>권한</th><th>가입일</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5">구성원이 없습니다.</td></tr>`}</tbody>
      </table></div>
      <div class="card" style="margin-top:12px">
        <div class="card-title" style="margin-bottom:6px">권한 안내</div>
        ${window.SC_ROLE_ORDER.map((r) => `<div class="row-sub" style="display:block;padding:3px 0"><b>${esc(store.roleLabel(r))}</b> — ${esc(window.SC_ROLES[r].desc)}</div>`).join("")}
      </div>`;
    root.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => {
      const tr = b.closest("tr");
      const name = tr.querySelector("[data-name]").value.trim();
      const role = tr.querySelector("[data-role]").value;
      try {
        b.disabled = true;
        await store.updateProfileRole(b.dataset.save, { display_name: name, role });
        U.toast("저장했습니다.", "ok");
        if (b.dataset.save === store.session.user.id) await store.loadProfile();
        reload();
      } catch (e) { U.toast(e.message || String(e), "error"); b.disabled = false; }
    }));
  };

  /* =====================================================================
     ② 자치회 운영
     ===================================================================== */
  Views.meetings = async (root) => {
    const tab = App.state.tabs.meetings;
    const [meetings, agendas, minutes, attendance] = await Promise.all([
      store.list("sc_meetings", { order: "meeting_date", asc: true }),
      store.list("sc_agendas", { order: "created_at" }),
      store.list("sc_minutes", { order: "created_at" }),
      store.list("sc_attendance", { order: "created_at", asc: true })
    ]);
    App._cache.meetings = { meetings, agendas, minutes, attendance };

    const tabsHtml = [["meetings", "자치회의 일정"], ["agendas", "안건 · 투표 · 의견"], ["minutes", "회의록"], ["attendance", "참석 현황"]]
      .map(([id, label]) => `<button type="button" class="tab${tab === id ? " active" : ""}" data-mtab="${id}">${label}</button>`).join("");

    root.innerHTML = `
      <div class="page-head">
        <div><h1 class="page-title">자치회 운영</h1><p class="page-desc">정기 자치회의 일정 · 안건 등록 · 회의록 · 참석 현황 · 투표 및 의견 수렴</p></div>
      </div>
      <div class="tabs" role="tablist">${tabsHtml}</div>
      <div id="mtabBody"></div>`;

    root.querySelectorAll("[data-mtab]").forEach((b) => b.addEventListener("click", () => App.setTab("meetings", b.dataset.mtab)));
    const body = $("#mtabBody");
    if (tab === "agendas") renderAgendasTab(body);
    else if (tab === "minutes") renderMinutesTab(body);
    else if (tab === "attendance") renderAttendanceTab(body);
    else renderMeetingsTab(body);
  };

  /* ---------------- 자치회의 일정 ---------------- */
  const meetingForm = (m) => {
    U.modal({
      title: m ? "자치회의 수정" : "자치회의 등록", wide: true,
      body: `${V.field("회의명", `<input class="input" id="mtTitle" value="${U.attr(m ? m.title : "")}" placeholder="예: 2027년 1분기 정기 자치회의">`)}
        <div class="form-row">${V.field("회의 날짜", `<input class="input" id="mtDate" type="date" value="${U.attr(m && m.meeting_date ? m.meeting_date : V.todayStr())}">`)}${V.field("시작 시간", `<input class="input" id="mtTime" type="time" value="${U.attr(m && m.start_time ? m.start_time : "")}">`)}</div>
        <div class="form-row">${V.field("장소", `<input class="input" id="mtLoc" value="${U.attr(m ? m.location || "" : "")}" placeholder="예: 2층 프로그램실">`)}${V.field("회의 종류", `<select class="input" id="mtKind">${V.opt([{ v: "정기", l: "정기 회의" }, { v: "임시", l: "임시 회의" }], m ? m.kind : "정기")}</select>`)}</div>
        ${V.field("진행 상태", `<select class="input" id="mtStatus">${V.opt(["예정", "완료", "취소"], m ? m.status : "예정")}</select>`)}
        ${V.field("메모", `<textarea class="input" id="mtNotes" rows="3" placeholder="준비 사항 · 안내">${esc(m ? m.notes || "" : "")}</textarea>`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const title = $("#mtTitle").value.trim();
          if (!title) { U.toast("회의명을 입력해 주세요.", "error"); return false; }
          const row = {
            title, meeting_date: $("#mtDate").value, start_time: $("#mtTime").value, location: $("#mtLoc").value.trim(),
            kind: $("#mtKind").value, status: $("#mtStatus").value, notes: $("#mtNotes").value.trim()
          };
          try {
            if (m) await store.update("sc_meetings", m.id, row);
            else await store.insert("sc_meetings", Object.assign(row, { author_name: store.displayName() }));
            U.toast("저장했습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message || String(e), "error"); return false; }
        } }
      ]
    });
  };

  const renderMeetingsTab = (body) => {
    const { meetings, agendas, attendance } = App._cache.meetings;
    const can = store.can("meetings");
    const rows = meetings.map((m) => {
      const ags = agendas.filter((a) => a.meeting_id === m.id);
      const ats = attendance.filter((a) => a.meeting_id === m.id);
      const yes = ats.filter((a) => a.status === "참석" || a.status === "지각").length;
      return `<div class="row-item js-filter" data-filter-text="${V.filterText(m.title, m.location, m.status, m.kind)}">
        <div class="row-ico"><svg class="ic"><use href="#i-hall"/></svg></div>
        <div class="row-main">
          <div class="row-title">${esc(m.title)} ${V.badge(m.kind === "임시" ? "임시 회의" : "정기 회의", "green")} ${V.statusBadge(m.status)}</div>
          <div class="row-sub"><span>${V.koDay(m.meeting_date)} ${esc(m.start_time || "")}</span>${m.location ? `<span>${esc(m.location)}</span>` : ""}<span>안건 ${ags.length}건</span><span>참석 ${yes}/${ats.length}명</span></div>
          ${m.notes ? `<div class="row-text">${esc(m.notes)}</div>` : ""}
        </div>
        <div class="row-actions">
          <button type="button" class="btn sm" data-mt-view="${m.id}"><svg class="ic"><use href="#i-eye"/></svg>상세</button>
          ${can ? `<button type="button" class="btn sm" data-mt-edit="${m.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button>
          <button type="button" class="btn sm danger" data-mt-del="${m.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}
        </div>
      </div>`;
    }).join("");

    body.innerHTML = `
      <div class="toolbar">
        <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="회의명·장소 검색" data-filter-input data-filter-target=".js-filter"></div>
        <div class="spacer"></div>
        ${can ? `<button type="button" class="btn primary" id="newMeeting"><svg class="ic"><use href="#i-plus"/></svg>회의 등록</button>` : ""}
      </div>
      <div class="list" data-filter-scope>${rows || V.empty("등록된 자치회의가 없습니다", "정기 자치회의 일정을 등록해 보세요.", can ? `<button type="button" class="btn primary" id="newMeeting2"><svg class="ic"><use href="#i-plus"/></svg>회의 등록</button>` : "")}</div>`;

    V.wireFilter(body);
    const openNew = () => meetingForm(null);
    const nb = $("#newMeeting"); if (nb) nb.addEventListener("click", openNew);
    const nb2 = $("#newMeeting2"); if (nb2) nb2.addEventListener("click", openNew);
    body.querySelectorAll("[data-mt-edit]").forEach((b) => b.addEventListener("click", () => { const m = meetings.find((x) => x.id === b.dataset.mtEdit); if (m) meetingForm(m); }));
    body.querySelectorAll("[data-mt-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!(await U.confirm("이 회의를 삭제할까요? 연결된 안건은 남고 회의 연결만 해제됩니다."))) return;
      try { await store.remove("sc_meetings", b.dataset.mtDel); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
    }));
    body.querySelectorAll("[data-mt-view]").forEach((b) => b.addEventListener("click", () => {
      const m = meetings.find((x) => x.id === b.dataset.mtView);
      const ags = agendas.filter((a) => a.meeting_id === m.id);
      const ats = attendance.filter((a) => a.meeting_id === m.id);
      U.modal({
        title: m.title, wide: true,
        body: `<div class="row-sub" style="margin-bottom:8px">${V.statusBadge(m.status)} ${V.badge(m.kind === "임시" ? "임시 회의" : "정기 회의", "green")}<span>${V.koDay(m.meeting_date)} ${esc(m.start_time || "")}</span>${m.location ? `<span>${esc(m.location)}</span>` : ""}<span>작성 ${esc(m.author_name || "")}</span></div>
          ${m.notes ? `<div class="appr-body">${esc(m.notes)}</div>` : ""}
          <div class="form-label">안건 (${ags.length})</div>
          ${ags.length ? ags.map((a) => `<div class="row-sub" style="display:block;border-bottom:1px solid var(--line);padding:5px 0"><b>${esc(a.title)}</b> ${V.statusBadge(a.result)} <span style="color:var(--muted)">제안 ${esc(a.proposer || a.author_name || "")}</span></div>`).join("") : `<p class="form-hint">연결된 안건이 없습니다.</p>`}
          <div class="form-label">참석 현황 (${ats.filter((a) => a.status === "참석" || a.status === "지각").length}/${ats.length}명)</div>
          ${ats.length ? `<div class="row-sub">${ats.map((a) => `${esc(a.name)} ${V.badge(a.status, a.status === "참석" ? "green" : a.status === "지각" ? "amber" : "gray")}`).join(" ")}</div>` : `<p class="form-hint">등록된 참석 현황이 없습니다.</p>`}`,
        buttons: [{ label: "닫기" }]
      });
    }));
  };

  /* ---------------- 안건 (등록 · 결과 · 투표 · 의견) ---------------- */
  const agendaForm = (a) => {
    const canManage = store.can("agendaManage");
    const meetings = App._cache.meetings ? App._cache.meetings.meetings : [];
    const results = canManage ? ["제안", "심의중", "가결", "부결", "보류"] : ["제안"];
    U.modal({
      title: a ? "안건 수정" : "안건 등록 · 제안", wide: true,
      body: `${V.field("안건 제목", `<input class="input" id="agTitle" value="${U.attr(a ? a.title : "")}" placeholder="안건 제목">`)}
        ${V.field("설명", `<textarea class="input" id="agDesc" rows="4" placeholder="안건 내용 · 제안 배경">${esc(a ? a.description || "" : "")}</textarea>`)}
        <div class="form-row">
          ${V.field("제안자", `<input class="input" id="agProposer" value="${U.attr(a ? a.proposer || "" : store.displayName())}" placeholder="제안자 이름">`)}
          ${V.field("처리 상태", `<select class="input" id="agResult">${V.opt(results, a ? a.result : "제안")}</select>`)}
        </div>
        ${canManage ? `${V.field("연결 회의 (선택)", `<select class="input" id="agMeeting"><option value="">— 연결 없음 (제안) —</option>${meetings.map((m) => `<option value="${m.id}"${a && a.meeting_id === m.id ? " selected" : ""}>${esc(m.title)} (${V.koDay(m.meeting_date)})</option>`).join("")}</select>`)}` : `<p class="form-hint">일반 아동은 <b>안건 제안</b>으로 등록되며, 임원·관리자가 심의 안건으로 정리합니다.</p>`}`,
      buttons: [
        { label: "취소" },
        { label: a ? "저장" : "등록", primary: true, onClick: async () => {
          const title = $("#agTitle").value.trim();
          if (!title) { U.toast("안건 제목을 입력해 주세요.", "error"); return false; }
          const row = {
            title, description: $("#agDesc").value.trim(), proposer: $("#agProposer").value.trim(),
            result: $("#agResult").value
          };
          if (canManage) row.meeting_id = $("#agMeeting").value || null;
          try {
            if (a) await store.update("sc_agendas", a.id, row);
            else await store.insert("sc_agendas", Object.assign(row, { author_name: store.displayName() }));
            U.toast("저장했습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message || String(e), "error"); return false; }
        } }
      ]
    });
  };

  window.openAgendaForm = agendaForm;

  const renderAgendasTab = (body) => {
    const { meetings, agendas } = App._cache.meetings;
    const canManage = store.can("agendaManage");
    const st = App.state.agendaFilter || (App.state.agendaFilter = { meeting: "전체", result: "전체" });
    const list = agendas.filter((a) => a.result !== "제안" || a.meeting_id);
    const filtered = list.filter((a) => (st.meeting === "전체" || (st.meeting === "none" ? !a.meeting_id : a.meeting_id === st.meeting)) && (st.result === "전체" || a.result === st.result))
      .sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));

    const rows = filtered.map((a) => {
      const mt = meetings.find((m) => m.id === a.meeting_id);
      const own = store.session && a.created_by === store.session.user.id;
      return `<div class="row-item js-filter" data-filter-text="${V.filterText(a.title, a.proposer, a.result, a.description)}">
        <div class="row-main">
          <div class="row-title">${esc(a.title)} ${V.statusBadge(a.result)}</div>
          <div class="row-sub"><span>제안 ${esc(a.proposer || a.author_name || "-")}</span>${mt ? `<span>회의: ${esc(mt.title)}</span>` : `<span>회의 미연결</span>`}<span>찬성 ${a.vote_yes || 0} · 반대 ${a.vote_no || 0} · 기권 ${a.vote_abstain || 0}</span></div>
          ${a.description ? `<div class="row-text">${esc(a.description.slice(0, 160))}${a.description.length > 160 ? "…" : ""}</div>` : ""}
        </div>
        <div class="row-actions">
          <button type="button" class="btn sm" data-ag-open="${a.id}"><svg class="ic"><use href="#i-ballot"/></svg>투표·의견</button>
          ${canManage || (own && a.result === "제안") ? `<button type="button" class="btn sm" data-ag-edit="${a.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button>` : ""}
          ${canManage || (own && a.result === "제안") ? `<button type="button" class="btn sm danger" data-ag-del="${a.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}
        </div>
      </div>`;
    }).join("");

    body.innerHTML = `
      <div class="toolbar">
        <select class="input" style="max-width:230px" id="agFilterMeeting">
          <option value="전체"${st.meeting === "전체" ? " selected" : ""}>전체 회의</option>
          <option value="none"${st.meeting === "none" ? " selected" : ""}>회의 미연결</option>
          ${meetings.map((m) => `<option value="${m.id}"${st.meeting === m.id ? " selected" : ""}>${esc(m.title)}</option>`).join("")}
        </select>
        <select class="input" style="max-width:130px" id="agFilterResult">${V.opt(["전체", "심의중", "가결", "부결", "보류"], st.result)}</select>
        <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="안건·제안자 검색" data-filter-input data-filter-target=".js-filter"></div>
        <div class="spacer"></div>
        <button type="button" class="btn" id="newAgendaPropose"><svg class="ic"><use href="#i-inbox"/></svg>안건 제안</button>
        ${canManage ? `<button type="button" class="btn primary" id="newAgenda"><svg class="ic"><use href="#i-plus"/></svg>안건 등록</button>` : ""}
      </div>
      <div class="list" data-filter-scope>${rows || V.empty("등록된 안건이 없습니다", "회의 안건을 등록하거나 안건을 제안해 보세요.", canManage ? `<button type="button" class="btn primary" id="newAgenda2"><svg class="ic"><use href="#i-plus"/></svg>안건 등록</button>` : "")}</div>`;

    const applyFilters = () => { V.wireFilter(body); body.querySelectorAll(".js-filter").forEach((it) => { const t = it.dataset.filterText || ""; const mtOk = st.meeting === "전체"; const rOk = st.result === "전체"; if (!mtOk || !rOk) { const a = agendas.find((x) => x.id === (it.querySelector("[data-ag-open]") || {}).dataset?.agOpen); it.hidden = !(mtOk || (st.meeting === "none" ? !a.meeting_id : a.meeting_id === st.meeting)) || !(rOk || a.result === st.result); } }); };
    $("#agFilterMeeting").addEventListener("change", (e) => { st.meeting = e.target.value; reload(); });
    $("#agFilterResult").addEventListener("change", (e) => { st.result = e.target.value; reload(); });
    V.wireFilter(body);
    const np = $("#newAgendaPropose"); if (np) np.addEventListener("click", () => agendaForm(null));
    const na = $("#newAgenda"); if (na) na.addEventListener("click", () => agendaForm(null));
    const na2 = $("#newAgenda2"); if (na2) na2.addEventListener("click", () => agendaForm(null));
    body.querySelectorAll("[data-ag-edit]").forEach((b) => b.addEventListener("click", () => { const a = agendas.find((x) => x.id === b.dataset.agEdit); if (a) agendaForm(a); }));
    body.querySelectorAll("[data-ag-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!(await U.confirm("이 안건을 삭제할까요? 의견도 함께 삭제됩니다."))) return;
      try { await store.remove("sc_agendas", b.dataset.agDel); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
    }));
    body.querySelectorAll("[data-ag-open]").forEach((b) => b.addEventListener("click", () => openAgendaModal(agendas.find((x) => x.id === b.dataset.agOpen))));
  };

  const openAgendaModal = async (a) => {
    if (!a) return;
    let ops = [];
    try { ops = await store.list("sc_agenda_opinions", { eq: { agenda_id: a.id }, order: "created_at" }); } catch (e) { console.warn(e); }
    const canManage = store.can("agendaManage");
    const total = (a.vote_yes || 0) + (a.vote_no || 0) + (a.vote_abstain || 0);
    const bar = (label, n, color) => `<div class="bar-row"><span class="bar-label">${label}</span><span class="bar-track"><span class="bar-fill" style="width:${total ? Math.round((n / total) * 100) : 0}%;background:${color}"></span></span><span class="bar-num">${n}표</span></div>`;
    const opHtml = ops.map((o) => `<div class="row-item" style="padding:8px 10px">
        <div class="row-main"><div class="row-sub" style="margin-top:0">${V.badge(o.stance, o.stance === "찬성" ? "green" : o.stance === "반대" ? "red" : o.stance === "기권" ? "amber" : "blue")}<b>${esc(o.author_name || "구성원")}</b><span>${V.koDT(o.created_at)}</span></div><div class="row-text">${esc(o.body)}</div></div>
        ${store.session && (o.created_by === store.session.user.id || canManage) ? `<button type="button" class="btn sm danger" data-op-del="${o.id}">삭제</button>` : ""}
      </div>`).join("");

    U.modal({
      title: `안건 — ${a.title}`, wide: true,
      body: `
        <div class="row-sub" style="margin-bottom:6px">${V.statusBadge(a.result)}<span>제안 ${esc(a.proposer || a.author_name || "-")}</span><span>${V.koDT(a.created_at)}</span></div>
        ${a.description ? `<div class="appr-body">${esc(a.description)}</div>` : ""}
        <div class="form-label">투표 현황 (찬성 ${a.vote_yes || 0} · 반대 ${a.vote_no || 0} · 기권 ${a.vote_abstain || 0})</div>
        ${bar("찬성", a.vote_yes || 0, "var(--green-600)")}${bar("반대", a.vote_no || 0, "var(--danger)")}${bar("기권", a.vote_abstain || 0, "#9a6700")}
        ${a.result_note ? `<p class="form-hint">결과 메모: ${esc(a.result_note)}</p>` : ""}
        ${canManage ? `<div class="card" style="margin-top:10px;padding:12px;box-shadow:none">
          <div class="form-label" style="margin-top:0">결과 · 투표 수 관리 (임원·관리자)</div>
          <div class="form-row-3">
            ${V.field("처리 결과", `<select class="input" id="agmResult">${V.opt(["제안", "심의중", "가결", "부결", "보류"], a.result)}</select>`)}
            ${V.field("찬성", `<input class="input" type="number" min="0" id="agmYes" value="${a.vote_yes || 0}">`)}
            ${V.field("반대", `<input class="input" type="number" min="0" id="agmNo" value="${a.vote_no || 0}">`)}
          </div>
          <div class="form-row">
            ${V.field("기권", `<input class="input" type="number" min="0" id="agmAb" value="${a.vote_abstain || 0}">`)}
            ${V.field("결과 메모", `<input class="input" id="agmNote" value="${U.attr(a.result_note || "")}" placeholder="예: 12명 중 10명 찬성">`)}
          </div>
          <div style="margin-top:10px;text-align:right"><button type="button" class="btn primary sm" id="agmSave"><svg class="ic"><use href="#i-check"/></svg>안건 결과 저장</button></div>
        </div>` : ""}
        <div class="form-label">의견 · 찬반 의견 (${ops.length})</div>
        <div class="list">${opHtml || `<p class="form-hint">아직 의견이 없습니다. 첫 의견을 남겨 보세요.</p>`}</div>
        <div style="margin-top:10px">
          <div class="form-row">
            <div>${V.field("입장", `<select class="input" id="opStance">${V.opt(["의견", "찬성", "반대", "기권"], "의견")}</select>`)}</div>
            <div>${V.field("내용", `<input class="input" id="opBody" placeholder="이 안건에 대한 의견을 적어 주세요">`)}</div>
          </div>
          <div style="text-align:right;margin-top:6px"><button type="button" class="btn primary sm" id="opSend"><svg class="ic"><use href="#i-send"/></svg>의견 등록</button></div>
        </div>`,
      buttons: [{ label: "닫기" }],
      onMount: () => {
        const b = $("#opSend");
        if (b) b.addEventListener("click", async () => {
          const txt = $("#opBody").value.trim();
          if (!txt) { U.toast("의견 내용을 입력해 주세요.", "error"); return; }
          try {
            await store.insert("sc_agenda_opinions", { agenda_id: a.id, stance: $("#opStance").value, body: txt, author_name: store.displayName() });
            U.toast("의견을 등록했습니다.", "ok");
            U.closeModal(); openAgendaModal(a); reloadKeepModal(a);
          } catch (e) { U.toast(e.message, "error"); }
        });
        const sv = $("#agmSave");
        if (sv) sv.addEventListener("click", async () => {
          try {
            const row = { result: $("#agmResult").value, vote_yes: Number($("#agmYes").value) || 0, vote_no: Number($("#agmNo").value) || 0, vote_abstain: Number($("#agmAb").value) || 0, result_note: $("#agmNote").value.trim() };
            const updated = await store.update("sc_agendas", a.id, row);
            Object.assign(a, updated);
            U.toast("저장했습니다.", "ok");
            U.closeModal(); reload();
          } catch (e) { U.toast(e.message, "error"); }
        });
        $('#modalBody .list').querySelectorAll("[data-op-del]").forEach((d) => d.addEventListener("click", async () => {
          if (!(await U.confirm("이 의견을 삭제할까요?"))) return;
          try { await store.remove("sc_agenda_opinions", d.dataset.opDel); U.closeModal(); openAgendaModal(a); reloadKeepModal(a); } catch (e) { U.toast(e.message, "error"); }
        }));
      }
    });
  };
  const reloadKeepModal = () => { /* 목록 갱신은 다음 렌더에서 반영 */ };

  /* ---------------- 회의록 ---------------- */
  const minuteForm = (m) => {
    const meetings = App._cache.meetings ? App._cache.meetings.meetings : [];
    U.modal({
      title: m ? "회의록 수정" : "회의록 작성", wide: true,
      body: `${V.field("제목", `<input class="input" id="mnTitle" value="${U.attr(m ? m.title : "")}" placeholder="예: 2027년 1분기 정기 자치회의 회의록">`)}
        <div class="form-row">${V.field("연결 회의 (선택)", `<select class="input" id="mnMeeting"><option value="">— 선택 안 함 —</option>${meetings.map((x) => `<option value="${x.id}"${m && m.meeting_id === x.id ? " selected" : ""}>${esc(x.title)} (${V.koDay(x.meeting_date)})</option>`).join("")}</select>`)}${V.field("회의 날짜", `<input class="input" id="mnDate" type="date" value="${U.attr(m && m.meeting_date ? m.meeting_date : V.todayStr())}">`)}</div>
        <div class="form-row">${V.field("장소", `<input class="input" id="mnLoc" value="${U.attr(m ? m.location || "" : "")}">`)}${V.field("참석자", `<input class="input" id="mnAtt" value="${U.attr(m ? m.attendees || "" : "")}" placeholder="이름을 쉼표로 구분">`)}</div>
        ${V.field("불참자", `<input class="input" id="mnAbs" value="${U.attr(m ? m.absentees || "" : "")}" placeholder="이름을 쉼표로 구분">`)}
        ${V.field("회의 내용", `<textarea class="input" id="mnContent" rows="7" placeholder="논의한 내용을 적어 주세요">${esc(m ? m.content || "" : "")}</textarea>`)}
        ${V.field("결정 사항", `<textarea class="input" id="mnDec" rows="3" placeholder="결정·의결된 사항">${esc(m ? m.decisions || "" : "")}</textarea>`)}
        ${V.field("전달 사항", `<textarea class="input" id="mnNotices" rows="3" placeholder="공지·전달할 내용">${esc(m ? m.notices || "" : "")}</textarea>`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const title = $("#mnTitle").value.trim();
          if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
          const row = {
            title, meeting_id: $("#mnMeeting").value || null, meeting_date: $("#mnDate").value || null, location: $("#mnLoc").value.trim(),
            attendees: $("#mnAtt").value.trim(), absentees: $("#mnAbs").value.trim(), content: $("#mnContent").value.trim(),
            decisions: $("#mnDec").value.trim(), notices: $("#mnNotices").value.trim()
          };
          try {
            if (m) await store.update("sc_minutes", m.id, row);
            else await store.insert("sc_minutes", Object.assign(row, { author_name: store.displayName() }));
            U.toast("저장했습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message || String(e), "error"); return false; }
        } }
      ],
      onMount: () => {
        const sel = $("#mnMeeting");
        if (sel && !m) sel.addEventListener("change", () => { const mt = meetings.find((x) => x.id === sel.value); if (mt) { $("#mnDate").value = mt.meeting_date; $("#mnLoc").value = mt.location || ""; if (!$("#mnTitle").value) $("#mnTitle").value = mt.title + " 회의록"; } });
      }
    });
  };

  const openMinuteView = (m) => {
    const sec = (label, val) => val ? `<div class="form-label" style="margin-top:12px">${label}</div><div class="appr-body">${esc(val)}</div>` : "";
    U.modal({
      title: m.title, wide: true,
      body: `<div class="row-sub" style="margin-bottom:6px"><span>${V.koDay(m.meeting_date || m.created_at)}</span>${m.location ? `<span>${esc(m.location)}</span>` : ""}<span>작성 ${esc(m.author_name || "")}</span></div>
        ${sec("참석자", m.attendees)}${sec("불참자", m.absentees)}${sec("회의 내용", m.content)}${sec("결정 사항", m.decisions)}${sec("전달 사항", m.notices)}`,
      buttons: [{ label: "닫기" }]
    });
  };

  const renderMinutesTab = (body) => {
    const { minutes } = App._cache.meetings;
    const can = store.can("minutes");
    const rows = minutes.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).map((m) => `
      <div class="row-item js-filter" data-filter-text="${V.filterText(m.title, m.author_name, m.content, m.attendees)}">
        <div class="row-ico"><svg class="ic"><use href="#i-doc"/></svg></div>
        <div class="row-main">
          <div class="row-title">${esc(m.title)}</div>
          <div class="row-sub"><span>${V.koDay(m.meeting_date || m.created_at)}</span>${m.location ? `<span>${esc(m.location)}</span>` : ""}<span>작성 ${esc(m.author_name || "")}</span><span>${V.koDay(m.created_at)}</span></div>
        </div>
        <div class="row-actions">
          <button type="button" class="btn sm" data-mn-view="${m.id}"><svg class="ic"><use href="#i-eye"/></svg>열람</button>
          ${can ? `<button type="button" class="btn sm" data-mn-edit="${m.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-mn-del="${m.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}
        </div>
      </div>`).join("");
    body.innerHTML = `
      <div class="toolbar">
        <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="회의록 검색" data-filter-input data-filter-target=".js-filter"></div>
        <div class="spacer"></div>
        ${can ? `<button type="button" class="btn primary" id="newMinute"><svg class="ic"><use href="#i-plus"/></svg>회의록 작성</button>` : ""}
      </div>
      <div class="list" data-filter-scope>${rows || V.empty("등록된 회의록이 없습니다", "회의록을 작성해 보세요.", can ? `<button type="button" class="btn primary" id="newMinute2"><svg class="ic"><use href="#i-plus"/></svg>회의록 작성</button>` : "")}</div>`;
    V.wireFilter(body);
    body.querySelectorAll("[data-mn-view]").forEach((b) => b.addEventListener("click", () => openMinuteView(minutes.find((x) => x.id === b.dataset.mnView))));
    body.querySelectorAll("[data-mn-edit]").forEach((b) => b.addEventListener("click", () => minuteForm(minutes.find((x) => x.id === b.dataset.mnEdit))));
    body.querySelectorAll("[data-mn-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!(await U.confirm("이 회의록을 삭제할까요?"))) return;
      try { await store.remove("sc_minutes", b.dataset.mnDel); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
    }));
    const openNew = () => minuteForm(null);
    const a = $("#newMinute"); if (a) a.addEventListener("click", openNew);
    const a2 = $("#newMinute2"); if (a2) a2.addEventListener("click", openNew);
  };

  /* ---------------- 참석 현황 ---------------- */
  const renderAttendanceTab = (body) => {
    const { meetings, attendance } = App._cache.meetings;
    const can = store.can("attendance");
    if (!meetings.length) { body.innerHTML = V.empty("자치회의가 없습니다", "먼저 자치회의 일정을 등록해 주세요."); return; }
    let sel = App.state.attnMeeting;
    if (!meetings.some((m) => m.id === sel)) {
      const today = V.todayStr();
      const up = meetings.find((m) => String(m.meeting_date) >= today) || meetings[meetings.length - 1];
      sel = up.id;
    }
    const mt = meetings.find((m) => m.id === sel);
    const ats = attendance.filter((a) => a.meeting_id === sel);
    const cnt = (s) => ats.filter((a) => a.status === s).length;
    const rows = ats.map((a) => `<tr class="js-filter" data-filter-text="${V.filterText(a.name, a.status, a.note)}">
        <td><b>${esc(a.name)}</b></td><td>${V.statusBadge(a.status)}</td><td>${esc(a.note || "")}</td>
        <td>${can ? `<button type="button" class="btn sm danger" data-at-del="${a.id}">삭제</button>` : ""}</td></tr>`).join("");

    body.innerHTML = `
      <div class="toolbar">
        <select class="input" style="max-width:340px" id="attMeeting">${meetings.map((m) => `<option value="${m.id}"${m.id === sel ? " selected" : ""}>${esc(m.title)} (${V.koDay(m.meeting_date)})</option>`).join("")}</select>
      </div>
      <div class="card" style="margin-bottom:10px">
        <div class="card-title">${esc(mt.title)} — ${V.koDay(mt.meeting_date)}</div>
        <div class="row-sub" style="margin-top:6px">${V.badge(`참석 ${cnt("참석")}`, "green")} ${V.badge(`지각 ${cnt("지각")}`, "amber")} ${V.badge(`불참 ${cnt("불참")}`, "red")} ${V.badge(`결석 ${cnt("결석")}`, "gray")} <span>· 총 ${ats.length}명</span></div>
      </div>
      ${can ? `<div class="toolbar">
        <input class="input" style="max-width:150px" id="atName" placeholder="이름">
        <select class="input" style="max-width:110px" id="atStatus">${V.opt(["참석", "불참", "지각", "결석"], "참석")}</select>
        <input class="input" style="max-width:180px" id="atNote" placeholder="메모 (선택)">
        <button type="button" class="btn primary" id="atAdd"><svg class="ic"><use href="#i-plus"/></svg>추가</button>
      </div>` : ""}
      <div class="table-wrap"><table class="tbl"><thead><tr><th>이름</th><th>상태</th><th>메모</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4" style="color:var(--muted)">등록된 참석 현황이 없습니다.</td></tr>`}</tbody></table></div>`;

    $("#attMeeting").addEventListener("change", (e) => { App.state.attnMeeting = e.target.value; reload(); });
    const add = $("#atAdd");
    if (add) add.addEventListener("click", async () => {
      const name = $("#atName").value.trim();
      if (!name) { U.toast("이름을 입력해 주세요.", "error"); return; }
      try { await store.insert("sc_attendance", { meeting_id: sel, name, status: $("#atStatus").value, note: $("#atNote").value.trim() }); U.toast("추가했습니다.", "ok"); reload(); }
      catch (e) { U.toast(e.message, "error"); }
    });
    body.querySelectorAll("[data-at-del]").forEach((b) => b.addEventListener("click", async () => {
      try { await store.remove("sc_attendance", b.dataset.atDel); reload(); } catch (e) { U.toast(e.message, "error"); }
    }));
  };
})();
