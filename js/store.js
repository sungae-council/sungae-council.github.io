/* =============================================================
   데이터 계층 (Supabase) — sc_* 표 · sc-files 버킷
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
    signedCache: new Map(), // path -> { url, exp }
    listeners: []
  };

  S.emit = (evt) => S.listeners.forEach((fn) => { try { fn(evt); } catch (e) { console.warn(e); } });
  S.on = (fn) => S.listeners.push(fn);

  /* ---------------- 인증 ---------------- */
  S.initAuth = async () => {
    const { data } = await sb.auth.getSession();
    S.session = data.session || null;
    if (S.session) await S.loadProfile();
    return S.session;
  };

  S.loadProfile = async () => {
    if (!S.session) { S.profile = null; return null; }
    const uid = S.session.user.id;
    let { data, error } = await sb.from("sc_profiles").select("*").eq("id", uid).maybeSingle();
    if (error) { console.warn("profile", error.message); }
    if (!data) {
      // 트리거가 늦게 만든 경우 한 번 더 시도, 없으면 직접 만들기(권한 오류 가능)
      const meta = S.session.user.user_metadata || {};
      const name = meta.display_name || meta.name || (S.session.user.email || "").split("@")[0];
      const r = await sb.from("sc_profiles").upsert({ id: uid, email: S.session.user.email, display_name: name, role: "child" }, { onConflict: "id" }).select().maybeSingle();
      if (!r.error) data = r.data;
    }
    S.profile = data || null;
    return S.profile;
  };

  S.signIn = async (email, password) => {
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    S.session = data.session;
    await S.loadProfile();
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
    if (S.session) await S.loadProfile();
    S.emit("auth");
    return { profile: S.profile, needsConfirm: !data.session };
  };

  S.signOut = async () => {
    try { await sb.auth.signOut(); } catch (e) { /* 무시 */ }
    S.session = null; S.profile = null; S.profiles = []; S.signedCache.clear();
    S.emit("auth");
  };

  S.role = () => (S.profile ? S.profile.role : "anon");
  S.displayName = () => (S.profile ? (S.profile.display_name || S.profile.email || "구성원") : "");
  S.roleLabel = (r) => {
    const k = r || S.role();
    return (window.SC_ROLES[k] && window.SC_ROLES[k].label) || k;
  };
  S.can = (perm) => {
    const list = window.SC_PERMS[perm];
    return !!list && list.includes(S.role());
  };
  S.canUploadDoc = (cat) => S.can("docs") || (S.role() === "treasurer" && Number(cat) === 6);

  S.updateMyName = async (name) => {
    const { error } = await sb.from("sc_profiles").update({ display_name: name }).eq("id", S.session.user.id);
    if (error) throw error;
    await S.loadProfile();
    S.emit("auth");
  };

  /* ---------------- 프로필 목록 ---------------- */
  S.loadProfiles = async () => {
    const { data, error } = await sb.from("sc_profiles").select("*").order("created_at", { ascending: true });
    if (error) throw error;
    S.profiles = data || [];
    return S.profiles;
  };

  S.updateProfileRole = async (id, patch) => {
    const { error } = await sb.from("sc_profiles").update(patch).eq("id", id);
    if (error) throw error;
    await S.loadProfiles();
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
  const safeName = (name) => {
    const ext = (String(name || "").split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    return ext;
  };

  S.uploadFile = async (prefix, file, customName) => {
    const uid = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now());
    const ext = safeName(file.name || customName || "file");
    const path = `${prefix}/${uid}.${ext}`;
    const { error } = await sb.storage.from(CFG.BUCKET).upload(path, file, {
      contentType: file.type || "application/octet-stream", upsert: false
    });
    if (error) throw error;
    return { path, name: file.name || customName || path.split("/").pop(), size: file.size || 0, mime: file.type || "", ext };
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

  /* ---------------- RPC ---------------- */
  S.approvalCreate = async (title, content, category) => {
    const { data, error } = await sb.rpc("sc_approval_create", { p_title: title, p_content: content || "", p_category: category || "일반" });
    if (error) throw error;
    return data;
  };
  S.approvalAct = async (id, action, comment) => {
    const { data, error } = await sb.rpc("sc_approval_act", { p_id: id, p_action: action, p_comment: comment || "" });
    if (error) throw error;
    return data;
  };
  S.approvalDelete = async (id) => {
    const { error } = await sb.rpc("sc_approval_delete", { p_id: id });
    if (error) throw error;
  };

  window.store = S;
  window.sc = sb;
})();
