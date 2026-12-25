/* =============================================================
   데이터 계층 (Supabase) — sc_* 표 · sc-files 버킷 · 권한
   ============================================================= */
(function () {
  const CFG = window.SC_CONFIG;
  const sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: "sc-auth-token" }
  });

  const S = {
    sb,
    session: null,
    profile: null,
    profiles: [],
    perms: {},              // role -> menu -> {can_view, can_create, can_update, can_delete}
    signedCache: new Map(), // path -> { url, exp }
    listeners: []
  };

  S.emit = (evt) => S.listeners.forEach((fn) => { try { fn(evt); } catch (e) { console.warn(e); } });
  S.on = (evt, fn) => {
    if (typeof evt === "function") S.listeners.push(evt);
    else S.listeners.push((e) => { if (e === evt && typeof fn === "function") fn(e); });
  };

  /* ---------------- 인증 ---------------- */
  S.initAuth = async () => {
    const { data } = await sb.auth.getSession();
    S.session = data.session || null;
    if (S.session) { await S.loadProfile(); await S.loadPerms(); }
    return S.session;
  };

  S.loadProfile = async () => {
    if (!S.session) { S.profile = null; return null; }
    const uid = S.session.user.id;
    let { data, error } = await sb.from("sc_profiles").select("*").eq("id", uid).maybeSingle();
    if (error) { console.warn("profile", error.message); }
    if (!data) {
      const meta = S.session.user.user_metadata || {};
      const name = meta.display_name || meta.name || (S.session.user.email || "").split("@")[0];
      const r = await sb.from("sc_profiles").upsert({ id: uid, email: S.session.user.email, display_name: name, role: "child" }, { onConflict: "id" }).select().maybeSingle();
      if (!r.error) data = r.data;
    }
    S.profile = data || null;
    return S.profile;
  };

  S.loadPerms = async () => {
    const { data, error } = await sb.from("sc_role_permissions").select("*");
    if (error) throw error;
    const map = {};
    (data || []).forEach((r) => { (map[r.role] = map[r.role] || {})[r.menu] = r; });
    S.perms = map;
    return map;
  };

  S.signIn = async (email, password) => {
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    S.session = data.session;
    await S.loadProfile();
    try { await S.loadPerms(); } catch (e) { console.warn("perms", e.message); S.perms = {}; }
    S.emit("auth");
    return S.profile;
  };

  S.signUp = async (email, password, displayName) => {
    const { data, error } = await sb.auth.signUp({
      email: email.trim(), password,
      options: { data: { display_name: displayName } }
    });
    if (error) throw error;
    S.session = data.session || null;
    if (S.session) { await S.loadProfile(); try { await S.loadPerms(); } catch (e) { S.perms = {}; } }
    S.emit("auth");
    return { profile: S.profile, needsConfirm: !data.session };
  };

  S.signOut = async () => {
    try { await sb.auth.signOut(); } catch (e) { /* 무시 */ }
    S.session = null; S.profile = null; S.profiles = []; S.perms = {}; S.signedCache.clear();
    S.emit("auth");
  };

  S.role = () => (S.profile ? S.profile.role : "anon");
  S.isAdmin = () => S.role() === "admin";
  S.displayName = () => (S.profile ? (S.profile.display_name || S.profile.email || "구성원") : "");
  S.roleLabel = (r) => {
    const k = r || S.role();
    return (window.SC_ROLES[k] && window.SC_ROLES[k].label) || k;
  };

  /* ---------------- 권한 판정 (DB RLS 와 같은 기준) ---------------- */
  S.canAct = (menu, act) => {
    if (!S.profile) return false;
    if (S.profile.role === "admin") return true; // 담당 선생님은 항상 전체 허용
    const r = S.perms[S.profile.role];
    const p = r && r[menu];
    return !!(p && p["can_" + act]);
  };
  S.can = (menu) => S.canAct(menu, "view");
  S.canCreate = (menu) => S.canAct(menu, "create");
  S.canUpdate = (menu) => S.canAct(menu, "update");
  S.canDelete = (menu) => S.canAct(menu, "delete");
  S.canAny = (menu) => S.canCreate(menu) || S.canUpdate(menu) || S.canDelete(menu);
  S.menus = () => window.SC_MENUS.filter((m) => S.can(m.id));

  /* 자료실 분류별 권한: 6번은 회계, 8번은 후원 열람 권한도 필요 */
  S.canViewCat = (cat) => {
    const link = window.SC_CAT_LINK[cat];
    if (link && !S.can(link)) return false;
    return S.can("docs");
  };
  S.canUploadCat = (cat) => S.canCreate("docs") && S.canViewCat(cat);

  S.updateMyName = async (name) => {
    const { error } = await sb.from("sc_profiles").update({ display_name: name }).eq("id", S.session.user.id);
    if (error) throw error;
    await S.loadProfile();
    S.emit("auth");
  };

  /* ---------------- 구성원 · 권한 관리 ---------------- */
  S.loadProfiles = async () => {
    const { data, error } = await sb.from("sc_profiles").select("*").order("created_at", { ascending: true });
    if (error) throw error;
    S.profiles = data || [];
    return S.profiles;
  };

  S.setMemberRole = async (id, role) => {
    const { error } = await sb.from("sc_profiles").update({ role }).eq("id", id);
    if (error) throw error;
    await S.loadProfiles();
  };

  S.savePerms = async (role, rows) => {
    const payload = rows.map((r) => ({
      role, menu: r.menu,
      can_view: !!r.can_view, can_create: !!r.can_create, can_update: !!r.can_update, can_delete: !!r.can_delete,
      updated_by: S.session ? S.session.user.id : null, updated_at: new Date().toISOString()
    }));
    const { error } = await sb.from("sc_role_permissions").upsert(payload, { onConflict: "role,menu" });
    if (error) throw error;
    await S.loadPerms();
  };

  S.auditLog = async (limit = 150) => {
    const { data, error } = await sb.from("sc_audit_log").select("*").order("created_at", { ascending: false }).limit(limit);
    if (error) throw error;
    return data || [];
  };

  /* ---------------- 공통 CRUD ---------------- */
  S.list = async (table, { order = "created_at", asc = false, eq = null, ilike = null, limit = null, select = "*" } = {}) => {
    let q = sb.from(table).select(select);
    if (eq) for (const [col, val] of Object.entries(eq)) q = q.eq(col, val);
    if (ilike) for (const [col, val] of Object.entries(ilike)) q = q.ilike(col, `%${val}%`);
    q = q.order(order, { ascending: asc });
    if (limit) q = q.limit(limit);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  };

  S.insert = async (table, row) => {
    const { data, error } = await sb.from(table).insert(row).select().single();
    if (error) throw error;
    return data;
  };

  S.update = async (table, id, patch) => {
    const { data, error } = await sb.from(table).update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data;
  };

  S.remove = async (table, id) => {
    const { error } = await sb.from(table).delete().eq("id", id);
    if (error) throw error;
  };

  /* ---------------- Storage (sc-files, 비공개) ---------------- */
  const safeExt = (name) => {
    const ext = (String(name || "").split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    return ext;
  };

  S.uploadFile = async (prefix, file) => {
    const uid = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
    const ext = safeExt(file.name || "file");
    const path = `${prefix}/${uid}.${ext}`;
    const { error } = await sb.storage.from(CFG.BUCKET).upload(path, file, {
      contentType: file.type || "application/octet-stream", upsert: false
    });
    if (error) throw error;
    return { path, name: file.name || path.split("/").pop(), size: file.size || 0, mime: file.type || "", ext };
  };

  S.removeFile = async (path) => {
    if (!path) return;
    S.signedCache.delete(path);
    try { await sb.storage.from(CFG.BUCKET).remove([path]); } catch (e) { console.warn("removeFile", e); }
  };

  S.signedUrl = async (path, secs = 3600) => {
    if (!path) return "";
    const now = Date.now();
    const c = S.signedCache.get(path);
    if (c && c.exp > now + 30000) return c.url;
    const { data, error } = await sb.storage.from(CFG.BUCKET).createSignedUrl(path, secs);
    if (error) throw error;
    S.signedCache.set(path, { url: data.signedUrl, exp: now + secs * 1000 });
    return data.signedUrl;
  };

  S.downloadBlob = async (path) => {
    const url = await S.signedUrl(path);
    const res = await fetch(url);
    if (!res.ok) throw new Error("파일을 내려받지 못했습니다 (" + res.status + ")");
    return await res.blob();
  };

  /* ---------------- 첨부파일 (sc_attachments) ----------------
     prefix 는 저장소 경로의 첫 칸 = 권한 판정 기준(sc_file_ok):
       공개 범위: notices-public · minutes-public · charter-public · life-public
       비공개:   notices · minutes · charter · life · officers · programs · finance · sponsorship · elections
       자료실:   docs/<분류번호>                                    */
  S.uploadAttach = async (prefix, menu, refId, file, kind) => {
    const up = await S.uploadFile(prefix, file);
    return S.insert("sc_attachments", {
      menu, ref_id: refId || null, kind: kind || "file",
      file_path: up.path, file_name: up.name, file_size: up.size, mime: up.mime, ext: up.ext,
      uploader_name: S.displayName()
    });
  };

  S.listAttach = (menu, refId) => S.list("sc_attachments", { eq: { menu, ref_id: refId }, order: "created_at", asc: true });
  S.listAttachAll = (menu, kind = null) => {
    const eq = { menu };
    if (kind) eq.kind = kind;
    return S.list("sc_attachments", { eq, order: "created_at", asc: true });
  };
  S.removeAttach = async (att) => {
    await S.remove("sc_attachments", att.id);
    await S.removeFile(att.file_path);
  };

  /* 공개 범위(예: 내부용→게시용)가 바뀌면 첨부파일을 새 경로 접두사로 옮긴다 */
  S.reprefixAttachments = async (atts, newPrefix) => {
    for (const a of atts || []) {
      try {
        const blob = await S.downloadBlob(a.file_path);
        const f = new File([blob], a.file_name || "file", { type: a.mime || blob.type || "application/octet-stream" });
        const up = await S.uploadFile(newPrefix, f);
        const { error } = await sb.from("sc_attachments").update({ file_path: up.path, mime: up.mime, file_size: up.size, ext: up.ext }).eq("id", a.id);
        if (error) throw error;
        await S.removeFile(a.file_path);
        a.file_path = up.path;
      } catch (e) { console.warn("reprefix", e); throw e; }
    }
  };

  window.store = S;
  window.sc = sb;
})();
