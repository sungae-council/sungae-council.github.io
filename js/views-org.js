/* =============================================================
   화면 ① 홈 · ② 공지사항 · ③ 임원단 · ④ 회의록
        ⑤ 회칙 관리 · ⑥ 생활규칙 관리 · ⑦ 일정 관리
   ============================================================= */
(function () {
  const U = window.U;
  const V = window.V;
  const $ = U.$;
  const esc = U.esc;

  const reload = () => App.render();
  const toastErr = (e) => U.toast((e && e.message) || String(e), "error");
  const fail = (p) => p.catch(() => []);

  /* =====================================================================
     ① 홈
     ===================================================================== */
  Views.home = async (root) => {
    const today = V.todayStr();
    const can = (m) => store.can(m);
    const [notices, events, minutes, docs, programs, officers] = await Promise.all([
      can("notices") ? fail(store.list("sc_notices", { order: "created_at" })) : [],
      can("calendar") ? fail(store.list("sc_events", { order: "event_date", asc: true })) : [],
      can("minutes") ? fail(store.list("sc_minutes", { order: "meeting_date", asc: false })) : [],
      can("docs") ? fail(store.list("sc_docs", { order: "created_at" })) : [],
      can("programs") ? fail(store.list("sc_programs", { order: "start_date", asc: false })) : [],
      can("officers") ? fail(store.list("sc_officers", { order: "sort_order", asc: true })) : []
    ]);

    const sortedNotices = notices.slice().sort((a, b) => (Number(b.is_pinned) - Number(a.is_pinned)) || String(b.created_at).localeCompare(String(a.created_at)));
    const upcoming = events.filter((e) => e.event_date >= today).slice(0, 6);
    const inService = officers.filter((o) => o.status === "재임").length;
    const cats = window.SC_CATEGORIES;
    const catShort = (id) => (cats.find((c) => c.id === id) || {}).short || "";

    const dateStr = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "long" });

    const statDefs = [];
    if (can("notices")) statDefs.push({ menu: "notices", icon: "i-megaphone", label: "공지사항", num: notices.length, unit: "건" });
    if (can("minutes")) statDefs.push({ menu: "minutes", icon: "i-clipboard", label: "회의록", num: minutes.length, unit: "건" });
    if (can("docs")) statDefs.push({ menu: "docs", icon: "i-archive", label: "자료실 문서", num: docs.length, unit: "건" });
    if (can("calendar")) statDefs.push({ menu: "calendar", icon: "i-calendar", label: "다가오는 일정", num: upcoming.length, unit: "건" });
    if (can("programs")) statDefs.push({ menu: "programs", icon: "i-plan", label: "프로그램", num: programs.length, unit: "건" });
    if (can("officers")) statDefs.push({ menu: "officers", icon: "i-badge", label: "재임 임원", num: inService, unit: "명" });

    const mini = (icon, title, right, go, sub) => `<button type="button" class="mini-item" data-go="${go}">
        <span class="mini-ico"><svg class="ic"><use href="#${icon}"/></svg></span>
        <span class="t">${esc(title)}${sub ? `<small>${esc(sub)}</small>` : ""}</span>
        <span class="d">${esc(right || "")}</span>
      </button>`;

    const noticeItems = sortedNotices.slice(0, 5).map((n) => mini("i-megaphone", (n.is_pinned ? "📌 " : "") + n.title, V.koDay(n.created_at), "notices")).join("");
    const eventItems = upcoming.map((e) => mini("i-calendar", e.title, `${e.event_date.slice(5).replace("-", ".")} ${e.start_time || ""}`.trim(), "calendar")).join("");
    const minuteItems = minutes.slice(0, 4).map((m) => mini("i-clipboard", `${m.round_no ? "제" + m.round_no + "차 · " : ""}${m.title}`, V.koDay(m.meeting_date), "minutes")).join("");
    const docItems = docs.slice(0, 5).map((d) => mini("i-archive", d.title, catShort(d.category), "docs")).join("");

    const quick = store.menus().filter((m) => m.id !== "home").map((m) =>
      `<button type="button" class="quick-btn" data-go="${m.id}"><svg class="ic"><use href="#${m.icon}"/></svg><span>${esc(m.label)}</span></button>`).join("");

    root.innerHTML = `
      <div class="welcome">
        <span class="emblem">${App.emblemSVG()}</span>
        <div>
          <h2>안녕하세요, ${esc(store.displayName())}님 <span class="role-chip">${esc(store.roleLabel())}</span></h2>
          <p>성애원 아동자치회 공식 운영 관리 시스템 · ${esc(window.SC_CONFIG.APP_EN)}</p>
        </div>
        <div class="welcome-date">${esc(dateStr)}</div>
      </div>

      ${statDefs.length ? `<div class="stat-grid">${statDefs.map((s) => `<button type="button" class="stat" data-go="${s.menu}">
          <span class="stat-top"><svg class="ic"><use href="#${s.icon}"/></svg>${esc(s.label)}</span>
          <span class="stat-num">${s.num}<small>${s.unit}</small></span>
        </button>`).join("")}</div>` : ""}

      <div class="dash-grid">
        <div class="col">
          ${can("notices") ? `<section class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-megaphone"/></svg>최신 공지사항</h3><button type="button" class="card-more" data-go="notices">전체 보기 ›</button></div>
            <div class="mini-list">${noticeItems || `<p class="form-hint">등록된 공지사항이 없습니다.</p>`}</div></section>` : ""}
          ${can("minutes") ? `<section class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-clipboard"/></svg>최근 등록된 회의록</h3><button type="button" class="card-more" data-go="minutes">전체 보기 ›</button></div>
            <div class="mini-list">${minuteItems || `<p class="form-hint">등록된 회의록이 없습니다.</p>`}</div></section>` : ""}
        </div>
        <div class="col">
          ${can("calendar") ? `<section class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-calendar"/></svg>다가오는 일정</h3><button type="button" class="card-more" data-go="calendar">일정 관리 ›</button></div>
            <div class="mini-list">${eventItems || `<p class="form-hint">예정된 일정이 없습니다.</p>`}</div></section>` : ""}
          ${can("docs") ? `<section class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-archive"/></svg>최근 자료</h3><button type="button" class="card-more" data-go="docs">자료실 ›</button></div>
            <div class="mini-list">${docItems || `<p class="form-hint">등록된 자료가 없습니다.</p>`}</div></section>` : ""}
        </div>
      </div>

      <section class="card" style="margin-top:12px">
        <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-menu"/></svg>자치회 운영 현황 · 바로가기</h3></div>
        <div class="quick-grid">${quick}</div>
      </section>`;

    root.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => App.go(b.dataset.go)));
  };

  /* =====================================================================
     ② 공지사항
     ===================================================================== */
  Views.notices = async (root) => {
    const canC = store.canCreate("notices");
    const canU = store.canUpdate("notices");
    const canD = store.canDelete("notices");
    const [list, atts] = await Promise.all([
      store.list("sc_notices", { order: "created_at" }),
      fail(store.listAttachAll("notices"))
    ]);
    const attCount = {};
    atts.forEach((a) => { if (a.ref_id) attCount[a.ref_id] = (attCount[a.ref_id] || 0) + 1; });
    const sorted = list.slice().sort((a, b) => (Number(b.is_pinned) - Number(a.is_pinned)) || String(b.created_at).localeCompare(String(a.created_at)));

    const rows = sorted.map((n) => `<tr class="js-filter clickable" data-notice-open="${n.id}" data-filter-text="${V.filterText(n.title, n.body, n.author_name)}">
        <td><div class="title-cell">${n.is_pinned ? V.badge("중요", "amber") : ""}${n.is_public === false ? V.badge("비공개", "gray") : ""}
          <span class="t">${esc(n.title)}</span>${attCount[n.id] ? `<span class="att-n"><svg class="ic"><use href="#i-clip"/></svg>${attCount[n.id]}</span>` : ""}</div></td>
        <td class="nowrap dim">${esc(n.author_name || "")}</td>
        <td class="nowrap dim">${V.koDay(n.created_at)}</td>
        <td class="nowrap" style="text-align:right">${(canU || canD) ? `<button type="button" class="btn sm" data-notice-edit="${n.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</td>
      </tr>`).join("");

    const cards = sorted.map((n) => `<div class="row-item js-filter clickable" data-notice-open="${n.id}" data-filter-text="${V.filterText(n.title, n.body, n.author_name)}">
        <span class="row-ico"><svg class="ic"><use href="#i-megaphone"/></svg></span>
        <div class="row-main">
          <div class="row-title">${n.is_pinned ? V.badge("중요", "amber") : ""}${n.is_public === false ? V.badge("비공개", "gray") : ""}${esc(n.title)}${attCount[n.id] ? `<span class="att-n"><svg class="ic"><use href="#i-clip"/></svg>${attCount[n.id]}</span>` : ""}</div>
          <div class="row-sub"><span>${esc(n.author_name || "")}</span><span>${V.koDay(n.created_at)}</span></div>
        </div>
      </div>`).join("");

    root.innerHTML = `
      ${V.pageHead("공지사항", "자치회 공지사항 작성 · 중요 공지 상단 고정 · 이미지/파일 첨부", canC ? `<button type="button" class="btn primary" id="newNoticeBtn"><svg class="ic"><use href="#i-plus"/></svg>공지 작성</button>` : "")}
      <div class="toolbar">${V.searchBox("제목 · 내용 · 작성자 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">전체 ${sorted.length}건</span></div>
      <div class="table-wrap pc-only" data-filter-scope>
        <table class="tbl"><thead><tr><th>제목</th><th>작성자</th><th>등록일</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="4" class="empty-cell">등록된 공지사항이 없습니다.</td></tr>`}</tbody></table>
      </div>
      <div class="list mobile-only" data-filter-scope>${cards || V.empty("등록된 공지사항이 없습니다", "공지사항을 작성해 보세요.")}</div>`;

    const openDetail = async (id) => {
      const n = list.find((x) => x.id === id);
      if (!n) return;
      const al = await store.listAttach("notices", n.id).catch(() => []);
      U.modal({
        title: "공지사항", wide: true,
        body: `<div class="detail-head">
            <div class="detail-title">${n.is_pinned ? V.badge("중요", "amber") : ""}${n.is_public === false ? V.badge("비공개", "gray") : ""}${esc(n.title)}</div>
            <div class="row-sub"><span>${esc(n.author_name || "")}</span><span>등록 ${V.koDT(n.created_at)}</span>${n.updated_at !== n.created_at ? `<span>수정 ${V.koDT(n.updated_at)}</span>` : ""}</div>
          </div>
          <div class="detail-body">${esc(n.body || "")}</div>
          <h4 class="sec-title">첨부파일</h4>${V.attList(al)}`,
        buttons: [
          ...(canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${n.title}’ 공지를 삭제할까요?`))) return false; try { for (const a of al) await store.removeAttach(a); await store.remove("sc_notices", n.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          ...(canU ? [{ label: "수정", primary: true, onClick: () => { setTimeout(() => openNoticeForm(n), 180); } }] : [{ label: "닫기" }])
        ],
        onMount: (body) => V.wireAttRead(body, al)
      });
    };
    window.openNoticeDetail = openDetail;

    const openNoticeForm = async (n) => {
      const existing = n ? await store.listAttach("notices", n.id).catch(() => []) : [];
      let box = null;
      U.modal({
        title: n ? "공지사항 수정" : "공지사항 작성", wide: true,
        body: `${V.field("제목", `<input class="input" id="ntTitle" maxlength="120" placeholder="공지 제목" value="${U.attr(n ? n.title : "")}">`)}
          ${V.field("내용", `<textarea class="input" id="ntBody" rows="8" placeholder="공지 내용을 입력하세요.">${esc(n ? n.body || "" : "")}</textarea>`)}
          <div class="check-row"><input type="checkbox" id="ntPin" ${n && n.is_pinned ? "checked" : ""}><label for="ntPin">중요 공지 상단 고정</label></div>
          <div class="check-row"><input type="checkbox" id="ntPublic" ${!n || n.is_public !== false ? "checked" : ""}><label for="ntPublic">일반 아동에게 공개</label></div>
          <h4 class="sec-title">이미지 · 파일 첨부</h4>
          <div data-att-box></div>`,
        buttons: [
          ...(n && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${n.title}’ 공지를 삭제할까요?`))) return false; try { for (const a of existing) await store.removeAttach(a); await store.remove("sc_notices", n.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#ntTitle").value.trim();
            if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
            const pub = $("#ntPublic").checked;
            const row = { title, body: $("#ntBody").value.trim(), is_pinned: $("#ntPin").checked, is_public: pub };
            const btn = document.querySelector("#modalFoot .btn.primary");
            try {
              if (btn) { btn.disabled = true; btn.textContent = "저장 중…"; }
              let saved;
              if (n) {
                saved = await store.update("sc_notices", n.id, row);
                if ((n.is_public !== false) !== pub && existing.length) {
                  await store.reprefixAttachments(existing, pub ? "notices-public" : "notices");
                }
              } else {
                saved = await store.insert("sc_notices", Object.assign(row, { author_name: store.displayName() }));
              }
              await V.savePending(box, pub ? "notices-public" : "notices", "notices", saved.id, (f) => (V.isImage(f) ? "image" : "file"));
              U.toast("저장했습니다.", "ok");
              reload();
            } catch (e) { toastErr(e); if (btn) { btn.disabled = false; btn.textContent = "저장"; } return false; }
          } }
        ],
        onMount: (body) => { box = V.attBox(body.querySelector("[data-att-box]"), { existing, canDelete: canU || canD, pending: [], label: "이미지 · 파일을 끌어다 놓거나 눌러서 선택하세요", hint: "이미지 · PDF · 한글(HWP/HWPX) · 엑셀 · 워드 · TXT (파일당 25MB)" }); }
      });
    };

    const nb = $("#newNoticeBtn"); if (nb) nb.addEventListener("click", () => openNoticeForm(null));
    root.querySelectorAll("[data-notice-open]").forEach((el) => el.addEventListener("click", (e) => { e.stopPropagation(); openDetail(el.dataset.noticeOpen); }));
    root.querySelectorAll("[data-notice-edit]").forEach((el) => el.addEventListener("click", (e) => { e.stopPropagation(); openNoticeForm(list.find((x) => x.id === el.dataset.noticeEdit)); }));
    V.wireFilter(root);
  };

  /* =====================================================================
     ③ 임원단
     ===================================================================== */
  Views.officers = async (root) => {
    const tab = App.state.tabs.officers || "current";
    const canC = store.canCreate("officers"), canU = store.canUpdate("officers"), canD = store.canDelete("officers");
    const [officers, history, appts] = await Promise.all([
      store.list("sc_officers", { order: "sort_order", asc: true }),
      store.list("sc_officer_history", { order: "term_start", asc: false }),
      fail(store.listAttachAll("officers", "appointment"))
    ]);
    const attByRef = {};
    history.forEach((h) => { attByRef[h.id] = []; });
    officers.forEach((o) => { attByRef[o.id] = []; });
    appts.forEach((a) => { if (a.ref_id && attByRef[a.ref_id]) attByRef[a.ref_id].push(a); });

    const tabs = [["current", "현 임원"], ["history", "역대 임원"], ["appointments", "임명장 파일"]];
    const head = V.pageHead("임원단", "회장 · 부회장 · 서기 · 회계 — 이름·역할·임기 관리 · 역대 임원 기록 · 임명장 보관",
      tab === "appointments"
        ? (canC || canU ? `<button type="button" class="btn primary" id="newApptBtn"><svg class="ic"><use href="#i-upload"/></svg>임명장 올리기</button>` : "")
        : (canC ? `<button type="button" class="btn primary" id="newOfficerBtn"><svg class="ic"><use href="#i-plus"/></svg>${tab === "history" ? "역대 임원 추가" : "임원 추가"}</button>` : ""));

    let bodyHtml = "";
    if (tab === "current") {
      const cards = officers.map((o) => `<div class="officer-card">
          <div class="officer-top"><span class="officer-pos">${esc(o.position)}</span>${V.statusBadge(o.status)}</div>
          <div class="officer-name">${esc(o.name || "공석")}</div>
          <div class="officer-meta">${esc(o.role_desc || "")}</div>
          <div class="officer-term"><svg class="ic"><use href="#i-calendar"/></svg>${o.term_start || o.term_end ? `${V.koDay(o.term_start) || "?"} ~ ${V.koDay(o.term_end) || "?"}` : "임기 미입력"}</div>
          ${o.email ? `<div class="officer-meta">${esc(o.email)}</div>` : ""}
          ${o.bio ? `<div class="officer-bio">${esc(o.bio)}</div>` : ""}
          ${(attByRef[o.id] || []).length ? `<div class="officer-files">${V.attList(attByRef[o.id])}</div>` : ""}
          <div class="officer-actions">
            ${(attByRef[o.id] || []).length ? "" : `<span class="form-hint">임명장 없음</span>`}
            ${canU ? `<button type="button" class="btn sm" data-officer-edit="${o.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}
          </div>
        </div>`).join("");
      bodyHtml = `<div class="officer-grid">${cards || V.empty("등록된 임원이 없습니다", "임원을 추가해 보세요.")}</div>`;
    } else if (tab === "history") {
      const rows = history.map((h) => `<tr class="js-filter clickable" data-history-open="${h.id}" data-filter-text="${V.filterText(h.position, h.name, h.role_desc, h.note)}">
          <td>${V.badge(h.position, "navy")}</td>
          <td><b>${esc(h.name || "-")}</b></td>
          <td class="dim">${esc(h.role_desc || "")}</td>
          <td class="nowrap dim">${V.koDay(h.term_start) || "-"} ~ ${V.koDay(h.term_end) || "-"}</td>
          <td class="dim">${esc(h.note || "")}</td>
        </tr>`).join("");
      const cards = history.map((h) => `<div class="row-item js-filter clickable" data-history-open="${h.id}" data-filter-text="${V.filterText(h.position, h.name, h.role_desc, h.note)}">
          <span class="row-ico"><svg class="ic"><use href="#i-badge"/></svg></span>
          <div class="row-main"><div class="row-title">${V.badge(h.position, "navy")}${esc(h.name || "-")}</div>
            <div class="row-sub"><span>${V.koDay(h.term_start) || "-"} ~ ${V.koDay(h.term_end) || "-"}</span>${h.role_desc ? `<span>${esc(h.role_desc)}</span>` : ""}</div>
            ${h.note ? `<div class="row-text">${esc(h.note)}</div>` : ""}</div>
        </div>`).join("");
      bodyHtml = `<div class="toolbar">${V.searchBox("직책 · 이름 · 비고 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">역대 임원 ${history.length}명</span></div>
        <div class="table-wrap pc-only" data-filter-scope><table class="tbl"><thead><tr><th>직책</th><th>이름</th><th>역할</th><th>임기</th><th>비고</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5" class="empty-cell">역대 임원 기록이 없습니다.</td></tr>`}</tbody></table></div>
        <div class="list mobile-only" data-filter-scope>${cards || V.empty("역대 임원 기록이 없습니다")}</div>`;
    } else {
      bodyHtml = `<div class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-clip"/></svg>임명장 파일 보관함</h3><span class="form-hint" style="margin:0">${appts.length}개</span></div>
        ${V.attList(appts, "보관된 임명장 파일이 없습니다.")}</div>`;
    }

    root.innerHTML = head + V.tabs(tabs, tab, "otab") + `<div id="offBody">${bodyHtml}</div>`;
    root.querySelectorAll("[data-otab]").forEach((b) => b.addEventListener("click", () => App.setTab("officers", b.dataset.otab)));

    const openOfficerForm = (o) => {
      U.modal({
        title: o ? "임원 정보 수정" : "임원 추가", wide: true,
        body: `${V.field("직책", `<select class="input" id="ofPos">${V.opt(window.SC_POSITIONS, o ? o.position : "회장")}</select>`)}
          <div class="form-row">${V.field("이름", `<input class="input" id="ofName" maxlength="30" placeholder="이름" value="${U.attr(o ? o.name : "")}">`)}${V.field("상태", `<select class="input" id="ofStatus">${V.opt(["재임", "공석", "퇴임"], o ? o.status : "재임")}</select>`)}</div>
          ${V.field("역할 · 업무", `<input class="input" id="ofDesc" maxlength="120" placeholder="예: 자치회 전체 운영 총괄 · 회의 진행" value="${U.attr(o ? o.role_desc || "" : "")}">`)}
          <div class="form-row">${V.field("임기 시작", `<input class="input" type="date" id="ofStart" value="${U.attr(o && o.term_start ? o.term_start : "2027-01-01")}">`)}${V.field("임기 종료", `<input class="input" type="date" id="ofEnd" value="${U.attr(o && o.term_end ? o.term_end : "2028-12-31")}">`)}</div>
          <div class="form-row">${V.field("이메일 (선택)", `<input class="input" id="ofEmail" type="email" value="${U.attr(o ? o.email || "" : "")}">`)}${V.field("정렬 순서", `<input class="input" type="number" id="ofSort" value="${U.attr(o ? o.sort_order : 10)}">`)}</div>
          ${V.field("소개 · 비고", `<textarea class="input" id="ofBio" rows="2">${esc(o ? o.bio || "" : "")}</textarea>`)}`,
        buttons: [
          ...(o && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${o.position}’ 임원을 삭제할까요?`))) return false; try { await store.remove("sc_officers", o.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const name = $("#ofName").value.trim();
            const row = { position: $("#ofPos").value, name, role_desc: $("#ofDesc").value.trim(), status: $("#ofStatus").value, term_start: $("#ofStart").value || null, term_end: $("#ofEnd").value || null, email: $("#ofEmail").value.trim(), sort_order: Number($("#ofSort").value) || 0, bio: $("#ofBio").value.trim() };
            try { if (o) await store.update("sc_officers", o.id, row); else await store.insert("sc_officers", row); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openHistoryForm = (h) => {
      U.modal({
        title: h ? "역대 임원 기록 수정" : "역대 임원 기록 추가", wide: true,
        body: `<div class="form-row">${V.field("직책", `<select class="input" id="hsPos">${V.opt(window.SC_POSITIONS.concat(["기타"]), h ? h.position : "회장")}</select>`)}${V.field("이름", `<input class="input" id="hsName" maxlength="30" value="${U.attr(h ? h.name : "")}">`)}</div>
          <div class="form-row">${V.field("임기 시작", `<input class="input" type="date" id="hsStart" value="${U.attr(h && h.term_start ? h.term_start : "")}">`)}${V.field("임기 종료", `<input class="input" type="date" id="hsEnd" value="${U.attr(h && h.term_end ? h.term_end : "")}">`)}</div>
          ${V.field("역할", `<input class="input" id="hsDesc" value="${U.attr(h ? h.role_desc || "" : "")}">`)}
          ${V.field("비고", `<textarea class="input" id="hsNote" rows="2">${esc(h ? h.note || "" : "")}</textarea>`)}`,
        buttons: [
          ...(h && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask("이 기록을 삭제할까요?"))) return false; try { await store.remove("sc_officer_history", h.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const name = $("#hsName").value.trim();
            if (!name) { U.toast("이름을 입력해 주세요.", "error"); return false; }
            const row = { position: $("#hsPos").value, name, role_desc: $("#hsDesc").value.trim(), term_start: $("#hsStart").value || null, term_end: $("#hsEnd").value || null, note: $("#hsNote").value.trim(), author_name: store.displayName() };
            try { if (h) await store.update("sc_officer_history", h.id, row); else await store.insert("sc_officer_history", row); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openApptForm = () => {
      let box = null;
      const refOpts = [{ v: "", l: "임원 연결 없음 (공용 보관)" }].concat(officers.map((o) => ({ v: o.id, l: `${o.position} · ${o.name || "공석"}` })), history.map((h) => ({ v: h.id, l: `[역대] ${h.position} · ${h.name}` })));
      U.modal({
        title: "임명장 파일 올리기", wide: true,
        body: `${V.field("연결할 임원", `<select class="input" id="apRef">${V.opt(refOpts, "")}</select>`)}
          <h4 class="sec-title">임명장 파일</h4><div data-att-box></div>`,
        buttons: [
          { label: "취소" },
          { label: "올리기", primary: true, onClick: async () => {
            const refId = $("#apRef").value || null;
            const pend = box.getPending();
            if (!pend.length) { U.toast("올릴 파일을 선택해 주세요.", "error"); return false; }
            try {
              for (const f of pend) await store.uploadAttach("officers", "officers", refId, f, "appointment");
              U.toast(`${pend.length}개 파일을 올렸습니다.`, "ok"); reload();
            } catch (e) { toastErr(e); return false; }
          } }
        ],
        onMount: (body) => { box = V.attBox(body.querySelector("[data-att-box]"), { existing: [], canDelete: true, hint: "임명장 PDF · 이미지 · 문서 (파일당 25MB)" }); }
      });
    };

    const nb = $("#newOfficerBtn"); if (nb) nb.addEventListener("click", () => (tab === "history" ? openHistoryForm(null) : openOfficerForm(null)));
    const ab = $("#newApptBtn"); if (ab) ab.addEventListener("click", openApptForm);
    root.querySelectorAll("[data-officer-edit]").forEach((b) => b.addEventListener("click", () => openOfficerForm(officers.find((o) => o.id === b.dataset.officerEdit))));
    root.querySelectorAll("[data-history-open]").forEach((b) => b.addEventListener("click", () => openHistoryForm(history.find((h) => h.id === b.dataset.historyOpen))));
    if (tab === "current" || tab === "appointments") V.wireAttRead(root, appts);
    V.wireFilter(root);
  };

  /* =====================================================================
     ④ 회의록
     ===================================================================== */
  Views.minutes = async (root) => {
    const tab = App.state.tabs.minutes || "all";
    const canC = store.canCreate("minutes"), canU = store.canUpdate("minutes"), canD = store.canDelete("minutes");
    const isChild = store.role() === "child";
    const [list, atts] = await Promise.all([
      store.list("sc_minutes", { order: "meeting_date", asc: false }),
      fail(store.listAttachAll("minutes"))
    ]);
    const attByRef = {};
    atts.forEach((a) => { if (a.ref_id) { (attByRef[a.ref_id] = attByRef[a.ref_id] || []).push(a); } });

    const tabs = isChild ? [["all", "회의록"], ["pub", "게시용"]] : [["all", "전체"], ["pub", "게시용"], ["inner", "내부용"]];
    const filtered = list.filter((m) => tab === "pub" ? m.doc_type === "게시용" : tab === "inner" ? m.doc_type === "내부용" : true);

    const rows = filtered.map((m) => `<tr class="js-filter clickable" data-minute-open="${m.id}" data-filter-text="${V.filterText(m.round_no ? "제" + m.round_no + "차" : "", m.title, m.content, m.attendees, m.location, m.author_name)}">
        <td class="nowrap">${m.round_no ? V.badge("제" + m.round_no + "차", "navy") : "-"}</td>
        <td><b>${esc(m.title)}</b>${(attByRef[m.id] || []).length ? `<span class="att-n"><svg class="ic"><use href="#i-clip"/></svg>${(attByRef[m.id] || []).length}</span>` : ""}<div class="dim small">${esc((m.agenda_items || []).map((a) => a.title).filter(Boolean).slice(0, 2).join(" · "))}</div></td>
        <td class="nowrap dim">${V.koDay(m.meeting_date)}</td>
        <td class="dim">${esc(m.location || "")}</td>
        <td class="nowrap">${V.statusBadge(m.doc_type)}</td>
      </tr>`).join("");

    const cards = filtered.map((m) => `<div class="row-item js-filter clickable" data-minute-open="${m.id}" data-filter-text="${V.filterText(m.round_no ? "제" + m.round_no + "차" : "", m.title, m.content, m.attendees, m.location, m.author_name)}">
        <span class="row-ico"><svg class="ic"><use href="#i-clipboard"/></svg></span>
        <div class="row-main">
          <div class="row-title">${m.round_no ? V.badge("제" + m.round_no + "차", "navy") : ""}${esc(m.title)}${V.statusBadge(m.doc_type)}</div>
          <div class="row-sub"><span>${V.koDay(m.meeting_date)}</span>${m.location ? `<span>${esc(m.location)}</span>` : ""}<span>${esc(m.author_name || "")}</span>${(attByRef[m.id] || []).length ? `<span><svg class="ic" style="width:13px;height:13px"><use href="#i-clip"/></svg>${(attByRef[m.id] || []).length}</span>` : ""}</div>
        </div>
      </div>`).join("");

    root.innerHTML = `
      ${V.pageHead("회의록", "회의 차수 · 날짜·장소 · 참석자 · 안건별 논의 및 결과 · 회의록 PDF 첨부 · 게시용 구분", canC ? `<button type="button" class="btn primary" id="newMinuteBtn"><svg class="ic"><use href="#i-plus"/></svg>회의록 작성</button>` : "")}
      ${V.tabs(tabs, tab, "mtab")}
      <div class="toolbar">${V.searchBox("차수 · 제목 · 내용 · 참석자 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">${filtered.length}건</span></div>
      <div class="table-wrap pc-only" data-filter-scope><table class="tbl"><thead><tr><th>차수</th><th>회의록</th><th>회의 날짜</th><th>장소</th><th>구분</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5" class="empty-cell">등록된 회의록이 없습니다.</td></tr>`}</tbody></table></div>
      <div class="list mobile-only" data-filter-scope>${cards || V.empty("등록된 회의록이 없습니다", "회의록을 작성해 보세요.")}</div>`;

    root.querySelectorAll("[data-mtab]").forEach((b) => b.addEventListener("click", () => App.setTab("minutes", b.dataset.mtab)));

    const openDetail = async (id) => {
      const m = list.find((x) => x.id === id);
      if (!m) return;
      const al = attByRef[m.id] || [];
      const ags = Array.isArray(m.agenda_items) ? m.agenda_items : [];
      U.modal({
        title: "회의록", wide: true,
        body: `<div class="detail-head">
            <div class="detail-title">${m.round_no ? V.badge("제" + m.round_no + "차", "navy") : ""}${V.statusBadge(m.doc_type)}${esc(m.title)}</div>
            <div class="row-sub"><span>회의 날짜 ${V.koDay(m.meeting_date)}</span>${m.location ? `<span>장소 ${esc(m.location)}</span>` : ""}<span>작성 ${esc(m.author_name || "")}</span></div>
          </div>
          <h4 class="sec-title">참석자</h4><div class="detail-body tight">${esc(m.attendees || "미기재")}</div>
          <h4 class="sec-title">회의 내용</h4><div class="detail-body tight">${esc(m.content || "내용 없음")}</div>
          <h4 class="sec-title">안건별 논의 및 결과</h4>
          ${ags.length ? `<div class="table-wrap"><table class="tbl agenda-tbl"><thead><tr><th style="width:24%">안건</th><th>논의 내용</th><th style="width:18%">결과</th></tr></thead><tbody>
            ${ags.map((a) => `<tr><td><b>${esc(a.title || "")}</b></td><td class="pre">${esc(a.discussion || "")}</td><td>${esc(a.result || "")}</td></tr>`).join("")}
          </tbody></table></div>` : `<p class="form-hint">기록된 안건이 없습니다.</p>`}
          <h4 class="sec-title">회의록 PDF · 첨부파일</h4>${V.attList(al)}`,
        buttons: [
          ...(canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${m.title}’ 회의록을 삭제할까요?`))) return false; try { for (const a of al) await store.removeAttach(a); await store.remove("sc_minutes", m.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          ...(canU ? [{ label: "수정", primary: true, onClick: () => { setTimeout(() => openForm(m), 180); } }] : [{ label: "닫기" }])
        ],
        onMount: (body) => V.wireAttRead(body, al)
      });
    };

    const openForm = async (m) => {
      const existing = m ? (attByRef[m.id] || []) : [];
      let box = null;
      let agenda = Array.isArray(m && m.agenda_items) ? m.agenda_items.map((a) => ({ title: a.title || "", discussion: a.discussion || "", result: a.result || "" })) : [];
      const agRow = (a, i) => `<div class="agenda-row" data-ag-row="${i}">
          <input class="input ag-t" placeholder="안건명" value="${U.attr(a.title)}">
          <textarea class="input ag-d" rows="2" placeholder="논의 내용">${esc(a.discussion || "")}</textarea>
          <input class="input ag-r" placeholder="결과 (예: 가결 / 부결 / 보류)" value="${U.attr(a.result)}">
          <button type="button" class="btn sm danger" data-ag-rm="${i}" aria-label="안건 삭제">✕</button>
        </div>`;
      U.modal({
        title: m ? "회의록 수정" : "회의록 작성", wide: true,
        body: `<div class="form-row-3">
            ${V.field("회의 차수 (숫자)", `<input class="input" id="mnRound" type="number" min="1" placeholder="예: 5" value="${U.attr(m && m.round_no != null ? m.round_no : "")}">`)}
            ${V.field("회의 날짜", `<input class="input" type="date" id="mnDate" value="${U.attr(m && m.meeting_date ? m.meeting_date : V.todayStr())}">`)}
            ${V.field("게시 구분", `<select class="input" id="mnType">${V.opt(["내부용", "게시용"], m ? m.doc_type : "내부용")}</select>`)}
          </div>
          ${V.field("회의록 제목", `<input class="input" id="mnTitle" maxlength="120" placeholder="예: 2027년 1차 정기 자치회의 회의록" value="${U.attr(m ? m.title : "")}">`)}
          <div class="form-row">
            ${V.field("장소", `<input class="input" id="mnLoc" placeholder="예: 2층 프로그램실" value="${U.attr(m ? m.location || "" : "")}">`)}
            ${V.field("참석자", `<input class="input" id="mnAttend" placeholder="쉼표로 구분해 입력" value="${U.attr(m ? m.attendees || "" : "")}">`)}
          </div>
          ${V.field("회의 내용", `<textarea class="input" id="mnContent" rows="6" placeholder="회의에서 논의한 전체 내용을 기록하세요.">${esc(m ? m.content || "" : "")}</textarea>`)}
          <div class="sec-head"><h4 class="sec-title">안건별 논의 및 결과 (회의록 내부 기록)</h4><button type="button" class="btn sm" id="agAdd"><svg class="ic"><use href="#i-plus"/></svg>안건 추가</button></div>
          <div class="agenda-edit" id="agRows"></div>
          <h4 class="sec-title">회의록 PDF · 파일 첨부</h4>
          <div data-att-box></div>`,
        buttons: [
          ...(m && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${m.title}’ 회의록을 삭제할까요?`))) return false; try { for (const a of existing) await store.removeAttach(a); await store.remove("sc_minutes", m.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#mnTitle").value.trim();
            if (!title) { U.toast("회의록 제목을 입력해 주세요.", "error"); return false; }
            const collectAg = () => Array.from(document.querySelectorAll("#agRows .agenda-row")).map((r) => ({
              title: r.querySelector(".ag-t").value.trim(),
              discussion: r.querySelector(".ag-d").value.trim(),
              result: r.querySelector(".ag-r").value.trim()
            })).filter((a) => a.title || a.discussion || a.result);
            const docType = $("#mnType").value;
            const roundRaw = $("#mnRound").value.trim();
            const row = {
              round_no: roundRaw ? Number(roundRaw) : null,
              title, meeting_date: $("#mnDate").value || V.todayStr(), location: $("#mnLoc").value.trim(),
              attendees: $("#mnAttend").value.trim(), content: $("#mnContent").value.trim(),
              agenda_items: collectAg(), doc_type: docType
            };
            const btn = document.querySelector("#modalFoot .btn.primary");
            try {
              if (btn) { btn.disabled = true; btn.textContent = "저장 중…"; }
              let saved;
              if (m) {
                saved = await store.update("sc_minutes", m.id, row);
                if (m.doc_type !== docType && existing.length) await store.reprefixAttachments(existing, docType === "게시용" ? "minutes-public" : "minutes");
              } else {
                saved = await store.insert("sc_minutes", Object.assign(row, { author_name: store.displayName() }));
              }
              await V.savePending(box, docType === "게시용" ? "minutes-public" : "minutes", "minutes", saved.id, "file");
              U.toast("저장했습니다.", "ok");
              reload();
            } catch (e) { toastErr(e); if (btn) { btn.disabled = false; btn.textContent = "저장"; } return false; }
          } }
        ],
        onMount: (body) => {
          box = V.attBox(body.querySelector("[data-att-box]"), { existing, canDelete: canU || canD, label: "회의록 PDF · 파일을 끌어다 놓거나 눌러서 선택하세요" });
          const rowsEl = body.querySelector("#agRows");
          const drawAg = () => {
            rowsEl.innerHTML = agenda.map(agRow).join("") || `<p class="form-hint">안건이 없으면 비워 두세요. ‘안건 추가’로 실제 회의에서 다룬 안건과 결과를 기록할 수 있습니다.</p>`;
            rowsEl.querySelectorAll("[data-ag-rm]").forEach((b) => { b.onclick = () => { syncAg(); agenda.splice(Number(b.dataset.agRm), 1); drawAg(); }; });
          };
          const syncAg = () => { agenda = Array.from(rowsEl.querySelectorAll(".agenda-row")).map((r) => ({ title: r.querySelector(".ag-t").value, discussion: r.querySelector(".ag-d").value, result: r.querySelector(".ag-r").value })); };
          body.querySelector("#agAdd").onclick = () => { syncAg(); agenda.push({ title: "", discussion: "", result: "" }); drawAg(); };
          drawAg();
        }
      });
    };

    const nb = $("#newMinuteBtn"); if (nb) nb.addEventListener("click", () => openForm(null));
    root.querySelectorAll("[data-minute-open]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openDetail(b.dataset.minuteOpen); }));
    V.wireFilter(root);
  };

  /* =====================================================================
     ⑤ 회칙 관리 · ⑥ 생활규칙 관리
     ===================================================================== */
  const registerRuleView = (menuId, type, cfg) => {
    Views[menuId] = async (root) => {
      const tab = App.state.tabs[menuId] || "current";
      const canC = store.canCreate(menuId), canU = store.canUpdate(menuId), canD = store.canDelete(menuId);
      const isChild = store.role() === "child";
      const [list, atts] = await Promise.all([
        store.list("sc_rules", { eq: { type }, order: "created_at" }),
        fail(store.listAttachAll(menuId))
      ]);
      const attByRef = {};
      atts.forEach((a) => { if (a.ref_id) { (attByRef[a.ref_id] = attByRef[a.ref_id] || []).push(a); } });
      const sorted = list.slice().sort((a, b) => String(b.effective_date || b.proposed_date || b.created_at).localeCompare(String(a.effective_date || a.proposed_date || a.created_at)));
      const tabs = isChild ? [["current", "현행"]] : [["current", "현행"], ["proposed", "개정안"], ["history", "개정 이력 · 이전 버전"]];
      if (isChild && tab !== "current") App.state.tabs[menuId] = "current";
      const curTab = isChild ? "current" : tab;
      const filtered = curTab === "current" ? sorted.filter((r) => r.status === "현행") : curTab === "proposed" ? sorted.filter((r) => r.status === "개정안") : sorted;

      const cards = filtered.map((r) => `<div class="rule-card js-filter clickable" data-rule-open="${r.id}" data-filter-text="${V.filterText(r.title, r.version, r.content, r.note)}">
          <div class="rule-head">
            <div class="rule-title">${esc(r.title)}${r.version ? ` <span class="ver">${esc(r.version)}</span>` : ""}</div>
            <div class="rule-badges">${V.statusBadge(r.status)}${r.effective_date ? `<span class="dim small">시행 ${V.koDay(r.effective_date)}</span>` : ""}${r.proposed_date ? `<span class="dim small">개정 ${V.koDay(r.proposed_date)}</span>` : ""}</div>
          </div>
          ${r.note ? `<div class="rule-note">${esc(r.note)}</div>` : ""}
          <div class="rule-content">${esc((r.content || "").slice(0, 260))}${(r.content || "").length > 260 ? "…" : ""}</div>
          <div class="rule-foot">
            <span class="dim small">${esc(r.author_name || "")} · ${V.koDay(r.created_at)}</span>
            <span>${(attByRef[r.id] || []).length ? `<span class="att-n"><svg class="ic"><use href="#i-clip"/></svg>${(attByRef[r.id] || []).length}</span>` : ""}${canU ? `<button type="button" class="btn sm" data-rule-edit="${r.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</span>
          </div>
        </div>`).join("");

      root.innerHTML = `
        ${V.pageHead(cfg.title, cfg.desc, canC ? `<button type="button" class="btn primary" id="newRuleBtn"><svg class="ic"><use href="#i-plus"/></svg>${esc(cfg.addLabel)}</button>` : "")}
        ${V.tabs(tabs, curTab, "rtab")}
        <div class="toolbar">${V.searchBox("제목 · 내용 · 버전 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">${filtered.length}건</span></div>
        <div class="rule-list" data-filter-scope>${cards || V.empty(curTab === "current" ? "현행 " + cfg.short + "이 아직 등록되지 않았습니다" : "등록된 문서가 없습니다", curTab === "current" && canC ? "현행 문서를 등록해 보세요." : "")}</div>`;

      root.querySelectorAll("[data-rtab]").forEach((b) => b.addEventListener("click", () => App.setTab(menuId, b.dataset.rtab)));

      const openDetail = async (id) => {
        const r = list.find((x) => x.id === id);
        if (!r) return;
        const al = attByRef[r.id] || [];
        U.modal({
          title: cfg.title, wide: true,
          body: `<div class="detail-head"><div class="detail-title">${V.statusBadge(r.status)}${esc(r.title)}${r.version ? ` <span class="ver">${esc(r.version)}</span>` : ""}</div>
              <div class="row-sub">${r.effective_date ? `<span>시행일 ${V.koDay(r.effective_date)}</span>` : ""}${r.proposed_date ? `<span>개정일 ${V.koDay(r.proposed_date)}</span>` : ""}<span>작성 ${esc(r.author_name || "")}</span><span>${V.koDT(r.created_at)}</span></div></div>
            ${r.note ? `<div class="rule-note">${esc(r.note)}</div>` : ""}
            <div class="detail-body">${esc(r.content || "본문이 없습니다.")}</div>
            <h4 class="sec-title">첨부파일 (PDF)</h4>${V.attList(al)}`,
          buttons: [
            ...(canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${r.title}’ 문서를 삭제할까요?`))) return false; try { for (const a of al) await store.removeAttach(a); await store.remove("sc_rules", r.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
            ...(canU ? [{ label: "수정", primary: true, onClick: () => { setTimeout(() => openForm(r), 180); } }] : [{ label: "닫기" }])
          ],
          onMount: (body) => V.wireAttRead(body, al)
        });
      };

      const openForm = async (r) => {
        const existing = r ? (attByRef[r.id] || []) : [];
        let box = null;
        U.modal({
          title: r ? cfg.editLabel : cfg.addLabel, wide: true,
          body: `<div class="form-row">
              ${V.field("제목", `<input class="input" id="rlTitle" maxlength="120" value="${U.attr(r ? r.title : cfg.defaultTitle)}">`)}
              ${V.field("버전", `<input class="input" id="rlVer" placeholder="예: 제3조 개정 (2027.3.)" value="${U.attr(r ? r.version || "" : "")}">`)}
            </div>
            <div class="form-row-3">
              ${V.field("상태", `<select class="input" id="rlStatus">${V.opt(window.SC_RULE_STATUS, r ? r.status : "개정안")}</select>`)}
              ${V.field("시행일", `<input class="input" type="date" id="rlEff" value="${U.attr(r && r.effective_date ? r.effective_date : "")}">`)}
              ${V.field("개정(제안)일", `<input class="input" type="date" id="rlProp" value="${U.attr(r && r.proposed_date ? r.proposed_date : V.todayStr())}">`)}
            </div>
            ${V.field("변경 요약 · 비고", `<input class="input" id="rlNote" placeholder="주요 개정 내용 요약" value="${U.attr(r ? r.note || "" : "")}">`)}
            ${V.field("본문 (현행을 선택하면 이전 현행은 자동으로 ‘이전’ 버전으로 이동합니다)", `<textarea class="input" id="rlContent" rows="10" placeholder="회칙/생활규칙 본문을 입력하세요.">${esc(r ? r.content || "" : "")}</textarea>`)}
            <h4 class="sec-title">PDF · 파일 첨부</h4><div data-att-box></div>`,
          buttons: [
            ...(r && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${r.title}’ 문서를 삭제할까요?`))) return false; try { for (const a of existing) await store.removeAttach(a); await store.remove("sc_rules", r.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
            { label: "취소" },
            { label: "저장", primary: true, onClick: async () => {
              const title = $("#rlTitle").value.trim();
              if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
              const status = $("#rlStatus").value;
              const row = { type, title, version: $("#rlVer").value.trim(), status, content: $("#rlContent").value.trim(), effective_date: $("#rlEff").value || null, proposed_date: $("#rlProp").value || null, note: $("#rlNote").value.trim() };
              const btn = document.querySelector("#modalFoot .btn.primary");
              try {
                if (btn) { btn.disabled = true; btn.textContent = "저장 중…"; }
                if (status === "현행") {
                  const others = list.filter((x) => x.status === "현행" && (!r || x.id !== r.id));
                  for (const o of others) await store.update("sc_rules", o.id, { status: "이전" });
                }
                let saved;
                if (r) {
                  saved = await store.update("sc_rules", r.id, row);
                  if (r.status !== status && existing.length) await store.reprefixAttachments(existing, status === "현행" ? `${type}-public` : type);
                } else {
                  saved = await store.insert("sc_rules", Object.assign(row, { author_name: store.displayName() }));
                }
                await V.savePending(box, status === "현행" ? `${type}-public` : type, menuId, saved.id, "file");
                U.toast("저장했습니다.", "ok");
                if (status === "현행" && curTab !== "current" && !isChild) App.state.tabs[menuId] = "current";
                reload();
              } catch (e) { toastErr(e); if (btn) { btn.disabled = false; btn.textContent = "저장"; } return false; }
            } }
          ],
          onMount: (body) => { box = V.attBox(body.querySelector("[data-att-box]"), { existing, canDelete: canU || canD, label: "PDF · 파일을 끌어다 놓거나 눌러서 선택하세요" }); }
        });
      };

      const nb = $("#newRuleBtn"); if (nb) nb.addEventListener("click", () => openForm(null));
      root.querySelectorAll("[data-rule-open]").forEach((b) => b.addEventListener("click", (e) => { if (e.target.closest("[data-rule-edit]")) return; openDetail(b.dataset.ruleOpen); }));
      root.querySelectorAll("[data-rule-edit]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openForm(list.find((x) => x.id === b.dataset.ruleEdit)); }));
      V.wireFilter(root);
    };
  };

  registerRuleView("charter", "charter", {
    title: "회칙 관리", desc: "성애원 아동 자치회칙 — 현행 회칙 열람 · 개정안 보관 · 개정 이력 · PDF 등록 · 이전 버전 열람",
    short: "회칙", defaultTitle: "성애원 아동 자치회칙", addLabel: "회칙 등록", editLabel: "회칙 수정"
  });
  registerRuleView("life", "life", {
    title: "생활규칙 관리", desc: "성애원 아동생활 규칙 — 현행 생활규칙 · 개정안 · 시행일 표시 · 개정 이력 · 관련 파일 첨부",
    short: "생활규칙", defaultTitle: "성애원 아동생활규칙", addLabel: "생활규칙 등록", editLabel: "생활규칙 수정"
  });

  /* =====================================================================
     ⑦ 일정 관리 (월별 달력)
     ===================================================================== */
  Views.calendar = async (root) => {
    const canC = store.canCreate("calendar"), canU = store.canUpdate("calendar"), canD = store.canDelete("calendar");
    const now = new Date();
    let st = App.state.tabs.calendar;
    if (!st || typeof st !== "object") st = { y: now.getFullYear(), m: now.getMonth(), sel: V.todayStr() };
    const { y, m } = st;
    const events = await store.list("sc_events", { order: "event_date", asc: true });
    const monthStr = `${y}-${String(m + 1).padStart(2, "0")}`;
    const monthEvents = events.filter((e) => String(e.event_date).slice(0, 7) === monthStr);
    const byDay = {};
    monthEvents.forEach((e) => { (byDay[e.event_date] = byDay[e.event_date] || []).push(e); });

    const KIND_CLS = { "정기 자치회의": "k-meet", "행사": "k-event", "프로그램": "k-prog", "교육": "k-edu", "기타": "k-etc" };
    const first = new Date(y, m, 1);
    const startDow = first.getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const dnum = i - startDow + 1;
      if (dnum < 1 || dnum > daysInMonth) { cells.push(`<div class="cal-cell blank"></div>`); continue; }
      const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(dnum).padStart(2, "0")}`;
      const evs = byDay[ds] || [];
      const dow = i % 7;
      cells.push(`<button type="button" class="cal-cell${ds === st.sel ? " sel" : ""}${ds === V.todayStr() ? " today" : ""}${dow === 0 ? " sun" : dow === 6 ? " sat" : ""}" data-cal-day="${ds}">
          <span class="cal-dnum">${dnum}</span>
          <span class="cal-events">${evs.slice(0, 3).map((e) => `<span class="cal-chip ${KIND_CLS[e.kind] || "k-etc"}">${esc(e.title)}</span>`).join("")}${evs.length > 3 ? `<span class="cal-more">+${evs.length - 3}</span>` : ""}</span>
        </button>`);
    }

    const selEvents = byDay[st.sel] || [];
    const selDate = V.parseD(st.sel);
    const selLabel = selDate ? `${selDate.getFullYear()}년 ${selDate.getMonth() + 1}월 ${selDate.getDate()}일 (${["일", "월", "화", "수", "목", "금", "토"][selDate.getDay()]})` : "";

    const dayList = selEvents.map((e) => `<div class="row-item">
        <span class="row-ico ${KIND_CLS[e.kind] || "k-etc"}"><svg class="ic"><use href="#i-calendar"/></svg></span>
        <div class="row-main">
          <div class="row-title">${V.badge(e.kind, "navy")}${esc(e.title)}</div>
          <div class="row-sub">${e.start_time || e.end_time ? `<span>${esc(e.start_time || "")}${e.end_time ? " ~ " + esc(e.end_time) : ""}</span>` : ""}${e.location ? `<span>${esc(e.location)}</span>` : ""}<span>${esc(e.author_name || "")}</span></div>
          ${e.description ? `<div class="row-text">${esc(e.description)}</div>` : ""}
        </div>
        <div class="row-actions">${canU ? `<button type="button" class="btn sm" data-event-edit="${e.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}${canD ? `<button type="button" class="btn sm danger" data-event-del="${e.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}</div>
      </div>`).join("");

    const monthList = monthEvents.map((e) => `<div class="mini-item static"><span class="mini-ico"><svg class="ic"><use href="#i-calendar"/></svg></span><span class="t">${esc(e.title)}</span><span class="d">${e.event_date.slice(5).replace("-", ".")} ${e.start_time || ""}</span></div>`).join("");

    root.innerHTML = `
      ${V.pageHead("일정 관리", "월별 달력 · 정기 자치회의 · 행사 · 프로그램 일정 등록 및 수정", canC ? `<button type="button" class="btn primary" id="newEventBtn"><svg class="ic"><use href="#i-plus"/></svg>일정 등록</button>` : "")}
      <div class="card cal-card">
        <div class="cal-head">
          <div class="cal-nav">
            <button type="button" class="icon-btn" data-cal-nav="-1" aria-label="이전 달"><svg class="ic"><use href="#i-chevron-left"/></svg></button>
            <button type="button" class="btn sm" id="calToday">오늘</button>
            <button type="button" class="icon-btn" data-cal-nav="1" aria-label="다음 달"><svg class="ic"><use href="#i-chevron-right"/></svg></button>
          </div>
          <div class="cal-title">${y}년 ${m + 1}월</div>
          <div class="cal-legend">${Object.keys(KIND_CLS).map((k) => `<span class="lg"><i class="dot ${KIND_CLS[k]}"></i>${esc(k)}</span>`).join("")}</div>
        </div>
        <div class="cal-week">${["일", "월", "화", "수", "목", "금", "토"].map((d) => `<span>${d}</span>`).join("")}</div>
        <div class="cal-grid">${cells.join("")}</div>
      </div>
      <div class="dash-grid" style="margin-top:12px">
        <section class="card">
          <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-clock"/></svg>${esc(selLabel)} 일정</h3>${canC ? `<button type="button" class="btn sm" id="newEventSelBtn"><svg class="ic"><use href="#i-plus"/></svg>이 날 일정 등록</button>` : ""}</div>
          <div class="list">${dayList || `<p class="form-hint">이 날짜에 등록된 일정이 없습니다.</p>`}</div>
        </section>
        <section class="card">
          <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-calendar"/></svg>${y}년 ${m + 1}월 일정 목록</h3><span class="form-hint" style="margin:0">${monthEvents.length}건</span></div>
          <div class="mini-list">${monthList || `<p class="form-hint">이번 달에 등록된 일정이 없습니다.</p>`}</div>
        </section>
      </div>`;

    const openEventForm = (e, presetDate) => {
      U.modal({
        title: e ? "일정 수정" : "일정 등록", wide: true,
        body: `${V.field("일정명", `<input class="input" id="evTitle" maxlength="120" placeholder="예: 2027년 1차 정기 자치회의" value="${U.attr(e ? e.title : "")}">`)}
          <div class="form-row-3">
            ${V.field("날짜", `<input class="input" type="date" id="evDate" value="${U.attr(e && e.event_date ? e.event_date : (presetDate || V.todayStr()))}">`)}
            ${V.field("시작 시간", `<input class="input" type="time" id="evStart" value="${U.attr(e && e.start_time ? e.start_time : "")}">`)}
            ${V.field("종료 시간", `<input class="input" type="time" id="evEnd" value="${U.attr(e && e.end_time ? e.end_time : "")}">`)}
          </div>
          <div class="form-row">
            ${V.field("종류", `<select class="input" id="evKind">${V.opt(window.SC_EVENT_KINDS, e ? e.kind : "행사")}</select>`)}
            ${V.field("장소", `<input class="input" id="evLoc" placeholder="장소" value="${U.attr(e ? e.location || "" : "")}">`)}
          </div>
          ${V.field("설명", `<textarea class="input" id="evDesc" rows="3" placeholder="일정 안내">${esc(e ? e.description || "" : "")}</textarea>`)}`,
        buttons: [
          ...(e && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${e.title}’ 일정을 삭제할까요?`))) return false; try { await store.remove("sc_events", e.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (err) { toastErr(err); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#evTitle").value.trim();
            if (!title) { U.toast("일정명을 입력해 주세요.", "error"); return false; }
            const row = { title, event_date: $("#evDate").value || V.todayStr(), start_time: $("#evStart").value, end_time: $("#evEnd").value, kind: $("#evKind").value, location: $("#evLoc").value.trim(), description: $("#evDesc").value.trim() };
            try {
              if (e) await store.update("sc_events", e.id, row);
              else await store.insert("sc_events", Object.assign(row, { author_name: store.displayName() }));
              U.toast("저장했습니다.", "ok");
              const d = V.parseD(row.event_date);
              if (d) App.state.tabs.calendar = { y: d.getFullYear(), m: d.getMonth(), sel: row.event_date };
              reload();
            } catch (err) { toastErr(err); return false; }
          } }
        ]
      });
    };

    root.querySelectorAll("[data-cal-nav]").forEach((b) => b.addEventListener("click", () => {
      const d = new Date(y, m + Number(b.dataset.calNav), 1);
      App.state.tabs.calendar = { y: d.getFullYear(), m: d.getMonth(), sel: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01` };
      App.render();
    }));
    const ct = $("#calToday"); if (ct) ct.addEventListener("click", () => { const t = new Date(); App.state.tabs.calendar = { y: t.getFullYear(), m: t.getMonth(), sel: V.todayStr() }; App.render(); });
    root.querySelectorAll("[data-cal-day]").forEach((b) => b.addEventListener("click", () => { App.state.tabs.calendar = { y, m, sel: b.dataset.calDay }; App.render(); }));
    const nb = $("#newEventBtn"); if (nb) nb.addEventListener("click", () => openEventForm(null, st.sel));
    const nsb = $("#newEventSelBtn"); if (nsb) nsb.addEventListener("click", () => openEventForm(null, st.sel));
    root.querySelectorAll("[data-event-edit]").forEach((b) => b.addEventListener("click", () => openEventForm(events.find((e) => e.id === b.dataset.eventEdit))));
    root.querySelectorAll("[data-event-del]").forEach((b) => b.addEventListener("click", async () => {
      const e = events.find((x) => x.id === b.dataset.eventDel);
      if (!e) return;
      if (!(await U.confirm(`‘${e.title}’ 일정을 삭제할까요?`))) return;
      try { await store.remove("sc_events", e.id); U.toast("삭제했습니다.", "ok"); reload(); } catch (err) { toastErr(err); }
    }));
  };
})();
