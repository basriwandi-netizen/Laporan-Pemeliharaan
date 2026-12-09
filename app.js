const WORK_TYPES = [
  "PEMASANGAN ALKADURI", "PEMASANGAN PROTECTION SLEEVE", "PENGGANTIAN PIN ISOLATOR",
  "PENGGANTIAN HANG ISOLATOR", "PENGGANTIAN LIGHTING ARRESTER", "PENGGANTIAN TRAFO",
  "PENGGANTIAN LBS BOARD", "PENGGANTIAN TIANG TM", "PENGGANTIAN TIANG TR", "PEMANGKASAN POHON",
  "PEMASANGAN ATS (AIR TERMINAL SPLITZEN)", "PERBAIKAN TIANG MIRING TM", "PERBAIKAN TIANG MIRING TR",
  "PERBAIKAN GROUNDING GARDU (TITIK)", "PERBAIKAN GROUNDING LA JTM (TITIK)", "RESEGGING JTR",
  "RESEGGING JTM", "PERBAIKAN JUMPER JTM", "PEMASANGAN GROUNDING GARDU", "PEMASANGAN GROUNDING LA JTM",
  "PENGGANTIAN FCO", "PERBAIKAN TRECK SCHOR / DRUCK SCHOR", "PEMASANGAN TRECK SCHOR / KONTRAMAST",
  "PEMASANGAN PIN COVER", "PENYEIMBANGAN BEBAN GARDU", "PENGGANTIAN KEDUDUKAN NH FUSE",
  "PENGGANTIAN SAKLAR UTAMA GARDU", "PENGGANTIAN PHBTR", "PEMBERSIHAN PHBTR",
  "PENGGANTIAN KABEL NAIK DAN TURUN PADA TRAFO DISTRIBUSI", "PERBAIKAN SR DERET", "PERBAIKAN SUTM PUTUS",
  "KONFIGURASI SR PELANGGAN"
];

const STORAGE_KEY = "lapor-pemeliharaan-reports-v1";
const form = document.querySelector("#reportForm");
const typeList = document.querySelector("#typeList");
const typeSearch = document.querySelector("#typeSearch");
const reportList = document.querySelector("#reportList");
const emptyState = document.querySelector("#emptyState");
const reportSearch = document.querySelector("#reportSearch");
const selectedTypes = new Set();
const selectedTypeBox = document.createElement("section");
selectedTypeBox.className = "selected-type-box";
selectedTypeBox.setAttribute("aria-labelledby", "selectedTypesTitle");
typeList.insertAdjacentElement("afterend", selectedTypeBox);
let toastTimer;

function loadReports() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch { return []; }
}
let reports = loadReports();

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}
function getReportTypes(report) {
  return Array.isArray(report.types) ? report.types : (report.type ? [String(report.type)] : []);
}
function getReportVolumes(report) {
  return Array.isArray(report.volumes) ? report.volumes : (report.volume ? [{ value: report.volume, unit: report.volumeUnit || "unit" }] : []);
}
function getReportMaterials(report) {
  return Array.isArray(report.materials) ? report.materials : (report.materialCount !== "" && report.materialCount != null && report.materialCount !== 0 ? [report.materialCount] : []);
}

function renderSelectedTypes() {
  const types = [...selectedTypes];
  selectedTypeBox.innerHTML = `
    <div class="selected-type-heading">
      <div><h3 id="selectedTypesTitle">Jenis pekerjaan dipilih</h3><span>${types.length} pekerjaan</span></div>
    </div>
    ${types.length
      ? `<ul class="selected-type-items">${types.map((type) => `<li><span>${escapeHTML(type)}</span><button type="button" class="selected-type-remove" data-remove-type="${escapeHTML(type)}" aria-label="Hapus ${escapeHTML(type)} dari pilihan" title="Hapus pilihan">&times;</button></li>`).join("")}</ul>`
      : '<p class="selected-type-empty">Belum ada jenis pekerjaan dipilih. Pilihan Anda akan muncul di sini.</p>'}`;
}

