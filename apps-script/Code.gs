/**
 * BACKEND - PAPAN INFORMASI DIGITAL MASJID AL-IMAN (Krapyak, Triharjo, Sleman)
 *
 * PASANG:
 * 1. Buat Google Sheet BARU -> Extensions -> Apps Script.
 * 2. Project Settings -> Time zone: (GMT+07:00) Jakarta.
 * 3. Hapus kode bawaan, paste seluruh file ini, Save.
 * 4. Project Settings -> Script Properties, tambahkan:
 *      ADMIN_PIN      (minimal 6 karakter)
 *      BENDAHARA_PIN  (minimal 6 karakter)
 * 5. Tambah file skrip "DataAwal", paste isi DataAwal.gs, lalu jalankan setupSheets sekali.
 * 6. Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone).
 * 7. Salin URL /exec ke assets/config.js.
 *
 * JANGAN menulis PIN di dalam kode ini atau di repo GitHub.
 */

const TZ = "Asia/Jakarta";
const SHEETS = {
  CONFIG: ["KEY", "VALUE"],
  JADWAL: ["TANGGAL", "HARI", "KULIAH_SUBUH", "SNACK_TAKJIL", "SNACK_TADARUS"],
  INFAQ_LOG: ["WAKTU", "NOMINAL", "KETERANGAN"],
  AGENDA: ["NO", "NAMA_KEGIATAN", "JADWAL"],
  PANITIA: ["NO", "JABATAN", "ANGGOTA"],
  MEDIA: ["TYPE", "TITLE", "URL"]
};
const PRAYERS = ["Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"];

/* ---------- SETUP ---------- */

const SEED_CONFIG = [
  ["logoUrl", ""],
  ["activeDate", ""],          // kosong = otomatis hari ini. Isi YYYY-MM-DD hanya untuk uji coba.
  ["kotaId", ""],              // kosong = dicari otomatis (Sleman)
  ["infaqToday", 0],
  ["infaqDate", ""],
  ["infaqBalance", 0],         // isi saldo awal yang sebenarnya lewat panel admin
  ["infaqUpdated", ""],
  ["tickerText", "Selamat datang di Masjid Al-Iman, Krapyak, Triharjo, Sleman • Mari semarakkan Ramadhan 1448 H dengan Sholat Berjamaah, Tadarus Al-Qur'an, dan Infaq Terbaik • Mohon lurus dan rapatkan shaf serta nonaktifkan nada dering ponsel selama berada di dalam masjid."],
  ["specialEvents", "Belum ada kegiatan khusus."],
  ["timer_Subuh_iqomah", 10], ["timer_Subuh_sholat", 8],
  ["timer_Dzuhur_iqomah", 7], ["timer_Dzuhur_sholat", 7],
  ["timer_Ashar_iqomah", 7], ["timer_Ashar_sholat", 7],
  ["timer_Maghrib_iqomah", 5], ["timer_Maghrib_sholat", 6],
  ["timer_Isya_iqomah", 7], ["timer_Isya_sholat", 10]
];

/** Aman dijalankan ulang: hanya mengisi tab yang masih kosong. */
function setupSheets() {
  // Data awal ada di file DataAwal.gs (tidak disimpan di repo publik).
  const seeds = {
    CONFIG: SEED_CONFIG,
    JADWAL: typeof SEED_JADWAL === "undefined" ? [] : SEED_JADWAL,
    AGENDA: typeof SEED_AGENDA === "undefined" ? [] : SEED_AGENDA,
    PANITIA: typeof SEED_PANITIA === "undefined" ? [] : SEED_PANITIA
  };
  Object.keys(SHEETS).forEach(name => {
    const sh = getSheet(name);
    if (sh.getLastRow() > 0) return;
    const rows = [SHEETS[name]].concat(seeds[name] || []);
    const range = sh.getRange(1, 1, rows.length, rows[0].length);
    if (name === "JADWAL") sh.getRange("A:A").setNumberFormat("@");
    if (name === "INFAQ_LOG") sh.getRange("A:A").setNumberFormat("@");
    range.setValues(rows);
    sh.setFrozenRows(1);
  });
}

function getSheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

/* ---------- ENDPOINT ---------- */

