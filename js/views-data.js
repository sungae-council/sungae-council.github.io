/* =============================================================
   화면 ⑧ 자료실 · ⑨ 프로그램 관리 · ⑩ 회계 관리
        ⑪ 후원사업 관리 · ⑫ 선거 관리 · ⑬ 회원 및 권한 관리
   ============================================================= */
(function () {
  const U = window.U;
  const V = window.V;
  const $ = U.$;
  const esc = U.esc;

  const reload = () => App.render();
  const toastErr = (e) => U.toast((e && e.message) || String(e), "error");
  const fail = (p) => p.catch(() => []);
  const noAccess = (root, menuLabel) => {
    root.innerHTML = `<div class="card no-access"><span class="na-ico"><svg class="ic"><use href="#i-lock"/></svg></span>
      <h2>접근 권한이 없습니다</h2><p>‘${esc(menuLabel || "")}’ 메뉴를 볼 수 있는 권한이 없습니다.<br>필요하면 담당 선생님께 권한을 요청하세요.</p></div>`;
  };
  window.V.noAccess = noAccess;

  /* =====================================================================
     ⑧ 자료실 (9개 고정 분류 · 업로드 · 미리보기 · 다운로드 · 검색)
     ===================================================================== */
  Views.docs = async (root) => {
    if (!store.can("docs")) return noAccess(root, "자료실");
    const cur = Number(App.state.tabs.docs) || 0;
    const allCats = window.SC_CATEGORIES;
    const cats = allCats.filter((c) => store.canViewCat(c.id));
    const canC = store.canCreate("docs"), canU = store.canUpdate("docs"), canD = store.canDelete("docs");
    const docs = await store.list("sc_docs", { order: "created_at" });

    const counts = {};
    docs.forEach((d) => { counts[d.category] = (counts[d.category] || 0) + 1; });
    const showAll = cats.length === allCats.length;
    const cat = cur === 0 ? 0 : (cats.some((c) => c.id === cur) ? cur : 0);
    const list = docs.filter((d) => cat === 0 || d.category === cat).slice().sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    const catName = (id) => (allCats.find((c) => c.id === id) || {}).name || "";

    const catBtns = (showAll ? `<button type="button" class="cat-item${cat === 0 ? " active" : ""}" data-cat="0"><span class="cat-num">전체</span><span class="cat-name">전체 문서</span><span class="cat-count">${docs.length}</span></button>` : "") +
      cats.map((c) => `<button type="button" class="cat-item${cat === c.id ? " active" : ""}" data-cat="${c.id}"><span class="cat-num">${c.id}</span><span class="cat-name">${esc(c.name)}</span><span class="cat-count">${counts[c.id] || 0}</span></button>`).join("");

    const rows = list.map((d) => {
      const icon = V.fileIcon(d.ext || V.extOf(d.file_name));
      const c = allCats.find((x) => x.id === d.category);
      const editable = canU && store.canViewCat(d.category);
      const deletable = canD && store.canViewCat(d.category);
      return `<tr class="js-filter clickable" data-doc-open="${d.id}" data-filter-text="${V.filterText(d.title, d.file_name, d.uploader_name, c ? c.name : "", d.description)}">
        <td><div class="doc-cell"><span class="row-ico" style="width:30px;height:30px"><svg class="ic"><use href="#${icon}"/></svg></span><div style="min-width:0"><div class="t">${esc(d.title)}</div>${d.description ? `<div class="dim small">${esc(d.description)}</div>` : ""}<div class="dim small">${esc(d.file_name)}</div></div></div></td>
        <td class="dim nowrap">${c ? esc(c.short) : ""}</td>
        <td class="num dim nowrap">${U.bytes(d.file_size)}</td>
        <td class="dim nowrap">${esc(d.uploader_name || "")}<br>${V.koDay(d.created_at)}</td>
        <td class="nowrap" style="text-align:right">
          <button type="button" class="btn sm" data-doc-open="${d.id}"><svg class="ic"><use href="#i-eye"/></svg>미리보기</button>
          <button type="button" class="btn sm" data-doc-dl="${d.id}" aria-label="다운로드"><svg class="ic"><use href="#i-download"/></svg></button>
          ${editable ? `<button type="button" class="btn sm" data-doc-edit="${d.id}" aria-label="수정"><svg class="ic"><use href="#i-pencil"/></svg></button>` : ""}
          ${deletable ? `<button type="button" class="btn sm danger" data-doc-del="${d.id}" aria-label="삭제"><svg class="ic"><use href="#i-trash"/></svg></button>` : ""}
        </td></tr>`;
    }).join("");

    const cards = list.map((d) => {
      const icon = V.fileIcon(d.ext || V.extOf(d.file_name));
      const c = allCats.find((x) => x.id === d.category);
      const deletable = canD && store.canViewCat(d.category);
      return `<div class="row-item js-filter clickable" data-doc-open="${d.id}" data-filter-text="${V.filterText(d.title, d.file_name, d.uploader_name, c ? c.name : "", d.description)}">
        <span class="row-ico"><svg class="ic"><use href="#${icon}"/></svg></span>
        <div class="row-main"><div class="row-title">${esc(d.title)}</div>
          <div class="row-sub"><span>${c ? esc(c.short) : ""}</span><span>${U.bytes(d.file_size)}</span><span>${esc(d.uploader_name || "")}</span><span>${V.koDay(d.created_at)}</span></div>
          <div class="row-actions" style="margin-top:8px;justify-content:flex-start">
            <button type="button" class="btn sm" data-doc-open="${d.id}"><svg class="ic"><use href="#i-eye"/></svg>미리보기</button>
            <button type="button" class="btn sm" data-doc-dl="${d.id}"><svg class="ic"><use href="#i-download"/></svg>다운로드</button>
            ${deletable ? `<button type="button" class="btn sm danger" data-doc-del="${d.id}"><svg class="ic"><use href="#i-trash"/></svg>삭제</button>` : ""}
          </div></div></div>`;
    }).join("");

    const uploadCats = cats.filter((c) => store.canUploadCat(c.id));

    root.innerHTML = `
      ${V.pageHead("자료실", "성애원 아동자치회 9개 고정 분류 · 파일 업로드 · 다운로드 · 미리보기 · 검색", canC && uploadCats.length ? `<button type="button" class="btn primary" id="docUploadBtn"><svg class="ic"><use href="#i-upload"/></svg>파일 업로드</button>` : "")}
      <div class="docs-layout">
        <aside class="cat-panel" aria-label="자료실 분류">${catBtns}</aside>
        <div class="docs-body" id="docsBody">
          <div class="toolbar">
            ${V.searchBox("제목 · 파일명 · 올린 사람 검색")}
            <div class="spacer"></div>
            <span class="form-hint" style="margin:0">${cat === 0 ? "전체 문서" : esc(catName(cat))} · ${list.length}건</span>
          </div>
          ${canC && uploadCats.length && cat !== 0 ? `<div class="drop-hint" id="dropHint">이곳에 파일을 끌어다 놓으면 ‘${esc(catName(cat))}’ 분류로 바로 올릴 수 있습니다</div>` : ""}
          <div class="table-wrap pc-only"><table class="tbl"><thead><tr><th>문서</th><th>분류</th><th class="num">용량</th><th>올린 사람 · 날짜</th><th></th></tr></thead>
            <tbody data-filter-scope>${rows || `<tr><td colspan="5" class="empty-cell">${cat === 0 ? "등록된 문서가 없습니다. 파일을 올려 보세요." : "이 분류에 등록된 문서가 없습니다."}</td></tr>`}</tbody></table></div>
          <div class="list mobile-only" data-filter-scope>${cards || V.empty("등록된 문서가 없습니다", "이 분류에 등록된 문서가 없습니다.")}</div>
        </div>
      </div>`;

    root.querySelectorAll("[data-cat]").forEach((b) => b.addEventListener("click", () => App.setTab("docs", Number(b.dataset.cat))));

    const view = (d) => {
      const c = allCats.find((x) => x.id === d.category);
      Preview.open({
        name: d.file_name || d.title, ext: d.ext || V.extOf(d.file_name), path: d.file_path, size: d.file_size, mime: d.mime,
        subtitle: [c ? c.short : "", U.bytes(d.file_size), d.uploader_name, V.koDay(d.created_at)].filter(Boolean).join(" · ")
      });
    };
    const dl = async (d) => { try { await Preview.download({ name: d.file_name, path: d.file_path }); } catch (e) { toastErr(e); } };

    const openDocEdit = (d) => {
      U.modal({
        title: "문서 정보 수정",
        body: `${V.field("제목", `<input class="input" id="deTitle" value="${U.attr(d.title)}" maxlength="120">`)}
          ${V.field("설명", `<input class="input" id="deDesc" value="${U.attr(d.description || "")}">`)}
          <p class="form-hint">분류: ${esc(catName(d.category))} · 파일: ${esc(d.file_name)} (파일을 바꾸려면 삭제 후 다시 올려 주세요.)</p>`,
        buttons: [
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#deTitle").value.trim();
            if (!title) { U.toast("제목을 입력해 주세요.", "error"); return false; }
            try { await store.update("sc_docs", d.id, { title, description: $("#deDesc").value.trim() }); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openDocUpload = (prefill) => {
      let files = (prefill || []).slice();
      const defCat = cat >= 1 && store.canUploadCat(cat) ? cat : uploadCats[0].id;
      U.modal({
        title: "파일 업로드", wide: true,
        body: `${V.field("분류 (고정 9개)", `<select class="input" id="upCat">${uploadCats.map((c) => `<option value="${c.id}"${c.id === defCat ? " selected" : ""}>${c.id}. ${esc(c.name)}</option>`).join("")}</select>`)}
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
              if (!store.canUploadCat(category)) throw new Error("이 분류에 올릴 권한이 없습니다.");
              for (const f of files) {
                const up = await store.uploadFile(`docs/${category}`, f);
                await store.insert("sc_docs", { category, title: f.name.replace(/\.[^.]+$/, "") || f.name, description: desc, file_name: f.name, file_path: up.path, file_size: up.size, mime: up.mime, ext: up.ext, uploader_name: store.displayName() });
              }
              U.toast(`${files.length}개 파일을 올렸습니다.`, "ok");
              App.state.tabs.docs = category;
              reload();
            } catch (e) { toastErr(e); if (btn) { btn.disabled = false; btn.textContent = "올리기"; } return false; }
          } }
        ],
        onMount: (body) => {
          const zone = body.querySelector("#upZone"), input = body.querySelector("#upInput"), listEl = body.querySelector("#upList");
          const draw = () => {
            listEl.innerHTML = files.map((f, i) => `<div class="upload-file"><svg class="ic"><use href="#i-clip"/></svg><span class="n">${esc(f.name)}</span><span class="dim small">${U.bytes(f.size)}</span><button type="button" class="btn sm danger" data-rm="${i}">✕</button></div>`).join("");
            listEl.querySelectorAll("[data-rm]").forEach((b) => { b.onclick = () => { files.splice(Number(b.dataset.rm), 1); draw(); }; });
          };
          const add = (fs) => { files = files.concat(fs); draw(); };
          zone.onclick = () => input.click();
          input.onchange = () => { add(Array.from(input.files || [])); input.value = ""; };
          ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("over"); }));
          ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("over"); }));
          zone.addEventListener("drop", (e) => add(Array.from((e.dataTransfer && e.dataTransfer.files) || [])));
          draw();
        }
      });
    };

    root.querySelectorAll("[data-doc-open]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const d = docs.find((x) => x.id === b.dataset.docOpen); if (d) view(d); }));
    root.querySelectorAll("[data-doc-dl]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const d = docs.find((x) => x.id === b.dataset.docDl); if (d) dl(d); }));
    root.querySelectorAll("[data-doc-edit]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const d = docs.find((x) => x.id === b.dataset.docEdit); if (d) openDocEdit(d); }));
    root.querySelectorAll("[data-doc-del]").forEach((b) => b.addEventListener("click", async (e) => {
      e.stopPropagation();
      const d = docs.find((x) => x.id === b.dataset.docDel);
      if (!d) return;
      if (!(await U.confirm(`‘${d.file_name}’ 파일을 삭제할까요?`))) return;
      try { await store.remove("sc_docs", d.id); await store.removeFile(d.file_path); U.toast("삭제했습니다.", "ok"); reload(); } catch (e2) { toastErr(e2); }
    }));

    const ub = $("#docUploadBtn"); if (ub) ub.addEventListener("click", () => openDocUpload([]));
    const hint = $("#dropHint");
    if (hint) {
      ["dragenter", "dragover"].forEach((ev) => hint.addEventListener(ev, (e) => { e.preventDefault(); hint.classList.add("over"); }));
      ["dragleave", "drop"].forEach((ev) => hint.addEventListener(ev, (e) => { e.preventDefault(); hint.classList.remove("over"); }));
      hint.addEventListener("drop", (e) => { const fs = Array.from((e.dataTransfer && e.dataTransfer.files) || []); if (fs.length) openDocUpload(fs); });
      hint.addEventListener("click", () => openDocUpload([]));
    }
    V.wireFilter(root);
  };

  /* =====================================================================
     ⑨ 프로그램 관리
     ===================================================================== */
  Views.programs = async (root) => {
    if (!store.can("programs")) return noAccess(root, "프로그램 관리");
    const tab = App.state.tabs.programs || "all";
    const canC = store.canCreate("programs"), canU = store.canUpdate("programs"), canD = store.canDelete("programs");
    const [list, atts] = await Promise.all([
      store.list("sc_programs", { order: "start_date", asc: false }),
      fail(store.listAttachAll("programs"))
    ]);
    const attByRef = {};
    atts.forEach((a) => { if (a.ref_id) { (attByRef[a.ref_id] = attByRef[a.ref_id] || []).push(a); } });

    const tabs = [["all", "전체 기록"], ["계획", "계획"], ["진행", "진행"], ["완료", "완료 · 과거 기록"]];
    const filtered = list.filter((p) => tab === "all" ? true : p.status === tab);
    const period = (p) => p.start_date ? (p.end_date && p.end_date !== p.start_date ? `${V.koDay(p.start_date)} ~ ${V.koDay(p.end_date)}` : V.koDay(p.start_date)) : "날짜 미정";

    const rows = filtered.map((p) => {
      const al = attByRef[p.id] || [];
      return `<tr class="js-filter clickable" data-prog-open="${p.id}" data-filter-text="${V.filterText(p.title, p.purpose, p.content, p.target, p.manager, p.report)}">
        <td><b>${esc(p.title)}</b>${al.length ? `<span class="att-n"><svg class="ic"><use href="#i-clip"/></svg>${al.length}</span>` : ""}</td>
        <td class="dim nowrap">${period(p)}</td>
        <td class="dim">${esc(p.target || "")}</td>
        <td class="dim">${esc(p.manager || "")}</td>
        <td class="nowrap">${V.statusBadge(p.status)}</td>
        <td class="nowrap" style="text-align:right">${canU ? `<button type="button" class="btn sm" data-prog-edit="${p.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</td>
      </tr>`;
    }).join("");

    const cards = filtered.map((p) => `<div class="row-item js-filter clickable" data-prog-open="${p.id}" data-filter-text="${V.filterText(p.title, p.purpose, p.content, p.target, p.manager, p.report)}">
        <span class="row-ico"><svg class="ic"><use href="#i-plan"/></svg></span>
        <div class="row-main"><div class="row-title">${esc(p.title)}${V.statusBadge(p.status)}</div>
          <div class="row-sub"><span>${period(p)}</span>${p.target ? `<span>대상 ${esc(p.target)}</span>` : ""}${p.manager ? `<span>담당 ${esc(p.manager)}</span>` : ""}</div>
          ${p.purpose ? `<div class="row-text">${esc(p.purpose.slice(0, 90))}${p.purpose.length > 90 ? "…" : ""}</div>` : ""}</div>
      </div>`).join("");

    root.innerHTML = `
      ${V.pageHead("프로그램 관리", "프로그램 계획서 작성 · 진행 날짜 · 목적 및 내용 · 참여 대상 · 활동 사진 · 결과 보고서 · 과거 기록", canC ? `<button type="button" class="btn primary" id="newProgramBtn"><svg class="ic"><use href="#i-plus"/></svg>프로그램 등록</button>` : "")}
      ${V.tabs(tabs, tab, "ptab")}
      <div class="toolbar">${V.searchBox("프로그램명 · 내용 · 담당자 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">${filtered.length}건</span></div>
      <div class="table-wrap pc-only" data-filter-scope><table class="tbl"><thead><tr><th>프로그램명</th><th>진행 날짜</th><th>참여 대상</th><th>담당</th><th>상태</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="6" class="empty-cell">등록된 프로그램이 없습니다.</td></tr>`}</tbody></table></div>
      <div class="list mobile-only" data-filter-scope>${cards || V.empty("등록된 프로그램이 없습니다", "프로그램을 등록해 보세요.")}</div>`;

    root.querySelectorAll("[data-ptab]").forEach((b) => b.addEventListener("click", () => App.setTab("programs", b.dataset.ptab)));

    const openDetail = async (id) => {
      const p = list.find((x) => x.id === id);
      if (!p) return;
      const al = attByRef[p.id] || [];
      const photos = al.filter((a) => a.kind === "photo" || V.isImage(a));
      const files = al.filter((a) => !photos.includes(a));
      const urls = {};
      for (const ph of photos) { try { urls[ph.id] = await store.signedUrl(ph.file_path); } catch (e) { /* 무시 */ } }
      U.modal({
        title: "프로그램 상세", wide: true,
        body: `<div class="detail-head">
            <div class="detail-title">${V.statusBadge(p.status)}${esc(p.title)}</div>
            <div class="row-sub"><span>진행 날짜 ${period(p)}</span>${p.target ? `<span>참여 대상 ${esc(p.target)}</span>` : ""}${p.manager ? `<span>담당 ${esc(p.manager)}</span>` : ""}<span>작성 ${esc(p.author_name || "")}</span></div>
          </div>
          <h4 class="sec-title">목적</h4><div class="detail-body tight">${esc(p.purpose || "미기재")}</div>
          <h4 class="sec-title">내용</h4><div class="detail-body tight">${esc(p.content || "미기재")}</div>
          <h4 class="sec-title">활동 사진</h4>
          ${photos.length ? `<div class="gallery">${photos.map((ph) => `<button type="button" class="gal-item" data-att-view="${ph.id}"><img src="${U.attr(urls[ph.id] || "")}" alt="${U.attr(ph.file_name)}" loading="lazy"><div class="gal-cap">${esc(ph.file_name)}<small>${V.koDay(ph.created_at)}</small></div></button>`).join("")}</div>` : `<p class="form-hint">등록된 활동 사진이 없습니다.</p>`}
          <h4 class="sec-title">결과 보고서</h4><div class="detail-body tight">${esc(p.report || "결과 보고서가 아직 없습니다.")}</div>
          <h4 class="sec-title">관련 파일</h4>${V.attList(al)}`,
        buttons: [
          ...(canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${p.title}’ 프로그램을 삭제할까요?`))) return false; try { for (const a of al) await store.removeAttach(a); await store.remove("sc_programs", p.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          ...(canU ? [{ label: "수정", primary: true, onClick: () => { setTimeout(() => openForm(p), 180); } }] : [{ label: "닫기" }])
        ],
        onMount: (body) => V.wireAttRead(body, al)
      });
    };

    const openForm = async (p) => {
      const existing = p ? (attByRef[p.id] || []) : [];
      let box = null;
      U.modal({
        title: p ? "프로그램 수정" : "프로그램 등록", wide: true,
        body: `${V.field("프로그램명", `<input class="input" id="pgTitle" maxlength="120" placeholder="예: 2027년 봄 자치회 나들이" value="${U.attr(p ? p.title : "")}">`)}
          <div class="form-row-3">
            ${V.field("진행 시작일", `<input class="input" type="date" id="pgStart" value="${U.attr(p && p.start_date ? p.start_date : "")}">`)}
            ${V.field("진행 종료일", `<input class="input" type="date" id="pgEnd" value="${U.attr(p && p.end_date ? p.end_date : "")}">`)}
            ${V.field("상태", `<select class="input" id="pgStatus">${V.opt(["계획", "진행", "완료", "중단"], p ? p.status : "계획")}</select>`)}
          </div>
          <div class="form-row">
            ${V.field("참여 대상", `<input class="input" id="pgTarget" placeholder="예: 자치회 임원 및 희망 아동" value="${U.attr(p ? p.target || "" : "")}">`)}
            ${V.field("담당", `<input class="input" id="pgManager" placeholder="담당자" value="${U.attr(p ? p.manager || "" : "")}">`)}
          </div>
          ${V.field("목적", `<textarea class="input" id="pgPurpose" rows="2" placeholder="프로그램의 목적">${esc(p ? p.purpose || "" : "")}</textarea>`)}
          ${V.field("내용", `<textarea class="input" id="pgContent" rows="4" placeholder="프로그램 내용">${esc(p ? p.content || "" : "")}</textarea>`)}
          ${V.field("결과 보고서", `<textarea class="input" id="pgReport" rows="4" placeholder="진행 결과 · 평가">${esc(p ? p.report || "" : "")}</textarea>`)}
          <div class="sec-head"><h4 class="sec-title">활동 사진 · 관련 파일</h4></div>
          <div data-att-box></div>`,
        buttons: [
          ...(p && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${p.title}’ 프로그램을 삭제할까요?`))) return false; try { for (const a of existing) await store.removeAttach(a); await store.remove("sc_programs", p.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#pgTitle").value.trim();
            if (!title) { U.toast("프로그램명을 입력해 주세요.", "error"); return false; }
            const row = { title, start_date: $("#pgStart").value || null, end_date: $("#pgEnd").value || null, status: $("#pgStatus").value, target: $("#pgTarget").value.trim(), manager: $("#pgManager").value.trim(), purpose: $("#pgPurpose").value.trim(), content: $("#pgContent").value.trim(), report: $("#pgReport").value.trim() };
            const btn = document.querySelector("#modalFoot .btn.primary");
            try {
              if (btn) { btn.disabled = true; btn.textContent = "저장 중…"; }
              const saved = p ? await store.update("sc_programs", p.id, row) : await store.insert("sc_programs", Object.assign(row, { author_name: store.displayName() }));
              await V.savePending(box, "programs", "programs", saved.id, (f) => (V.isImage(f) ? "photo" : "file"));
              U.toast("저장했습니다.", "ok");
              reload();
            } catch (e) { toastErr(e); if (btn) { btn.disabled = false; btn.textContent = "저장"; } return false; }
          } }
        ],
        onMount: (body) => { box = V.attBox(body.querySelector("[data-att-box]"), { existing, canDelete: canU || canD, label: "활동 사진 · 관련 파일을 끌어다 놓거나 눌러서 선택하세요", hint: "이미지는 활동 사진으로, 문서는 관련 파일로 보관됩니다 (파일당 25MB)" }); }
      });
    };

    const nb = $("#newProgramBtn"); if (nb) nb.addEventListener("click", () => openForm(null));
    root.querySelectorAll("[data-prog-open]").forEach((b) => b.addEventListener("click", (e) => { if (e.target.closest("[data-prog-edit]")) return; openDetail(b.dataset.progOpen); }));
    root.querySelectorAll("[data-prog-edit]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openForm(list.find((x) => x.id === b.dataset.progEdit)); }));
    V.wireFilter(root);
  };

  /* =====================================================================
     ⑩ 회계 관리 (비공개 권한 필수)
     ===================================================================== */
  Views.finance = async (root) => {
    if (!store.can("finance")) return noAccess(root, "회계 관리");
    const tab = App.state.tabs.finance || "ledger";
    const canC = store.canCreate("finance"), canU = store.canUpdate("finance"), canD = store.canDelete("finance");
    if (!App._fin) App._fin = { month: "", kind: "전체" };
    const [list, evAtts, bankDocs] = await Promise.all([
      store.list("sc_finance", { order: "entry_date", asc: false }),
      fail(store.listAttachAll("finance", "evidence")),
      fail(store.list("sc_docs", { eq: { category: 6 }, order: "created_at" }))
    ]);
    const evByRef = {};
    evAtts.forEach((a) => { if (a.ref_id) { (evByRef[a.ref_id] = evByRef[a.ref_id] || []).push(a); } });

    const totalIn = list.filter((r) => r.kind === "수입").reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalOut = list.filter((r) => r.kind === "지출").reduce((s, r) => s + Number(r.amount || 0), 0);
    const balance = totalIn - totalOut;

    const tabs = [["ledger", "수입 · 지출 내역"], ["monthly", "월별 집계"], ["bank", "통장 사용 내역"]];

    let body = "";
    if (tab === "ledger") {
      const months = Array.from(new Set(list.map((r) => V.monthKey(r.entry_date)))).sort().reverse();
      const filtered = list.filter((r) => (!App._fin.month || V.monthKey(r.entry_date) === App._fin.month) && (App._fin.kind === "전체" || r.kind === App._fin.kind));
      const rows = filtered.map((r) => `<tr class="clickable" data-fin-edit="${r.id}">
          <td class="nowrap dim">${V.koDay(r.entry_date)}</td>
          <td>${V.statusBadge(r.kind)}</td>
          <td><b>${esc(r.item || "")}</b>${r.note ? `<div class="dim small">${esc(r.note)}</div>` : ""}</td>
          <td class="dim">${esc(r.purpose || "")}</td>
          <td class="dim nowrap">${esc(r.method || "")}</td>
          <td class="num ${r.kind === "수입" ? "text-in" : "text-out"}"><b>${r.kind === "수입" ? "+" : "-"}${V.money(r.amount)}원</b></td>
          <td class="nowrap">${(evByRef[r.id] || []).length ? `<button type="button" class="btn sm" data-fin-ev="${r.id}"><svg class="ic"><use href="#i-eye"/></svg>증빙 ${(evByRef[r.id] || []).length}</button>` : `<span class="dim small">없음</span>`}</td>
          <td class="dim nowrap">${esc(r.author_name || "")}</td>
        </tr>`).join("");
      const cards = filtered.map((r) => `<div class="row-item clickable" data-fin-edit="${r.id}">
          <span class="row-ico"><svg class="ic"><use href="#i-wallet"/></svg></span>
          <div class="row-main"><div class="row-title">${V.statusBadge(r.kind)}${esc(r.item || "")}<span class="${r.kind === "수입" ? "text-in" : "text-out"}" style="margin-left:auto">${r.kind === "수입" ? "+" : "-"}${V.money(r.amount)}원</span></div>
            <div class="row-sub"><span>${V.koDay(r.entry_date)}</span>${r.purpose ? `<span>${esc(r.purpose)}</span>` : ""}<span>${esc(r.method || "")}</span>${(evByRef[r.id] || []).length ? `<span>증빙 ${(evByRef[r.id] || []).length}</span>` : ""}</div></div>
        </div>`).join("");
      body = `
        <div class="toolbar">
          <select class="input" id="finMonth" style="max-width:160px"><option value="">전체 월</option>${months.map((m) => `<option value="${m}"${App._fin.month === m ? " selected" : ""}>${m.replace("-", "년 ")}월</option>`).join("")}</select>
          <select class="input" id="finKind" style="max-width:130px">${V.opt([["전체", "전체"], ["수입", "수입"], ["지출", "지출"]].map(([v, l]) => ({ v, l })), App._fin.kind)}</select>
          <div class="spacer"></div>
          <span class="form-hint" style="margin:0">${filtered.length}건 · 수입 ${V.money(filtered.filter((r) => r.kind === "수입").reduce((s, r) => s + Number(r.amount || 0), 0))}원 · 지출 ${V.money(filtered.filter((r) => r.kind === "지출").reduce((s, r) => s + Number(r.amount || 0), 0))}원</span>
        </div>
        <div class="table-wrap pc-only"><table class="tbl"><thead><tr><th>거래 날짜</th><th>구분</th><th>항목</th><th>사용 목적</th><th>수단</th><th class="num">금액</th><th>증빙 자료</th><th>작성자</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="8" class="empty-cell">등록된 수입·지출 내역이 없습니다.</td></tr>`}</tbody></table></div>
        <div class="list mobile-only">${cards || V.empty("등록된 수입·지출 내역이 없습니다", "수입 또는 지출을 등록해 보세요.")}</div>`;
    } else if (tab === "monthly") {
      const groups = {};
      list.forEach((r) => { const k = V.monthKey(r.entry_date); (groups[k] = groups[k] || { in: 0, out: 0 }); if (r.kind === "수입") groups[k].in += Number(r.amount || 0); else groups[k].out += Number(r.amount || 0); });
      const keysAsc = Object.keys(groups).sort();
      let acc = 0;
      const rowsAsc = keysAsc.map((k) => { acc += groups[k].in - groups[k].out; return { k, in: groups[k].in, out: groups[k].out, bal: groups[k].in - groups[k].out, acc }; });
      const rows = rowsAsc.slice().reverse().map((r) => `<tr><td><b>${r.k.replace("-", "년 ")}월</b></td><td class="num text-in">${V.money(r.in)}원</td><td class="num text-out">${V.money(r.out)}원</td><td class="num"><b>${V.money(r.bal)}원</b></td><td class="num">${V.money(r.acc)}원</td></tr>`).join("");
      body = `<div class="table-wrap"><table class="tbl"><thead><tr><th>월</th><th class="num">수입</th><th class="num">지출</th><th class="num">월 잔액</th><th class="num">누적 잔액</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5" class="empty-cell">집계할 내역이 없습니다.</td></tr>`}</tbody>
        ${rows ? `<tfoot><tr><td><b>합계</b></td><td class="num text-in"><b>${V.money(totalIn)}원</b></td><td class="num text-out"><b>${V.money(totalOut)}원</b></td><td class="num"><b>${V.money(balance)}원</b></td><td></td></tr></tfoot>` : ""}</table></div>
        <p class="form-hint">잔액은 <b>총 수입 − 총 지출</b> 로 자동 계산됩니다. 현재 잔액 <b>${V.money(balance)}원</b>.</p>`;
    } else {
      const bank = list.filter((r) => r.method === "통장");
      const rows = bank.map((r) => `<tr class="clickable" data-fin-edit="${r.id}"><td class="nowrap dim">${V.koDay(r.entry_date)}</td><td>${V.statusBadge(r.kind)}</td><td><b>${esc(r.item || "")}</b></td><td class="dim">${esc(r.purpose || "")}</td><td class="num ${r.kind === "수입" ? "text-in" : "text-out"}"><b>${r.kind === "수입" ? "+" : "-"}${V.money(r.amount)}원</b></td><td class="dim">${esc(r.note || "")}</td></tr>`).join("");
      const docRows = bankDocs.map((d) => `<tr><td><span class="doc-cell"><span class="row-ico" style="width:28px;height:28px"><svg class="ic"><use href="#${V.fileIcon(d.ext)}"/></svg></span><div class="t">${esc(d.title)}<div class="dim small">${esc(d.file_name)}</div></div></span></td><td class="nowrap dim">${V.koDay(d.created_at)}</td><td class="nowrap" style="text-align:right"><button type="button" class="btn sm" data-bankdoc-view="${d.id}"><svg class="ic"><use href="#i-eye"/></svg>미리보기</button><button type="button" class="btn sm" data-bankdoc-dl="${d.id}"><svg class="ic"><use href="#i-download"/></svg></button></td></tr>`).join("");
      body = `
        <div class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-wallet"/></svg>통장 사용 내역 (수단: 통장)</h3>
          <div class="page-actions"><span class="form-hint" style="margin:0">${bank.length}건 · 잔액 ${V.money(bank.reduce((s, r) => s + (r.kind === "수입" ? 1 : -1) * Number(r.amount || 0), 0))}원</span></div></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>거래 날짜</th><th>구분</th><th>항목</th><th>사용 목적</th><th class="num">금액</th><th>비고</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="6" class="empty-cell">통장 사용 내역이 없습니다.</td></tr>`}</tbody></table></div></div>
        <div class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-archive"/></svg>통장정리 파일 (자료실 6번 분류)</h3>${store.canUploadCat(6) ? `<button type="button" class="btn sm" id="goBankDocsBtn"><svg class="ic"><use href="#i-upload"/></svg>파일 올리기</button>` : ""}</div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>문서</th><th>등록일</th><th></th></tr></thead><tbody>${docRows || `<tr><td colspan="3" class="empty-cell">등록된 통장정리 파일이 없습니다.</td></tr>`}</tbody></table></div></div>`;
    }

    root.innerHTML = `
      ${V.pageHead("회계 관리", "수입 · 지출 등록 · 지출 항목 · 사용 목적 · 증빙 자료 · 월별 조회 · 잔액 자동 계산 · 통장 사용 내역", canC ? `<button type="button" class="btn primary" id="newIncomeBtn"><svg class="ic"><use href="#i-plus"/></svg>수입 등록</button><button type="button" class="btn" id="newExpenseBtn"><svg class="ic"><use href="#i-plus"/></svg>지출 등록</button>` : "")}
      <div class="stat-grid stat-3">
        <div class="stat static"><span class="stat-top"><svg class="ic"><use href="#i-coin"/></svg>총 수입</span><span class="stat-num text-in">${V.money(totalIn)}<small>원</small></span></div>
        <div class="stat static"><span class="stat-top"><svg class="ic"><use href="#i-wallet"/></svg>총 지출</span><span class="stat-num text-out">${V.money(totalOut)}<small>원</small></span></div>
        <div class="stat static"><span class="stat-top"><svg class="ic"><use href="#i-check-circle"/></svg>현재 잔액 (자동 계산)</span><span class="stat-num">${V.money(balance)}<small>원</small></span></div>
      </div>
      <div class="private-note"><svg class="ic"><use href="#i-lock"/></svg>회계 자료는 회계·담당 선생님 등 권한이 있는 사용자만 열람할 수 있습니다.</div>
      ${V.tabs(tabs, tab, "ftab")}
      ${body}`;

    root.querySelectorAll("[data-ftab]").forEach((b) => b.addEventListener("click", () => App.setTab("finance", b.dataset.ftab)));

    const openEv = (id) => {
      const r = list.find((x) => x.id === id);
      const ev = evByRef[id] || [];
      U.modal({
        title: "증빙 자료", wide: true,
        body: `<div class="detail-head"><div class="detail-title">${V.statusBadge(r.kind)}${esc(r.item || "")} · ${V.money(r.amount)}원</div><div class="row-sub"><span>${V.koDay(r.entry_date)}</span>${r.purpose ? `<span>${esc(r.purpose)}</span>` : ""}</div></div>${V.attList(ev)}`,
        buttons: [{ label: "닫기" }],
        onMount: (body) => V.wireAttRead(body, ev)
      });
    };

    const openForm = async (r, presetKind) => {
      const existing = r ? (evByRef[r.id] || []) : [];
      let box = null;
      const kind = r ? r.kind : (presetKind || "지출");
      U.modal({
        title: r ? "수입 · 지출 수정" : (kind + " 등록"), wide: true,
        body: `<div class="form-row-3">
            ${V.field("구분", `<select class="input" id="fnKind">${V.opt(["수입", "지출"], kind)}</select>`)}
            ${V.field("거래 날짜", `<input class="input" type="date" id="fnDate" value="${U.attr(r && r.entry_date ? r.entry_date : V.todayStr())}">`)}
            ${V.field("수단", `<select class="input" id="fnMethod">${V.opt(["통장", "현금", "카드", "기타"], r ? r.method : "통장")}</select>`)}
          </div>
          ${V.field("항목 (지출 항목 · 수입 항목)", `<input class="input" id="fnItem" maxlength="100" placeholder="예: 간식비 / 회비 수입 / 후원금" value="${U.attr(r ? r.item : "")}">`)}
          ${V.field("사용 목적", `<input class="input" id="fnPurpose" maxlength="140" placeholder="예: 1분기 자치회 간식 구입" value="${U.attr(r ? r.purpose || "" : "")}">`)}
          ${V.field("금액 (원)", `<input class="input" id="fnAmount" type="number" min="0" step="1" placeholder="0" value="${U.attr(r ? r.amount : "")}">`)}
          ${V.field("비고", `<input class="input" id="fnNote" value="${U.attr(r ? r.note || "" : "")}">`)}
          <h4 class="sec-title">증빙 자료 첨부</h4><div data-att-box></div>`,
        buttons: [
          ...(r && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${r.item}’ 내역을 삭제할까요?`))) return false; try { for (const a of existing) await store.removeAttach(a); await store.remove("sc_finance", r.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const item = $("#fnItem").value.trim();
            const amount = Number($("#fnAmount").value);
            if (!item) { U.toast("항목을 입력해 주세요.", "error"); return false; }
            if (!amount || amount < 0) { U.toast("금액을 입력해 주세요.", "error"); return false; }
            const row = { kind: $("#fnKind").value, entry_date: $("#fnDate").value || V.todayStr(), method: $("#fnMethod").value, item, purpose: $("#fnPurpose").value.trim(), amount, note: $("#fnNote").value.trim() };
            const btn = document.querySelector("#modalFoot .btn.primary");
            try {
              if (btn) { btn.disabled = true; btn.textContent = "저장 중…"; }
              const saved = r ? await store.update("sc_finance", r.id, row) : await store.insert("sc_finance", Object.assign(row, { author_name: store.displayName() }));
              await V.savePending(box, "finance", "finance", saved.id, "evidence");
              U.toast("저장했습니다.", "ok");
              reload();
            } catch (e) { toastErr(e); if (btn) { btn.disabled = false; btn.textContent = "저장"; } return false; }
          } }
        ],
        onMount: (body) => { box = V.attBox(body.querySelector("[data-att-box]"), { existing, canDelete: canU || canD, label: "증빙 자료(영수증 · 거래 내역)를 끌어다 놓거나 눌러서 선택하세요" }); }
      });
    };

    const ni = $("#newIncomeBtn"); if (ni) ni.addEventListener("click", () => openForm(null, "수입"));
    const ne = $("#newExpenseBtn"); if (ne) ne.addEventListener("click", () => openForm(null, "지출"));
    const fm = $("#finMonth"); if (fm) fm.addEventListener("change", () => { App._fin.month = fm.value; App.render(); });
    const fk = $("#finKind"); if (fk) fk.addEventListener("change", () => { App._fin.kind = fk.value; App.render(); });
    root.querySelectorAll("[data-fin-edit]").forEach((el) => el.addEventListener("click", (e) => { if (e.target.closest("[data-fin-ev]")) return; const r = list.find((x) => x.id === el.dataset.finEdit); if (r) openForm(r); }));
    root.querySelectorAll("[data-fin-ev]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openEv(b.dataset.finEv); }));
    root.querySelectorAll("[data-bankdoc-view]").forEach((b) => b.addEventListener("click", () => { const d = bankDocs.find((x) => x.id === b.dataset.bankdocView); if (d) Preview.open({ name: d.file_name, ext: d.ext || V.extOf(d.file_name), path: d.file_path, size: d.file_size, mime: d.mime, subtitle: "자료실 6번 · " + V.koDay(d.created_at) }); }));
    root.querySelectorAll("[data-bankdoc-dl]").forEach((b) => b.addEventListener("click", () => { const d = bankDocs.find((x) => x.id === b.dataset.bankdocDl); if (d) V.downloadAtt({ file_name: d.file_name, file_path: d.file_path }); }));
    const gb = $("#goBankDocsBtn"); if (gb) gb.addEventListener("click", () => App.setTab("docs", 6));
  };

  /* =====================================================================
     ⑪ 후원사업 관리 — 컴패션 해외 아동 후원사업 · 에토 (개인별 비공개)
     ===================================================================== */
  Views.sponsorship = async (root) => {
    if (!store.can("sponsorship")) return noAccess(root, "후원사업 관리");
    const tab = App.state.tabs.sponsorship || "sponsors";
    const canC = store.canCreate("sponsorship"), canU = store.canUpdate("sponsorship"), canD = store.canDelete("sponsorship");
    if (!App._sp) App._sp = { year: new Date().getFullYear() };
    const [sponsors, payments, letters, atts, docs8] = await Promise.all([
      store.list("sc_sponsors", { order: "created_at", asc: true }),
      store.list("sc_sponsor_payments", { order: "year", asc: true }),
      store.list("sc_sponsor_letters", { order: "letter_date", asc: false }),
      fail(store.listAttachAll("sponsorship")),
      fail(store.list("sc_docs", { eq: { category: 8 }, order: "created_at" }))
    ]);
    const payByKey = {};
    payments.forEach((p) => { payByKey[`${p.sponsor_id}|${p.year}|${p.month}`] = p; });
    const spName = (id) => (sponsors.find((s) => s.id === id) || {}).name || "-";
    const totalAll = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
    const curYear = new Date().getFullYear(), curMonth = new Date().getMonth() + 1;
    const thisMonth = payments.filter((p) => p.year === curYear && p.month === curMonth).reduce((s, p) => s + Number(p.amount || 0), 0);
    const y = App._sp.year;

    const tabs = [["sponsors", "후원 참여자"], ["payments", "월별 납부 현황"], ["letters", "생일 · 크리스마스 편지"], ["files", "관련 자료"]];
    let body = "";

    if (tab === "sponsors") {
      const rows = sponsors.map((s) => `<tr class="js-filter clickable" data-sp-edit="${s.id}" data-filter-text="${V.filterText(s.name, s.child_name, s.birthday, s.memo)}">
          <td><b>${esc(s.name)}</b></td><td class="dim">${esc(s.child_name || "")}</td>
          <td class="num">${V.money(s.monthly_amount)}원</td><td class="nowrap dim">${V.koDay(s.join_date) || "-"}</td>
          <td class="dim">${esc(s.birthday || "")}</td><td class="nowrap">${V.statusBadge(s.status)}</td><td class="dim">${esc(s.memo || "")}</td>
          <td class="nowrap" style="text-align:right">${canU ? `<button type="button" class="btn sm" data-sp-edit="${s.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</td></tr>`).join("");
      const cards = sponsors.map((s) => `<div class="row-item js-filter clickable" data-sp-edit="${s.id}" data-filter-text="${V.filterText(s.name, s.child_name, s.birthday, s.memo)}">
          <span class="row-ico"><svg class="ic"><use href="#i-heart"/></svg></span>
          <div class="row-main"><div class="row-title">${esc(s.name)}${V.statusBadge(s.status)}</div>
            <div class="row-sub"><span>월 ${V.money(s.monthly_amount)}원</span>${s.child_name ? `<span>연결 아동 ${esc(s.child_name)}</span>` : ""}${s.join_date ? `<span>${V.koDay(s.join_date)} 시작</span>` : ""}${s.birthday ? `<span>생일 ${esc(s.birthday)}</span>` : ""}</div></div></div>`).join("");
      body = `<div class="toolbar">${V.searchBox("참여자 · 아동 · 비고 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">${sponsors.length}명</span></div>
        <div class="table-wrap pc-only" data-filter-scope><table class="tbl"><thead><tr><th>후원 참여자</th><th>연결 아동</th><th class="num">월 후원금</th><th>시작일</th><th>생일</th><th>상태</th><th>비고</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="8" class="empty-cell">등록된 후원 참여자가 없습니다.</td></tr>`}</tbody></table></div>
        <div class="list mobile-only" data-filter-scope>${cards || V.empty("등록된 후원 참여자가 없습니다")}</div>`;
    } else if (tab === "payments") {
      const inYear = payments.filter((p) => p.year === y);
      const monthTotals = Array.from({ length: 12 }, (_, i) => inYear.filter((p) => p.month === i + 1).reduce((s, p) => s + Number(p.amount || 0), 0));
      const yearTotal = monthTotals.reduce((a, b) => a + b, 0);
      const rows = sponsors.map((s) => {
        const cells = Array.from({ length: 12 }, (_, i) => {
          const p = payByKey[`${s.id}|${y}|${i + 1}`];
          return `<td class="pay-cell">${p ? `<button type="button" class="pay-btn paid" data-pay="${s.id}|${y}|${i + 1}" title="${V.money(p.amount)}원">${V.money(p.amount)}</button>` : `<button type="button" class="pay-btn" data-pay="${s.id}|${y}|${i + 1}" title="납부 기록 추가">+</button>`}</td>`;
        }).join("");
        const rowTotal = inYear.filter((p) => p.sponsor_id === s.id).reduce((a, p) => a + Number(p.amount || 0), 0);
        return `<tr><td class="nowrap"><b>${esc(s.name)}</b>${V.statusBadge(s.status)}</td>${cells}<td class="num"><b>${V.money(rowTotal)}원</b></td></tr>`;
      }).join("");
      body = `<div class="cal-nav" style="margin-bottom:10px">
          <button type="button" class="icon-btn" data-sp-year="-1" aria-label="이전 해"><svg class="ic"><use href="#i-chevron-left"/></svg></button>
          <b style="font-size:16px">${y}년</b>
          <button type="button" class="icon-btn" data-sp-year="1" aria-label="다음 해"><svg class="ic"><use href="#i-chevron-right"/></svg></button>
          <span class="form-hint" style="margin:0 0 0 8px">연간 합계 <b>${V.money(yearTotal)}원</b> · 셀을 눌러 납부 기록을 등록/수정합니다.</span>
        </div>
        <div class="table-wrap"><table class="tbl pay-tbl"><thead><tr><th>후원 참여자</th>${Array.from({ length: 12 }, (_, i) => `<th class="num">${i + 1}월</th>`).join("")}<th class="num">합계</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="14" class="empty-cell">후원 참여자를 먼저 등록해 주세요.</td></tr>`}</tbody>
        ${rows ? `<tfoot><tr><td><b>월 합계</b></td>${monthTotals.map((v) => `<td class="num">${v ? V.money(v) : "-"}</td>`).join("")}<td class="num"><b>${V.money(yearTotal)}원</b></td></tr></tfoot>` : ""}</table></div>
        <p class="form-hint">총 후원금(전체 누적): <b>${V.money(totalAll)}원</b></p>`;
    } else if (tab === "letters") {
      const rows = letters.map((l) => `<tr class="clickable" data-lt-edit="${l.id}">
          <td class="nowrap dim">${V.koDay(l.letter_date)}</td><td>${V.badge(l.kind, l.kind === "생일" ? "amber" : l.kind === "크리스마스" ? "red" : "gray")}</td>
          <td><b>${esc(spName(l.sponsor_id))}</b></td><td>${esc(l.title || "")}${l.content ? `<div class="dim small">${esc(l.content.slice(0, 70))}${l.content.length > 70 ? "…" : ""}</div>` : ""}</td>
          <td>${l.sent ? V.badge("발송", "green") : V.badge("작성", "gray")}</td><td class="dim">${esc(l.author_name || "")}</td></tr>`).join("");
      body = `<div class="table-wrap"><table class="tbl"><thead><tr><th>날짜</th><th>종류</th><th>대상 참여자</th><th>편지 제목 · 내용</th><th>상태</th><th>작성자</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="6" class="empty-cell">기록된 편지가 없습니다.</td></tr>`}</tbody></table></div>`;
    } else {
      const projFiles = atts.filter((a) => a.kind === "file" && !a.ref_id);
      const docRows = docs8.map((d) => `<tr><td><span class="doc-cell"><span class="row-ico" style="width:28px;height:28px"><svg class="ic"><use href="#${V.fileIcon(d.ext)}"/></svg></span><div class="t">${esc(d.title)}<div class="dim small">${esc(d.file_name)}</div></div></span></td><td class="nowrap dim">${V.koDay(d.created_at)}</td><td class="nowrap" style="text-align:right"><button type="button" class="btn sm" data-sdoc-view="${d.id}"><svg class="ic"><use href="#i-eye"/></svg>미리보기</button><button type="button" class="btn sm" data-sdoc-dl="${d.id}"><svg class="ic"><use href="#i-download"/></svg></button></td></tr>`).join("");
      body = `
        <div class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-clip"/></svg>후원사업 관련 자료</h3>${(canC || canU) ? `<button type="button" class="btn sm" id="newSpFileBtn"><svg class="ic"><use href="#i-upload"/></svg>파일 올리기</button>` : ""}</div>
          ${V.attList(projFiles, "보관된 후원사업 자료가 없습니다.")}</div>
        <div class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-archive"/></svg>자료실 8번 분류 — 컴패션 해외 후원 사업 - 에토</h3>${store.canUploadCat(8) ? `<button type="button" class="btn sm" id="goSpDocsBtn"><svg class="ic"><use href="#i-upload"/></svg>자료실에 올리기</button>` : ""}</div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>문서</th><th>등록일</th><th></th></tr></thead><tbody>${docRows || `<tr><td colspan="3" class="empty-cell">등록된 문서가 없습니다.</td></tr>`}</tbody></table></div></div>`;
    }

    root.innerHTML = `
      ${V.pageHead("후원사업 관리", "컴패션 해외 아동 후원사업 - 에토 · 후원 참여자 · 월별 납부 현황 · 수합 현황 · 생일/크리스마스 편지 · 관련 자료",
        canC && tab === "sponsors" ? `<button type="button" class="btn primary" id="newSponsorBtn"><svg class="ic"><use href="#i-plus"/></svg>후원 참여자 등록</button>` : canC && tab === "letters" ? `<button type="button" class="btn primary" id="newLetterBtn"><svg class="ic"><use href="#i-plus"/></svg>편지 기록 추가</button>` : "")}
      <div class="stat-grid stat-3">
        <div class="stat static"><span class="stat-top"><svg class="ic"><use href="#i-heart"/></svg>후원 참여자</span><span class="stat-num">${sponsors.filter((s) => s.status === "후원중").length}<small>명 (후원중)</small></span></div>
        <div class="stat static"><span class="stat-top"><svg class="ic"><use href="#i-coin"/></svg>${curYear}년 ${curMonth}월 납부액</span><span class="stat-num">${V.money(thisMonth)}<small>원</small></span></div>
        <div class="stat static"><span class="stat-top"><svg class="ic"><use href="#i-check-circle"/></svg>총 후원금 (자동 계산)</span><span class="stat-num">${V.money(totalAll)}<small>원</small></span></div>
      </div>
      <div class="private-note"><svg class="ic"><use href="#i-lock"/></svg>개인별 후원 정보는 회계·담당 선생님 등 권한이 있는 사용자만 열람할 수 있으며, 일반 아동에게는 공개되지 않습니다.</div>
      ${V.tabs(tabs, tab, "stab")}
      ${body}`;

    root.querySelectorAll("[data-stab]").forEach((b) => b.addEventListener("click", () => App.setTab("sponsorship", b.dataset.stab)));

    const openSponsorForm = (s) => {
      U.modal({
        title: s ? "후원 참여자 수정" : "후원 참여자 등록", wide: true,
        body: `<div class="form-row">
            ${V.field("후원 참여자 이름", `<input class="input" id="spName" maxlength="40" value="${U.attr(s ? s.name : "")}">`)}
            ${V.field("연결 아동 (에토)", `<input class="input" id="spChild" maxlength="40" placeholder="해외 후원 아동 이름" value="${U.attr(s ? s.child_name || "" : "")}">`)}
          </div>
          <div class="form-row-3">
            ${V.field("월 후원금 (원)", `<input class="input" id="spAmount" type="number" min="0" step="1000" value="${U.attr(s ? s.monthly_amount : "")}">`)}
            ${V.field("참여 시작일", `<input class="input" type="date" id="spJoin" value="${U.attr(s && s.join_date ? s.join_date : V.todayStr())}">`)}
            ${V.field("생일 (예: 03-15)", `<input class="input" id="spBirth" placeholder="MM-DD" value="${U.attr(s ? s.birthday || "" : "")}">`)}
          </div>
          ${V.field("상태", `<select class="input" id="spStatus">${V.opt(["후원중", "종료"], s ? s.status : "후원중")}</select>`)}
          ${V.field("메모", `<textarea class="input" id="spMemo" rows="2">${esc(s ? s.memo || "" : "")}</textarea>`)}`,
        buttons: [
          ...(s && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${s.name}’ 후원 참여자를 삭제할까요? (납부·편지 기록도 함께 삭제됩니다)`))) return false; try { await store.remove("sc_sponsors", s.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const name = $("#spName").value.trim();
            if (!name) { U.toast("이름을 입력해 주세요.", "error"); return false; }
            const row = { name, child_name: $("#spChild").value.trim(), monthly_amount: Number($("#spAmount").value) || 0, join_date: $("#spJoin").value || null, birthday: $("#spBirth").value.trim(), status: $("#spStatus").value, memo: $("#spMemo").value.trim() };
            try { if (s) await store.update("sc_sponsors", s.id, row); else await store.insert("sc_sponsors", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openPayForm = (sponsorId, yy, mm) => {
      const s = sponsors.find((x) => x.id === sponsorId);
      const p = payByKey[`${sponsorId}|${yy}|${mm}`];
      U.modal({
        title: `${s ? s.name : ""} · ${yy}년 ${mm}월 후원금 납부`,
        body: `${V.field("납부 금액 (원)", `<input class="input" id="pyAmount" type="number" min="0" step="1000" value="${U.attr(p ? p.amount : (s ? s.monthly_amount : ""))}">`)}
          <div class="form-row">${V.field("납부 날짜", `<input class="input" type="date" id="pyDate" value="${U.attr(p && p.paid_date ? p.paid_date : V.todayStr())}">`)}${V.field("납부 방법", `<input class="input" id="pyMethod" placeholder="예: 계좌이체 · 현금" value="${U.attr(p ? p.method || "" : "")}">`)}</div>
          ${V.field("메모", `<input class="input" id="pyMemo" value="${U.attr(p ? p.memo || "" : "")}">`)}`,
        buttons: [
          ...(p && canD ? [{ label: "납부 기록 삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask("이 납부 기록을 삭제할까요?"))) return false; try { await store.remove("sc_sponsor_payments", p.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: p ? "수정" : "저장", primary: true, onClick: async () => {
            const amount = Number($("#pyAmount").value);
            const row = { amount: amount >= 0 ? amount : 0, paid_date: $("#pyDate").value || null, method: $("#pyMethod").value.trim(), memo: $("#pyMemo").value.trim() };
            try {
              if (p) await store.update("sc_sponsor_payments", p.id, row);
              else await store.insert("sc_sponsor_payments", Object.assign(row, { sponsor_id: sponsorId, year: yy, month: mm, author_name: store.displayName() }));
              U.toast("저장했습니다.", "ok"); reload();
            } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openLetterForm = (l) => {
      const spOpts = sponsors.map((s) => ({ v: s.id, l: s.name + (s.child_name ? ` (${s.child_name})` : "") }));
      U.modal({
        title: l ? "편지 기록 수정" : "생일 · 크리스마스 편지 기록", wide: true,
        body: `<div class="form-row-3">
            ${V.field("대상 참여자", `<select class="input" id="ltSponsor">${V.opt(spOpts, l ? l.sponsor_id : (sponsors[0] && sponsors[0].id))}</select>`)}
            ${V.field("종류", `<select class="input" id="ltKind">${V.opt(["생일", "크리스마스", "기타"], l ? l.kind : "생일")}</select>`)}
            ${V.field("날짜", `<input class="input" type="date" id="ltDate" value="${U.attr(l && l.letter_date ? l.letter_date : V.todayStr())}">`)}
          </div>
          ${V.field("제목", `<input class="input" id="ltTitle" maxlength="120" value="${U.attr(l ? l.title || "" : "")}">`)}
          ${V.field("내용", `<textarea class="input" id="ltContent" rows="5">${esc(l ? l.content || "" : "")}</textarea>`)}
          <div class="check-row"><input type="checkbox" id="ltSent" ${l && l.sent ? "checked" : ""}><label for="ltSent">발송 완료</label></div>`,
        buttons: [
          ...(l && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask("이 편지 기록을 삭제할까요?"))) return false; try { await store.remove("sc_sponsor_letters", l.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const row = { sponsor_id: $("#ltSponsor").value || null, kind: $("#ltKind").value, letter_date: $("#ltDate").value || V.todayStr(), title: $("#ltTitle").value.trim(), content: $("#ltContent").value.trim(), sent: $("#ltSent").checked };
            try { if (l) await store.update("sc_sponsor_letters", l.id, row); else await store.insert("sc_sponsor_letters", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openSpFileForm = () => {
      const existing = atts.filter((a) => a.kind === "file" && !a.ref_id);
      let box = null;
      U.modal({
        title: "후원사업 관련 자료 올리기", wide: true,
        body: `<p class="form-hint">후원사업 관련 파일을 보관합니다. (자료실 8번 분류로도 올릴 수 있습니다.)</p><div data-att-box></div>`,
        buttons: [
          { label: "취소" },
          { label: "올리기", primary: true, onClick: async () => {
            try { const n = await V.savePending(box, "sponsorship", "sponsorship", null, "file"); if (!n) { U.toast("올릴 파일을 선택해 주세요.", "error"); return false; } U.toast(`${n}개 파일을 올렸습니다.`, "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ],
        onMount: (body) => { box = V.attBox(body.querySelector("[data-att-box]"), { existing, canDelete: canU || canD, label: "후원사업 관련 파일을 끌어다 놓거나 눌러서 선택하세요" }); }
      });
    };

    const nb = $("#newSponsorBtn"); if (nb) nb.addEventListener("click", () => openSponsorForm(null));
    const lb = $("#newLetterBtn"); if (lb) lb.addEventListener("click", () => openLetterForm(null));
    const fb = $("#newSpFileBtn"); if (fb) fb.addEventListener("click", openSpFileForm);
    const gd = $("#goSpDocsBtn"); if (gd) gd.addEventListener("click", () => App.setTab("docs", 8));
    root.querySelectorAll("[data-sp-edit]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openSponsorForm(sponsors.find((s) => s.id === b.dataset.spEdit)); }));
    root.querySelectorAll("[data-sp-year]").forEach((b) => b.addEventListener("click", () => { App._sp.year = y + Number(b.dataset.spYear); App.render(); }));
    root.querySelectorAll("[data-pay]").forEach((b) => b.addEventListener("click", () => { const [sid, yy, mm] = b.dataset.pay.split("|"); openPayForm(sid, Number(yy), Number(mm)); }));
    root.querySelectorAll("[data-lt-edit]").forEach((b) => b.addEventListener("click", () => openLetterForm(letters.find((l) => l.id === b.dataset.ltEdit))));
    root.querySelectorAll("[data-sdoc-view]").forEach((b) => b.addEventListener("click", () => { const d = docs8.find((x) => x.id === b.dataset.sdocView); if (d) Preview.open({ name: d.file_name, ext: d.ext || V.extOf(d.file_name), path: d.file_path, size: d.file_size, mime: d.mime, subtitle: "자료실 8번 · " + V.koDay(d.created_at) }); }));
    root.querySelectorAll("[data-sdoc-dl]").forEach((b) => b.addEventListener("click", () => { const d = docs8.find((x) => x.id === b.dataset.sdocDl); if (d) V.downloadAtt({ file_name: d.file_name, file_path: d.file_path }); }));
    if (tab === "files") V.wireAttRead(root, atts.filter((a) => a.kind === "file" && !a.ref_id));
    V.wireFilter(root);
  };

  /* =====================================================================
     ⑫ 선거 관리
     ===================================================================== */
  Views.elections = async (root) => {
    if (!store.can("elections")) return noAccess(root, "선거 관리");
    const tab = App.state.tabs.elections || "candidates";
    const canC = store.canCreate("elections"), canU = store.canUpdate("elections"), canD = store.canDelete("elections");
    const [elections, candidates, results] = await Promise.all([
      store.list("sc_elections", { order: "election_date", asc: false }),
      store.list("sc_election_candidates", { order: "created_at", asc: false }),
      store.list("sc_election_results", { order: "created_at", asc: false })
    ]);
    const elName = (id) => (elections.find((e) => e.id === id) || {}).title || "공통";
    const elDate = (id) => (elections.find((e) => e.id === id) || {}).election_date || "";
    const tabs = [["candidates", "후보자 명단"], ["elections", "선거 일정 · 정보"], ["results", "찬반 투표 결과"], ["history", "역대 선출 기록"]];
    let body = "";

    if (tab === "candidates") {
      const rows = candidates.map((c) => `<tr class="js-filter clickable" data-cand-edit="${c.id}" data-filter-text="${V.filterText(c.name, c.position, c.grade, c.statement, elName(c.election_id))}">
          <td>${V.badge(c.position, "navy")}</td><td><b>${esc(c.name)}</b></td><td class="dim">${esc(c.grade || "")}</td>
          <td class="dim">${esc(elName(c.election_id))}</td><td>${esc((c.statement || "").slice(0, 60))}${(c.statement || "").length > 60 ? "…" : ""}</td>
          <td class="nowrap dim">${V.koDay(c.registered_at) || "-"}</td><td class="nowrap">${V.statusBadge(c.status)}</td>
          <td class="nowrap" style="text-align:right">${canU ? `<button type="button" class="btn sm" data-cand-edit="${c.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</td></tr>`).join("");
      const cards = candidates.map((c) => `<div class="row-item js-filter clickable" data-cand-edit="${c.id}" data-filter-text="${V.filterText(c.name, c.position, c.grade, c.statement, elName(c.election_id))}">
          <span class="row-ico"><svg class="ic"><use href="#i-ballot"/></svg></span>
          <div class="row-main"><div class="row-title">${V.badge(c.position, "navy")}${esc(c.name)}${V.statusBadge(c.status)}</div>
            <div class="row-sub">${c.grade ? `<span>${esc(c.grade)}</span>` : ""}<span>${esc(elName(c.election_id))}</span>${c.registered_at ? `<span>등록 ${V.koDay(c.registered_at)}</span>` : ""}</div>
            ${c.statement ? `<div class="row-text">${esc(c.statement)}</div>` : ""}</div></div>`).join("");
      body = `<div class="toolbar">${V.searchBox("이름 · 직책 · 공약 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">${candidates.length}명</span></div>
        <div class="table-wrap pc-only" data-filter-scope><table class="tbl"><thead><tr><th>직책</th><th>후보자</th><th>소속</th><th>선거</th><th>공약 · 등록 정보</th><th>등록일</th><th>상태</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="8" class="empty-cell">등록된 후보자가 없습니다.</td></tr>`}</tbody></table></div>
        <div class="list mobile-only" data-filter-scope>${cards || V.empty("등록된 후보자가 없습니다")}</div>`;
    } else if (tab === "elections") {
      const cards = elections.map((e) => `<div class="card el-card">
          <div class="card-head"><h3 class="card-title">${V.statusBadge(e.status)}${esc(e.title)}</h3>
            <div>${canU ? `<button type="button" class="btn sm" data-el-edit="${e.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</div></div>
          <div class="row-sub"><span><svg class="ic" style="width:14px;height:14px"><use href="#i-calendar"/></svg> 선거일 ${V.koDay(e.election_date) || "미정"}</span><span>투표 방식: ${esc(e.method || "미기재")}</span><span>작성 ${esc(e.author_name || "")}</span></div>
          ${e.note ? `<div class="row-text">${esc(e.note)}</div>` : ""}
        </div>`).join("");
      body = `<div class="list">${cards || V.empty("등록된 선거가 없습니다", "선거 일정과 투표 방식을 등록해 보세요.")}</div>`;
    } else if (tab === "results") {
      const rows = results.map((r) => {
        const total = r.votes_yes + r.votes_no + r.votes_abstain;
        const rate = total ? Math.round((r.votes_yes / total) * 100) : 0;
        return `<tr class="clickable" data-res-edit="${r.id}">
          <td class="dim">${esc(elName(r.election_id))}</td><td>${V.badge(r.position, "navy")}</td><td><b>${esc(r.candidate_name || "")}</b></td>
          <td class="num text-in">${r.votes_yes}</td><td class="num text-out">${r.votes_no}</td><td class="num">${r.votes_abstain}</td><td class="num">${rate}%</td>
          <td class="nowrap">${V.statusBadge(r.outcome)}</td><td class="dim">${esc(r.note || "")}</td>
          <td class="nowrap" style="text-align:right">${canU ? `<button type="button" class="btn sm" data-res-edit="${r.id}"><svg class="ic"><use href="#i-pencil"/></svg>수정</button>` : ""}</td></tr>`;
      }).join("");
      body = `<div class="table-wrap"><table class="tbl"><thead><tr><th>선거</th><th>직책</th><th>후보자</th><th class="num">찬성</th><th class="num">반대</th><th class="num">기권</th><th class="num">찬성률</th><th>결과</th><th>비고</th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="10" class="empty-cell">기록된 찬반 투표 결과가 없습니다.</td></tr>`}</tbody></table></div>`;
    } else {
      const byEl = {};
      results.forEach((r) => { const k = r.election_id || "none"; (byEl[k] = byEl[k] || []).push(r); });
      const keys = Object.keys(byEl).sort((a, b) => String(elDate(b)).localeCompare(String(elDate(a))));
      const blocks = keys.map((k) => {
        const rs = byEl[k];
        return `<div class="card"><div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-ballot"/></svg>${esc(elName(k === "none" ? null : k))}${elDate(k === "none" ? null : k) ? ` <span class="dim small">${V.koDay(elDate(k === "none" ? null : k))}</span>` : ""}</h3></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>직책</th><th>후보자</th><th class="num">찬성</th><th class="num">반대</th><th class="num">기권</th><th>결과</th><th>비고</th></tr></thead>
          <tbody>${rs.map((r) => `<tr><td>${V.badge(r.position, "navy")}</td><td><b>${esc(r.candidate_name || "")}</b></td><td class="num">${r.votes_yes}</td><td class="num">${r.votes_no}</td><td class="num">${r.votes_abstain}</td><td>${V.statusBadge(r.outcome)}</td><td class="dim">${esc(r.note || "")}</td></tr>`).join("")}</tbody></table></div></div>`;
      }).join("");
      body = blocks || V.empty("역대 선출 기록이 없습니다", "찬반 투표 결과를 기록하면 여기에 선출 기록이 쌓입니다.");
    }

    const addBtn = canC
      ? (tab === "candidates" ? `<button type="button" class="btn primary" id="newCandBtn"><svg class="ic"><use href="#i-plus"/></svg>후보자 등록</button>`
        : tab === "elections" ? `<button type="button" class="btn primary" id="newElBtn"><svg class="ic"><use href="#i-plus"/></svg>선거 등록</button>`
          : tab === "results" ? `<button type="button" class="btn primary" id="newResBtn"><svg class="ic"><use href="#i-plus"/></svg>결과 기록</button>` : "")
      : "";

    root.innerHTML = `${V.pageHead("선거 관리", "후보자 등록 정보 · 후보자 명단 · 선거 일정 · 투표 방식 · 찬반 투표 결과 · 선거 결과 · 역대 임원 선출 기록", addBtn)}${V.tabs(tabs, tab, "etab")}${body}`;
    root.querySelectorAll("[data-etab]").forEach((b) => b.addEventListener("click", () => App.setTab("elections", b.dataset.etab)));

    const elOpts = (withNone) => (withNone ? [{ v: "", l: "연결 없음" }] : []).concat(elections.map((e) => ({ v: e.id, l: `${e.title}${e.election_date ? " (" + V.koDay(e.election_date) + ")" : ""}` })));

    const openCandForm = (c) => {
      U.modal({
        title: c ? "후보자 수정" : "후보자 등록", wide: true,
        body: `<div class="form-row-3">
            ${V.field("직책", `<select class="input" id="cdPos">${V.opt(window.SC_POSITIONS, c ? c.position : "회장")}</select>`)}
            ${V.field("후보자 이름", `<input class="input" id="cdName" maxlength="30" value="${U.attr(c ? c.name : "")}">`)}
            ${V.field("소속 · 학년", `<input class="input" id="cdGrade" placeholder="예: 중학교 2학년" value="${U.attr(c ? c.grade || "" : "")}">`)}
          </div>
          ${V.field("선거", `<select class="input" id="cdEl">${V.opt(elOpts(true), c ? c.election_id || "" : (elections[0] ? elections[0].id : ""))}</select>`)}
          ${V.field("공약 · 등록 정보", `<textarea class="input" id="cdStmt" rows="4">${esc(c ? c.statement || "" : "")}</textarea>`)}
          <div class="form-row">
            ${V.field("등록일", `<input class="input" type="date" id="cdDate" value="${U.attr(c && c.registered_at ? c.registered_at : V.todayStr())}">`)}
            ${V.field("상태", `<select class="input" id="cdStatus">${V.opt(["등록", "사퇴", "당선", "낙선"], c ? c.status : "등록")}</select>`)}
          </div>`,
        buttons: [
          ...(c && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${c.name}’ 후보자를 삭제할까요?`))) return false; try { await store.remove("sc_election_candidates", c.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const name = $("#cdName").value.trim();
            if (!name) { U.toast("후보자 이름을 입력해 주세요.", "error"); return false; }
            const row = { election_id: $("#cdEl").value || null, position: $("#cdPos").value, name, grade: $("#cdGrade").value.trim(), statement: $("#cdStmt").value.trim(), registered_at: $("#cdDate").value || null, status: $("#cdStatus").value };
            try { if (c) await store.update("sc_election_candidates", c.id, row); else await store.insert("sc_election_candidates", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const openElForm = (e) => {
      U.modal({
        title: e ? "선거 정보 수정" : "선거 등록", wide: true,
        body: `${V.field("선거명", `<input class="input" id="elTitle" maxlength="120" placeholder="예: 2027년 자치회 임원 선거" value="${U.attr(e ? e.title : "")}">`)}
          <div class="form-row-3">
            ${V.field("선거일", `<input class="input" type="date" id="elDate" value="${U.attr(e && e.election_date ? e.election_date : "")}">`)}
            ${V.field("상태", `<select class="input" id="elStatus">${V.opt(["예정", "진행중", "완료"], e ? e.status : "예정")}</select>`)}
            ${V.field("투표 방식", `<input class="input" id="elMethod" placeholder="예: 1인 1표 무기명 투표" value="${U.attr(e ? e.method || "" : "")}">`)}
          </div>
          ${V.field("안내 · 비고", `<textarea class="input" id="elNote" rows="3">${esc(e ? e.note || "" : "")}</textarea>`)}`,
        buttons: [
          ...(e && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask(`‘${e.title}’ 선거를 삭제할까요?`))) return false; try { await store.remove("sc_elections", e.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (err) { toastErr(err); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const title = $("#elTitle").value.trim();
            if (!title) { U.toast("선거명을 입력해 주세요.", "error"); return false; }
            const row = { title, election_date: $("#elDate").value || null, status: $("#elStatus").value, method: $("#elMethod").value.trim(), note: $("#elNote").value.trim() };
            try { if (e) await store.update("sc_elections", e.id, row); else await store.insert("sc_elections", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); } catch (err) { toastErr(err); return false; }
          } }
        ]
      });
    };

    const openResForm = (r) => {
      U.modal({
        title: r ? "찬반 투표 결과 수정" : "찬반 투표 결과 기록", wide: true,
        body: `<div class="form-row-3">
            ${V.field("선거", `<select class="input" id="rsEl">${V.opt(elOpts(true), r ? r.election_id || "" : (elections[0] ? elections[0].id : ""))}</select>`)}
            ${V.field("직책", `<select class="input" id="rsPos">${V.opt(window.SC_POSITIONS, r ? r.position : "회장")}</select>`)}
            ${V.field("후보자", `<input class="input" id="rsName" maxlength="30" value="${U.attr(r ? r.candidate_name || "" : "")}">`)}
          </div>
          <div class="form-row-3">
            ${V.field("찬성", `<input class="input" type="number" min="0" id="rsYes" value="${U.attr(r ? r.votes_yes : 0)}">`)}
            ${V.field("반대", `<input class="input" type="number" min="0" id="rsNo" value="${U.attr(r ? r.votes_no : 0)}">`)}
            ${V.field("기권", `<input class="input" type="number" min="0" id="rsAb" value="${U.attr(r ? r.votes_abstain : 0)}">`)}
          </div>
          <div class="form-row">
            ${V.field("결과", `<select class="input" id="rsOut">${V.opt(["가결", "부결", "당선", "낙선"], r ? r.outcome : "가결")}</select>`)}
            ${V.field("비고", `<input class="input" id="rsNote" value="${U.attr(r ? r.note || "" : "")}">`)}
          </div>`,
        buttons: [
          ...(r && canD ? [{ label: "삭제", danger: true, keepOpen: true, onClick: async () => { if (!(await U.ask("이 결과 기록을 삭제할까요?"))) return false; try { await store.remove("sc_election_results", r.id); U.toast("삭제했습니다.", "ok"); U.closeModal(); reload(); } catch (e) { toastErr(e); return false; } } }] : []),
          { label: "취소" },
          { label: "저장", primary: true, onClick: async () => {
            const row = { election_id: $("#rsEl").value || null, position: $("#rsPos").value, candidate_name: $("#rsName").value.trim(), votes_yes: Number($("#rsYes").value) || 0, votes_no: Number($("#rsNo").value) || 0, votes_abstain: Number($("#rsAb").value) || 0, outcome: $("#rsOut").value, note: $("#rsNote").value.trim() };
            try { if (r) await store.update("sc_election_results", r.id, row); else await store.insert("sc_election_results", Object.assign(row, { author_name: store.displayName() })); U.toast("저장했습니다.", "ok"); reload(); } catch (e) { toastErr(e); return false; }
          } }
        ]
      });
    };

    const nc = $("#newCandBtn"); if (nc) nc.addEventListener("click", () => openCandForm(null));
    const nel = $("#newElBtn"); if (nel) nel.addEventListener("click", () => openElForm(null));
    const nr = $("#newResBtn"); if (nr) nr.addEventListener("click", () => openResForm(null));
    root.querySelectorAll("[data-cand-edit]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); openCandForm(candidates.find((c) => c.id === b.dataset.candEdit)); }));
    root.querySelectorAll("[data-el-edit]").forEach((b) => b.addEventListener("click", () => openElForm(elections.find((e) => e.id === b.dataset.elEdit))));
    root.querySelectorAll("[data-res-edit]").forEach((b) => b.addEventListener("click", () => openResForm(results.find((r) => r.id === b.dataset.resEdit))));
    V.wireFilter(root);
  };

  /* =====================================================================
     ⑬ 회원 및 권한 관리
     ===================================================================== */
  Views.members = async (root) => {
    if (!store.can("members")) return noAccess(root, "회원 및 권한 관리");
    const tab = App.state.tabs.members || "users";
    const canU = store.canUpdate("members");
    const tabs = [["users", "구성원 계정"], ["perms", "역할별 권한 설정"], ["audit", "변경 이력"]];

    let body = "";
    let profiles = [];
    if (tab === "users") {
      profiles = await store.loadProfiles().catch(() => []);
      const rows = profiles.map((p) => `<tr class="js-filter" data-filter-text="${V.filterText(p.display_name, p.email, store.roleLabel(p.role))}">
          <td><b>${esc(p.display_name || "-")}</b></td><td class="dim">${esc(p.email || "")}</td>
          <td>${V.roleBadge(p.role)}</td>
          <td class="nowrap dim">${V.koDay(p.created_at)}</td>
          <td class="nowrap" style="text-align:right">${canU ? `<select class="input role-select" data-role-user="${p.id}">${V.opt(window.SC_ROLE_ORDER.map((r) => ({ v: r, l: window.SC_ROLES[r].label })), p.role)}</select>` : ""}</td>
        </tr>`).join("");
      body = `
        <div class="private-note"><svg class="ic"><use href="#i-shield"/></svg>역할별 기본 권한 — ${window.SC_ROLE_ORDER.map((r) => `<b>${esc(window.SC_ROLES[r].label)}</b>: ${esc(window.SC_ROLES[r].desc)}`).join(" / ")}</div>
        <div class="toolbar">${V.searchBox("이름 · 이메일 · 역할 검색")}<div class="spacer"></div><span class="form-hint" style="margin:0">${profiles.length}명 · 역할을 바꾸면 즉시 저장됩니다.</span></div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>이름</th><th>이메일</th><th>역할</th><th>가입일</th><th></th></tr></thead>
          <tbody data-filter-scope>${rows || `<tr><td colspan="5" class="empty-cell">구성원이 없습니다.</td></tr>`}</tbody></table></div>
        <p class="form-hint">신규 회원가입은 자동으로 <b>일반 아동</b> 권한으로 등록됩니다. 임원·회계 등 권한은 담당 선생님이 여기서 부여합니다.</p>`;
    } else if (tab === "perms") {
      const role = App._permRole || "president";
      const isAdminRole = role === "admin";
      const editable = canU && !isAdminRole;
      const rowsHtml = window.SC_MENUS.map((m) => {
        const p = (store.perms[role] && store.perms[role][m.id]) || { can_view: isAdminRole, can_create: isAdminRole, can_update: isAdminRole, can_delete: isAdminRole };
        const cell = (act) => `<td class="chk-cell"><input type="checkbox" data-perm="${m.id}|${act}" ${p["can_" + act] ? "checked" : ""} ${editable ? "" : "disabled"}></td>`;
        return `<tr><td><span class="perm-menu"><svg class="ic"><use href="#${m.icon}"/></svg>${esc(m.label)}</span><div class="dim small">${esc(m.desc)}</div></td>${cell("view")}${cell("create")}${cell("update")}${cell("delete")}</tr>`;
      }).join("");
      body = `
        <div class="private-note"><svg class="ic"><use href="#i-shield"/></svg>담당 선생님이 역할별 <b>메뉴 접근(열람)과 등록·수정·삭제 권한</b>을 직접 설정합니다. 저장하면 앱 메뉴와 DB 보안 정책(RLS)에 함께 적용됩니다. <b>담당 선생님(admin)</b>은 항상 모든 권한이 허용됩니다.</div>
        <div class="role-chips">${window.SC_ROLE_ORDER.map((r) => `<button type="button" class="role-chip-btn${r === role ? " active" : ""}" data-perm-role="${r}">${esc(window.SC_ROLES[r].label)}</button>`).join("")}</div>
        <div class="card">
          <div class="card-head"><h3 class="card-title"><svg class="ic"><use href="#i-shield"/></svg>${esc(window.SC_ROLES[role].label)} 권한 설정</h3>
            <div class="page-actions">${editable ? `<button type="button" class="btn primary" id="savePermsBtn"><svg class="ic"><use href="#i-check"/></svg>권한 저장</button>` : `<span class="form-hint" style="margin:0">${isAdminRole ? "담당 선생님 권한은 고정입니다." : "수정 권한이 없습니다."}</span>`}</div></div>
          <p class="form-hint" style="margin:0 0 10px">${esc(window.SC_ROLES[role].desc)}</p>
          <div class="table-wrap"><table class="tbl perm-tbl"><thead><tr><th>메뉴</th><th class="chk-cell">열람</th><th class="chk-cell">등록</th><th class="chk-cell">수정</th><th class="chk-cell">삭제</th></tr></thead>
          <tbody>${rowsHtml}</tbody></table></div>
        </div>`;
    } else {
      const logs = await store.auditLog(200).catch(() => []);
      const menuLabel = (id) => {
        const m = window.SC_MENUS.find((x) => x.id === id);
        if (m) return m.label;
        if (id === "rules") return "회칙/생활규칙";
        return id || "-";
      };
      const actBadge = (a) => V.badge(a, a === "등록" ? "blue" : a === "수정" ? "amber" : a === "삭제" ? "red" : "navy");
      const rows = logs.map((l) => `<tr><td class="nowrap dim">${V.koDT(l.created_at)}</td><td>${esc(l.actor_name || "-")}<div class="dim small">${esc(store.roleLabel(l.actor_role))}</div></td><td class="nowrap">${actBadge(l.action)}</td><td class="nowrap dim">${esc(menuLabel(l.menu))}</td><td>${esc(l.summary || "")}</td></tr>`).join("");
      body = `<div class="table-wrap"><table class="tbl"><thead><tr><th>일시</th><th>사용자</th><th>작업</th><th>메뉴</th><th>내용</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5" class="empty-cell">기록된 변경 이력이 없습니다.</td></tr>`}</tbody></table></div>
        <p class="form-hint">등록 · 수정 · 삭제와 역할/권한 변경이 자동으로 기록됩니다 (최근 200건).</p>`;
    }

    root.innerHTML = `${V.pageHead("회원 및 권한 관리", "계정 관리 — 담당 선생님 · 자치회장 · 부회장 · 서기 · 회계 · 일반 아동 · 역할별 세부 권한 설정", "")}${V.tabs(tabs, tab, "mtab")}${body}`;
    root.querySelectorAll("[data-mtab]").forEach((b) => b.addEventListener("click", () => App.setTab("members", b.dataset.mtab)));

    if (tab === "users") {
      root.querySelectorAll("[data-role-user]").forEach((sel) => {
        sel.addEventListener("change", async () => {
          const p = profiles.find((x) => x.id === sel.dataset.roleUser);
          const role = sel.value;
          if (!p) return;
          if (!(await U.confirm(`‘${p.display_name || p.email}’ 님의 역할을 ‘${store.roleLabel(role)}’(으)로 바꿀까요?`))) { sel.value = p.role; return; }
          try { await store.setMemberRole(p.id, role); U.toast("역할을 변경했습니다.", "ok"); reload(); } catch (e) { toastErr(e); sel.value = p.role; }
        });
      });
    } else if (tab === "perms") {
      const role = App._permRole || "president";
      root.querySelectorAll("[data-perm-role]").forEach((b) => b.addEventListener("click", () => { App._permRole = b.dataset.permRole; App.render(); }));
      const sb = $("#savePermsBtn");
      if (sb) sb.addEventListener("click", async () => {
        const rows = window.SC_MENUS.map((m) => {
          const get = (act) => { const el = root.querySelector(`[data-perm="${m.id}|${act}"]`); return el ? el.checked : false; };
          return { menu: m.id, can_view: get("view"), can_create: get("create"), can_update: get("update"), can_delete: get("delete") };
        });
        // 열람이 꺼져 있으면 나머지 권한도 정리
        rows.forEach((r) => { if (!r.can_view) { r.can_create = false; r.can_update = false; r.can_delete = false; } });
        try {
          sb.disabled = true; sb.textContent = "저장 중…";
          await store.savePerms(role, rows);
          U.toast(`‘${store.roleLabel(role)}’ 권한을 저장했습니다.`, "ok");
          reload();
        } catch (e) { toastErr(e); sb.disabled = false; sb.innerHTML = `<svg class="ic"><use href="#i-check"/></svg>권한 저장`; }
      });
    }
    V.wireFilter(root);
  };
})();
