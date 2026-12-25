/* =============================================================
   화면 공통 도구 (V) — 날짜·금액·배지·검색 필터·첨부파일 UI
   ============================================================= */
window.Views = window.Views || {};

window.V = (function () {
  const U = window.U;
  const esc = U.esc;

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
    const hasTime = /\d{2}:\d{2}/.test(src.slice(10));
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
  V.won = (n) => V.money(n) + "원";
  V.badge = (text, cls) => `<span class="badge ${cls || ""}">${esc(text)}</span>`;
  V.empty = (title, desc, btn) => `<div class="empty"><b>${esc(title)}</b>${desc ? esc(desc) : ""}${btn ? `<div>${btn}</div>` : ""}</div>`;
  V.opt = (list, val) => list.map((o) => {
    const v = typeof o === "string" ? o : o.v;
    const l = typeof o === "string" ? o : o.l;
    return `<option value="${U.attr(v)}"${String(val) === String(v) ? " selected" : ""}>${esc(l)}</option>`;
  }).join("");
  V.field = (label, html) => `<label class="form-label">${esc(label)}</label>${html}`;
  V.filterText = (...parts) => U.attr(parts.filter(Boolean).join(" ").toLowerCase());

  V.wireFilter = (root) => {
    root.querySelectorAll("[data-filter-input]").forEach((inp) => {
      const scope = inp.closest("[data-filter-scope]") || root;
      const sel = inp.dataset.filterTarget || ".js-filter";
      const apply = () => {
        const q = inp.value.trim().toLowerCase();
        scope.querySelectorAll(sel).forEach((it) => {
          it.hidden = !!q && !(it.dataset.filterText || "").includes(q);
        });
      };
      inp.addEventListener("input", apply);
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

  V.roleBadge = (r) => V.badge(store.roleLabel(r), r === "admin" ? "navy" : (r === "child" ? "gray" : "blue"));

  V.statusBadge = (s) => {
    const map = {
      "예정": "blue", "진행중": "amber", "완료": "green", "취소": "gray",
      "재임": "green", "퇴임": "gray", "공석": "amber",
      "계획": "blue", "진행": "amber", "중단": "red",
      "등록": "blue", "사퇴": "gray", "당선": "green", "낙선": "red",
      "가결": "green", "부결": "red",
      "후원중": "green", "종료": "gray",
      "현행": "green", "개정안": "amber", "이전": "gray",
      "게시용": "green", "내부용": "gray",
      "수입": "blue", "지출": "red", "통장": "blue", "현금": "amber", "카드": "gray", "기타": "gray"
    };
    return V.badge(s, map[s] || "gray");
  };

  V.fileIcon = (ext) => {
    const e = String(ext || "").toLowerCase();
    if (e === "pdf") return "i-pdf";
    if (["hwp", "hwpx", "doc", "docx", "rtf"].includes(e)) return "i-doc";
    if (["xls", "xlsx", "csv"].includes(e)) return "i-table";
    if (["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "heic"].includes(e)) return "i-image";
    return "i-doc";
  };
  V.extOf = (name) => (String(name || "").split(".").pop() || "").toLowerCase();
  V.isImage = (f) => /^image\//.test(f.mime || "") || ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "heic"].includes(V.extOf(f.name || f.ext));

  /* ---------- 페이지 머리 · 탭 ---------- */
  V.pageHead = (title, desc, actions) => `<div class="page-head">
      <div><h1 class="page-title">${esc(title)}</h1><p class="page-desc">${esc(desc || "")}</p></div>
      <div class="page-actions">${actions || ""}</div>
    </div>`;
  V.tabs = (items, cur, attr, extra) => `<div class="tabs" role="tablist">${items.map(([id, l]) =>
      `<button type="button" class="tab${cur === id ? " active" : ""}" data-${attr}="${id}"${extra && extra[id] ? ` data-count="${extra[id]}"` : ""}>${esc(l)}${extra && extra[id] != null ? ` <span class="tab-count">${extra[id]}</span>` : ""}</button>`).join("")}</div>`;
  V.searchBox = (placeholder) => `<div class="search"><svg class="ic"><use href="#i-search"/></svg><input class="input" placeholder="${U.attr(placeholder || "검색")}" data-filter-input data-filter-target=".js-filter"></div>`;

  /* ---------- 첨부파일 UI ---------- */
  V.previewAtt = (a, subtitle) => {
    window.Preview.open({
      name: a.file_name || a.title || "파일",
      ext: a.ext || V.extOf(a.file_name || a.file_path),
      path: a.file_path, size: a.file_size, mime: a.mime,
      subtitle: subtitle || [U.bytes(a.file_size)].filter(Boolean).join(" · ")
    });
  };
  V.downloadAtt = async (a) => {
    try { await window.Preview.download({ name: a.file_name, path: a.file_path }); }
    catch (e) { U.toast(e.message, "error"); }
  };

  V.attHtml = (existing, opts) => {
    opts = opts || {};
    const ex = existing || [];
    const pend = opts.pending || [];
    const canDel = opts.canDelete !== false;
    const row = (a) => `<div class="att-row">
        <span class="att-ico"><svg class="ic"><use href="#${V.fileIcon(a.ext || V.extOf(a.file_name))}"/></svg></span>
        <button type="button" class="att-name" data-att-view="${a.id}">${esc(a.file_name || "파일")}</button>
        <span class="att-size">${U.bytes(a.file_size)}</span>
        <button type="button" class="btn sm" data-att-dl="${a.id}"><svg class="ic"><use href="#i-download"/></svg>다운로드</button>
        ${canDel ? `<button type="button" class="btn sm danger" data-att-del="${a.id}">삭제</button>` : ""}
      </div>`;
    const prow = (f, i) => `<div class="att-row pending">
        <span class="att-ico"><svg class="ic"><use href="#${V.fileIcon(V.extOf(f.name))}"/></svg></span>
        <span class="att-name">${esc(f.name)}</span>
        <span class="att-size">${U.bytes(f.size)}</span>
        <span class="badge amber">첨부 대기</span>
        <button type="button" class="btn sm danger" data-att-rm="${i}">취소</button>
      </div>`;
    return `<div class="att-list">${ex.map(row).join("")}${pend.map(prow).join("")}</div>
      ${opts.zone === false ? "" : `<div class="upload-zone att-zone" data-att-zone>
        <svg class="ic"><use href="#i-clip"/></svg> ${esc(opts.label || "파일을 끌어다 놓거나 눌러서 선택하세요")}
        <br><small>${esc(opts.hint || "PDF · HWP · HWPX · XLS · XLSX · DOCX · 이미지 · TXT (파일당 25MB)")}</small>
      </div>
      <input type="file" data-att-input ${opts.multiple === false ? "" : "multiple"} hidden>`}`;
  };

  /* container 안에 첨부 목록+업로드 영역을 만들고 조작기를 돌려준다 */
  V.attBox = (container, opts) => {
    opts = opts || {};
    const state = { existing: (opts.existing || []).slice(), pending: (opts.pending || []).slice() };
    const render = () => {
      container.innerHTML = V.attHtml(state.existing, { pending: state.pending, canDelete: opts.canDelete, label: opts.label, hint: opts.hint, zone: opts.zone, multiple: opts.multiple });
      bind();
    };
    const add = (fs) => { if (fs && fs.length) { state.pending.push(...fs); render(); } };
    const bind = () => {
      const zone = container.querySelector("[data-att-zone]");
      const input = container.querySelector("[data-att-input]");
      if (zone && input) {
        zone.onclick = () => input.click();
        input.onchange = () => { add(Array.from(input.files || [])); input.value = ""; };
        ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("over"); }));
        ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("over"); }));
        zone.addEventListener("drop", (e) => add(Array.from((e.dataTransfer && e.dataTransfer.files) || [])));
      }
      container.querySelectorAll("[data-att-rm]").forEach((b) => { b.onclick = () => { state.pending.splice(Number(b.dataset.attRm), 1); render(); }; });
      container.querySelectorAll("[data-att-view]").forEach((b) => { b.onclick = () => { const a = state.existing.find((x) => x.id === b.dataset.attView); if (a) V.previewAtt(a); }; });
      container.querySelectorAll("[data-att-dl]").forEach((b) => { b.onclick = () => { const a = state.existing.find((x) => x.id === b.dataset.attDl); if (a) V.downloadAtt(a); }; });
      container.querySelectorAll("[data-att-del]").forEach((b) => {
        b.onclick = async () => {
          const a = state.existing.find((x) => x.id === b.dataset.attDel);
          if (!a) return;
          if (!(await U.confirm(`‘${a.file_name}’ 파일을 삭제할까요?`))) return;
          try {
            await store.removeAttach(a);
            state.existing = state.existing.filter((x) => x.id !== a.id);
            render();
            U.toast("파일을 삭제했습니다.", "ok");
            if (opts.onRemoved) opts.onRemoved(a);
          } catch (e) { U.toast(e.message || String(e), "error"); }
        };
      });
    };
    render();
    return {
      getPending: () => state.pending,
      setExisting: (ex) => { state.existing = (ex || []).slice(); render(); },
      state
    };
  };

  /* 대기 중인 파일들을 저장소에 올리고 sc_attachments 에 등록한다 */
  V.savePending = async (attBox, prefix, menu, refId, kindOf) => {
    const pend = attBox ? attBox.getPending() : [];
    let n = 0;
    for (const f of pend) {
      const kind = typeof kindOf === "function" ? kindOf(f) : (kindOf || "file");
      await store.uploadAttach(typeof prefix === "function" ? prefix(f) : prefix, menu, refId, f, kind);
      n++;
    }
    return n;
  };

  V.attList = (list, emptyText) => {
    if (!list || !list.length) return `<p class="form-hint">${esc(emptyText || "첨부된 파일이 없습니다.")}</p>`;
    return `<div class="att-list">${list.map((a) => `<div class="att-row">
        <span class="att-ico"><svg class="ic"><use href="#${V.fileIcon(a.ext || V.extOf(a.file_name))}"/></svg></span>
        <button type="button" class="att-name" data-att-view="${a.id}">${esc(a.file_name || "파일")}</button>
        <span class="att-size">${U.bytes(a.file_size)}</span>
        <button type="button" class="btn sm" data-att-dl="${a.id}"><svg class="ic"><use href="#i-download"/></svg>다운로드</button>
      </div>`).join("")}</div>`;
  };

  V.wireAttRead = (root, list) => {
    (root || document).querySelectorAll("[data-att-view]").forEach((b) => { b.onclick = () => { const a = (list || []).find((x) => x.id === b.dataset.attView); if (a) V.previewAtt(a); }; });
    (root || document).querySelectorAll("[data-att-dl]").forEach((b) => { b.onclick = () => { const a = (list || []).find((x) => x.id === b.dataset.attDl); if (a) V.downloadAtt(a); }; });
  };

  return V;
})();
