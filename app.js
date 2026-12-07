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
let toastTimer;

// Keep the report table styles in the existing stylesheet, without changing the page markup.
const reportTableStyles = document.createElement("link");
reportTableStyles.rel = "stylesheet";
reportTableStyles.href = "reports-table.css";
document.head.append(reportTableStyles);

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

function formatDate(value) {
  if (!value) return "Tanggal tidak tersedia";
  const date = new Date(`${value}T00:00:00`);
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function renderReports(query = "") {
  const term = query.trim().toLowerCase();
  const filtered = reports.filter((report) => [report.type, report.location, report.asset, report.reporter, report.status, report.description]
    .some((value) => String(value || "").toLowerCase().includes(term)));

  reportList.innerHTML = filtered.length ? `
    <div class="report-table-wrap">
      <table class="report-table">
        <thead>
          <tr>
            <th scope="col">Tanggal</th>
            <th scope="col">Jenis pekerjaan</th>
            <th scope="col">Lokasi / gardu</th>
            <th scope="col">Volume</th>
            <th scope="col">Jumlah material</th>
            <th scope="col">Status</th>
            <th scope="col">Pelapor</th>
            <th scope="col"><span class="visually-hidden">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          ${filtered.map((report) => `
            <tr>
              <td class="report-date-cell">${escapeHTML(formatDate(report.workDate))}</td>
              <td class="report-type-cell">
                <strong>${escapeHTML(report.type)}</strong>
                ${report.description ? `<span class="report-table-description">${escapeHTML(report.description)}</span>` : ""}
              </td>
              <td class="report-location-cell">
                <span>${escapeHTML(report.location)}</span>
                ${report.asset ? `<small>${escapeHTML(report.asset)}</small>` : ""}
              </td>
              <td>${report.volume ? `${escapeHTML(report.volume)} ${escapeHTML(report.volumeUnit || "unit")}` : "—"}</td>
              <td>${report.materialCount ? escapeHTML(report.materialCount) : "—"}</td>
              <td><span class="status-badge ${report.status === "Selesai" ? "status-done" : report.status === "Dalam proses" ? "status-progress" : "status-waiting"}">${escapeHTML(report.status)}</span></td>
              <td>${escapeHTML(report.reporter)}</td>
              <td class="report-action-cell"><button class="delete-button" type="button" data-delete="${escapeHTML(report.id)}" aria-label="Hapus laporan ${escapeHTML(report.type)}" title="Hapus laporan">×</button></td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>` : "";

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
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  renderReports(reportSearch.value);
  showToast("Laporan telah dihapus.");
});

document.querySelector("#todayLabel").textContent = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
document.querySelector("#workDate").value = new Date().toLocaleDateString("en-CA");
renderTypes();
renderReports();
