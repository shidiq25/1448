// Menu infaq yang sama untuk halaman Admin dan Bendahara.
(function () {
  const MARKUP = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div class="bg-white rounded-3xl border-2 border-emerald-200 p-5 shadow-sm">
        <div class="text-xs font-extrabold uppercase tracking-wider text-brand-green mb-1">Infaq Hari Ini</div>
        <div id="displayInfaqToday" class="text-3xl sm:text-4xl font-extrabold text-brand-green tabular-nums">Rp 0</div>
        <div id="displayUpdated" class="text-[11px] text-slate-500 mt-2 font-medium">-</div>
      </div>

      <div class="bg-gradient-to-br from-brand-navyDark to-brand-navy text-white rounded-3xl border-2 border-brand-gold/50 p-5 shadow-sm">
        <div class="text-xs font-extrabold uppercase tracking-wider text-brand-gold mb-1">Saldo Saat Ini</div>
        <div id="displaySaldo" class="text-3xl sm:text-4xl font-extrabold text-brand-gold tabular-nums">Rp 0</div>
        <div class="text-[11px] text-blue-100 mt-2 font-medium">Otomatis bertambah saat infaq ditambahkan</div>
      </div>
    </div>

    <section class="bg-white rounded-3xl border border-brand-border shadow-sm p-5 sm:p-6 space-y-4">
      <div>
        <h2 class="text-lg font-extrabold text-brand-navyDark">Tambah Input Infaq</h2>
        <p class="text-xs sm:text-sm text-slate-500">Masukkan nominal infaq yang diterima; sistem otomatis menambahkannya ke <strong>Infaq Hari Ini</strong> dan <strong>Saldo</strong>.</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div class="sm:col-span-2">
          <label class="block text-sm font-bold text-slate-700 mb-1">Nominal Infaq (Rp)</label>
          <input id="inputNominal" type="number" min="1000" step="1000" placeholder="Contoh: 250000"
            class="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-green outline-none text-lg font-extrabold text-brand-navyDark" />
        </div>
        <div>
          <label class="block text-sm font-bold text-slate-700 mb-1">Keterangan (Opsional)</label>
          <input id="inputNote" type="text" placeholder="Kotak Subuh / Hamba Allah"
            class="w-full px-4 py-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-green outline-none text-sm font-medium" />
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        <button type="button" onclick="addQuickNominal(50000)" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-brand-green border border-emerald-200 text-xs font-bold">+50.000</button>
        <button type="button" onclick="addQuickNominal(100000)" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-brand-green border border-emerald-200 text-xs font-bold">+100.000</button>
        <button type="button" onclick="addQuickNominal(250000)" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-brand-green border border-emerald-200 text-xs font-bold">+250.000</button>
        <button type="button" onclick="addQuickNominal(500000)" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-brand-green border border-emerald-200 text-xs font-bold">+500.000</button>
        <button type="button" onclick="addQuickNominal(1000000)" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-brand-green border border-emerald-200 text-xs font-bold">+1.000.000</button>
      </div>

      <div id="previewBox" class="hidden rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-900 font-semibold flex flex-wrap items-center justify-between gap-2">
        <span>Perkiraan saldo setelah ditambah:</span>
        <span id="previewNewSaldo" class="font-extrabold text-brand-green text-base tabular-nums">Rp 0</span>
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
        <button type="button" onclick="resetInfaqHariIni()" class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold">
          Batalkan Input Hari Ini
        </button>
        <button type="button" onclick="submitInfaq()" class="px-7 py-3 rounded-xl bg-brand-green hover:bg-brand-greenDark text-white text-sm font-extrabold shadow">
          + Tambahkan ke Saldo
        </button>
      </div>
    </section>

    <section class="bg-white rounded-3xl border border-brand-border shadow-sm p-5 sm:p-6 space-y-3">
      <h3 class="text-sm font-extrabold uppercase tracking-wider text-slate-600">Riwayat Input Terakhir</h3>
      <div id="historyList" class="space-y-2 text-sm">
        <div class="text-slate-400 italic text-xs">Belum ada riwayat.</div>
      </div>
    </section>`;
  const $ = id => document.getElementById(id);
  let state = { infaqToday: 0, infaqBalance: 0, infaqUpdated: "", infaqHistory: [] };
    let pin = "", busy = false;

    function formatRupiah(num) {
      return "Rp " + Number(num || 0).toLocaleString("id-ID");
    }


    async function refresh(history) {
      const c = (await Api.load()).config;
      state = {
        infaqToday: c.infaqDate === todayWIB() ? c.infaqToday : 0,
        infaqBalance: c.infaqBalance, infaqUpdated: c.infaqUpdated, infaqHistory: history
      };
      renderUI();
    }



    // busy mencegah tombol terpencet dua kali selagi menunggu server.
    async function write(action, payload, done) {
      if (busy) return;
      busy = true;
      showToast("Menyimpan…");
      try {
        const res = await Api.send(pin, action, payload);
        done();
        await refresh(res.history);
      } catch (e) {
        showToast("Gagal: " + e.message + ". Cek riwayat sebelum mengulang.");
      } finally {
        busy = false;
      }
    }

    function submitInfaq() {
      const amount = Number($("inputNominal").value) || 0;
      if (amount <= 0) return showToast("Masukkan nominal infaq lebih dari 0.");
      const note = $("inputNote").value.trim();
      write("addInfaq", { amount, note }, () => {
        $("inputNominal").value = "";
        $("inputNote").value = "";
        showToast(`Berhasil menambahkan ${formatRupiah(amount)}.`);
      });
    }

    function resetInfaqHariIni() {
      if (!confirm("Batalkan semua input hari ini? Saldo ikut dikurangi.")) return;
      write("resetInfaqToday", {}, () => showToast("Input hari ini dibatalkan."));
    }

    function renderUI() {
      document.getElementById("displayInfaqToday").textContent = formatRupiah(state.infaqToday);
      document.getElementById("displaySaldo").textContent = formatRupiah(state.infaqBalance);
      document.getElementById("displayUpdated").textContent = state.infaqUpdated || "-";

      const histWrap = document.getElementById("historyList");
      if (!state.infaqHistory.length) {
        histWrap.innerHTML = `<div class="text-slate-400 italic text-xs">Belum ada riwayat.</div>`;
      } else {
        histWrap.innerHTML = state.infaqHistory.slice(0, 8).map(item => `
          <div class="flex items-center justify-between gap-3 bg-brand-surface border border-brand-border rounded-xl px-4 py-2.5">
            <div class="min-w-0">
              <div class="font-bold text-brand-navyDark truncate">${esc(item.note)}</div>
              <div class="text-[11px] text-slate-500">${esc(item.time)}</div>
            </div>
            <div class="font-extrabold text-brand-green tabular-nums shrink-0">${formatRupiah(item.amount)}</div>
          </div>
        `).join("");
      }
      updatePreview();
    }

    function updatePreview() {
      const val = Number(document.getElementById("inputNominal").value) || 0;
      const box = document.getElementById("previewBox");
      if (val > 0) {
        box.classList.remove("hidden");
        document.getElementById("previewNewSaldo").textContent = formatRupiah((Number(state.infaqBalance) || 0) + val);
      } else {
        box.classList.add("hidden");
      }
    }

    function addQuickNominal(amount) {
      const input = document.getElementById("inputNominal");
      input.value = (Number(input.value) || 0) + amount;
      updatePreview();
    }

    

  window.Infaq = {
    async mount(el, sessionPin) {
      pin = sessionPin;
      el.innerHTML = MARKUP;
      $("inputNominal").addEventListener("input", updatePreview);
      const res = await Api.send(pin, "login");
      await refresh(res.history);
    },
    async reload() {
      await refresh((await Api.send(pin, "login")).history);
    }
  };
  Object.assign(window, { addQuickNominal, submitInfaq, resetInfaqHariIni });
})();
