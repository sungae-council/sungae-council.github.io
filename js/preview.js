/* =============================================================
   파일 미리보기 (PDF / 이미지 / HWP / HWPX / XLS / XLSX / DOCX / TXT ...)
   - doc-hub의 내장 뷰어(pdf.js · hwp-viewer · xlsx · mammoth)를 그대로 사용
   ============================================================= */
(function () {
  const U = window.U;
  const $ = U.$;
  const EXT_GROUPS = {
    pdf: ["pdf"],
    hwp: ["hwp", "hwpx"],
    doc: ["doc", "docx", "rtf"],
    sheet: ["xls", "xlsx", "csv"],
    ppt: ["ppt", "pptx"],
    img: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "svg", "heic", "heif", "avif"],
    etc: ["txt", "md", "markdown", "html", "htm", "zip", "json", "xml", "log"]
  };
  const PREVIEW_TEXT_EXTS = ["hwpx", "docx", "txt", "md", "markdown", "html", "htm", "csv", "xlsx"];
  const PREVIEW_IMAGE_EXTS = EXT_GROUPS.img;

  const extOf = (name) => (String(name || "").split(".").pop() || "").toLowerCase();
  const kindOfExt = (ext) => {
    const e = String(ext || "").toLowerCase();
    for (const k of Object.keys(EXT_GROUPS)) if (EXT_GROUPS[k].includes(e)) return k;
    return "etc";
  };
  const ICON_OF_KIND = { pdf: "i-pdf", hwp: "i-doc", doc: "i-doc", sheet: "i-table", ppt: "i-doc", img: "i-image", etc: "i-doc" };
  const iconOfKind = (kind) => ICON_OF_KIND[kind] || "i-doc";

  let seq = 0;
  let cleanup = null;
  let current = null;

  const unsupportedMsg = (ext) => {
    if (ext === "hwp") return "이 한글 문서의 내용을 읽지 못했습니다(암호 설정·손상·지원되지 않는 아주 오래된 형식). 원본을 내려받아 한글에서 확인해 주세요.";
    if (ext === "xls") return "이 엑셀 문서의 내용을 읽지 못했습니다. 원본을 내려받아 확인해 주세요.";
    if (["ppt", "pptx"].includes(ext)) return "파워포인트 파일은 브라우저에서 바로 미리 볼 수 없습니다. 원본을 내려받아 확인해 주세요.";
    if (ext === "doc") return "구형 워드(.doc) 파일은 브라우저에서 바로 미리 볼 수 없습니다. 원본을 내려받아 확인해 주세요.";
    if (ext === "zip") return "압축(zip) 파일은 미리보기를 지원하지 않습니다. 원본을 내려받아 압축을 풀어 확인해 주세요.";
    return "이 형식은 브라우저에서 바로 미리 볼 수 없습니다. 원본 파일을 내려받아 확인해 주세요.";
  };

  const close = () => {
    if (cleanup) { try { cleanup(); } catch (e) { /* 무시 */ } cleanup = null; }
    seq++;
    current = null;
    const ov = $("#previewOverlay");
    if (ov) ov.hidden = true;
    const body = $("#previewBody");
    if (body) body.innerHTML = "";
  };

  const download = async (file) => {
    if (!file) file = current;
    if (!file || !file.path) return;
    try {
      U.toast(`‘${file.name}’ 내려받는 중…`);
      const blob = await store.downloadBlob(file.path);
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.href = url; a.download = file.name || file.title || "file"; a.rel = "noopener";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      U.toast("내려받지 못했습니다: " + (e.message || e), "error");
    }
  };

  const showUnsupported = (file, f, reason, isCurrent) => {
    const body = $("#previewBody");
    if (!body || !isCurrent()) return;
    body.innerHTML = `<div class="pv-unsupported">
      <span class="pv-big-ico ${f.kind}"><svg class="ic"><use href="#${iconOfKind(f.kind)}"/></svg></span>
      <b>${U.esc(f.name)}</b>
      <div class="pv-info-row">
        <span>형식 ${U.esc(f.label)}</span>
        ${f.size ? `<span>용량 ${U.bytes(f.size)}</span>` : ""}
      </div>
      <p>${U.esc(reason || unsupportedMsg(f.ext))}</p>
      <button class="btn primary" id="pvUnsupDl"><svg class="ic"><use href="#i-download"/></svg>원본 다운로드</button>
    </div>`;
    const b = $("#pvUnsupDl");
    if (b) b.addEventListener("click", () => download(file));
  };

  /* ---------- PDF ---------- */
  const renderPdfPreview = async (blob, file, f, body, isCurrent) => {
    await window.Importer.ensurePdf();
    const lib = window.pdfjsLib;
    if (!lib) throw new Error("PDF 뷰어를 불러오지 못했습니다.");
    lib.GlobalWorkerOptions.workerSrc = new URL("vendor/pdf.worker.min.js", document.baseURI).href;
    const data = new Uint8Array(await blob.arrayBuffer());
    const pdf = await lib.getDocument({ data, isEvalSupported: false }).promise;
    if (!isCurrent()) { try { pdf.destroy(); } catch (e) { /* 무시 */ } return; }
    const total = pdf.numPages;
    const STEP = 20;
    let rendered = 0, disposed = false, mySeq = 0, activeTask = null, resizeTimer = null;

    body.innerHTML = `<div class="pv-pdf-view">
      <div class="pv-pdf-bar">
        <span class="pv-pdf-count" id="pvPdfCount">1 / ${total}쪽</span>
        <span class="pv-pdf-note">문서 원본을 그대로 그립니다 · 화면 폭에 자동 맞춤</span>
      </div>
      <div class="pv-pdf-scroll" id="pvPdfScroll">
        <div class="pv-pdf-pages" id="pvPdfPages"></div>
        <div class="pv-pdf-foot"><button class="btn sm" id="pvPdfMore" hidden></button></div>
      </div>
    </div>`;
    const scrollEl = body.querySelector("#pvPdfScroll");
    const pagesEl = body.querySelector("#pvPdfPages");
    const moreEl = body.querySelector("#pvPdfMore");
    const countEl = body.querySelector("#pvPdfCount");

    const stale = (s) => disposed || s !== mySeq;
    const updateMore = () => {
      if (disposed) return;
      if (rendered < total) { moreEl.hidden = false; moreEl.disabled = false; moreEl.textContent = `더 보기 (남은 ${total - rendered}쪽)`; }
      else moreEl.hidden = true;
    };
    const drawRange = async (from, to, s) => {
      for (let n = from; n <= to; n++) {
        if (stale(s)) return;
        const page = await pdf.getPage(n);
        if (stale(s)) return;
        const hostW = Math.max(260, scrollEl.clientWidth || body.clientWidth || 800);
        const cssW = Math.max(220, Math.min(hostW - 24, 980));
        const base = page.getViewport({ scale: 1 });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        const vp = page.getViewport({ scale: (cssW / base.width) * dpr });
        const wrap = document.createElement("div");
        wrap.className = "pv-pdf-page"; wrap.dataset.page = String(n);
        const canvas = document.createElement("canvas");
        canvas.className = "pv-pdf-canvas";
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        canvas.style.width = Math.floor(cssW) + "px";
        const badge = document.createElement("span");
        badge.className = "pv-pdf-badge"; badge.textContent = `${n} / ${total}`;
        wrap.appendChild(canvas); wrap.appendChild(badge);
        pagesEl.appendChild(wrap);
        const ctx = canvas.getContext("2d", { alpha: false });
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
        activeTask = page.render({ canvasContext: ctx, viewport: vp });
        try { await activeTask.promise; }
        catch (err) {
          activeTask = null;
          if (err && (err.name === "RenderingCancelledException" || /cancel/i.test(String(err.message || "")))) return;
          throw err;
        }
        activeTask = null;
        if (stale(s)) return;
        rendered = n;
        countEl.textContent = `${Math.min(n, total)} / ${total}쪽`;
      }
      updateMore();
    };
    const startFromTop = async () => {
      mySeq++;
      const s = mySeq;
      if (activeTask) { try { activeTask.cancel(); } catch (e) { /* 무시 */ } activeTask = null; }
      pagesEl.innerHTML = ""; rendered = 0; countEl.textContent = `1 / ${total}쪽`; moreEl.hidden = true;
      await drawRange(1, Math.min(STEP, total), s);
    };
    const onResize = () => {
      if (disposed) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (!disposed) startFromTop().catch(() => {}); }, 220);
    };
    moreEl.addEventListener("click", () => {
      if (disposed) return;
      moreEl.disabled = true;
      drawRange(rendered + 1, Math.min(rendered + STEP, total), mySeq).catch(() => { if (!disposed) moreEl.disabled = false; });
    });
    window.addEventListener("resize", onResize);
    cleanup = () => {
      disposed = true; mySeq++;
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      if (activeTask) { try { activeTask.cancel(); } catch (e) { /* 무시 */ } activeTask = null; }
      try { pdf.destroy(); } catch (e) { /* 무시 */ }
    };
    await startFromTop();
  };

  /* ---------- HWP ---------- */
  const renderHwpPreview = async (blob, file, f, body, isCurrent) => {
    if (!window.HwpViewer) throw new Error("한글 문서 뷰어를 불러오지 못했습니다.");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (!isCurrent()) return;
    const res = window.HwpViewer.render(bytes);
    if (!isCurrent()) return;
    if (!res || !res.html || !res.html.replace(/<p[^>]*>(&nbsp;)?<\/p>/g, "").trim()) {
      throw new Error("문서 본문을 읽지 못했습니다");
    }
    body.innerHTML = `<div class="pv-doc-scroll"><div class="preview-doc hwp-doc">${res.html}</div></div>`;
  };

  /* ---------- XLS / XLSX ---------- */
  const ensureSheetJS = () => {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = new URL("vendor/xlsx.full.min.js", document.baseURI).href;
      s.onload = () => (window.XLSX ? resolve(window.XLSX) : reject(new Error("엑셀 변환기를 불러오지 못했습니다.")));
      s.onerror = () => reject(new Error("엑셀 변환기를 불러오지 못했습니다."));
      document.head.appendChild(s);
    });
  };
  const xlsSheets = (buffer) => {
    const XLSX = window.XLSX;
    const wb = XLSX.read(new Uint8Array(buffer), { type: "array", cellDates: false });
    const out = [];
    (wb.SheetNames || []).forEach((name) => {
      const ws = wb.Sheets[name];
      if (!ws) return;
      let html = XLSX.utils.sheet_to_html(ws, { editable: false, header: "", footer: "" });
      const m = /<table[^>]*>([\s\S]*)<\/table>/i.exec(html);
      const inner = m ? m[1] : html;
      out.push({ name, html: `<p class="xls-sheet-name">${U.esc(name)}</p><table class="doc-table xls-table"><tbody>${inner}</tbody></table>` });
    });
    return out;
  };
  const renderXlsxPreview = async (file, f, body, isCurrent) => {
    const blob = await store.downloadBlob(f.path);
    if (!isCurrent()) return;
    let sheets = [];
    if (f.ext === "xls") {
      await ensureSheetJS();
      if (!isCurrent()) return;
      sheets = xlsSheets(await blob.arrayBuffer());
    } else {
      const res = await window.Importer.parseXlsx(await blob.arrayBuffer());
      if (!isCurrent()) return;
      sheets = (res && res.sheets) || [];
    }
    if (!sheets.length) throw new Error("엑셀 문서에서 표시할 시트를 찾지 못했습니다.");
    body.innerHTML = `<div class="pv-doc-scroll"><div class="pv-xlsx">
      <div class="pv-xlsx-tabs" role="tablist" aria-label="엑셀 시트"></div>
      <div class="preview-doc pv-xlsx-doc" id="pvXlsxSheet"></div>
    </div></div>`;
    const scroller = body.querySelector(".pv-doc-scroll");
    const tabsEl = body.querySelector(".pv-xlsx-tabs");
    const sheetEl = body.querySelector("#pvXlsxSheet");
    tabsEl.innerHTML = sheets.map((s, i) =>
      `<button type="button" class="pv-xlsx-tab${i === 0 ? " active" : ""}" data-sheet="${i}" role="tab">${U.esc(s.name || ("시트 " + (i + 1)))}</button>`).join("");
    const show = (i) => {
      const idx = Math.max(0, Math.min(sheets.length - 1, Number(i) || 0));
      tabsEl.querySelectorAll("button[data-sheet]").forEach((b) => b.classList.toggle("active", Number(b.dataset.sheet) === idx));
      sheetEl.innerHTML = sheets[idx].html || "<p><br></p>";
      if (scroller) scroller.scrollTop = 0;
    };
    tabsEl.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-sheet]");
      if (b) show(Number(b.dataset.sheet));
    });
    show(0);
  };

  /* ---------- 열기 ---------- */
  const open = async (input) => {
    // input: { name, ext?, path, size?, mime?, subtitle? }
    const file = Object.assign({}, input);
    file.ext = (file.ext || extOf(file.name) || "").toLowerCase();
    file.kind = kindOfExt(file.ext);
    file.label = file.ext ? file.ext.toUpperCase() : "FILE";
    close();
    const mySeq = ++seq;
    current = file;
    const isCurrent = () => mySeq === seq && current === file;

    $("#pv_name").textContent = file.name || "파일";
    $("#pv_meta").textContent = file.subtitle || [file.size ? U.bytes(file.size) : "", file.ext ? file.ext.toUpperCase() : ""].filter(Boolean).join(" · ");
    $("#pv_ico").className = "pv-ico f-ico " + file.kind;
    $("#pv_ico").innerHTML = `<svg class="ic"><use href="#${iconOfKind(file.kind)}"/></svg>`;
    $("#previewOverlay").hidden = false;
    const body = $("#previewBody");
    body.innerHTML = `<div class="pv-loading"><i></i><span>미리보기를 준비하는 중…</span></div>`;

    try {
      if (file.ext === "pdf") {
        const blob = await store.downloadBlob(file.path);
        if (!isCurrent()) return;
        await renderPdfPreview(blob, file, file, body, isCurrent);
        return;
      }
      if (PREVIEW_IMAGE_EXTS.includes(file.ext)) {
        const url = await store.signedUrl(file.path);
        if (!isCurrent()) return;
        body.innerHTML = `<div class="pv-image-wrap"><img class="pv-image" src="${U.attr(url)}" alt="${U.attr(file.name)}"></div>`;
        const img = body.querySelector("img");
        if (img) img.addEventListener("error", () => { if (isCurrent()) showUnsupported(file, file, "이미지를 불러오지 못했습니다. 원본을 내려받아 확인해 주세요.", isCurrent); });
        return;
      }
      if (file.ext === "hwp") {
        const blob = await store.downloadBlob(file.path);
        if (!isCurrent()) return;
        await renderHwpPreview(blob, file, file, body, isCurrent);
        return;
      }
      if (file.ext === "xlsx" || file.ext === "xls") {
        await renderXlsxPreview(file, file, body, isCurrent);
        return;
      }
      if (PREVIEW_TEXT_EXTS.includes(file.ext)) {
        const blob = await store.downloadBlob(file.path);
        if (!isCurrent()) return;
        const f = new File([blob], file.name, { type: file.mime || blob.type || "application/octet-stream" });
        const res = await window.Importer.parse(f);
        if (!isCurrent()) return;
        body.innerHTML = `<div class="pv-doc-scroll"><div class="preview-doc">${res.html}</div></div>`;
        return;
      }
      showUnsupported(file, file, null, isCurrent);
    } catch (e) {
      console.warn("preview", e);
      if (isCurrent()) showUnsupported(file, file, (e && e.message ? e.message + " · " : "") + unsupportedMsg(file.ext), isCurrent);
    }
  };

  window.Preview = { open, close, download };
})();
