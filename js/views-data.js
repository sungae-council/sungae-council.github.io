/* =============================================================
   화면 ③ 회칙 및 규정 · ④ 문서 자료실 · ⑤ 임원단 관리
        ⑥ 회계 및 후원 · ⑦ 활동 및 프로그램 · ⑧ 알림 및 의견
   ============================================================= */
(function () {
  const U = window.U;
  const V = window.V;
  const $ = U.$;
  const esc = U.esc;
  const reload = () => App.render();
  const me = () => (store.session ? store.session.user.id : null);

  /* =====================================================================
     ③ 회칙 및 규정
     ===================================================================== */
  Views.rules = async (root) => {
    const st = App.state.rules || (App.state.rules = { type: "charter", view: "active" });
    const [rules, history] = await Promise.all([
      store.list("sc_rules", { order: "created_at" }),
      store.list("sc_rule_history", { order: "changed_at", asc: false })
    ]);
    App._cache.rules = { rules, history };
    const can = store.can("rules");
    const typeName = st.type === "charter" ? "아동 자치회칙" : "아동생활규칙";

    const typeTabs = `<div class="tabs" role="tablist">
      <button type="button" class="tab${st.type === "charter" ? " active" : ""}" data-rtype="charter">아동 자치회칙</button>
      <button type="button" class="tab${st.type === "life" ? " active" : ""}" data-rtype="life">아동생활규칙</button>
    </div>`;
    const viewTabs = `<div class="toolbar">
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="btn sm${st.view === "active" ? " primary" : ""}" data-rview="active">${st.type === "charter" ? "현행 회칙" : "시행 중인 생활규칙"}</button>
        <button type="button" class="btn sm${st.view === "proposed" ? " primary" : ""}" data-rview="proposed">개정안</button>
        <button type="button" class="btn sm${st.view === "history" ? " primary" : ""}" data-rview="history">개정 이력 및 시행일</button>
      </div>
      <div class="spacer"></div>
      ${can && st.view !== "history" ? `<button type="button" class="btn primary" id="newRule"><svg class="ic"><use href="#i-plus"/></svg>${st.view === "active" ? "현행 규정 등록" : "개정안 등록"}</button>` : ""}
      ${can && st.view === "history" ? `<button type="button" class="btn primary" id="newRuleHist"><svg class="ic"><use href="#i-plus"/></svg>개정 이력 등록</button>` : ""}
    </div>`;

    let listHtml = "";
    if (st.view === "history") {
      const hs = history.filter((h) => h.type === st.type);
      listHtml = hs.length ? hs.map((h) => `<div class="row-item">
          <div class="row-main"><div class="row-title">${esc(h.title)} ${h.version ? V.badge(h.version, "green") : ""}</div>
          <div class="row-sub"><span>개정일 ${V.koDay(h.changed_at)}</span><span>시행일 ${V.koDay(h.effective_date)}</span>${h.author_name ? `<span>작성 ${esc(h.author_name)}</span>` : ""}</div>
          ${h.summary ? `<div class="row-text">${esc(h.summary)}</div>` : ""}</div>
          ${can ? `<div class="row-actions"><button type="button" class="btn sm" data-rh-edit="${h.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-rh-del="${h.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button></div>` : ""}
        </div>`).join("") : V.empty("등록된 개정 이력이 없습니다", "개정 이력과 시행일을 등록해 보세요.");
    } else {
      const rs = rules.filter((r) => r.type === st.type && r.status === st.view);
      listHtml = rs.length ? rs.map((r) => `<div class="card">
          <div class="row-title" style="font-size:15px">${r.label ? `<span class="badge green">${esc(r.label)}</span>` : ""} ${esc(r.title)} ${r.version ? V.badge(r.version, "blue") : ""}</div>
          <div class="row-sub" style="margin-top:4px">${st.view === "active" ? `<span>시행일 ${V.koDay(r.effective_date)}</span>` : `<span>제안일 ${V.koDay(r.proposed_date)}</span>`}${r.effective_date && st.view === "proposed" ? `<span>시행 예정일 ${V.koDay(r.effective_date)}</span>` : ""}${r.author_name ? `<span>작성 ${esc(r.author_name)}</span>` : ""}</div>
          ${r.content ? `<div class="appr-body" style="margin-top:8px">${esc(r.content)}</div>` : ""}
          ${can ? `<div style="margin-top:8px;display:flex;gap:6px;justify-content:flex-end"><button type="button" class="btn sm" data-rl-edit="${r.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-rl-del="${r.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button></div>` : ""}
        </div>`).join("") : V.empty(`등록된 ${st.view === "active" ? (st.type === "charter" ? "현행 회칙" : "시행 중인 생활규칙") : "개정안"}이 없습니다`, can ? "오른쪽 위 버튼으로 등록해 보세요." : "담당 선생님이 등록하면 이곳에 표시됩니다.");
    }

    root.innerHTML = `
      <div class="page-head"><div><h1 class="page-title">회칙 및 규정</h1><p class="page-desc">아동자치회칙 · 회칙 개정안 · 현행 회칙 · 아동생활규칙 · 생활규칙 개정안 · 개정 이력 및 시행일</p></div></div>
      ${typeTabs}${viewTabs}
      <div>${listHtml}</div>`;

    root.querySelectorAll("[data-rtype]").forEach((b) => b.addEventListener("click", () => { st.type = b.dataset.rtype; reload(); }));
    root.querySelectorAll("[data-rview]").forEach((b) => b.addEventListener("click", () => { st.view = b.dataset.rview; reload(); }));

    const ruleForm = (r) => {
      const isProposed = st.view === "proposed" || (r && r.status === "proposed");
      U.modal({
        title: r ? "규정 수정" : (isProposed ? "개정안 등록" : "규정 등록"), wide: true,
        body: `${V.field("조항 · 항목명 (선택)", `<input class="input" id="rlLabel" value="${U.attr(r ? r.label || "" : "")}" placeholder="예: 제1조">`)}
          ${V.field("제목", `<input class="input" id="rlTitle" value="${U.attr(r ? r.title : "")}" placeholder="예: 목적 · 회의 운영 · 생활 규칙 제목">`)}
          ${V.field("내용", `<textarea class="input" id="rlContent" rows="9" placeholder="규정 내용을 작성하세요.">${esc(r ? r.content || "" : "")}</textarea>`)}
          <div class="form-row-3">
            ${V.field("버전 (선택)", `<input class="input" id="rlVer" value="${U.attr(r ? r.version || "" : "")}" placeholder="예: 2027.1 개정">`)}
            ${V.field("제안일", `<input class="input" type="date" id="rlProposed" value="${U.attr(r && r.proposed_date ? r.proposed_date : (isProposed ? V.todayStr() : ""))}">`)}
            ${V.field("시행일", `<input class="input" type="date" id="rlEff" value="${U.attr(r && r.effective_date ? r.effective_date : "")}">`)}
          </div>`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#rlTitle").value.trim();
            if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
            const row = { type: st.type, status: r ? r.status : (isProposed ? "proposed" : "active"), label: $("#rlLabel").value.trim(), title, content: $("#rlContent").value.trim(), version: $("#rlVer").value.trim(), proposed_date: $("#rlProposed").value || null, effective_date: $("#rlEff").value || null };
            try {
              if (r) await store.update("sc_rules", r.id, row);
              else await store.insert("sc_rules", Object.assign(row, { author_name: store.displayName() }));
              U.toast("저장했습니다.", "ok"); reload();
            } catch (e) { U.toast(e.message, "error"); return false; }
          } }
        ]
      });
    };

    const histForm = (h) => U.modal({
      title: h ? "개정 이력 수정" : "개정 이력 등록", wide: true,
      body: `${V.field("제목", `<input class="input" id="rhTitle" value="${U.attr(h ? h.title : "")}" placeholder="예: 2027년 1차 아동생활규칙 개정">`)}
        ${V.field("버전 (선택)", `<input class="input" id="rhVer" value="${U.attr(h ? h.version || "" : "")}" placeholder="예: 2027.1">`)}
        <div class="form-row">${V.field("개정일", `<input class="input" type="date" id="rhChanged" value="${U.attr(h && h.changed_at ? h.changed_at : V.todayStr())}">`)}${V.field("시행일", `<input class="input" type="date" id="rhEff" value="${U.attr(h && h.effective_date ? h.effective_date : "")}">`)}</div>
        ${V.field("개정 요약", `<textarea class="input" id="rhSummary" rows="4" placeholder="무엇이 어떻게 바뀌었는지 적어 주세요.">${esc(h ? h.summary || "" : "")}</textarea>`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const title = $("#rhTitle").value.trim();
          if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
          const row = { type: st.type, title, version: $("#rhVer").value.trim(), summary: $("#rhSummary").value.trim(), changed_at: $("#rhChanged").value || null, effective_date: $("#rhEff").value || null };
          try {
            if (h) await store.update("sc_rule_history", h.id, row);
            else await store.insert("sc_rule_history", Object.assign(row, { author_name: store.displayName() }));
            U.toast("저장했습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message, "error"); return false; }
        } }
      ]
    });

    const nr = $("#newRule"); if (nr) nr.addEventListener("click", () => ruleForm(null));
    const nh = $("#newRuleHist"); if (nh) nh.addEventListener("click", () => histForm(null));
    root.querySelectorAll("[data-rl-edit]").forEach((b) => b.addEventListener("click", () => ruleForm(rules.find((x) => x.id === b.dataset.rlEdit))));
    root.querySelectorAll("[data-rl-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!(await U.confirm("이 규정을 삭제할까요?"))) return;
      try { await store.remove("sc_rules", b.dataset.rlDel); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
    }));
    root.querySelectorAll("[data-rh-edit]").forEach((b) => b.addEventListener("click", () => histForm(history.find((x) => x.id === b.dataset.rhEdit))));
    root.querySelectorAll("[data-rh-del]").forEach((b) => b.addEventListener("click", async () => {
      if (!(await U.confirm("이 개정 이력을 삭제할까요?"))) return;
      try { await store.remove("sc_rule_history", b.dataset.rhDel); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
    }));
  };

  /* =====================================================================
     ④ 문서 자료실 (9개 고정 분류 · 업로드 · 미리보기 · 다운로드)
     ===================================================================== */
  const extOf = (name) => (String(name || "").split(".").pop() || "").toLowerCase();
  const kindOf = (ext) => {
    const e = String(ext || "").toLowerCase();
    if (e === "pdf") return { k: "pdf", icon: "i-pdf" };
    if (["hwp", "hwpx", "doc", "docx", "rtf"].includes(e)) return { k: "doc", icon: "i-doc" };
    if (["xls", "xlsx", "csv"].includes(e)) return { k: "sheet", icon: "i-table" };
    if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "heic"].includes(e)) return { k: "img", icon: "i-image" };
    return { k: "etc", icon: "i-doc" };
  };

  Views.docs = async (root) => {
    const cat = App.state.tabs.docs || 0;
    const docs = await store.list("sc_docs", { order: "created_at" });
    App._cache.docs = docs;
    const counts = {};
    docs.forEach((d) => { counts[d.category] = (counts[d.category] || 0) + 1; });
    const cats = window.SC_CATEGORIES;
    const canUploadAny = store.can("docs") || store.role() === "treasurer";

    const catBtns = `<button type="button" class="cat-item${cat === 0 ? " active" : ""}" data-cat="0"><span class="cat-num">전체</span><span class="cat-name">전체 문서</span><span class="cat-count">${docs.length}</span></button>` +
      cats.map((c) => `<button type="button" class="cat-item${cat === c.id ? " active" : ""}" data-cat="${c.id}"><span class="cat-num">${c.id}</span><span class="cat-name">${esc(c.name)}</span><span class="cat-count">${counts[c.id] || 0}</span></button>`).join("");

    const list = docs.filter((d) => cat === 0 || d.category === cat).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const rows = list.map((d) => {
      const k = kindOf(d.ext || extOf(d.file_name));
      const c = cats.find((x) => x.id === d.category);
      return `<tr class="js-filter clickable" data-doc-open="${d.id}" data-filter-text="${V.filterText(d.title, d.file_name, d.uploader_name, c ? c.name : "", d.description)}">
        <td><div style="display:flex;align-items:center;gap:8px"><span class="row-ico" style="width:30px;height:30px"><svg class="ic"><use href="#${k.icon}"/></svg></span><div style="min-width:0"><div style="font-weight:700;word-break:break-word">${esc(d.title)}</div>${d.description ? `<div style="font-size:11.5px;color:var(--muted)">${esc(d.description)}</div>` : ""}<div style="font-size:11px;color:var(--muted-2)">${esc(d.file_name)}</div></div></div></td>
        <td style="white-space:nowrap;font-size:12px;color:var(--muted)">${c ? esc(c.short) : ""}</td>
        <td class="num" style="white-space:nowrap;font-size:12px">${U.bytes(d.file_size)}</td>
        <td style="white-space:nowrap;font-size:12px;color:var(--muted)">${esc(d.uploader_name || "")}<br>${V.koDay(d.created_at)}</td>
        <td style="white-space:nowrap;text-align:right">
          <button type="button" class="btn sm" data-doc-open="${d.id}"><svg class="ic"><use href="#i-eye"/></svg>미리보기</button>
          <button type="button" class="btn sm" data-doc-dl="${d.id}"><svg class="ic"><use href="#i-download"/></svg></button>
          ${store.canUploadDoc(d.category) ? `<button type="button" class="btn sm danger" data-doc-del="${d.id}"><svg class="ic"><use href="#i-trash"/></svg></button>` : ""}
        </td></tr>`;
    }).join("");

    const mobileCards = list.map((d) => {
      const k = kindOf(d.ext || extOf(d.file_name));
      const c = cats.find((x) => x.id === d.category);
      return `<div class="row-item js-filter" data-doc-open="${d.id}" data-filter-text="${V.filterText(d.title, d.file_name, d.uploader_name, c ? c.name : "", d.description)}">
        <span class="row-ico"><svg class="ic"><use href="#${k.icon}"/></svg></span>
        <div class="row-main"><div class="row-title">${esc(d.title)}</div>
          <div class="row-sub"><span>${c ? esc(c.short) : ""}</span><span>${U.bytes(d.file_size)}</span><span>${esc(d.uploader_name || "")}</span><span>${V.koDay(d.created_at)}</span></div>
          <div class="row-actions" style="margin-top:8px;justify-content:flex-start">
            <button type="button" class="btn sm" data-doc-open="${d.id}"><svg class="ic"><use href="#i-eye"/></svg>미리보기</button>
            <button type="button" class="btn sm" data-doc-dl="${d.id}"><svg class="ic"><use href="#i-download"/></svg>다운로드</button>
            ${store.canUploadDoc(d.category) ? `<button type="button" class="btn sm danger" data-doc-del="${d.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}
          </div></div></div>`;
    }).join("");

    root.innerHTML = `
      <div class="page-head">
        <div><h1 class="page-title">문서 자료실</h1><p class="page-desc">성애원 아동자치회 9개 고정 분류 · 파일 업로드 · 미리보기 · 다운로드</p></div>
        <div class="page-actions">${canUploadAny ? `<button type="button" class="btn primary" id="docUploadBtn"><svg class="ic"><use href="#i-upload"/></svg>파일 업로드</button>` : ""}</div>
      </div>
      <div class="docs-layout">
        <aside class="cat-panel" aria-label="문서 분류">${catBtns}</aside>
        <div class="docs-body" id="docsBody">
          <div class="toolbar">
            <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="제목·파일명·올린 사람 검색" data-filter-input data-filter-target=".js-filter"></div>
            <div class="spacer"></div>
            <span class="form-hint" style="margin:0">${cat === 0 ? "전체 문서" : cats.find((x) => x.id === cat).name} · ${list.length}건</span>
          </div>
          ${canUploadAny ? `<div class="drop-hint" id="dropHint">이곳에 파일을 끌어다 놓으면 바로 올릴 수 있습니다 (문서 자료실)</div>` : ""}
          <div class="table-wrap pc-only"><table class="tbl"><thead><tr><th>문서</th><th>분류</th><th class="num">용량</th><th>올린 사람 · 날짜</th><th></th></tr></thead>
            <tbody data-filter-scope>${rows || `<tr><td colspan="5" style="color:var(--muted);text-align:center;padding:22px">${cat === 0 ? "등록된 문서가 없습니다. 파일을 올려 보세요." : "이 분류에 등록된 문서가 없습니다."}</td></tr>`}</tbody></table></div>
          <div class="list mobile-only" data-filter-scope>${mobileCards || V.empty("문서 없음", "이 분류에 등록된 문서가 없습니다.")}</div>
        </div>
      </div>`;

    root.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => App.setTab("docs", Number(b.dataset.cat))));

    const view = (d) => {
      const ext = d.ext || extOf(d.file_name);
      const c = cats.find((x) => x.id === d.category);
      Preview.open({ name: d.file_name || d.title, ext, path: d.file_path, size: d.file_size, mime: d.mime, subtitle: [c ? c.short : "", U.bytes(d.file_size), d.uploader_name, V.koDay(d.created_at)].filter(Boolean).join(" · ") });
    };
    const dl = async (d) => { try { await Preview.download({ name: d.file_name, path: d.file_path }); } catch (e) { U.toast(e.message, "error"); } };

    root.querySelectorAll("[data-doc-open]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const d = docs.find((x) => x.id === b.dataset.docOpen); if (d) view(d); }));
    root.querySelectorAll("[data-doc-dl]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const d = docs.find((x) => x.id === b.dataset.docDl); if (d) dl(d); }));
    root.querySelectorAll("[data-doc-del]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      const d = docs.find((x) => x.id === b.dataset.docDel);
      if (!d) return;
      if (!(await U.confirm(`‘${d.file_name}’ 파일을 삭제할까요?`))) return;
      try { await store.remove("sc_docs", d.id); await store.removeFile(d.file_path); U.toast("삭제했습니다.", "ok"); reload(); } catch (e2) { U.toast(e2.message, "error"); }
    }));
    V.wireFilter(root);

    const openUpload = (files) => openDocUpload(cat, files || []);
    const ub = $("#docUploadBtn"); if (ub) ub.addEventListener("click", () => openUpload([]));

    const hint = $("#dropHint");
    if (hint) {
      ["dragenter", "dragover"].forEach((ev) => hint.addEventListener(ev, (e) => { e.preventDefault(); hint.classList.add("over"); }));
      ["dragleave", "drop"].forEach((ev) => hint.addEventListener(ev, (e) => { e.preventDefault(); hint.classList.remove("over"); }));
      hint.addEventListener("drop", (e) => { const fs = Array.from(e.dataTransfer.files || []); if (fs.length) openUpload(fs); });
      hint.addEventListener("click", () => openUpload([]));
    }
  };

  const openDocUpload = (cat, prefill) => {
    let files = prefill.slice();
    const catId = cat && cat >= 1 ? cat : (App.state.tabs.docs >= 1 ? App.state.tabs.docs : 1);
    const canAll = store.can("docs");
    const opts = window.SC_CATEGORIES.filter((c) => canAll || c.id === 6);
    U.modal({
      title: "파일 업로드", wide: true,
      body: `${V.field("분류 (고정 9개)", `<select class="input" id="upCat">${opts.map((c) => `<option value="${c.id}"${c.id === catId ? " selected" : ""}>${c.id}. ${esc(c.name)}</option>`).join("")}</select>`)}
        ${V.field("설명 (선택)", `<input class="input" id="upDesc" placeholder="문서에 대한 짧은 설명">`)}
        <div class="form-label">파일 (여러 개 선택 가능)</div>
        <div class="upload-zone" id="upZone"><svg class="ic" style="width:22px;height:22px"><use href="#i-upload"/></svg><br>파일을 이곳에 끌어다 놓거나 눌러서 선택하세요<br><small>PDF · HWP · HWPX · XLS · XLSX · DOCX · 이미지 · TXT 등 (파일당 25MB)</small></div>
        <input type="file" id="upInput" multiple hidden>
        <div class="upload-list" id="upList"></div>
        <p class="form-hint">미리보기는 PDF · 이미지 · HWP · HWPX · XLS · XLSX · DOCX · TXT 를 지원합니다.</p>`,
      buttons: [
        { label: "취소" },
        { label: "올리기", primary: true, onClick: async () => {
          if (!files.length) { U.toast("올릴 파일을 선택해 주세요.", "error"); return false; }
          const btn = document.querySelector("#modalFoot .btn.primary");
          try {
            if (btn) { btn.disabled = true; btn.textContent = "올리는 중…"; }
            const category = Number($("#upCat").value);
            const desc = $("#upDesc").value.trim();
            for (const f of files) {
              const up = await store.uploadFile(`docs/${category}`, f);
              await store.insert("sc_docs", {
                category, title: f.name.replace(/\.[^.]+$/, "") || f.name, description: desc,
                file_name: f.name, file_path: up.path, file_size: up.size, mime: up.mime, ext: up.ext, uploader_name: store.displayName()
              });
            }
            U.toast(`${files.length}개 파일을 올렸습니다.`, "ok");
            if (App.state.tabs.docs !== category) App.state.tabs.docs = category;
            reload();
          } catch (e) { U.toast(e.message || String(e), "error"); if (btn) { btn.disabled = false; btn.textContent = "올리기"; } return false; }
        } }
      ],
      onMount: () => {
        const zone = $("#upZone"), input = $("#upInput"), listEl = $("#upList");
        const draw = () => {
          listEl.innerHTML = files.map((f, i) => `<div class="upload-file"><svg class="ic"><use href="#i-clip"/></svg><span class="n">${esc(f.name)}</span><span style="color:var(--muted-2)">${U.bytes(f.size)}</span><button type="button" class="btn sm danger" data-rm="${i}">✕</button></div>`).join("");
          listEl.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { files.splice(Number(b.dataset.rm), 1); draw(); }));
        };
        const add = (fs) => { files = files.concat(fs); draw(); };
        zone.addEventListener("click", () => input.click());
        input.addEventListener("change", () => { add(Array.from(input.files || [])); input.value = ""; });
        ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("over"); }));
        ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("over"); }));
        zone.addEventListener("drop", (e) => add(Array.from(e.dataTransfer.files || [])));
        draw();
      }
    });
  };

  /* =====================================================================
     ⑤ 임원단 관리 (2027~2028)
     ===================================================================== */
  Views.officers = async (root) => {
    const tab = App.state.tabs.officers || "members";
    const [officers, duties, notices, oMeetings, history] = await Promise.all([
      store.list("sc_officers", { order: "sort_order", asc: true }),
      store.list("sc_duties", { order: "sort_order", asc: true }),
      store.list("sc_notices", { eq: { category: "임원단" }, order: "created_at" }),
      store.list("sc_officer_meetings", { order: "meeting_date", asc: false }),
      store.list("sc_officer_history", { order: "created_at" })
    ]);
    App._cache.officers = { officers, duties, notices, oMeetings, history };
    const can = store.can("officers");
    const tabsHtml = [["members", "임원 현황"], ["duties", "업무 분담"], ["notices", "임원단 공지"], ["meetings", "임원단 회의 기록"], ["history", "임기 · 교체 이력"]]
      .map(([id, l]) => `<button type="button" class="tab${tab === id ? " active" : ""}" data-otab="${id}">${l}</button>`).join("");

    root.innerHTML = `
      <div class="page-head"><div><h1 class="page-title">임원단 관리 <span class="badge green">2027~2028년</span></h1><p class="page-desc">회장 · 부회장 · 서기 · 회계 프로필과 역할 · 업무 분담 · 임원단 공지 · 회의 기록 · 임기·교체 이력</p></div>
        <div class="page-actions">${can && tab === "duties" ? `<button type="button" class="btn primary" id="newDuty"><svg class="ic"><use href="#i-plus"/></svg>업무 분담 등록</button>` : ""}
        ${can && tab === "notices" ? `<button type="button" class="btn primary" id="newOffNotice"><svg class="ic"><use href="#i-plus"/></svg>임원단 공지 작성</button>` : ""}
        ${can && tab === "meetings" ? `<button type="button" class="btn primary" id="newOffMeeting"><svg class="ic"><use href="#i-plus"/></svg>회의 기록 작성</button>` : ""}
        ${can && tab === "history" ? `<button type="button" class="btn primary" id="newHistory"><svg class="ic"><use href="#i-plus"/></svg>이력 등록</button>` : ""}</div></div>
      <div class="tabs" role="tablist">${tabsHtml}</div>
      <div id="otabBody"></div>`;

    root.querySelectorAll("[data-otab]").forEach((b) => b.addEventListener("click", () => App.setTab("officers", b.dataset.otab)));
    const body = $("#otabBody");

    const officerForm = (o) => U.modal({
      title: `${o.position} 정보 ${o.name ? "수정" : "등록"}`, wide: true,
      body: `${V.field("직책", `<input class="input" value="${esc(o.position)}" disabled>`)}
        ${V.field("이름", `<input class="input" id="ofName" value="${U.attr(o.name || "")}" placeholder="성명 (비어 있으면 공석)">`)}
        <div class="form-row">${V.field("임기 시작", `<input class="input" type="date" id="ofStart" value="${U.attr(o.term_start || "2027-01-01")}">`)}${V.field("임기 종료", `<input class="input" type="date" id="ofEnd" value="${U.attr(o.term_end || "2028-12-31")}">`)}</div>
        <div class="form-row">${V.field("상태", `<select class="input" id="ofStatus">${V.opt(["재임", "퇴임", "공석"], o.status)}</select>`)}${V.field("이메일 (선택)", `<input class="input" id="ofEmail" value="${U.attr(o.email || "")}" placeholder="연락처 이메일">`)}</div>
        ${V.field("역할 · 소개", `<textarea class="input" id="ofBio" rows="3" placeholder="역할과 소개">${esc(o.bio || "")}</textarea>`)}
        ${V.field("담당 업무 요약", `<textarea class="input" id="ofDuties" rows="2">${esc(o.duties || "")}</textarea>`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const name = $("#ofName").value.trim();
          const status = $("#ofStatus").value;
          const row = { name, status: name ? (status === "공석" ? "재임" : status) : "공석", term_start: $("#ofStart").value || null, term_end: $("#ofEnd").value || null, email: $("#ofEmail").value.trim(), bio: $("#ofBio").value.trim(), duties: $("#ofDuties").value.trim() };
          try {
            await store.update("sc_officers", o.id, row);
            /* 임원 교체·임명 이력 자동 기록 */
            const prevName = (o.name || "").trim();
            let action = null;
            if (row.status === "퇴임" && o.status !== "퇴임") action = "퇴임";
            else if (row.name && prevName && row.name !== prevName) action = "교체";
            else if (row.name && !prevName) action = o.status === "퇴임" ? "재임" : "임명";
            if (action) await store.insert("sc_officer_history", { position: o.position, name: row.name || prevName, action, term_start: row.term_start, term_end: row.term_end, note: action === "교체" ? `${prevName} → ${row.name}` : "", author_name: store.displayName() });
            U.toast("저장했습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message, "error"); return false; }
        } }
      ]
    });

    if (tab === "members") {
      body.innerHTML = `<div class="officer-grid">${officers.map((o) => `<div class="officer-card">
          <span class="officer-pos">${esc(o.position)}</span> ${V.statusBadge(o.status)}
          <div class="officer-name">${o.name ? esc(o.name) : "공석"}</div>
          <div class="officer-meta">${o.term_start ? `${V.koDay(o.term_start)} ~ ${V.koDay(o.term_end)}` : "임기 미정"}</div>
          ${o.email ? `<div class="officer-meta">${esc(o.email)}</div>` : ""}
          ${o.duties ? `<div class="officer-bio" style="margin-top:8px"><b>담당 업무</b><br>${esc(o.duties)}</div>` : ""}
          ${o.bio ? `<div class="officer-bio"><b>역할</b><br>${esc(o.bio)}</div>` : ""}
          ${can ? `<div style="margin-top:10px;text-align:right"><button type="button" class="btn sm" data-of-edit="${o.id}"><svg class="ic"><use href="#i-pencil"/></svg>정보 편집</button></div>` : ""}
        </div>`).join("")}</div>
        <p class="form-hint" style="margin-top:10px">임원 이름을 바꾸거나 상태를 바꾸면 <b>임기 · 교체 이력</b>에 자동으로 기록됩니다.</p>`;
      body.querySelectorAll("[data-of-edit]").forEach((b) => b.addEventListener("click", () => officerForm(officers.find((x) => x.id === b.dataset.ofEdit))));
    }

    if (tab === "duties") {
      body.innerHTML = duties.length ? `<div class="list">${duties.map((d) => `<div class="row-item">
          <div class="row-main"><div class="row-title">${V.badge(d.position, "green")} ${esc(d.title)}</div>${d.description ? `<div class="row-text">${esc(d.description)}</div>` : ""}</div>
          ${can ? `<div class="row-actions"><button type="button" class="btn sm" data-du-edit="${d.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-du-del="${d.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button></div>` : ""}
        </div>`).join("")}</div>` : V.empty("등록된 업무 분담이 없습니다", "임원별 업무 분담을 등록해 보세요.", can ? `<button type="button" class="btn primary" id="newDuty2"><svg class="ic"><use href="#i-plus"/></svg>업무 분담 등록</button>` : "");
      const dutyForm = (d) => U.modal({
        title: d ? "업무 분담 수정" : "업무 분담 등록",
        body: `${V.field("담당 직책", `<select class="input" id="duPos">${V.opt(["회장", "부회장", "서기", "회계", "공통"], d ? d.position : "공통")}</select>`)}
          ${V.field("업무명", `<input class="input" id="duTitle" value="${U.attr(d ? d.title : "")}" placeholder="예: 회의 진행 · 회의록 정리">`)}
          ${V.field("상세 내용", `<textarea class="input" id="duDesc" rows="3">${esc(d ? d.description || "" : "")}</textarea>`)}`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#duTitle").value.trim();
            if (!title) { U.toast("업무명을 입력해 주세요.", "error"); return false; }
            const row = { position: $("#duPos").value, title, description: $("#duDesc").value.trim() };
            try { if (d) await store.update("sc_duties", d.id, row); else await store.insert("sc_duties", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
            catch (e) { U.toast(e.message, "error"); return false; }
          } }
        ]
      });
      const openNew = () => dutyForm(null);
      ["#newDuty", "#newDuty2"].forEach((s) => { const b = $(s); if (b) b.addEventListener("click", openNew); });
      body.querySelectorAll("[data-du-edit]").forEach((b) => b.addEventListener("click", () => dutyForm(duties.find((x) => x.id === b.dataset.duEdit))));
      body.querySelectorAll("[data-du-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 업무 분담을 삭제할까요?"))) return;
        try { await store.remove("sc_duties", b.dataset.duDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }

    if (tab === "notices") {
      const list = notices.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      body.innerHTML = list.length ? `<div class="list">${list.map((n) => `<div class="row-item">
          <div class="row-main"><div class="row-title">${n.is_pinned ? V.badge("중요", "red") : ""} ${esc(n.title)}</div>
          <div class="row-sub"><span>${esc(n.author_name || "")}</span><span>${V.koDT(n.created_at)}</span></div>${n.body ? `<div class="row-text">${esc(n.body.slice(0, 200))}${n.body.length > 200 ? "…" : ""}</div>` : ""}</div>
          <div class="row-actions"><button type="button" class="btn sm" data-on-view="${n.id}"><svg class="ic"><use href="#i-eye"/></svg>보기</button>
          ${can ? `<button type="button" class="btn sm" data-on-edit="${n.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-on-del="${n.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}</div>
        </div>`).join("")}</div>` : V.empty("임원단 공지가 없습니다", "임원단에게 전달할 공지를 작성해 보세요.", can ? `<button type="button" class="btn primary" id="newOffNotice2"><svg class="ic"><use href="#i-plus"/></svg>임원단 공지 작성</button>` : "");
      const form = (n) => U.modal({
        title: n ? "임원단 공지 수정" : "임원단 공지 작성", wide: true,
        body: `${V.field("제목", `<input class="input" id="nnTitle" value="${U.attr(n ? n.title : "")}">`)}
          ${V.field("내용", `<textarea class="input" id="nnBody" rows="7">${esc(n ? n.body || "" : "")}</textarea>`)}
          <div class="check-row"><input type="checkbox" id="nnPin"${n && n.is_pinned ? " checked" : ""}><label for="nnPin">중요 공지로 상단 고정</label></div>`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#nnTitle").value.trim();
            if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
            const row = { title, body: $("#nnBody").value.trim(), category: "임원단", is_pinned: $("#nnPin").checked };
            try { if (n) await store.update("sc_notices", n.id, row); else await store.insert("sc_notices", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
            catch (e) { U.toast(e.message, "error"); return false; }
          } }
        ]
      });
      const openNew = () => form(null);
      ["#newOffNotice", "#newOffNotice2"].forEach((s) => { const b = $(s); if (b) b.addEventListener("click", openNew); });
      body.querySelectorAll("[data-on-view]").forEach((b) => b.addEventListener("click", () => openNoticeModal(notices.find((x) => x.id === b.dataset.onView))));
      body.querySelectorAll("[data-on-edit]").forEach((b) => b.addEventListener("click", () => form(notices.find((x) => x.id === b.dataset.onEdit))));
      body.querySelectorAll("[data-on-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 공지를 삭제할까요?"))) return;
        try { await store.remove("sc_notices", b.dataset.onDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }

    if (tab === "meetings") {
      body.innerHTML = oMeetings.length ? `<div class="list">${oMeetings.map((m) => `<div class="row-item">
          <div class="row-ico"><svg class="ic"><use href="#i-users"/></svg></div>
          <div class="row-main"><div class="row-title">${esc(m.title)}</div><div class="row-sub"><span>${V.koDay(m.meeting_date)}</span><span>작성 ${esc(m.author_name || "")}</span></div>${m.content ? `<div class="row-text">${esc(m.content)}</div>` : ""}</div>
          ${can ? `<div class="row-actions"><button type="button" class="btn sm" data-om-edit="${m.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-om-del="${m.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button></div>` : ""}
        </div>`).join("")}</div>` : V.empty("임원단 회의 기록이 없습니다", "임원단 회의 내용을 기록해 보세요.", can ? `<button type="button" class="btn primary" id="newOffMeeting2"><svg class="ic"><use href="#i-plus"/></svg>회의 기록 작성</button>` : "");
      const form = (m) => U.modal({
        title: m ? "임원단 회의 기록 수정" : "임원단 회의 기록 작성", wide: true,
        body: `${V.field("제목", `<input class="input" id="omTitle" value="${U.attr(m ? m.title : "")}" placeholder="예: 2027년 1월 임원단 회의">`)}
          ${V.field("회의 날짜", `<input class="input" type="date" id="omDate" value="${U.attr(m && m.meeting_date ? m.meeting_date : V.todayStr())}">`)}
          ${V.field("회의 내용", `<textarea class="input" id="omContent" rows="7">${esc(m ? m.content || "" : "")}</textarea>`)}`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#omTitle").value.trim();
            if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
            const row = { title, meeting_date: $("#omDate").value || null, content: $("#omContent").value.trim() };
            try { if (m) await store.update("sc_officer_meetings", m.id, row); else await store.insert("sc_officer_meetings", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
            catch (e) { U.toast(e.message, "error"); return false; }
          } }
        ]
      });
      const openNew = () => form(null);
      ["#newOffMeeting", "#newOffMeeting2"].forEach((s) => { const b = $(s); if (b) b.addEventListener("click", openNew); });
      body.querySelectorAll("[data-om-edit]").forEach((b) => b.addEventListener("click", () => form(oMeetings.find((x) => x.id === b.dataset.omEdit))));
      body.querySelectorAll("[data-om-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 회의 기록을 삭제할까요?"))) return;
        try { await store.remove("sc_officer_meetings", b.dataset.omDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }

    if (tab === "history") {
      const hs = history.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      body.innerHTML = hs.length ? `<div class="table-wrap"><table class="tbl">
          <thead><tr><th>직책</th><th>이름</th><th>구분</th><th>임기</th><th>비고</th><th>기록일</th><th></th></tr></thead>
          <tbody>${hs.map((h) => `<tr><td><b>${esc(h.position)}</b></td><td>${esc(h.name || "-")}</td><td>${V.badge(h.action, h.action === "퇴임" ? "gray" : h.action === "교체" ? "amber" : "green")}</td>
            <td style="font-size:12px;white-space:nowrap">${h.term_start ? `${V.koDay(h.term_start)} ~ ${V.koDay(h.term_end)}` : "-"}</td><td style="font-size:12px">${esc(h.note || "")}</td><td style="font-size:12px;white-space:nowrap">${V.koDay(h.created_at)}</td>
            <td style="text-align:right;white-space:nowrap">${can ? `<button type="button" class="btn sm" data-oh-edit="${h.id}"><svg class="ic"><use href="#i-pencil"/></svg></button> <button type="button" class="btn sm danger" data-oh-del="${h.id}"><svg class="ic"><use href="#i-trash"/></svg></button>` : ""}</td></tr>`).join("")}</tbody></table></div>`
        : V.empty("임기 · 교체 이력이 없습니다", "임원 정보를 저장하면 임명·교체·퇴임 이력이 자동으로 기록됩니다.", can ? `<button type="button" class="btn primary" id="newHistory2"><svg class="ic"><use href="#i-plus"/></svg>이력 등록</button>` : "");
      const form = (h) => U.modal({
        title: h ? "이력 수정" : "임원 이력 등록", wide: true,
        body: `<div class="form-row">${V.field("직책", `<select class="input" id="ohPos">${V.opt(["회장", "부회장", "서기", "회계"], h ? h.position : "회장")}</select>`)}${V.field("이름", `<input class="input" id="ohName" value="${U.attr(h ? h.name || "" : "")}">`)}</div>
          <div class="form-row">${V.field("구분", `<select class="input" id="ohAct">${V.opt(["임명", "교체", "퇴임", "재임"], h ? h.action : "임명")}</select>`)}${V.field("비고", `<input class="input" id="ohNote" value="${U.attr(h ? h.note || "" : "")}">`)}</div>
          <div class="form-row">${V.field("임기 시작", `<input class="input" type="date" id="ohStart" value="${U.attr(h && h.term_start ? h.term_start : "")}">`)}${V.field("임기 종료", `<input class="input" type="date" id="ohEnd" value="${U.attr(h && h.term_end ? h.term_end : "")}">`)}</div>`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const row = { position: $("#ohPos").value, name: $("#ohName").value.trim(), action: $("#ohAct").value, note: $("#ohNote").value.trim(), term_start: $("#ohStart").value || null, term_end: $("#ohEnd").value || null };
            try { if (h) await store.update("sc_officer_history", h.id, row); else await store.insert("sc_officer_history", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
            catch (e) { U.toast(e.message, "error"); return false; }
          } }
        ]
      });
      const openNew = () => form(null);
      ["#newHistory", "#newHistory2"].forEach((s) => { const b = $(s); if (b) b.addEventListener("click", openNew); });
      body.querySelectorAll("[data-oh-edit]").forEach((b) => b.addEventListener("click", () => form(history.find((x) => x.id === b.dataset.ohEdit))));
      body.querySelectorAll("[data-oh-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 이력을 삭제할까요?"))) return;
        try { await store.remove("sc_officer_history", b.dataset.ohDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }
  };

  /* =====================================================================
     ⑥ 회계 및 후원 관리
     ===================================================================== */
  Views.finance = async (root) => {
    const tab = App.state.tabs.finance || "ledger";
    const [fin, don] = await Promise.all([
      store.list("sc_finance", { order: "entry_date", asc: false }),
      store.list("sc_donations", { order: "donation_date", asc: false })
    ]);
    App._cache.finance = { fin, don };
    const can = store.can("finance");
    const tabsHtml = [["ledger", "수입 · 지출 · 잔액"], ["donations", "후원금 관리"], ["etho", "컴패션 에토 후원사업"]]
      .map(([id, l]) => `<button type="button" class="tab${tab === id ? " active" : ""}" data-ftab="${id}">${l}</button>`).join("");

    root.innerHTML = `
      <div class="page-head"><div><h1 class="page-title">회계 및 후원 관리</h1><p class="page-desc">수입 관리 · 지출 내역 등록 · 증빙자료 첨부 · 월별 회계 내역 · 잔액 자동 계산 · 후원금 · 컴패션 에토</p></div>
        <div class="page-actions">${can && tab !== "etho" && tab !== "donations" ? `<button type="button" class="btn" id="newIncome"><svg class="ic"><use href="#i-plus"/></svg>수입 등록</button><button type="button" class="btn primary" id="newExpense"><svg class="ic"><use href="#i-plus"/></svg>지출 등록</button>` : ""}
        ${can && tab === "donations" ? `<button type="button" class="btn primary" id="newDonation"><svg class="ic"><use href="#i-plus"/></svg>후원금 등록</button>` : ""}
        ${can && tab === "etho" ? `<button type="button" class="btn primary" id="newEtho"><svg class="ic"><use href="#i-plus"/></svg>에토 후원 등록</button>` : ""}</div></div>
      <div class="tabs" role="tablist">${tabsHtml}</div>
      <div id="ftabBody"></div>`;

    root.querySelectorAll("[data-ftab]").forEach((b) => b.addEventListener("click", () => App.setTab("finance", b.dataset.ftab)));
    const body = $("#ftabBody");
    const income = fin.filter((f) => f.kind === "수입").reduce((s, f) => s + Number(f.amount || 0), 0);
    const expense = fin.filter((f) => f.kind === "지출").reduce((s, f) => s + Number(f.amount || 0), 0);
    const balance = income - expense;

    const entryForm = (kind, f) => U.modal({
      title: f ? "내역 수정" : (kind === "수입" ? "수입 등록" : "지출 등록"), wide: true,
      body: `${V.field("구분", `<select class="input" id="fnKind">${V.opt(["수입", "지출"], f ? f.kind : kind)}</select>`)}
        <div class="form-row">${V.field("날짜", `<input class="input" type="date" id="fnDate" value="${U.attr(f && f.entry_date ? f.entry_date : V.todayStr())}">`)}${V.field("항목", `<input class="input" id="fnCat" list="fnCatList" value="${U.attr(f ? f.category : (kind === "수입" ? "회비" : "활동비"))}" placeholder="예: 회비 · 후원금 · 식비 · 물품구매">`)}</div>
        <datalist id="fnCatList"><option>회비</option><option>후원금</option><option>보조금</option><option>활동비</option><option>식비</option><option>물품구매</option><option>교통비</option><option>문구류</option><option>기타</option></datalist>
        ${V.field("내용", `<input class="input" id="fnTitle" value="${U.attr(f ? f.title : "")}" placeholder="수입·지출 내용">`)}
        ${V.field("금액 (원)", `<input class="input" id="fnAmount" type="number" min="0" step="1" value="${f ? f.amount : ""}" placeholder="0">`)}
        ${V.field("증빙자료 (영수증 · 계산서, 선택)", `<input class="input" type="file" id="fnFile"><p class="form-hint" id="fnFileHint">${f && f.evidence_name ? `현재 첨부: ${esc(f.evidence_name)} (새 파일을 고르면 교체됩니다)` : "파일을 첨부하면 Storage(sc-files)에 저장됩니다."}</p>`)}
        ${V.field("메모 (선택)", `<input class="input" id="fnNote" value="${U.attr(f ? f.note || "" : "")}">`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const title = $("#fnTitle").value.trim();
          const amt = Number($("#fnAmount").value);
          if (!title) { U.toast("내용을 입력해 주세요.", "error"); return false; }
          if (!(amt > 0)) { U.toast("금액을 입력해 주세요.", "error"); return false; }
          try {
            const row = { kind: $("#fnKind").value, entry_date: $("#fnDate").value, category: $("#fnCat").value.trim() || "기타", title, amount: amt, note: $("#fnNote").value.trim() };
            const file = ($("#fnFile") && $("#fnFile").files && $("#fnFile").files[0]) || null;
            if (file) {
              const up = await store.uploadFile("evidence", file);
              row.evidence_path = up.path; row.evidence_name = file.name;
            }
            if (f) await store.update("sc_finance", f.id, row);
            else await store.insert("sc_finance", Object.assign(row, { author_name: store.displayName() }));
            U.toast("저장했습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message || String(e), "error"); return false; }
        } }
      ]
    });

    const donationForm = (d, fixedProject) => U.modal({
      title: d ? "후원금 수정" : "후원금 등록", wide: true,
      body: `<div class="form-row">${V.field("후원 사업", `<select class="input" id="dnProject">${V.opt(["일반 후원", "컴패션 에토", "기타"], d ? d.project : (fixedProject || "일반 후원"))}</select>`)}${V.field("후원자 / 단체", `<input class="input" id="dnDonor" value="${U.attr(d ? d.donor_name : "")}" placeholder="이름 또는 단체명">`)}</div>
        <div class="form-row">${V.field("금액 (원)", `<input class="input" id="dnAmount" type="number" min="0" value="${d ? d.amount : ""}">`)}${V.field("후원 날짜", `<input class="input" type="date" id="dnDate" value="${U.attr(d && d.donation_date ? d.donation_date : V.todayStr())}">`)}</div>
        <div class="form-row">${V.field("후원 방법 (선택)", `<input class="input" id="dnMethod" value="${U.attr(d ? d.method || "" : "")}" placeholder="예: 계좌이체 · 현금">`)}${V.field("메모", `<input class="input" id="dnMemo" value="${U.attr(d ? d.memo || "" : "")}">`)}</div>`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const donor = $("#dnDonor").value.trim();
          const amt = Number($("#dnAmount").value);
          if (!donor) { U.toast("후원자 이름을 입력해 주세요.", "error"); return false; }
          if (!(amt > 0)) { U.toast("금액을 입력해 주세요.", "error"); return false; }
          const row = { project: $("#dnProject").value, donor_name: donor, amount: amt, donation_date: $("#dnDate").value, method: $("#dnMethod").value.trim(), memo: $("#dnMemo").value.trim() };
          try { if (d) await store.update("sc_donations", d.id, row); else await store.insert("sc_donations", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
          catch (e) { U.toast(e.message, "error"); return false; }
        } }
      ]
    });

    if (tab === "ledger") {
      const st = App.state.finFilter || (App.state.finFilter = { month: "전체", kind: "전체" });
      const months = Array.from(new Set(fin.map((f) => V.monthKey(f.entry_date)))).sort().reverse();
      const filtered = fin.filter((f) => (st.month === "전체" || V.monthKey(f.entry_date) === st.month) && (st.kind === "전체" || f.kind === st.kind));
      /* 월별 회계 내역 + 누적 잔액 */
      const byMonth = {};
      fin.slice().sort((a, b) => String(a.entry_date).localeCompare(String(b.entry_date))).forEach((f) => {
        const k = V.monthKey(f.entry_date);
        if (!byMonth[k]) byMonth[k] = { m: k, inc: 0, exp: 0 };
        if (f.kind === "수입") byMonth[k].inc += Number(f.amount || 0); else byMonth[k].exp += Number(f.amount || 0);
      });
      let run = 0;
      const monthRows = Object.keys(byMonth).sort().map((k) => { const r = byMonth[k]; run += r.inc - r.exp; return Object.assign({}, r, { bal: run }); }).reverse();

      const rows = filtered.map((f) => {
        const ev = f.evidence_path ? `<button type="button" class="btn sm" data-fn-ev="${f.id}"><svg class="ic"><use href="#i-clip"/></svg>증빙</button>` : "";
        return `<tr class="js-filter" data-filter-text="${V.filterText(f.title, f.category, f.note, f.author_name)}">
          <td style="white-space:nowrap">${V.koDay(f.entry_date)}</td>
          <td>${V.badge(f.kind, f.kind === "수입" ? "green" : "red")}</td>
          <td style="font-size:12px">${esc(f.category)}</td>
          <td><b>${esc(f.title)}</b>${f.note ? `<div style="font-size:11.5px;color:var(--muted)">${esc(f.note)}</div>` : ""}</td>
          <td class="num ${f.kind === "수입" ? "text-in" : "text-out"}"><b>${f.kind === "수입" ? "+" : "−"}${V.money(f.amount)}원</b></td>
          <td style="text-align:right;white-space:nowrap">${ev}${can ? ` <button type="button" class="btn sm" data-fn-edit="${f.id}"><svg class="ic"><use href="#i-pencil"/></svg></button> <button type="button" class="btn sm danger" data-fn-del="${f.id}"><svg class="ic"><use href="#i-trash"/></svg></button>` : ""}</td>
        </tr>`;
      }).join("");

      body.innerHTML = `
        <div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">
          <div class="stat" style="cursor:default"><div class="stat-top"><svg class="ic"><use href="#i-coin"/></svg>총 수입</div><div class="stat-num text-in">${V.money(income)}<small>원</small></div></div>
          <div class="stat" style="cursor:default"><div class="stat-top"><svg class="ic"><use href="#i-wallet"/></svg>총 지출</div><div class="stat-num text-out">${V.money(expense)}<small>원</small></div></div>
          <div class="stat" style="cursor:default"><div class="stat-top"><svg class="ic"><use href="#i-shield"/></svg>현재 잔액 (자동 계산)</div><div class="stat-num${balance < 0 ? " text-out" : ""}">${V.money(balance)}<small>원</small></div></div>
        </div>
        <div class="toolbar">
          <select class="input" style="max-width:150px" id="fnMonth"><option value="전체"${st.month === "전체" ? " selected" : ""}>전체 월</option>${months.map((m) => `<option value="${m}"${st.month === m ? " selected" : ""}>${m}</option>`).join("")}</select>
          <select class="input" style="max-width:110px" id="fnKindF">${V.opt(["전체", "수입", "지출"], st.kind)}</select>
          <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="내용·항목·메모 검색" data-filter-input data-filter-target=".js-filter"></div>
        </div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>날짜</th><th>구분</th><th>항목</th><th>내용</th><th class="num">금액</th><th></th></tr></thead>
          <tbody data-filter-scope>${rows || `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:22px">등록된 수입·지출 내역이 없습니다.${can ? " 오른쪽 위 <b>수입 등록 · 지출 등록</b>으로 시작하세요." : ""}</td></tr>`}</tbody></table></div>
        <section class="card" style="margin-top:14px">
          <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-table"/></svg>월별 회계 내역</h3></div>
          <div class="table-wrap" style="box-shadow:none"><table class="tbl"><thead><tr><th>월</th><th class="num">수입</th><th class="num">지출</th><th class="num">순액</th><th class="num">누적 잔액</th></tr></thead>
            <tbody>${monthRows.length ? monthRows.map((r) => `<tr><td><b>${r.m}</b></td><td class="num text-in">${V.money(r.inc)}</td><td class="num text-out">${V.money(r.exp)}</td><td class="num">${r.inc - r.exp < 0 ? "−" : ""}${V.money(Math.abs(r.inc - r.exp))}</td><td class="num"><b>${V.money(r.bal)}</b></td></tr>`).join("") : `<tr><td colspan="5" style="text-align:center;color:var(--muted)">내역이 없습니다.</td></tr>`}</tbody></table></div>
        </section>`;

      $("#fnMonth").addEventListener("change", (e) => { st.month = e.target.value; reload(); });
      $("#fnKindF").addEventListener("change", (e) => { st.kind = e.target.value; reload(); });
      V.wireFilter(body);
      const gi = $("#newIncome"); if (gi) gi.addEventListener("click", () => entryForm("수입", null));
      const ge = $("#newExpense"); if (ge) ge.addEventListener("click", () => entryForm("지출", null));
      body.querySelectorAll("[data-fn-edit]").forEach((b) => b.addEventListener("click", () => entryForm(null, fin.find((x) => x.id === b.dataset.fnEdit))));
      body.querySelectorAll("[data-fn-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 내역을 삭제할까요?"))) return;
        const f = fin.find((x) => x.id === b.dataset.fnDel);
        try { await store.remove("sc_finance", f.id); if (f.evidence_path) await store.removeFile(f.evidence_path); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
      body.querySelectorAll("[data-fn-ev]").forEach((b) => b.addEventListener("click", () => {
        const f = fin.find((x) => x.id === b.dataset.fnEv);
        Preview.open({ name: f.evidence_name || "증빙자료", ext: extOf(f.evidence_name), path: f.evidence_path, subtitle: `${f.title} · ${V.money(f.amount)}원 증빙` });
      }));
    }

    if (tab === "donations") {
      const total = don.reduce((s, d) => s + Number(d.amount || 0), 0);
      const rows = don.map((d) => `<tr class="js-filter" data-filter-text="${V.filterText(d.donor_name, d.project, d.method, d.memo)}">
          <td style="white-space:nowrap">${V.koDay(d.donation_date)}</td><td><b>${esc(d.donor_name)}</b></td><td>${V.badge(d.project, d.project === "컴패션 에토" ? "blue" : "gray")}</td>
          <td class="num text-in"><b>${V.money(d.amount)}원</b></td><td style="font-size:12px">${esc(d.method || "")}${d.memo ? `<div style="font-size:11.5px;color:var(--muted)">${esc(d.memo)}</div>` : ""}</td>
          <td style="text-align:right;white-space:nowrap">${can ? `<button type="button" class="btn sm" data-dn-edit="${d.id}"><svg class="ic"><use href="#i-pencil"/></svg></button> <button type="button" class="btn sm danger" data-dn-del="${d.id}"><svg class="ic"><use href="#i-trash"/></svg></button>` : ""}</td></tr>`).join("");
      body.innerHTML = `
        <div class="stat-grid" style="grid-template-columns:repeat(2,1fr)">
          <div class="stat" style="cursor:default"><div class="stat-top"><svg class="ic"><use href="#i-coin"/></svg>총 후원금</div><div class="stat-num text-in">${V.money(total)}<small>원</small></div></div>
          <div class="stat" style="cursor:default"><div class="stat-top"><svg class="ic"><use href="#i-users"/></svg>후원 건수</div><div class="stat-num">${don.length}<small>건</small></div></div>
        </div>
        <div class="toolbar"><div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="후원자·사업·메모 검색" data-filter-input data-filter-target=".js-filter"></div></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>날짜</th><th>후원자</th><th>사업</th><th class="num">금액</th><th>방법 · 메모</th><th></th></tr></thead>
          <tbody data-filter-scope>${rows || `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:22px">등록된 후원금 내역이 없습니다.</td></tr>`}</tbody></table></div>`;
      V.wireFilter(body);
      const nd = $("#newDonation"); if (nd) nd.addEventListener("click", () => donationForm(null));
      body.querySelectorAll("[data-dn-edit]").forEach((b) => b.addEventListener("click", () => donationForm(don.find((x) => x.id === b.dataset.dnEdit))));
      body.querySelectorAll("[data-dn-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 후원금 내역을 삭제할까요?"))) return;
        try { await store.remove("sc_donations", b.dataset.dnDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }

    if (tab === "etho") {
      const etho = don.filter((d) => d.project === "컴패션 에토");
      const total = etho.reduce((s, d) => s + Number(d.amount || 0), 0);
      const byDonor = {};
      etho.forEach((d) => { if (!byDonor[d.donor_name]) byDonor[d.donor_name] = { name: d.donor_name, sum: 0, cnt: 0, last: d.donation_date }; byDonor[d.donor_name].sum += Number(d.amount || 0); byDonor[d.donor_name].cnt += 1; if (d.donation_date > byDonor[d.donor_name].last) byDonor[d.donor_name].last = d.donation_date; });
      const donors = Object.values(byDonor).sort((a, b) => b.sum - a.sum);
      const rows = etho.map((d) => `<tr><td style="white-space:nowrap">${V.koDay(d.donation_date)}</td><td><b>${esc(d.donor_name)}</b></td><td class="num text-in"><b>${V.money(d.amount)}원</b></td><td style="font-size:12px">${esc(d.method || "")}${d.memo ? ` · ${esc(d.memo)}` : ""}</td>
          <td style="text-align:right;white-space:nowrap">${can ? `<button type="button" class="btn sm" data-dn-edit="${d.id}"><svg class="ic"><use href="#i-pencil"/></svg></button> <button type="button" class="btn sm danger" data-dn-del="${d.id}"><svg class="ic"><use href="#i-trash"/></svg></button>` : ""}</td></tr>`).join("");
      body.innerHTML = `
        <div class="card" style="margin-bottom:12px;background:var(--green-50);border-color:var(--green-100)">
          <div class="card-title"><svg class="ic"><use href="#i-globe"/></svg>컴패션 해외 후원 사업 — 에토</div>
          <p class="form-hint" style="margin-top:4px">컴패션의 해외 어린이 후원 사업(에토) 관련 후원금과 참여 현황을 관리합니다. 관련 자료는 <button type="button" class="btn sm" id="goEthoDocs">문서 자료실 › 컴패션 에토</button>에서도 볼 수 있습니다.</p>
          <div class="stat-grid" style="grid-template-columns:repeat(3,1fr);margin-top:10px;margin-bottom:0">
            <div class="stat" style="cursor:default;box-shadow:none"><div class="stat-top">누적 후원금</div><div class="stat-num text-in">${V.money(total)}<small>원</small></div></div>
            <div class="stat" style="cursor:default;box-shadow:none"><div class="stat-top">후원 건수</div><div class="stat-num">${etho.length}<small>건</small></div></div>
            <div class="stat" style="cursor:default;box-shadow:none"><div class="stat-top">참여 후원자</div><div class="stat-num">${donors.length}<small>명</small></div></div>
          </div>
        </div>
        <section class="card" style="margin-bottom:12px"><div class="card-head"><h3 class="card-title">후원자별 참여 현황</h3></div>
          ${donors.length ? `<div class="table-wrap" style="box-shadow:none"><table class="tbl"><thead><tr><th>후원자</th><th class="num">누적 금액</th><th class="num">횟수</th><th>최근 후원</th></tr></thead><tbody>${donors.map((d) => `<tr><td><b>${esc(d.name)}</b></td><td class="num text-in">${V.money(d.sum)}원</td><td class="num">${d.cnt}회</td><td>${V.koDay(d.last)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="form-hint">등록된 에토 후원 내역이 없습니다.</p>`}
        </section>
        <section class="card"><div class="card-head"><h3 class="card-title">에토 후원 납부 내역</h3></div>
          <div class="table-wrap" style="box-shadow:none"><table class="tbl"><thead><tr><th>날짜</th><th>후원자</th><th class="num">금액</th><th>방법 · 메모</th><th></th></tr></thead>
            <tbody>${rows || `<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:18px">등록된 내역이 없습니다.</td></tr>`}</tbody></table></div>
        </section>`;
      const gd = $("#goEthoDocs"); if (gd) gd.addEventListener("click", () => { App.state.tabs.docs = 8; App.go("docs"); });
      const ne = $("#newEtho"); if (ne) ne.addEventListener("click", () => donationForm(null, "컴패션 에토"));
      body.querySelectorAll("[data-dn-edit]").forEach((b) => b.addEventListener("click", () => donationForm(don.find((x) => x.id === b.dataset.dnEdit))));
      body.querySelectorAll("[data-dn-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 후원 내역을 삭제할까요?"))) return;
        try { await store.remove("sc_donations", b.dataset.dnDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }
  };

  /* =====================================================================
     ⑦ 활동 및 프로그램
     ===================================================================== */
  Views.programs = async (root) => {
    const tab = App.state.tabs.programs || "list";
    const [programs, photos] = await Promise.all([
      store.list("sc_programs", { order: "created_at" }),
      store.list("sc_program_photos", { order: "created_at" })
    ]);
    App._cache.programs = { programs, photos };
    const can = store.can("programs");
    const tabsHtml = [["list", "프로그램"], ["photos", "활동 사진"], ["reports", "결과보고서"], ["annual", "연간 활동 기록"]]
      .map(([id, l]) => `<button type="button" class="tab${tab === id ? " active" : ""}" data-ptab="${id}">${l}</button>`).join("");

    root.innerHTML = `
      <div class="page-head"><div><h1 class="page-title">활동 및 프로그램</h1><p class="page-desc">프로그램 계획서 · 일정 · 담당자 및 진행 현황 · 활동 사진 · 결과보고서 · 연간 활동 기록</p></div>
        <div class="page-actions">${can && tab === "list" ? `<button type="button" class="btn primary" id="newProgram"><svg class="ic"><use href="#i-plus"/></svg>프로그램 등록</button>` : ""}
        ${can && tab === "photos" ? `<button type="button" class="btn primary" id="newPhoto"><svg class="ic"><use href="#i-upload"/></svg>사진 올리기</button>` : ""}</div></div>
      <div class="tabs" role="tablist">${tabsHtml}</div>
      <div id="ptabBody"></div>`;

    root.querySelectorAll("[data-ptab]").forEach((b) => b.addEventListener("click", () => App.setTab("programs", b.dataset.ptab)));
    const body = $("#ptabBody");

    const progForm = (p) => U.modal({
      title: p ? "프로그램 수정" : "프로그램 등록", wide: true,
      body: `${V.field("프로그램명", `<input class="input" id="pgTitle" value="${U.attr(p ? p.title : "")}" placeholder="예: 2027년 봄 야외활동">`)}
        <div class="form-row-3">
          ${V.field("진행 상태", `<select class="input" id="pgStatus">${V.opt(["계획", "진행", "완료", "중단"], p ? p.status : "계획")}</select>`)}
          ${V.field("시작일", `<input class="input" type="date" id="pgStart" value="${U.attr(p && p.start_date ? p.start_date : "")}">`)}
          ${V.field("종료일", `<input class="input" type="date" id="pgEnd" value="${U.attr(p && p.end_date ? p.end_date : "")}">`)}
        </div>
        ${V.field("담당자", `<input class="input" id="pgManager" value="${U.attr(p ? p.manager || "" : "")}" placeholder="담당자 이름">`)}
        ${V.field("프로그램 계획서", `<textarea class="input" id="pgDetail" rows="5" placeholder="목적 · 대상 · 내용 · 준비물">${esc(p ? p.detail || "" : "")}</textarea>`)}
        ${V.field("일정", `<textarea class="input" id="pgSchedule" rows="3" placeholder="예: 1회차 3/5 · 2회차 3/12">${esc(p ? p.schedule || "" : "")}</textarea>`)}
        ${V.field("진행 현황", `<textarea class="input" id="pgProgress" rows="3" placeholder="현재 진행 상황">${esc(p ? p.progress || "" : "")}</textarea>`)}
        ${V.field("결과보고서", `<textarea class="input" id="pgReport" rows="5" placeholder="프로그램 결과 · 평가 · 느낀 점">${esc(p ? p.report || "" : "")}</textarea>`)}`,
      buttons: [
        { label: "취소" },
        { label: "저장", primary: true, onClick: async () => {
          const title = $("#pgTitle").value.trim();
          if (!title) { U.toast("프로그램명을 입력해 주세요.", "error"); return false; }
          const row = { title, status: $("#pgStatus").value, start_date: $("#pgStart").value || null, end_date: $("#pgEnd").value || null, manager: $("#pgManager").value.trim(), detail: $("#pgDetail").value.trim(), schedule: $("#pgSchedule").value.trim(), progress: $("#pgProgress").value.trim(), report: $("#pgReport").value.trim() };
          try { if (p) await store.update("sc_programs", p.id, row); else await store.insert("sc_programs", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
          catch (e) { U.toast(e.message, "error"); return false; }
        } }
      ]
    });

    const openProgView = (p) => {
      const sec = (label, val) => val ? `<div class="form-label" style="margin-top:10px">${label}</div><div class="appr-body">${esc(val)}</div>` : "";
      U.modal({
        title: p.title, wide: true,
        body: `<div class="row-sub" style="margin-bottom:4px">${V.statusBadge(p.status)}<span>${V.koDay(p.start_date)}${p.end_date ? " ~ " + V.koDay(p.end_date) : ""}</span>${p.manager ? `<span>담당 ${esc(p.manager)}</span>` : ""}<span>작성 ${esc(p.author_name || "")}</span></div>
          ${sec("프로그램 계획서", p.detail)}${sec("일정", p.schedule)}${sec("진행 현황", p.progress)}${sec("결과보고서", p.report)}`,
        buttons: [{ label: "닫기" }]
      });
    };

    if (tab === "list") {
      const st = App.state.progFilter || (App.state.progFilter = "전체");
      const list = programs.filter((p) => st === "전체" || p.status === st).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      const rows = list.map((p) => `<div class="row-item js-filter" data-filter-text="${V.filterText(p.title, p.manager, p.status, p.detail, p.schedule)}">
          <div class="row-ico"><svg class="ic"><use href="#i-plan"/></svg></div>
          <div class="row-main"><div class="row-title">${esc(p.title)} ${V.statusBadge(p.status)}</div>
            <div class="row-sub">${p.start_date ? `<span>${V.koDay(p.start_date)}${p.end_date ? " ~ " + V.koDay(p.end_date) : ""}</span>` : ""}${p.manager ? `<span>담당 ${esc(p.manager)}</span>` : ""}${p.schedule ? `<span>${esc(p.schedule.slice(0, 50))}</span>` : ""}</div>
            ${p.progress ? `<div class="row-text">진행: ${esc(p.progress.slice(0, 140))}</div>` : ""}</div>
          <div class="row-actions"><button type="button" class="btn sm" data-pg-view="${p.id}"><svg class="ic"><use href="#i-eye"/></svg>상세</button>
            ${can ? `<button type="button" class="btn sm" data-pg-edit="${p.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-pg-del="${p.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}</div>
        </div>`).join("");
      body.innerHTML = `
        <div class="toolbar">
          <select class="input" style="max-width:130px" id="pgStatusF">${V.opt(["전체", "계획", "진행", "완료", "중단"], st)}</select>
          <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="프로그램·담당자 검색" data-filter-input data-filter-target=".js-filter"></div>
        </div>
        <div class="list" data-filter-scope>${rows || V.empty("등록된 프로그램이 없습니다", "프로그램 계획서를 등록해 보세요.", can ? `<button type="button" class="btn primary" id="newProgram2"><svg class="ic"><use href="#i-plus"/></svg>프로그램 등록</button>` : "")}</div>`;
      V.wireFilter(body);
      $("#pgStatusF").addEventListener("change", (e) => { App.state.progFilter = e.target.value; reload(); });
      const openNew = () => progForm(null);
      ["#newProgram", "#newProgram2"].forEach((s) => { const b = $(s); if (b) b.addEventListener("click", openNew); });
      body.querySelectorAll("[data-pg-view]").forEach((b) => b.addEventListener("click", () => openProgView(programs.find((x) => x.id === b.dataset.pgView))));
      body.querySelectorAll("[data-pg-edit]").forEach((b) => b.addEventListener("click", () => progForm(programs.find((x) => x.id === b.dataset.pgEdit))));
      body.querySelectorAll("[data-pg-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 프로그램을 삭제할까요?"))) return;
        try { await store.remove("sc_programs", b.dataset.pgDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
    }

    if (tab === "photos") {
      const urls = {};
      await Promise.all(photos.map(async (p) => { try { urls[p.id] = await store.signedUrl(p.file_path); } catch (e) { urls[p.id] = ""; } }));
      const list = photos.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      body.innerHTML = list.length ? `<div class="gallery">${list.map((p) => {
          const isImg = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "heic"].includes(extOf(p.file_name));
          const pr = programs.find((x) => x.id === p.program_id);
          return `<button type="button" class="gal-item" data-ph-open="${p.id}">${urls[p.id] && isImg ? `<img src="${U.attr(urls[p.id])}" alt="${U.attr(p.title || p.file_name)}" loading="lazy">` : `<div style="height:130px;display:flex;align-items:center;justify-content:center;background:var(--bg-soft)"><svg class="ic" style="width:30px;height:30px"><use href="#i-image"/></svg></div>`}
            <div class="gal-cap">${esc(p.title || p.file_name)}<small>${pr ? esc(pr.title) + " · " : ""}${esc(p.uploader_name || "")} · ${V.koDay(p.created_at)}</small></div></button>`;
        }).join("")}</div>`
        : V.empty("활동 사진이 없습니다", "프로그램 활동 사진을 올려 갤러리로 기록해 보세요.", can ? `<button type="button" class="btn primary" id="newPhoto2"><svg class="ic"><use href="#i-upload"/></svg>사진 올리기</button>` : "");

      const openLight = (p) => {
        const pr = programs.find((x) => x.id === p.program_id);
        const u = urls[p.id];
        U.modal({
          title: p.title || p.file_name, wide: true,
          body: `${u ? `<img src="${U.attr(u)}" alt="${U.attr(p.title || p.file_name)}" style="width:100%;max-height:62vh;object-fit:contain;background:var(--bg-soft);border-radius:10px">` : `<p class="form-hint">이미지를 불러오지 못했습니다.</p>`}
            <div class="row-sub" style="margin-top:8px">${pr ? `<span>프로그램: ${esc(pr.title)}</span>` : ""}<span>올린 사람 ${esc(p.uploader_name || "")}</span><span>${V.koDT(p.created_at)}</span></div>
            ${p.caption ? `<div class="appr-body">${esc(p.caption)}</div>` : ""}`,
          buttons: [
            ...(can || (store.session && p.uploaded_by === store.session.user.id) ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.confirm("이 사진을 삭제할까요?"))) return false; try { await store.remove("sc_program_photos", p.id); await store.removeFile(p.file_path); U.closeModal(); U.toast("삭제했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); return false; } } }] : []),
            { label: "닫기" }
          ]
        });
      };
      body.querySelectorAll("[data-ph-open]").forEach((b) => b.addEventListener("click", () => openLight(photos.find((x) => x.id === b.dataset.phOpen))));

      const photoForm = () => {
        let files = [];
        U.modal({
          title: "활동 사진 올리기", wide: true,
          body: `${V.field("연결 프로그램 (선택)", `<select class="input" id="phProg"><option value="">— 선택 안 함 —</option>${programs.map((p) => `<option value="${p.id}">${esc(p.title)}</option>`).join("")}</select>`)}
            ${V.field("제목 (선택)", `<input class="input" id="phTitle" placeholder="사진 제목">`)}
            ${V.field("설명 (선택)", `<input class="input" id="phCap" placeholder="설명·메모">`)}
            <div class="form-label">사진 파일 (여러 장 선택 가능)</div>
            <div class="upload-zone" id="phZone">사진을 이곳에 끌어다 놓거나 눌러서 선택하세요</div>
            <input type="file" id="phInput" accept="image/*" multiple hidden>
            <div class="upload-list" id="phList"></div>`,
          buttons: [
            { label: "취소" },
            { label: "올리기", primary: true, onClick: async () => {
              if (!files.length) { U.toast("사진을 선택해 주세요.", "error"); return false; }
              try {
                const program_id = $("#phProg").value || null;
                for (const f of files) {
                  const up = await store.uploadFile("photos", f);
                  await store.insert("sc_program_photos", { program_id, title: $("#phTitle").value.trim() || f.name.replace(/\.[^.]+$/, ""), caption: $("#phCap").value.trim(), file_path: up.path, file_name: f.name, uploader_name: store.displayName() });
                }
                U.toast(`${files.length}장의 사진을 올렸습니다.`, "ok"); reload();
              } catch (e) { U.toast(e.message, "error"); return false; }
            } }
          ],
          onMount: () => {
            const zone = $("#phZone"), input = $("#phInput"), listEl = $("#phList");
            const draw = () => { listEl.innerHTML = files.map((f, i) => `<div class="upload-file"><svg class="ic"><use href="#i-image"/></svg><span class="n">${esc(f.name)}</span><span style="color:var(--muted-2)">${U.bytes(f.size)}</span><button type="button" class="btn sm danger" data-rm="${i}">✕</button></div>`).join(""); listEl.querySelectorAll("[data-rm]").forEach((b) => b.addEventListener("click", () => { files.splice(Number(b.dataset.rm), 1); draw(); })); };
            zone.addEventListener("click", () => input.click());
            input.addEventListener("change", () => { files = files.concat(Array.from(input.files || [])); input.value = ""; draw(); });
            ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("over"); }));
            ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("over"); }));
            zone.addEventListener("drop", (e) => { files = files.concat(Array.from(e.dataTransfer.files || [])); draw(); });
            draw();
          }
        });
      };
      const openNew = () => photoForm();
      ["#newPhoto", "#newPhoto2"].forEach((s) => { const b = $(s); if (b) b.addEventListener("click", openNew); });
    }

    if (tab === "reports") {
      const withReport = programs.filter((p) => (p.report || "").trim().length || p.status === "완료").slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      body.innerHTML = withReport.length ? `<div class="list">${withReport.map((p) => `<div class="card">
          <div class="row-title">${esc(p.title)} ${V.statusBadge(p.status)}</div>
          <div class="row-sub" style="margin-top:4px">${p.manager ? `<span>담당 ${esc(p.manager)}</span>` : ""}${p.start_date ? `<span>${V.koDay(p.start_date)}${p.end_date ? " ~ " + V.koDay(p.end_date) : ""}</span>` : ""}</div>
          ${(p.report || "").trim() ? `<div class="appr-body" style="margin-top:8px">${esc(p.report)}</div>` : `<p class="form-hint">아직 결과보고서 내용이 없습니다.</p>`}
          ${can ? `<div style="margin-top:8px;text-align:right"><button type="button" class="btn sm" data-pg-edit="${p.id}"><svg class="ic"><use href="#i-pencil"/></svg>결과보고서 편집</button></div>` : ""}
        </div>`).join("")}</div>` : V.empty("결과보고서가 없습니다", "완료된 프로그램의 결과보고서를 작성해 보세요.");
      body.querySelectorAll("[data-pg-edit]").forEach((b) => b.addEventListener("click", () => progForm(programs.find((x) => x.id === b.dataset.pgEdit))));
    }

    if (tab === "annual") {
      const events = await store.list("sc_events", { order: "event_date", asc: true });
      const byYear = {};
      programs.forEach((p) => {
        const y = (p.start_date || p.created_at || "").slice(0, 4) || "기타";
        if (!byYear[y]) byYear[y] = { y, programs: [], photos: 0, events: 0 };
        byYear[y].programs.push(p);
      });
      photos.forEach((ph) => { const y = String(ph.created_at || "").slice(0, 4); if (byYear[y]) byYear[y].photos++; else { if (!byYear[y]) byYear[y] = { y, programs: [], photos: 0, events: 0 }; byYear[y].photos++; } });
      events.forEach((e) => { const y = String(e.event_date || "").slice(0, 4); if (!byYear[y]) byYear[y] = { y, programs: [], photos: 0, events: 0 }; byYear[y].events++; });
      const years = Object.values(byYear).sort((a, b) => String(b.y).localeCompare(String(a.y)));
      body.innerHTML = years.length ? years.map((yr) => `<section class="card" style="margin-bottom:12px">
          <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-calendar"/></svg>${esc(yr.y)}년 활동 기록</h3></div>
          <div class="row-sub" style="margin-bottom:8px">${V.badge(`프로그램 ${yr.programs.length}건`, "green")} ${V.badge(`활동 사진 ${yr.photos}장`, "blue")} ${V.badge(`일정 ${yr.events}건`, "gray")}</div>
          ${yr.programs.length ? yr.programs.sort((a, b) => String(a.start_date || "").localeCompare(String(b.start_date || ""))).map((p) => `<div class="row-sub" style="display:block;border-top:1px solid var(--line);padding:6px 0">${V.statusBadge(p.status)} <b>${esc(p.title)}</b> ${p.start_date ? `<span style="color:var(--muted)">${V.koDay(p.start_date)}</span>` : ""}${p.manager ? `<span style="color:var(--muted)"> · 담당 ${esc(p.manager)}</span>` : ""}</div>`).join("") : `<p class="form-hint">등록된 프로그램이 없습니다.</p>`}
        </section>`).join("") : V.empty("연간 활동 기록이 없습니다", "프로그램과 일정을 등록하면 연도별로 정리됩니다.");
    }
  };

  /* =====================================================================
     ⑧ 알림 및 의견
     ===================================================================== */
  Views.board = async (root) => {
    const tab = App.state.tabs.board || "notices";
    const [notices, suggestions, agendas, surveys, options, votes] = await Promise.all([
      store.list("sc_notices", { order: "created_at" }),
      store.list("sc_suggestions", { order: "created_at" }),
      store.list("sc_agendas", { order: "created_at" }),
      store.list("sc_surveys", { order: "created_at" }),
      store.list("sc_survey_options", { order: "sort_order", asc: true }),
      store.list("sc_survey_votes", { order: "created_at" })
    ]);
    App._cache.board = { notices, suggestions, agendas, surveys, options, votes };
    const tabsHtml = [["notices", "공지사항 · 일정 변경 알림"], ["suggestions", "건의사항"], ["proposals", "안건 제안"], ["surveys", "설문조사 · 투표"]]
      .map(([id, l]) => `<button type="button" class="tab${tab === id ? " active" : ""}" data-btab="${id}">${l}</button>`).join("");

    root.innerHTML = `
      <div class="page-head"><div><h1 class="page-title">알림 및 의견</h1><p class="page-desc">공지사항 알림 · 일정 변경 알림 · 건의사항 등록 · 안건 제안 · 설문조사 및 투표</p></div>
        <div class="page-actions">${store.can("notices") && tab === "notices" ? `<button type="button" class="btn primary" id="newBoardNotice"><svg class="ic"><use href="#i-plus"/></svg>공지 작성</button>` : ""}
        ${tab === "suggestions" ? `<button type="button" class="btn primary" id="newSuggestion"><svg class="ic"><use href="#i-plus"/></svg>건의하기</button>` : ""}
        ${tab === "proposals" ? `<button type="button" class="btn primary" id="newProposal"><svg class="ic"><use href="#i-inbox"/></svg>안건 제안</button>` : ""}
        ${store.can("surveys") && tab === "surveys" ? `<button type="button" class="btn primary" id="newSurvey"><svg class="ic"><use href="#i-plus"/></svg>설문·투표 만들기</button>` : ""}</div></div>
      <div class="tabs" role="tablist">${tabsHtml}</div>
      <div id="btabBody"></div>`;

    root.querySelectorAll("[data-btab]").forEach((b) => b.addEventListener("click", () => App.setTab("board", b.dataset.btab)));
    const body = $("#btabBody");

    if (tab === "notices") {
      const st = App.state.noticeFilter || (App.state.noticeFilter = "전체");
      const list = notices.filter((n) => st === "전체" ? true : st === "공지" ? (n.category === "공지" || n.category === "임원단") : n.category === st).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      const rows = list.map((n) => `<div class="row-item js-filter" data-filter-text="${V.filterText(n.title, n.body, n.author_name, n.category)}">
          <div class="row-ico"><svg class="ic"><use href="#i-megaphone"/></svg></div>
          <div class="row-main"><div class="row-title">${n.is_pinned ? V.badge("중요", "red") : ""} ${esc(n.title)} ${V.badge(n.category === "일정변경" ? "일정 변경 알림" : n.category === "임원단" ? "임원단 공지" : "공지사항", n.category === "일정변경" ? "amber" : "green")}</div>
            <div class="row-sub"><span>${esc(n.author_name || "")}</span><span>${V.koDT(n.created_at)}</span></div>
            ${n.body ? `<div class="row-text">${esc(n.body.slice(0, 220))}${n.body.length > 220 ? "…" : ""}</div>` : ""}</div>
          <div class="row-actions"><button type="button" class="btn sm" data-bn-view="${n.id}"><svg class="ic"><use href="#i-eye"/></svg>보기</button>
          ${store.can("notices") ? `<button type="button" class="btn sm" data-bn-edit="${n.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-bn-del="${n.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}</div>
        </div>`).join("");
      body.innerHTML = `<div class="toolbar">
          <div style="display:flex;gap:6px;flex-wrap:wrap">${["전체", "공지", "일정변경"].map((s) => `<button type="button" class="btn sm${st === s ? " primary" : ""}" data-nf="${s}">${s === "공지" ? "공지사항" : s === "일정변경" ? "일정 변경 알림" : "전체"}</button>`).join("")}</div>
          <div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="공지 검색" data-filter-input data-filter-target=".js-filter"></div>
        </div>
        <div class="list" data-filter-scope>${rows || V.empty("등록된 공지사항이 없습니다", "자치회 소식을 공지로 알려 보세요.")}</div>`;
      V.wireFilter(body);
      body.querySelectorAll("[data-nf]").forEach((b) => b.addEventListener("click", () => { App.state.noticeFilter = b.dataset.nf; reload(); }));
      body.querySelectorAll("[data-bn-view]").forEach((b) => b.addEventListener("click", () => openNoticeModal(notices.find((x) => x.id === b.dataset.bnView))));
      body.querySelectorAll("[data-bn-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 공지를 삭제할까요?"))) return;
        try { await store.remove("sc_notices", b.dataset.bnDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));

      const form = (n) => U.modal({
        title: n ? "공지 수정" : "공지 작성", wide: true,
        body: `${V.field("종류", `<select class="input" id="bnCat">${V.opt([{ v: "공지", l: "공지사항" }, { v: "일정변경", l: "일정 변경 알림" }, { v: "임원단", l: "임원단 공지" }], n ? n.category : "공지")}</select>`)}
          ${V.field("제목", `<input class="input" id="bnTitle" value="${U.attr(n ? n.title : "")}" placeholder="공지 제목">`)}
          ${V.field("내용", `<textarea class="input" id="bnBody" rows="8" placeholder="공지 내용을 작성하세요.">${esc(n ? n.body || "" : "")}</textarea>`)}
          <div class="check-row"><input type="checkbox" id="bnPin"${n && n.is_pinned ? " checked" : ""}><label for="bnPin">중요 공지로 상단 고정</label></div>`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#bnTitle").value.trim();
            if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
            const row = { title, body: $("#bnBody").value.trim(), category: $("#bnCat").value, is_pinned: $("#bnPin").checked };
            try { if (n) await store.update("sc_notices", n.id, row); else await store.insert("sc_notices", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); }
            catch (e) { U.toast(e.message, "error"); return false; }
          } }
        ]
      });
      const nn = $("#newBoardNotice"); if (nn) nn.addEventListener("click", () => form(null));
      body.querySelectorAll("[data-bn-edit]").forEach((b) => b.addEventListener("click", () => form(notices.find((x) => x.id === b.dataset.bnEdit))));
    }

    if (tab === "suggestions") {
      const can = store.can("suggestionsManage");
      const list = suggestions.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      const rows = list.map((s) => {
        const mine = store.session && s.author_id === store.session.user.id;
        const who = s.is_anonymous ? "익명" : (s.author_name || "구성원");
        return `<div class="row-item">
          <div class="row-main"><div class="row-title">${esc(s.title)} ${V.statusBadge(s.status)}</div>
            <div class="row-sub"><span>${esc(who)}</span><span>${V.koDT(s.created_at)}</span></div>
            <div class="row-text">${esc(s.body)}</div>
            ${s.answer ? `<div class="appr-body" style="margin-top:8px;background:var(--green-50)"><b>답변</b> <span style="font-size:11.5px;color:var(--muted)">${esc(s.answered_by || "")} ${s.answered_at ? V.koDT(s.answered_at) : ""}</span><br>${esc(s.answer)}</div>` : ""}
          </div>
          <div class="row-actions">${can ? `<button type="button" class="btn sm" data-sg-edit="${s.id}"><svg class="ic"><use href="#i-send"/></svg>답변·상태</button>` : ""}
            ${can || mine ? `<button type="button" class="btn sm danger" data-sg-del="${s.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}</div>
        </div>`;
      }).join("");
      body.innerHTML = `<div class="list">${rows || V.empty("등록된 건의사항이 없습니다", "자치회에 하고 싶은 건의를 남겨 보세요.")}</div>`;
      body.querySelectorAll("[data-sg-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 건의사항을 삭제할까요?"))) return;
        try { await store.remove("sc_suggestions", b.dataset.sgDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
      body.querySelectorAll("[data-sg-edit]").forEach((b) => b.addEventListener("click", () => {
        const s = suggestions.find((x) => x.id === b.dataset.sgEdit);
        U.modal({
          title: "건의사항 답변 · 상태", wide: true,
          body: `<div class="appr-body">${esc(s.body)}</div>
            ${V.field("상태", `<select class="input" id="sgStatus">${V.opt(["접수", "검토중", "처리완료", "반려"], s.status)}</select>`)}
            ${V.field("답변 내용", `<textarea class="input" id="sgAnswer" rows="5" placeholder="건의에 대한 답변">${esc(s.answer || "")}</textarea>`)}`,
          buttons: [{ label: "취소" }, { label: "저장", primary: true, onClick: async () => {
            const row = { status: $("#sgStatus").value, answer: $("#sgAnswer").value.trim(), answered_by: store.displayName(), answered_at: new Date().toISOString() };
            try { await store.update("sc_suggestions", s.id, row); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); return false; }
          } }]
        });
      }));
      const ns = $("#newSuggestion");
      if (ns) ns.addEventListener("click", () => U.modal({
        title: "건의사항 등록", wide: true,
        body: `${V.field("제목", `<input class="input" id="sgTitle" placeholder="건의 제목">`)}
          ${V.field("내용", `<textarea class="input" id="sgBody" rows="6" placeholder="건의 내용을 적어 주세요."></textarea>`)}
          <div class="check-row"><input type="checkbox" id="sgAnon"><label for="sgAnon">익명으로 등록</label></div>`,
        buttons: [{ label: "취소" }, { label: "등록", primary: true, onClick: async () => {
          const title = $("#sgTitle").value.trim(); const bodyv = $("#sgBody").value.trim();
          if (!title || !bodyv) { U.toast("제목과 내용을 입력해 주세요.", "error"); return false; }
          try { await store.insert("sc_suggestions", { title, body: bodyv, is_anonymous: $("#sgAnon").checked, author_name: store.displayName() }); U.toast("건의를 등록했습니다.", "ok"); reload(); }
          catch (e) { U.toast(e.message, "error"); return false; }
        } }]
      }));
    }

    if (tab === "proposals") {
      const can = store.can("agendaManage");
      const props = agendas.filter((a) => a.result === "제안").slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      const rows = props.map((a) => {
        const mine = store.session && a.created_by === store.session.user.id;
        return `<div class="row-item">
          <div class="row-ico"><svg class="ic"><use href="#i-inbox"/></svg></div>
          <div class="row-main"><div class="row-title">${esc(a.title)} ${V.badge(a.meeting_id ? "회의 연결됨" : "제안", a.meeting_id ? "green" : "gray")}</div>
            <div class="row-sub"><span>제안 ${esc(a.proposer || a.author_name || "-")}</span><span>${V.koDT(a.created_at)}</span></div>
            ${a.description ? `<div class="row-text">${esc(a.description)}</div>` : ""}</div>
          <div class="row-actions">${can ? `<button type="button" class="btn sm primary" data-pr-adopt="${a.id}"><svg class="ic"><use href="#i-check"/></svg>심의 안건으로</button>` : ""}
            ${can || mine ? `<button type="button" class="btn sm" data-pr-edit="${a.id}"><svg class="ic"><use href="#i-pencil"/></svg>편집</button><button type="button" class="btn sm danger" data-pr-del="${a.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}</div>
        </div>`;
      }).join("");
      body.innerHTML = `<div class="list">${rows || V.empty("제안된 안건이 없습니다", "자치회에 안건을 제안해 보세요.")}</div>`;
      body.querySelectorAll("[data-pr-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 제안을 삭제할까요?"))) return;
        try { await store.remove("sc_agendas", b.dataset.prDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
      body.querySelectorAll("[data-pr-edit]").forEach((b) => b.addEventListener("click", () => App.openAgendaForm(agendas.find((x) => x.id === b.dataset.prEdit))));
      body.querySelectorAll("[data-pr-adopt]").forEach((b) => b.addEventListener("click", async () => {
        const a = agendas.find((x) => x.id === b.dataset.prAdopt);
        try { await store.update("sc_agendas", a.id, { result: "심의중" }); U.toast("심의 안건으로 전환했습니다. 자치회 운영 › 안건 관리에서 처리할 수 있습니다.", "ok"); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
      const np = $("#newProposal"); if (np) np.addEventListener("click", () => App.openAgendaForm(null));
    }

    if (tab === "surveys") {
      const can = store.can("surveys");
      const myId = me();
      const list = surveys.slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      const cards = list.map((s) => {
        const opts = options.filter((o) => o.survey_id === s.id);
        const vs = votes.filter((v) => v.survey_id === s.id);
        const mine = vs.find((v) => v.voter_id === myId);
        const total = vs.length;
        const closed = s.status === "마감";
        const expired = s.closes_at && String(s.closes_at) < V.todayStr();
        const showResults = closed || !!mine || can;
        const canVote = !closed && !expired && !mine;
        let inner;
        if (canVote) {
          inner = `<div id="svOpts_${s.id}">${opts.map((o) => `<label class="survey-opt"><input type="radio" name="sv_${s.id}" value="${o.id}"><span>${esc(o.label)}</span></label>`).join("")}</div>
            <div style="margin-top:8px"><button type="button" class="btn primary sm" data-sv-vote="${s.id}"><svg class="ic"><use href="#i-check"/></svg>${s.kind === "투표" ? "투표하기" : "참여하기"}</button></div>`;
        } else if (showResults) {
          inner = opts.map((o) => {
            const n = vs.filter((v) => v.option_id === o.id).length;
            const pct = total ? Math.round((n / total) * 100) : 0;
            return `<div class="bar-row"><span class="bar-label">${esc(o.label)}${mine && mine.option_id === o.id ? " ✓" : ""}</span><span class="bar-track"><span class="bar-fill" style="width:${pct}%"></span></span><span class="bar-num">${n}표 (${pct}%)</span></div>`;
          }).join("") + `<p class="form-hint">${mine ? "투표 완료 — 내 선택: " + esc((opts.find((o) => o.id === mine.option_id) || {}).label || "") : (closed ? "마감된 설문입니다." : "결과")} · 참여 ${total}명</p>`;
        } else inner = `<p class="form-hint">마감된 설문입니다.</p>`;
        return `<div class="card">
          <div class="card-head"><div><div class="row-title">${esc(s.title)} ${V.badge(s.kind, s.kind === "투표" ? "blue" : "green")} ${V.statusBadge(closed ? "마감" : "진행")}</div>
            <div class="row-sub" style="margin-top:3px">${s.closes_at ? `<span>마감일 ${V.koDay(s.closes_at)}</span>` : ""}<span>${esc(s.author_name || "")}</span><span>${V.koDT(s.created_at)}</span></div></div>
            ${can ? `<div style="display:flex;gap:6px"><button type="button" class="btn sm" data-sv-toggle="${s.id}">${closed ? "다시 열기" : "마감"}</button><button type="button" class="btn sm danger" data-sv-del="${s.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button></div>` : ""}</div>
          ${s.description ? `<div class="row-text" style="margin-bottom:8px">${esc(s.description)}</div>` : ""}
          ${inner}
        </div>`;
      }).join("");
      body.innerHTML = cards || V.empty("진행 중인 설문·투표가 없습니다", can ? "오른쪽 위 버튼으로 설문이나 투표를 만들어 보세요." : "임원·관리자가 설문을 만들면 이곳에서 참여할 수 있습니다.");

      body.querySelectorAll("[data-sv-vote]").forEach((b) => b.addEventListener("click", async () => {
        const sid = b.dataset.svVote;
        const sel = body.querySelector(`input[name="sv_${sid}"]:checked`);
        if (!sel) { U.toast("항목을 선택해 주세요.", "error"); return; }
        try { await store.insert("sc_survey_votes", { survey_id: sid, option_id: sel.value, voter_name: store.displayName() }); U.toast("참여했습니다.", "ok"); reload(); }
        catch (e) { U.toast(e.message.includes("duplicate") ? "이미 참여했습니다." : e.message, "error"); }
      }));
      body.querySelectorAll("[data-sv-toggle]").forEach((b) => b.addEventListener("click", async () => {
        const s = surveys.find((x) => x.id === b.dataset.svToggle);
        try { await store.update("sc_surveys", s.id, { status: s.status === "마감" ? "진행중" : "마감" }); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
      body.querySelectorAll("[data-sv-del]").forEach((b) => b.addEventListener("click", async () => {
        if (!(await U.confirm("이 설문을 삭제할까요? 응답도 함께 삭제됩니다."))) return;
        try { await store.remove("sc_surveys", b.dataset.svDel); reload(); } catch (e) { U.toast(e.message, "error"); }
      }));
      const ns = $("#newSurvey");
      if (ns) ns.addEventListener("click", () => U.modal({
        title: "설문 · 투표 만들기", wide: true,
        body: `${V.field("제목", `<input class="input" id="svTitle" placeholder="예: 봄 나들이 장소 투표">`)}
          ${V.field("설명 (선택)", `<input class="input" id="svDesc" placeholder="설명">`)}
          <div class="form-row">${V.field("종류", `<select class="input" id="svKind">${V.opt(["설문", "투표"], "설문")}</select>`)}${V.field("마감일 (선택)", `<input class="input" type="date" id="svCloses">`)}</div>
          ${V.field("선택 항목 (한 줄에 하나씩, 2개 이상)", `<textarea class="input" id="svOpts" rows="5" placeholder="예:\n동물원\n박물관\n체육관"></textarea>`)}`,
        buttons: [{ label: "취소" }, { label: "만들기", primary: true, onClick: async () => {
          const title = $("#svTitle").value.trim();
          const opts = $("#svOpts").value.split("\n").map((s) => s.trim()).filter(Boolean);
          if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
          if (opts.length < 2) { U.toast("선택 항목을 2개 이상 입력해 주세요.", "error"); return false; }
          try {
            const s = await store.insert("sc_surveys", { title, description: $("#svDesc").value.trim(), kind: $("#svKind").value, closes_at: $("#svCloses").value || null, author_name: store.displayName() });
            for (let i = 0; i < opts.length; i++) await store.insert("sc_survey_options", { survey_id: s.id, label: opts[i], sort_order: i });
            U.toast("만들었습니다.", "ok"); reload();
          } catch (e) { U.toast(e.message, "error"); return false; }
        } }]
      }));
    }
  };
})();
