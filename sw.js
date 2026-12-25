/* =============================================================
   성애원 아동자치회 공식 운영 앱 · PWA 서비스 워커
   - 같은 출처(앱 셸)만 캐시한다. Supabase(다른 출처) 요청은 그대로 통과.
   - 온라인일 때는 네트워크 우선(항상 최신), 오프라인일 때 캐시 사용.
   ============================================================= */
const CACHE = "sc-v2-20261225a";
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/styles.css?v=20261225a",
  "./js/config.js?v=20261225a",
  "./js/util.js?v=20261225a",
  "./js/store.js?v=20261225a",
  "./js/importer.js?v=20261225a",
  "./js/hwp-viewer.js?v=20261225a",
  "./js/preview.js?v=20261225a",
  "./js/views-core.js?v=20261225a",
  "./js/views-org.js?v=20261225a",
  "./js/views-data.js?v=20261225a",
  "./js/app.js?v=20261225a",
  "./vendor/supabase-js.min.js",
  "./vendor/pako.min.js",
  "./vendor/pdf.min.js",
  "./vendor/pdf.worker.min.js",
  "./vendor/jszip.min.js",
  "./vendor/xlsx.full.min.js",
  "./vendor/mammoth.browser.min.js",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase · 폰트 등은 그대로 네트워크로
  if (url.pathname.indexOf("/supabase/") !== -1) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("offline", { status: 503, statusText: "offline" });
        })
      )
  );
});
