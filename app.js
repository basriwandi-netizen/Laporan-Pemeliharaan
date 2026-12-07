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
const form = document.querySelector("#reportForm");
const typeList = document.querySelector("#typeList");
const typeSearch = document.querySelector("#typeSearch");
const reportList = document.querySelector("#reportList");
const emptyState = document.querySelector("#emptyState");
const reportSearch = document.querySelector("#reportSearch");
const selectedTypes = new Set();
let toastTimer;

// Load the extra checkbox styles without changing the existing page layout.
const multiSelectStyles = document.createElement("link");
multiSelectStyles.rel = "stylesheet";
multiSelectStyles.href = "multi-select.css";
document.head.append(multiSelectStyles);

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

function getReportTypes(report) {
  if (Array.isArray(report.types)) return report.types;
  return report.type ? [String(report.type)] : [];
}

function renderTypes(query = "") {
  const normalizedQuery = query.trim().toLowerCase();
  const matching = WORK_TYPES.filter((type) => type.toLowerCase().includes(normalizedQuery));
  typeList.setAttribute("role", "group");
  typeList.setAttribute("aria-label", "Pilih satu atau beberapa jenis pekerjaan");
  typeList.innerHTML = matching.length
    ? matching.map((type, index) => `
      <label class="type-option${selectedTypes.has(type) ? " selected" : ""}">
        <input type="checkbox" name="workType" value="${escapeHTML(type)}" id="workType-${index}"${selectedTypes.has(type) ? " checked" : ""}>
        <span class="radio-dot" aria-hidden="true"></span>
        <span>${escapeHTML(type)}</span>
      </label>`).join("")
    : '<p class="no-types">Jenis pekerjaan tidak ditemukan.</p>';
  document.querySelector("#typeCount").textContent = `${selectedTypes.size} dipilih · ${matching.length} dari ${WORK_TYPES.length} jenis pekerjaan ditampilkan`;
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
  const filtered = reports.filter((report) => [
    ...getReportTypes(report), report.location, report.asset, report.reporter, report.status, report.description
  ].some((value) => String(value || "").toLowerCase().includes(term)));

  reportList.innerHTML = filtered.map((report) => {
    const state = report.status === "Selesai" ? "done" : report.status === "Dalam proses" ? "progress" : "waiting";
    const date = formatDateParts(report.workDate);
    const volume = report.volume ? `${escapeHTML(report.volume)} ${escapeHTML(report.volumeUnit || "unit")}` : "";
    const material = report.materialCount !== "" && report.materialCount != null ? `${escapeHTML(report.materialCount)} item` : "";
    const quantities = volume || material
      ? `<p class="report-quantities">${volume ? `<span class="qty">Volume <strong>${volume}</strong></span>` : ""}${material ? `<span class="qty">Material <strong>${material}</strong></span>` : ""}</p>`
      : "";
    const typeLabel = getReportTypes(report).join(", ");
    return `
    <article class="report-card is-${state}">
      <time class="report-date" datetime="${escapeHTML(report.workDate)}"><strong>${escapeHTML(date.day)}</strong><span>${escapeHTML(date.rest)}</span></time>
      <div class="report-main">
        <span class="status-badge status-${state}">${escapeHTML(report.status)}</span>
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
  document.querySelector("#progressCount").textContent = reports.filter((report) => report.status === "Dalam proses").length;
  document.querySelector("#doneCount").textContent = reports.filter((report) => report.status === "Selesai").length;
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
  if (!event.target.matches('input[name="workType"]')) return;
  if (event.target.checked) selectedTypes.add(event.target.value);
  else selectedTypes.delete(event.target.value);
  event.target.closest(".type-option")?.classList.toggle("selected", event.target.checked);
  document.querySelector("#typeCount").textContent = `${selectedTypes.size} dipilih · ${WORK_TYPES.filter((type) => type.toLowerCase().includes(typeSearch.value.trim().toLowerCase())).length} dari ${WORK_TYPES.length} jenis pekerjaan ditampilkan`;
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  if (!selectedTypes.size) {
    showToast("Pilih minimal satu jenis pekerjaan.");
    typeSearch.focus();
    return;
  }

  const data = new FormData(form);
  const types = [...selectedTypes];
  const report = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    workDate: data.get("workDate"),
    reporter: data.get("reporter").trim(),
    location: data.get("location").trim(),
    asset: data.get("asset").trim(),
    type: types.join(", "),
    types,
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