/** Publik, hanya baca. Riwayat infaq sengaja TIDAK dikirim di sini. */
function doGet() {
  try {
    return json({
      ok: true,
      config: readConfig(),
      jadwal: readJadwal(),
      agenda: readRows("AGENDA").filter(r => r[1]).map(r => ({ no: r[0], nama: String(r[1]), jadwal: String(r[2]) })),
      panitia: readRows("PANITIA").filter(r => r[1]).map(r => ({
        jabatan: String(r[1]),
        anggota: String(r[2]).split(",").map(s => s.trim()).filter(Boolean)
      })),
      media: readRows("MEDIA").filter(r => r[2]).map(r => ({ type: String(r[0] || "image"), title: String(r[1]), url: String(r[2]) }))
    });
  } catch (err) {
    return json({ ok: false, error: err.message });
  }
}

/** Semua penulisan wajib PIN. */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    lock.waitLock(20000);
    const role = checkPin(body.pin);

    switch (body.action) {
      case "login":           return json({ ok: true, role: role, history: readHistory() });
      case "addInfaq":        return json(addInfaq(body));
      case "resetInfaqToday": return json(resetInfaqToday());
      case "saveConfig":      requireAdmin(role); return json(saveConfig(body.config || {}));
      case "saveMedia":       requireAdmin(role); return json(saveMedia(body.media));
      case "uploadPhoto":     requireAdmin(role); return json(uploadPhoto(body));
      default: throw new Error("Action tidak dikenal.");
    }
  } catch (err) {
    return json({ ok: false, error: err.message });
  } finally {
    lock.releaseLock();
  }
}

/* ---------- AUTH ---------- */

function checkPin(pin) {
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get("pinFails")) || 0;
  if (fails >= 10) throw new Error("Terlalu banyak PIN salah. Coba lagi 10 menit.");

  const props = PropertiesService.getScriptProperties();
  const admin = props.getProperty("ADMIN_PIN");
  const bendahara = props.getProperty("BENDAHARA_PIN");
  if (!admin || !bendahara) throw new Error("PIN belum diatur di Script Properties.");

  if (pin === admin) return "admin";
  if (pin === bendahara) return "bendahara";
  cache.put("pinFails", String(fails + 1), 600);
  throw new Error("PIN salah.");
}

function requireAdmin(role) {
  if (role !== "admin") throw new Error("Hanya admin yang boleh mengubah ini.");
}

/* ---------- WRITE ---------- */

function today() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd"); }
function nowLabel() { return Utilities.formatDate(new Date(), TZ, "dd/MM/yyyy HH:mm 'WIB'"); }

/** Cegah teks dari pengguna dibaca Sheets sebagai rumus. */
function safe(v) {
  return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
}

function addInfaq(body) {
  const amount = Math.round(Number(body.amount));
  if (!(amount > 0)) throw new Error("Nominal harus lebih dari 0.");
  const note = String(body.note || "Infaq Jamaah").slice(0, 100);

  const cfg = readConfig();
  const todayTotal = (cfg.infaqDate === today() ? Number(cfg.infaqToday) || 0 : 0) + amount;
  const balance = (Number(cfg.infaqBalance) || 0) + amount;
  const time = nowLabel();

  writeConfig({ infaqToday: todayTotal, infaqDate: today(), infaqBalance: balance, infaqUpdated: "Update terakhir: " + time });
  getSheet("INFAQ_LOG").appendRow([time, amount, safe(note)]);
  return { ok: true, history: readHistory() };
}

/** Untuk koreksi salah input hari ini. Saldo ikut dikurangi supaya tetap cocok. */
function resetInfaqToday() {
  const cfg = readConfig();
  const wrong = cfg.infaqDate === today() ? Number(cfg.infaqToday) || 0 : 0;
  const time = nowLabel();
  writeConfig({ infaqToday: 0, infaqDate: today(), infaqBalance: (Number(cfg.infaqBalance) || 0) - wrong, infaqUpdated: "Update terakhir: " + time });
  if (wrong) getSheet("INFAQ_LOG").appendRow([time, -wrong, "Koreksi: batalkan input hari ini"]);
  return { ok: true, history: readHistory() };
}

