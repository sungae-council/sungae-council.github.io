/* =============================================================
   성애원 아동자치회 공식 통합 관리 시스템 · 앱 셸 · 인증 · 라우팅
   ============================================================= */
(function () {
  const U = window.U;
  const V = window.V;
  const $ = U.$;
  const $$ = U.$$;

  const App = {
    state: {
      route: "home",
      tabs: { home: "dash", meetings: "meetings", rules: { type: "charter", view: "active" }, docs: 0, officers: "members", finance: "ledger", programs: "list", board: "notices" }
    },
    _cache: {},
    pending: null
  };
  window.App = App;
  App.openAgendaForm = (a) => window.openAgendaForm && window.openAgendaForm(a);

  const ROUTES = ["home", "meetings", "rules", "docs", "officers", "finance", "programs", "board"];

  App.emblemSVG = () => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="성애원 아동자치회 엠블럼">
    <circle cx="32" cy="32" r="30" fill="#1B5E3A"/>
    <circle cx="32" cy="32" r="26" fill="none" stroke="#ffffff" stroke-opacity=".5" stroke-width="1.4"/>
    <path d="M16 27 32 17l16 10" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M20.5 27.5v15M28 27.5v15M36 27.5v15M43.5 27.5v15" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round"/>
    <path d="M15 45.5h34" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="32" cy="23.5" r="1.7" fill="#E8F3EC"/>
  </svg>`;

  /* =====================================================================
     로그인 / 회원가입
     ===================================================================== */
  const showLogin = () => {
    $("#appView").hidden = true;
    $("#loginView").hidden = false;
    const em = $("#loginEmblem"); if (em) em.innerHTML = App.emblemSVG();
  };
  const showApp = () => {
    $("#loginView").hidden = true;
    $("#appView").hidden = false;
    if (!$("#sideEmblem").dataset.set) { $("#sideEmblem").innerHTML = App.emblemSVG(); $("#sideEmblem").dataset.set = "1"; }
  };

  const setMsg = (sel, text, ok) => {
    const el = $(sel);
    if (!el) return;
    if (!text) { el.hidden = true; return; }
    el.textContent = text;
    el.className = "login-msg" + (ok ? " ok" : "");
    el.hidden = false;
  };

  const wireLogin = () => {
    $$(".login-tab").forEach((b) => b.addEventListener("click", () => {
      $$(".login-tab").forEach((x) => x.classList.toggle("active", x === b));
      const t = b.dataset.ltab;
      $("#loginForm").hidden = t !== "login";
      $("#signupForm").hidden = t !== "signup";
    }));

    $("#loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setMsg("#loginMsg", "");
      const email = $("#loginEmail").value.trim();
      const pw = $("#loginPw").value;
      if (!email || !pw) return;
      const btn = $("#loginBtn");
      try {
        btn.disabled = true; btn.textContent = "로그인 중…";
        await store.signIn(email, pw);
        $("#loginPw").value = "";
        showApp();
        await bootAfterAuth();
      } catch (err) {
        const m = String(err.message || err);
        setMsg("#loginMsg", /invalid/i.test(m) ? "이메일 또는 비밀번호가 올바르지 않습니다." : m);
      } finally {
        btn.disabled = false; btn.innerHTML = `<svg class="ic"><use href="#i-lock"/></svg>로그인`;
      }
    });

    $("#signupForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      setMsg("#signupMsg", "");
      const name = $("#suName").value.trim();
      const email = $("#suEmail").value.trim();
      const pw = $("#suPw").value;
      const pw2 = $("#suPw2").value;
      if (!name || !email) { setMsg("#signupMsg", "이름과 이메일을 입력해 주세요."); return; }
      if (pw.length < 6) { setMsg("#signupMsg", "비밀번호는 6자 이상이어야 합니다."); return; }
      if (pw !== pw2) { setMsg("#signupMsg", "비밀번호가 서로 다릅니다."); return; }
      const btn = $("#signupBtn");
      try {
        btn.disabled = true; btn.textContent = "가입 중…";
        const res = await store.signUp(email, pw, name);
        if (res.needsConfirm) {
          setMsg("#signupMsg", "가입되었습니다. 이메일 확인 후 로그인해 주세요.", true);
        } else {
          showApp();
          await bootAfterAuth();
          U.toast("가입되었습니다. 일반 아동 권한으로 시작합니다. 관리자가 권한을 바꿀 수 있습니다.", "ok");
        }
        $("#signupForm").reset();
      } catch (err) {
        const m = String(err.message || err);
        setMsg("#signupMsg", /registered|already/i.test(m) ? "이미 가입된 이메일입니다." : m);
      } finally {
        btn.disabled = false; btn.innerHTML = `<svg class="ic"><use href="#i-user"/></svg>회원가입`;
      }
    });
  };

  /* =====================================================================
     셸 (사이드바 · 하단 내비 · 시트)
     ===================================================================== */
  const renderNav = () => {
    const route = App.state.route;
    const navIcon = (m) => `<svg class="ic"><use href="#${m.icon}"/></svg>`;
    $("#sideNav").innerHTML = window.SC_MENUS.map((m) =>
      `<button type="button" class="nav-item${route === m.id ? " active" : ""}" data-nav="${m.id}">${navIcon(m)}<span>${m.label}</span></button>`).join("");
    $$("#sideNav [data-nav]").forEach((b) => b.addEventListener("click", () => { closeSidebar(); App.go(b.dataset.nav); }));

    const bottom = [["home", "홈", "i-home"], ["meetings", "자치회", "i-hall"], ["docs", "문서", "i-archive"], ["__more", "더보기", "i-menu"]];
    $("#bottomNav").innerHTML = bottom.map(([id, label, icon]) =>
      `<button type="button" class="${route === id ? "active" : ""}" data-bottom="${id}"><svg class="ic"><use href="#${icon}"/></svg>${label}</button>`).join("");
    $$("#bottomNav [data-bottom]").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.bottom === "__more") openSheet();
      else App.go(b.dataset.bottom);
    }));

    $("#sheetGrid").innerHTML = window.SC_MENUS.map((m) =>
      `<button type="button" class="sheet-item${route === m.id ? " active" : ""}" data-sheet-nav="${m.id}">${navIcon(m)}<span>${m.label}</span></button>`).join("");
    $$("#sheetGrid [data-sheet-nav]").forEach((b) => b.addEventListener("click", () => { closeSheet(); App.go(b.dataset.sheetNav); }));

    $("#sheetUser").innerHTML = `<span class="avatar">${U.esc((store.displayName() || "?").slice(0, 1))}</span><span class="grow">${U.esc(store.displayName())} · ${U.esc(store.roleLabel())}</span>
      <button type="button" class="btn sm" id="sheetMyInfo"><svg class="ic"><use href="#i-user"/></svg>내 정보</button>
      <button type="button" class="btn sm" id="sheetLogout"><svg class="ic"><use href="#i-logout"/></svg>로그아웃</button>`;
    $("#sheetMyInfo").addEventListener("click", () => { closeSheet(); openMyInfo(); });
    $("#sheetLogout").addEventListener("click", () => { closeSheet(); doLogout(); });
  };

  const openSheet = () => { $("#sheetBackdrop").hidden = false; $("#sheet").hidden = false; };
  const closeSheet = () => { $("#sheetBackdrop").hidden = true; $("#sheet").hidden = true; };
  const openSidebar = () => { $("#sidebar").classList.add("open"); $("#sidebarBackdrop").hidden = false; };
  const closeSidebar = () => { $("#sidebar").classList.remove("open"); $("#sidebarBackdrop").hidden = true; };

  const updateShell = () => {
    const m = window.SC_MENUS.find((x) => x.id === App.state.route) || window.SC_MENUS[0];
    $("#pageTitle").textContent = m.label;
    $("#topbarRole").textContent = store.roleLabel();
    $("#sideUserName").textContent = store.displayName();
    $("#sideUserRole").textContent = store.roleLabel();
    $("#sideAvatar").textContent = (store.displayName() || "?").slice(0, 1);
    renderNav();
  };

  /* =====================================================================
     라우팅 · 렌더
     ===================================================================== */
  const parseHash = () => {
    const h = (location.hash || "").replace(/^#\/?/, "").split("?")[0];
    return ROUTES.includes(h) ? h : "home";
  };

  App.go = (route) => {
    if (!ROUTES.includes(route)) route = "home";
    if (App.state.route === route && parseHash() === route) { App.render(); return; }
    App.state.route = route;
    if (("#/" + route) === location.hash) App.render();
    else location.hash = "#/" + route;
  };

  App.setTab = (route, tab) => {
    App.state.tabs[route] = tab;
    if (App.state.route === route) App.render();
    else App.go(route);
  };

  App.render = async () => {
    if (!store.session) { showLogin(); return; }
    const route = parseHash();
    App.state.route = route;
    showApp();
    updateShell();
    const main = $("#main");
    main.innerHTML = `<div class="pv-loading"><i></i><span>불러오는 중…</span></div>`;
    try {
      await Views[route](main);
    } catch (e) {
      console.error("render", e);
      main.innerHTML = V.empty("화면을 불러오지 못했습니다", e.message || String(e));
    }
    if (App.pending) {
      const p = App.pending; App.pending = null;
      const el = document.querySelector(p);
      if (el) setTimeout(() => el.click(), 60);
    }
    if (App.scrollTo) {
      const sel = App.scrollTo; App.scrollTo = null;
      const el = document.querySelector(sel);
      if (el) setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    }
  };

  const bootAfterAuth = async () => {
    if (!store.profile) await store.loadProfile();
    if (location.hash) App.state.route = parseHash();
    await App.render();
  };

  /* ---------------- 즐겨찾기 바로가기 ---------------- */
  App.quickAction = (act) => {
    const tab = (r, t, pend, scroll) => { App.state.tabs[r] = t; if (pend) App.pending = pend; App.scrollTo = scroll || null; App.go(r); };
    switch (act) {
      case "newNotice": tab("board", "notices", "#newBoardNotice"); break;
      case "goBoard": tab("board", "notices"); break;
      case "newMinute": tab("meetings", "minutes", "#newMinute"); break;
      case "goMinutes": tab("meetings", "minutes"); break;
      case "goMeetings": App.go("meetings"); break;
      case "goDocs": App.go("docs"); break;
      case "newExpense": tab("finance", "ledger", "#newExpense"); break;
      case "goFinance": App.go("finance"); break;
      case "newApproval": tab("home", "approvals", "#newApprovalBtn"); break;
      case "goApprovals": App.state.tabs.home = "approvals"; App.go("home"); break;
      case "newSuggestion": tab("board", "suggestions", "#newSuggestion"); break;
      case "goSurveys": tab("board", "surveys"); break;
      case "goOfficers": App.go("officers"); break;
      case "goEvents": App.state.tabs.home = "dash"; App.scrollTo = "#secEvents"; App.go("home"); break;
      default: break;
    }
  };

  /* ---------------- 내 정보 ---------------- */
  const openMyInfo = () => {
    U.modal({
      title: "내 정보",
      body: `<div class="row-sub" style="display:block;margin-bottom:8px"><b>${U.esc(store.displayName())}</b> · ${U.esc(store.roleLabel())}<br><span>${U.esc((store.session && store.session.user.email) || "")}</span></div>
        <p class="form-hint" style="margin-bottom:10px">${U.esc((window.SC_ROLES[store.role()] || {}).desc || "")}</p>
        ${V.field("이름 (표시 이름)", `<input class="input" id="myName" value="${U.attr(store.displayName())}" maxlength="30">`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const name = $("#myName").value.trim();
          if (!name) { U.toast("이름을 입력해 주세요.", "error"); return false; }
          try { await store.updateMyName(name); U.toast("저장했습니다.", "ok"); updateShell(); } catch (e) { U.toast(e.message, "error"); return false; }
        } }
      ]
    });
  };

  const doLogout = async () => {
    if (!(await U.confirm("로그아웃할까요?"))) return;
    await store.signOut();
    showLogin();
  };

  /* =====================================================================
     부팅
     ===================================================================== */
  const boot = async () => {
    wireLogin();
    window.addEventListener("hashchange", () => { if (store.session) App.render(); });
    window.addEventListener("online", () => { if (store.session) App.render(); });

    $("#menuBtn").addEventListener("click", openSidebar);
    $("#sidebarBackdrop").addEventListener("click", closeSidebar);
    $("#sheetBackdrop").addEventListener("click", closeSheet);
    $("#myInfoBtn").addEventListener("click", openMyInfo);
    $("#logoutBtn").addEventListener("click", doLogout);

    $("#modalX").addEventListener("click", () => U.closeModal());
    $("#modalBackdrop").addEventListener("click", (e) => { if (e.target === $("#modalBackdrop")) U.closeModal(); });
    $("#drawerX").addEventListener("click", () => U.closeDrawer());
    $("#drawerBackdrop").addEventListener("click", () => U.closeDrawer());
    $("#pvClose").addEventListener("click", () => Preview.close());
    $("#previewOverlay").addEventListener("click", (e) => { if (e.target === $("#previewOverlay")) Preview.close(); });
    $("#pvDownload").addEventListener("click", () => Preview.download(null));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!$("#previewOverlay").hidden) { Preview.close(); return; }
      if (!$("#modalBackdrop").hidden) { U.closeModal(); return; }
      if (!$("#sheet").hidden) { closeSheet(); return; }
      if ($("#sidebar").classList.contains("open")) closeSidebar();
    });

    store.on("auth", () => { if (!store.session) showLogin(); });

    try {
      const sess = await store.initAuth();
      if (sess) { showApp(); await bootAfterAuth(); }
      else showLogin();
    } catch (e) {
      console.error("boot", e);
      showLogin();
      setMsg("#loginMsg", "초기화 중 오류가 발생했습니다: " + (e.message || e));
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