function renderTypes(query = "") {
  const normalizedQuery = query.trim().toLowerCase();
  const matching = WORK_TYPES.filter((type) => type.toLowerCase().includes(normalizedQuery));
  typeList.innerHTML = matching.length
    ? matching.map((type, index) => `
      <label class="type-option${selectedTypes.has(type) ? " selected" : ""}">
        <input type="checkbox" name="workType" value="${escapeHTML(type)}" id="workType-${index}"${selectedTypes.has(type) ? " checked" : ""}>
        <span class="checkbox-mark" aria-hidden="true"></span><span>${escapeHTML(type)}</span>
      </label>`).join("")
    : '<p class="no-types">Jenis pekerjaan tidak ditemukan.</p>';
  typeList.setAttribute("role", "group");
  typeList.setAttribute("aria-label", "Pilih satu atau beberapa jenis pekerjaan");
  updateTypeCount(matching.length);
  renderSelectedTypes();
}
function updateTypeCount(visibleCount = WORK_TYPES.filter((type) => type.toLowerCase().includes(typeSearch.value.trim().toLowerCase())).length) {
  document.querySelector("#typeCount").textContent = `${selectedTypes.size} dipilih · ${visibleCount} dari ${WORK_TYPES.length} jenis pekerjaan ditampilkan`;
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
  const filtered = reports.filter((report) => {
    const searchable = [...getReportTypes(report), report.location, report.asset, report.reporter, report.description,
      ...getReportVolumes(report).flatMap((volume) => [volume.value, volume.unit]), ...getReportMaterials(report)];
    return searchable.some((value) => String(value || "").toLowerCase().includes(term));
  });
  reportList.innerHTML = filtered.map((report) => {
    const date = formatDateParts(report.workDate);
    const types = getReportTypes(report);
    const typeLabel = types.join(", ");
    const quantityItems = [
      ...getReportVolumes(report).map((item, index) => ({ label: `Volume ${index + 1}`, value: `${item.value} ${item.unit || "unit"}` })),
      ...getReportMaterials(report).map((value, index) => ({ label: `Material ${index + 1}`, value: `${value} item` }))
    ];
    const quantities = quantityItems.length
      ? `<div class="report-quantities">${quantityItems.map((item) => `<span class="qty">${escapeHTML(item.label)} <strong>${escapeHTML(item.value)}</strong></span>`).join("")}</div>` : "";
    return `
      <article class="report-card">
        <time class="report-date" datetime="${escapeHTML(report.workDate)}"><strong>${escapeHTML(date.day)}</strong><span>${escapeHTML(date.rest)}</span></time>
        <div class="report-main">
          <h3>${escapeHTML(typeLabel)}</h3>
          <p class="report-location"><svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg><span>${escapeHTML(report.location)}${report.asset ? ` <span class="asset-separator">·</span> ${escapeHTML(report.asset)}` : ""}</span></p>
          ${quantities}
          ${report.description ? `<p class="report-description">${escapeHTML(report.description)}</p>` : ""}
          <p class="report-reporter">Dilaporkan oleh <strong>${escapeHTML(report.reporter)}</strong></p>
        </div>
        <button class="delete-button" type="button" data-delete="${escapeHTML(report.id)}" aria-label="Hapus laporan ${escapeHTML(typeLabel)}" title="Hapus laporan"><svg class="icon" aria-hidden="true"><use href="#i-trash"/></svg></button>
      </article>`;
  }).join("");
  emptyState.hidden = reports.length > 0;
  reportList.hidden = filtered.length === 0;
  if (reports.length && !filtered.length) {
    reportList.innerHTML = '<p class="no-results">Tidak ada laporan yang cocok dengan pencarian.</p>';
    reportList.hidden = false;
  }
  document.querySelector("#totalCount").textContent = reports.length;
  document.querySelector("#progressCount").textContent = reports.reduce((total, report) => total + getReportTypes(report).length, 0);
  document.querySelector("#doneCount").textContent = reports.reduce((total, report) => total + getReportMaterials(report).length, 0);
}
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