function saveConfig(updates) {
  const allowed = SEED_CONFIG.map(r => r[0]);
  const clean = {};
  Object.keys(updates).forEach(k => { if (allowed.indexOf(k) >= 0) clean[k] = updates[k]; });
  // "Infaq hari ini" = total hari ini. Selisihnya ikut masuk ke saldo,
  // kecuali saldo juga diisi manual pada simpan yang sama.
  if ("infaqToday" in clean) {
    const cfg = readConfig();
    const before = cfg.infaqDate === today() ? Number(cfg.infaqToday) || 0 : 0;
    const diff = (Number(clean.infaqToday) || 0) - before;
    clean.infaqDate = today();
    if (!("infaqBalance" in clean)) clean.infaqBalance = (Number(cfg.infaqBalance) || 0) + diff;
    if (diff) getSheet("INFAQ_LOG").appendRow([nowLabel(), diff, "Input admin"]);
  }
  if ("infaqToday" in clean || "infaqBalance" in clean) clean.infaqUpdated = "Update terakhir: " + nowLabel();
  writeConfig(clean);
  return { ok: true };
}

function saveMedia(items) {
  if (!Array.isArray(items)) throw new Error("Data media tidak valid.");
  const rows = items
    .filter(m => /^https:\/\//i.test(String(m.url || "")))
    .map(m => [m.type === "video" ? "video" : "image", safe(String(m.title || "")), String(m.url)]);
  const sh = getSheet("MEDIA");
  sh.clearContents();
  const all = [SHEETS.MEDIA].concat(rows);
  sh.getRange(1, 1, all.length, 3).setValues(all);
  return { ok: true };
}

const FOLDER_NAME = "Foto Papan Masjid Al-Iman";

/** Jalankan sekali dari editor untuk memberi izin Google Drive. */
function izinkanDrive() {
  getPhotoFolder();
}

function getPhotoFolder() {
  const found = DriveApp.getFoldersByName(FOLDER_NAME);
  return found.hasNext() ? found.next() : DriveApp.createFolder(FOLDER_NAME);
}

function uploadPhoto(body) {
  const data = String(body.data || "");
  if (!data || data.length > 4000000) throw new Error("Foto kosong atau terlalu besar.");
  const blob = Utilities.newBlob(Utilities.base64Decode(data), "image/jpeg", "foto-" + Date.now() + ".jpg");
  const file = getPhotoFolder().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { ok: true, url: "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w1920" };
}

function writeConfig(updates) {
  const sh = getSheet("CONFIG");
  const keys = sh.getDataRange().getValues().map(r => String(r[0]).trim());
  Object.keys(updates).forEach(k => {
    let row = keys.indexOf(k) + 1;
    if (!row) { keys.push(k); row = keys.length; sh.getRange(row, 1).setValue(k); }
    const cell = sh.getRange(row, 2);
    if (typeof updates[k] === "string") cell.setNumberFormat("@"); // tanggal tetap teks
    cell.setValue(safe(updates[k]));
  });
}

/* ---------- READ ---------- */

function readRows(name) { return getSheet(name).getDataRange().getValues().slice(1); }

function asDate(v) {
  if (v instanceof Date) {
    return Utilities.formatDate(v, SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone(), "yyyy-MM-dd");
  }
  return String(v).trim();
}

function readConfig() {
  const out = {};
  readRows("CONFIG").forEach(r => {
    const k = String(r[0]).trim();
    if (k) out[k] = r[1] instanceof Date ? asDate(r[1]) : r[1];
  });
  return out;
}

function readJadwal() {
  return readRows("JADWAL").filter(r => r[0]).map(r => ({
    date: asDate(r[0]),
    hari: String(r[1]).trim().toUpperCase(),
    kuliahSubuh: String(r[2]).trim(),
    takjil: String(r[3]).split(";").map(s => s.trim()).filter(Boolean),
    tadarus: String(r[4]).trim()
  })).sort((a, b) => a.date.localeCompare(b.date));
}

function readHistory() {
  return readRows("INFAQ_LOG").slice(-15).reverse().map(r => ({
    time: String(r[0]), amount: Number(r[1]) || 0, note: String(r[2])
  }));
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
