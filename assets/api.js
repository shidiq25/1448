// Koneksi bersama ke Apps Script untuk ketiga halaman.
(function () {
  const CACHE = "masjid_al_iman_cache_v1";

  function url() {
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(window.API_URL || "")) {
      throw new Error("URL Apps Script belum diisi di assets/config.js");
    }
    return window.API_URL;
  }

  async function parse(res) {
    if (!res.ok) throw new Error("Server menjawab " + res.status);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "Gagal");
    return data;
  }

  window.Api = {
    cached() {
      try { return JSON.parse(localStorage.getItem(CACHE)); } catch (_) { return null; }
    },
    async load() {
      const data = await parse(await fetch(url(), { cache: "no-store", signal: AbortSignal.timeout(20000) }));
      try { localStorage.setItem(CACHE, JSON.stringify(data)); } catch (_) {}
      return data;
    },
    // Body dikirim sebagai text/plain (bawaan fetch) agar tidak kena preflight CORS.
    async send(pin, action, payload = {}) {
      return parse(await fetch(url(), { method: "POST", body: JSON.stringify({ pin, action, ...payload }) }));
    }
  };

  window.esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.todayWIB = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
})();
