const WORK_TYPES = [
  "PEMASANGAN ALKADURI",
  "PEMASANGAN PROTECTION SLEEVE",
  "PENGGANTIAN PIN ISOLATOR",
  "PENGGANTIAN HANG ISOLATOR",
  "PENGGANTIAN LIGHTING ARRESTER",
  "PENGGANTIAN TRAFO",
  "PENGGANTIAN LBS BOARD",
  "PENGGANTIAN TIANG TM",
  "PENGGANTIAN TIANG TR",
  "PEMANGKASAN POHON",
  "PEMASANGAN ATS (AIR TERMINAL SPLITZEN)",
  "PERBAIKAN TIANG MIRING TM",
  "PERBAIKAN TIANG MIRING TR",
  "PERBAIKAN GROUNDING GARDU (TITIK)",
  "PERBAIKAN GROUNDING LA JTM (TITIK)",
  "RESEGGING JTR",
  "RESEGGING JTM",
  "PERBAIKAN JUMPER JTM",
  "PEMASANGAN GROUNDING GARDU",
  "PEMASANGAN GROUNDING LA JTM",
  "PENGGANTIAN FCO",
  "PERBAIKAN TRECK SCHOR / DRUCK SCHOR",
  "PEMASANGAN TRECK SCHOR / KONTRAMAST",
  "PEMASANGAN PIN COVER",
  "PENYEIMBANGAN BEBAN GARDU",
  "PENGGANTIAN KEDUDUKAN NH FUSE",
  "PENGGANTIAN SAKLAR UTAMA GARDU",
  "PENGGANTIAN PHBTR",
  "PEMBERSIHAN PHBTR",
  "PENGGANTIAN KABEL NAIK DAN TURUN PADA TRAFO DISTRIBUSI",
  "PERBAIKAN SR DERET"
];

const STORAGE_KEY = "lapor-pemeliharaan-reports-v1";
const FOLDER_DB = "lapor-pemeliharaan-folder-db";
const FOLDER_STORE = "settings";
const FOLDER_HANDLE_KEY = "reports-folder-handle";
const REPORT_FILE_NAME = "laporan-pemeliharaan.json";
const form = document.querySelector("#reportForm");
const typeList = document.querySelector("#typeList");
const typeSearch = document.querySelector("#typeSearch");
const reportList = document.querySelector("#reportList");
const emptyState = document.querySelector("#emptyState");
const reportSearch = document.querySelector("#reportSearch");
let toastTimer;
let reportDirectoryHandle = null;
let fileWriteQueue = Promise.resolve();

function loadReports() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

let reports = loadReports();

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function renderTypes(query = "") {
  const matching = WORK_TYPES.filter((type) => type.toLowerCase().includes(query.trim().toLowerCase()));
  typeList.innerHTML = matching.length
    ? matching.map((type) => `<label class="type-option"><input type="radio" name="workType" value="${escapeHTML(type)}" required><span class="radio-dot"></span><span>${escapeHTML(type)}</span></label>`).join("")
    : '<p class="no-types">Jenis pekerjaan tidak ditemukan.</p>';
  document.querySelector("#typeCount").textContent = `${matching.length} dari ${WORK_TYPES.length} jenis pekerjaan`;
}

function formatDateParts(value) {
  if (!value) return { day: "—", rest: "Tanpa tanggal" };
  const date = new Date(`${value}T00:00:00`);
  return {
    day: new Intl.DateTimeFormat("id-ID", { day: "2-digit" }).format(date),
    rest: new Intl.DateTimeFormat("id-ID", { month: "short", year: "numeric" }).format(date)
  };
}