typeSearch.addEventListener("input", () => renderTypes(typeSearch.value));
reportSearch.addEventListener("input", () => renderReports(reportSearch.value));
typeList.addEventListener("change", (event) => {
  const checkbox = event.target;
  if (!checkbox.matches('input[type="checkbox"][name="workType"]')) return;
  if (checkbox.checked) selectedTypes.add(checkbox.value);
  else selectedTypes.delete(checkbox.value);
  checkbox.closest(".type-option")?.classList.toggle("selected", checkbox.checked);
  updateTypeCount();
  renderSelectedTypes();
});
selectedTypeBox.addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove-type]");
  if (!button) return;
  selectedTypes.delete(button.dataset.removeType);
  renderTypes(typeSearch.value);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  if (selectedTypes.size === 0) {
    showToast("Pilih minimal satu jenis pekerjaan.");
    typeSearch.focus();
    return;
  }
  const data = new FormData(form);
  const volumes = Array.from({ length: 8 }, (_, index) => ({ value: data.get(`volume${index + 1}`), unit: data.get(`volumeUnit${index + 1}`) })).filter((item) => item.value !== "");
  const materials = Array.from({ length: 8 }, (_, index) => data.get(`material${index + 1}`)).filter((value) => value !== "");
  const report = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    workDate: data.get("workDate"), reporter: data.get("reporter").trim(), location: data.get("location").trim(),
    asset: data.get("asset").trim(), type: [...selectedTypes].join(", "), types: [...selectedTypes], volumes, materials,
    description: data.get("description").trim()
  };
  reports.unshift(report);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)); }
  catch {
    reports.shift();
    showToast("Penyimpanan browser penuh. Hapus data lama lalu coba lagi.");
    return;
  }
  form.reset();
  selectedTypes.clear();
  document.querySelector("#workDate").value = new Date().toLocaleDateString("en-CA");
  typeSearch.value = "";
  renderTypes();
  renderReports(reportSearch.value);
  showToast("Laporan disimpan.");
  document.querySelector("#reportsTitle").scrollIntoView({ behavior: "smooth", block: "start" });
});

reportList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;
  reports = reports.filter((report) => report.id !== button.dataset.delete);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  renderReports(reportSearch.value);
  showToast("Laporan dihapus.");
});

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
document.querySelector("#workDate").value = new Date().toLocaleDateString("en-CA");
renderTypes();
renderReports();

// Export each selected job as its own Excel row so multiple jobs appear vertically.
document.addEventListener("click", (event) => {
  const exportButton = event.target.closest("#exportExcel");
  if (!exportButton) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!window.XLSX) {
    showToast("Fitur Excel tidak dapat dimuat. Periksa koneksi internet lalu coba lagi.");
    return;
  }
  if (!reports.length) {
    showToast("Belum ada laporan untuk diekspor.");
    return;
  }
  const rows = reports.flatMap((report) => {
    const types = getReportTypes(report);
    const volumes = getReportVolumes(report);
    const materials = getReportMaterials(report);
    const rowCount = Math.max(types.length, volumes.length, materials.length, 1);
    return Array.from({ length: rowCount }, (_, index) => ({
      "Tanggal pekerjaan": report.workDate || "", "Petugas pelapor": report.reporter || "",
      "Lokasi / alamat": report.location || "", "Gardu / penyulang": report.asset || "",
      "Jenis pekerjaan": types[index] || "", "Volume pekerjaan": volumes[index]?.value || "",
      "Satuan volume": volumes[index]?.unit || "", "Jumlah material": materials[index] ?? "",
      "Uraian pekerjaan / material": report.description || ""
    }));
  });
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = [{ wch: 18 }, { wch: 24 }, { wch: 32 }, { wch: 24 }, { wch: 48 }, { wch: 18 }, { wch: 16 }, { wch: 18 }, { wch: 50 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan Pemeliharaan");
  XLSX.writeFile(workbook, `laporan-pemeliharaan-${new Date().toLocaleDateString("en-CA")}.xlsx`);
  showToast("File Excel berhasil diunduh.");
}, true);