function renderReports(query = "") {
  const term = query.trim().toLowerCase();
  const filtered = reports.filter((report) => [report.type, report.location, report.asset, report.reporter, report.status, report.description]
    .some((value) => String(value || "").toLowerCase().includes(term)));

  reportList.innerHTML = filtered.map((report) => {
    const state = report.status === "Selesai" ? "done" : report.status === "Dalam proses" ? "progress" : "waiting";
    const date = formatDateParts(report.workDate);
    const volume = report.volume ? `${escapeHTML(report.volume)} ${escapeHTML(report.volumeUnit || "unit")}` : "";
    const material = report.materialCount !== "" && report.materialCount != null ? `${escapeHTML(report.materialCount)} item` : "";
    const quantities = volume || material
      ? `<p class="report-quantities">${volume ? `<span class="qty">Volume <strong>${volume}</strong></span>` : ""}${material ? `<span class="qty">Material <strong>${material}</strong></span>` : ""}</p>`
      : "";

    return `
      <article class="report-card is-${state}">
        <time class="report-date" datetime="${escapeHTML(report.workDate || "")}"><strong>${escapeHTML(date.day)}</strong><span>${escapeHTML(date.rest)}</span></time>
        <div class="report-main">
          <span class="status-badge status-${state}">${escapeHTML(report.status)}</span>
          <h3>${escapeHTML(report.type)}</h3>
          <p class="report-location"><svg class="icon" aria-hidden="true"><use href="#i-pin"></use></svg><span>${escapeHTML(report.location)}${report.asset ? ` <span class="asset-separator">·</span> ${escapeHTML(report.asset)}</span>` : ""}</p>
          ${quantities}
          ${report.description ? `<p class="report-description">${escapeHTML(report.description)}</p>` : ""}
          <p class="report-reporter">Dilaporkan oleh <strong>${escapeHTML(report.reporter)}</strong></p>
        </div>
        <button class="delete-button" type="button" data-delete="${escapeHTML(report.id)}" aria-label="Hapus laporan ${escapeHTML(report.type)}" title="Hapus laporan"><svg class="icon" aria-hidden="true"><use href="#i-trash"></use></svg></button>
      </article>`;
  }).join("");

  emptyState.hidden = reports.length > 0;
  reportList.hidden = filtered.length === 0;
  if (reports.length && !filtered.length) {
    reportList.innerHTML = '<p class="no-results">Tidak ada laporan yang cocok dengan pencarian.</p>';
    reportList.hidden = false;
  }
  document.querySelector("#totalCount").textContent = reports.length;
  document.querySelector("#progressCount").textContent = reports.filter((report) => report.status === "Dalam proses").length;
  document.querySelector("#doneCount").textContent = reports.filter((report) => report.status === "Selesai").length;
}

function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3500);
}

function openFolderDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(FOLDER_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(FOLDER_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveFolderHandle(handle) {
  const db = await openFolderDatabase();
  await new Promise((resolve, reject) => {
    const transaction = db.transaction(FOLDER_STORE, "readwrite");
    transaction.objectStore(FOLDER_STORE).put(handle, FOLDER_HANDLE_KEY);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
  });
  db.close();
}

async function getSavedFolderHandle() {
  const db = await openFolderDatabase();
  const handle = await new Promise((resolve, reject) => {
    const request = db.transaction(FOLDER_STORE, "readonly").objectStore(FOLDER_STORE).get(FOLDER_HANDLE_KEY);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return handle;
}

async function writeReportsToFolder() {
  if (!reportDirectoryHandle) return;
  fileWriteQueue = fileWriteQueue.then(async () => {
    const permission = await reportDirectoryHandle.queryPermission({ mode: "readwrite" });
    if (permission !== "granted") throw new Error("Folder belum memberi izin tulis. Pilih folder kembali untuk mengaktifkan penyimpanan.");
    const fileHandle = await reportDirectoryHandle.getFileHandle(REPORT_FILE_NAME, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(`${JSON.stringify(reports, null, 2)}\n`);
    await writable.close();
  });
  return fileWriteQueue;
}

function installFolderStorageControls() {
  const heading = document.querySelector(".reports-heading");
  const search = document.querySelector("#reportSearch")?.closest(".report-search");
  if (!heading || !search || document.querySelector("#chooseReportFolder")) return;

  const controls = document.createElement("div");
  controls.className = "report-controls";
  controls.append(search);
  const button = document.createElement("button");
  button.type = "button";
  button.id = "chooseReportFolder";
  button.className = "folder-button";
  button.textContent = "Pilih folder penyimpanan";
  button.addEventListener("click", chooseReportFolder);
  controls.append(button);
  heading.append(controls);

  const style = document.createElement("style");
  style.textContent = `
    .report-controls{display:flex;gap:8px;align-items:center;width:100%}
    .report-controls .report-search{flex:1;min-width:0}
    .folder-button{min-height:44px;padding:0 12px;border:1px solid #c5d0db;border-radius:6px;background:#fff;color:var(--ink-2);font:600 12px var(--body);cursor:pointer;white-space:nowrap}
    .folder-button:hover{border-color:var(--blue);background:var(--blue-tint)}
    @media(max-width:520px){.report-controls{align-items:stretch;flex-direction:column}.report-controls .report-search{flex:none}.folder-button{width:100%}}
  `;
  document.head.append(style);
}

async function chooseReportFolder() {
  if (!window.showDirectoryPicker) {
    showToast("Pemilihan folder langsung belum didukung browser ini. Gunakan Chrome atau Edge terbaru.");
    return;
  }
  try {
    const handle = await window.showDirectoryPicker({ mode: "readwrite" });
    const permission = await handle.requestPermission({ mode: "readwrite" });
    if (permission !== "granted") {
      showToast("Izin menulis ke folder tidak diberikan.");
      return;
    }

    reportDirectoryHandle = handle;
    await saveFolderHandle(handle);
    try {
      const existingHandle = await handle.getFileHandle(REPORT_FILE_NAME);
      const existingFile = await existingHandle.getFile();
      const existingReports = JSON.parse(await existingFile.text());
      if (!Array.isArray(existingReports)) throw new Error("Isi file bukan daftar laporan.");
      if (reports.length && !window.confirm(`File ${REPORT_FILE_NAME} sudah ada. Ganti isinya dengan ${reports.length} laporan dari browser ini?`)) {
        reportDirectoryHandle = null;
        await saveFolderHandle(null);
        showToast("Pemilihan folder dibatalkan; file yang ada tidak diubah.");
        return;
      }
      if (!reports.length) {
        reports = existingReports;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
        renderReports(reportSearch.value);
      }
    } catch (error) {
      if (error.name !== "NotFoundError") {
        reportDirectoryHandle = null;
        showToast("File laporan di folder tidak dapat dibaca; folder tidak diaktifkan.");
        return;
      }
    }

    await writeReportsToFolder();
    showToast(`Penyimpanan aktif: ${handle.name}/${REPORT_FILE_NAME}`);
  } catch (error) {
    if (error.name !== "AbortError") showToast("Folder gagal dipilih atau tidak dapat ditulis.");
  }
}

// Keep the browser copy as a fallback and mirror updates to the selected local file.
const nativeSetItem = Storage.prototype.setItem;
Storage.prototype.setItem = function (key, value) {
  nativeSetItem.call(this, key, value);
  if (key === STORAGE_KEY && this === window.localStorage && reportDirectoryHandle) {
    writeReportsToFolder().catch((error) => showToast(error.message || "Gagal menyimpan file laporan."));
  }
};

async function restoreFolderStorage() {
  if (!window.showDirectoryPicker || !window.indexedDB) return;
  try {
    const handle = await getSavedFolderHandle();
    if (!handle) return;
    const permission = await handle.queryPermission({ mode: "readwrite" });
    if (permission !== "granted") return;
    reportDirectoryHandle = handle;
    try {
      const fileHandle = await handle.getFileHandle(REPORT_FILE_NAME);
      const file = await fileHandle.getFile();
      const savedReports = JSON.parse(await file.text());
      if (Array.isArray(savedReports)) {
        reports = savedReports;
        nativeSetItem.call(localStorage, STORAGE_KEY, JSON.stringify(reports));
        renderReports(reportSearch.value);
      }
    } catch (error) {
      if (error.name !== "NotFoundError") throw error;
      await writeReportsToFolder();
    }
  } catch {
    reportDirectoryHandle = null;
  }
}

typeSearch.addEventListener("input", () => {
  const selected = form.querySelector('input[name="workType"]:checked')?.value;
  renderTypes(typeSearch.value);
  if (selected) {
    const option = [...form.querySelectorAll('input[name="workType"]')].find((input) => input.value === selected);
    if (option) option.checked = true;
  }
});

reportSearch.addEventListener("input", () => renderReports(reportSearch.value));

typeList.addEventListener("change", (event) => {
  if (event.target.matches('input[name="workType"]')) typeList.querySelectorAll(".type-option").forEach((item) => item.classList.remove("selected"));
  event.target.closest(".type-option")?.classList.add("selected");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const report = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    workDate: data.get("workDate"),
    reporter: data.get("reporter").trim(),
    location: data.get("location").trim(),
    asset: data.get("asset").trim(),
    type: data.get("workType"),
    volume: data.get("volume"),
    volumeUnit: data.get("volumeUnit"),
    materialCount: data.get("materialCount"),
    status: data.get("status"),
    description: data.get("description").trim()
  };
  reports.unshift(report);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch {
    reports.shift();
    showToast("Penyimpanan browser penuh. Hapus data lama lalu coba lagi.");
    return;
  }
  form.reset();
  document.querySelector("#workDate").value = new Date().toLocaleDateString("en-CA");
  typeSearch.value = "";
  renderTypes();
  renderReports(reportSearch.value);
  showToast("Laporan berhasil disimpan.");
  document.querySelector("#reportsTitle").scrollIntoView({ behavior: "smooth", block: "start" });
});

reportList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  reports = reports.filter((report) => report.id !== button.dataset.delete);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  } catch {
    showToast("Laporan tidak dapat dihapus. Periksa penyimpanan browser.");
    return;
  }
  renderReports(reportSearch.value);
  showToast("Laporan dihapus.");
});

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
document.querySelector("#workDate").value = new Date().toLocaleDateString("en-CA");
renderTypes();
renderReports();
installFolderStorageControls();
restoreFolderStorage();
