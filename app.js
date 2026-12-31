/* =========================================================
 * Project Experience Database — v3 design
 * Live Google Sheets sync, tag filters, dark/light mode,
 * and Excel export of filtered results.
 * ========================================================= */

// ----- Config -----
const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQU3eZ65_KRWXgfiYikF83dGBvyg4ybR_tD-tgLUCTR7FX9hcWjpqQ0Ce0BYMXY_XPw8gECunSkslfz/pub?gid=0&single=true&output=csv";

const COL = {
  id: "ID",
  agency: "NAMA AGENSI",
  title: "TAJUK KONTRAK",
  contractNo: "NO SST/KONTRAK/LO",
  tahun: "Tahun",
  startDate: "TARIKH BERKUATKUASA",
  endDate: "TARIKH TAMAT",
  value: "NILAI (RM)",
  officer: "Nama Pegawai",
  phone: "Telefon",
  bidang: "KOD BIDANG",
  tags: "TAG",
  company: "SYARIKAT",
  equipment: "Equipment",
  link: "Link",
};

// ----- DOM -----
const $ = (id) => document.getElementById(id);
const els = {
  grid: $("resultsGrid"),
  loading: $("loadingState"),
  error: $("errorState"),
  errorMsg: $("errorMessage"),
  noResults: $("noResults"),
  search: $("searchInput"),
  clearBtn: $("clearBtn"),
  filterTags: $("filterTags"),
  activeFilter: $("activeFilter"),
  activeFilterText: $("activeFilterText"),
  totalCount: $("totalCount"),
  statusDot: $("statusDot"),
  statTotal: $("statTotal"),
  statClients: $("statClients"),
  statTags: $("statTags"),
  statShowing: $("statShowing"),
  infiniteSentinel: $("infiniteSentinel"),
  loadMoreBar: $("loadMoreBar"),
  loadedRange: $("loadedRange"),
  loadMoreBtn: $("loadMoreBtn"),
  lastSync: $("lastSync"),
  themeToggle: $("themeToggle"),
  exportBtn: $("exportBtn"),
  refreshBtn: $("refreshBtn"),
  refreshIcon: $("refreshIcon"),
  retryBtn: $("retryBtn"),
  clearAllBtn: $("clearAllBtn"),
  // Partner page
  pagePengalaman: $("pagePengalaman"),
  pagePartner: $("pagePartner"),
  navPengalaman: $("navPengalaman"),
  navPartner: $("navPartner"),
  partnerSearch: $("partnerSearchInput"),
  partnerClearBtn: $("partnerClearBtn"),
  partnerFilterTags: $("partnerFilterTags"),
  partnerActiveFilter: $("partnerActiveFilter"),
  partnerActiveFilterText: $("partnerActiveFilterText"),
  partnerGrid: $("partnerGrid"),
  partnerLoading: $("partnerLoadingState"),
  partnerError: $("partnerErrorState"),
  partnerErrorMsg: $("partnerErrorMessage"),
  partnerRetryBtn: $("partnerRetryBtn"),
  partnerNoResults: $("partnerNoResults"),
  partnerClearAllBtn: $("partnerClearAllBtn"),
  pStatTotal: $("pStatTotal"),
  pStatBrands: $("pStatBrands"),
  pStatTags: $("pStatTags"),
  pStatShowing: $("pStatShowing"),
};

// ----- Partner config & state -----
const PARTNER_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vT-GH3bbJjhR-nWwpWkFv_1P4ThD8DQuIwbEGKUTffZpk6Ezx3Cukl-qosha71dYmrjoXC7qrAptKt9/pub?gid=0&single=true&output=csv";

const PCOL = {
  id: "company_id",
  name: "company_name",
  website: "website",
  email: "general_email",
  phone: "general_phone",
  sales: "sales_person",
  salesEmail: "sales_email",
  salesPhone: "sales_phone",
  address: "office_address",
  brands: "brand_carry",
  tags: "tags",
  credit: "credit_term",
};

const partnerState = {
  records: [],
  tags: [],
  loaded: false, // lazy: only fetch when the Partner page is first opened
  query: "",
  activeTags: [],
};

// ----- State -----
const state = {
  records: [],
  tags: [],
  years: [],
  owners: [],
  query: "",
  activeTags: [], // multi-select
  activeYear: null,
  activeOwner: null,
};

// Sentinel value used in the dropdown to represent blank SYARIKAT cells
// (rows where ownership hasn't been assigned yet). Stored separately so the
// export still writes a blank, never the literal word.
const UNASSIGNED = "__unassigned__";

/* ================= Theme ================= */

function initTheme() {
  const saved = localStorage.getItem("theme");
  const preferred = window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
  setTheme(saved || preferred);
}

// Pre-built inline SVGs (Lucide sun/moon paths) so toggling the theme
// never needs to re-run lucide.createIcons() over the whole document.
const THEME_ICONS = {
  sun: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>',
  moon: '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>',
};

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  els.themeToggle.innerHTML = theme === "dark" ? THEME_ICONS.sun : THEME_ICONS.moon;
}

function setThemeSmooth(theme) {
  const root = document.documentElement;
  root.classList.add("theme-fading");
  // Fade out, swap theme at the opacity midpoint, fade back in.
  setTimeout(() => {
    setTheme(theme);
    requestAnimationFrame(() =>
      setTimeout(() => root.classList.remove("theme-fading"), 60)
    );
  }, 180);
}

els.themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  setThemeSmooth(current === "dark" ? "light" : "dark");
});

/* ================= Data ================= */

// Inline SVG icons (Lucide 0.462.0, ISC license) — avoids re-running
// lucide.createIcons() over ~1,700 card icons on every search keystroke.
const ICONS = {
  "file-text":
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>',
  calendar:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>',
  hash:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/></svg>',
  user:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  phone:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  bookmark:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>',
  download:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M20 6 9 17l-5-5"/></svg>',
  globe:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>',
  mail:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
  "map-pin":
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>',
  wallet:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>',
  "external-link":
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="ICLASS"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
};

function icon(name, cls) {
  return (ICONS[name] || "").replace("ICLASS", cls || "w-3 h-3");
}

function clean(v) {
  return (v || "").toString().trim();
}

function splitList(v) {
  return clean(v)
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// The sheet stores values like "$409,608.17" — display as RM instead.
function formatRM(v) {
  const s = clean(v);
  if (!s) return "";
  return s.replace(/^\$\s*/, "RM ");
}

// Normalize every date variant in the sheet to "DD/Mon/YY".
// Handles: "05/Jan/18", "4/Aug/23", "17/Sep/2025", "1/23/2018", "4/30/2019".
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function formatDate(v) {
  const s = clean(v);
  if (!s) return "";

  // Case 1: "D/Mon/YY", "DD/Mon/YY", "D/Mon/YYYY" (month as name)
  let m = s.match(/^(\d{1,2})\/([A-Za-z]{3,})\/(\d{2,4})$/);
  if (m) {
    const day = m[1].padStart(2, "0");
    const monIdx = MONTHS.findIndex(
      (mo) => mo.toLowerCase() === m[2].slice(0, 3).toLowerCase()
    );
    if (monIdx === -1) return s; // unknown month name — leave as-is
    const yr = m[3].length === 4 ? m[3].slice(2) : m[3];
    return `${day}/${MONTHS[monIdx]}/${yr}`;
  }

  // Case 2: legacy numeric "M/D/YYYY" (e.g. 1/23/2018, 4/30/2019)
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const month = parseInt(m[1], 10);
    const day = parseInt(m[2], 10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${String(day).padStart(2, "0")}/${MONTHS[month - 1]}/${m[3].slice(2)}`;
    }
  }

  return s; // anything else — display unchanged
}

async function loadCSVFrom(url) {
  const fullUrl = url + (url.includes("?") ? "&" : "?") + "_cb=" + Date.now();
  try {
    const res = await fetch(fullUrl);
    if (res.ok) return await res.text();
  } catch (e) {
    console.warn("Direct fetch failed, trying proxy fallback...", e);
  }
  // Fallback for file:// or strict networks
  const proxy = "https://api.allorigins.win/raw?url=" + encodeURIComponent(fullUrl);
  const res = await fetch(proxy);
  if (!res.ok) throw new Error("HTTP " + res.status + " via proxy");
  return await res.text();
}

async function loadCSVText() {
  return loadCSVFrom(SHEET_CSV_URL);
}

/* Raw CSV cache for stale-while-revalidate (instant paint on repeat visits,
   immediately replaced by fresh Google Sheets data in the background). */
const CACHE_KEYS = {
  projects: "sts_csv_cache_projects_v1",
  partners: "sts_csv_cache_partners_v1",
};

function readCachedCSV(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return obj && typeof obj.csv === "string" && obj.csv ? obj.csv : null;
  } catch (e) {
    return null;
  }
}

function writeCachedCSV(key, csv) {
  try {
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), csv }));
  } catch (e) {
    // Storage full or disabled (private mode) — cache is purely an accelerator.
  }
}

// Parses and validates projects CSV, then atomically updates state so a
// failed/invalid response never clobbers data already on screen.
function parseProjectsCSV(csvText) {
  if (/^\s*<(!doctype|html)/i.test(csvText)) {
    throw new Error(
      "Google Sheets returned a web page instead of CSV data. The sheet may have been unpublished — re-publish it via File → Share → Publish to web."
    );
  }

  // Skip any blank rows above the real header row
  const lines = csvText.split(/\r?\n/);
  const idx = lines.findIndex((l) => l.includes(COL.title));
  if (idx === -1) {
    throw new Error(
      "Could not find the header row (TAJUK KONTRAK) in the published CSV. Check that the sheet columns are intact and it is published as CSV."
    );
  }
  const body = idx > 0 ? lines.slice(idx).join("\n") : csvText;

  const parsed = Papa.parse(body, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  const records = parsed.data
    .filter((row) => clean(row[COL.title]))
    .map((row, rowIndex) => ({
      _rowIndex: rowIndex, // position in the sheet; higher = added later
      id: clean(row[COL.id]),
      agency: clean(row[COL.agency]),
      title: clean(row[COL.title]),
      contractNo: clean(row[COL.contractNo]),
      tahun: clean(row[COL.tahun]),
      startDate: formatDate(row[COL.startDate]),
      endDate: formatDate(row[COL.endDate]),
      value: formatRM(row[COL.value]),
      officer: clean(row[COL.officer]),
      phone: clean(row[COL.phone]),
      bidang: clean(row[COL.bidang]),
      tags: splitList(row[COL.tags]),
      company: clean(row[COL.company]),
      equipment: splitList(row[COL.equipment]),
      link: clean(row[COL.link]),
    }))
    // Newest projects first: bottom-most rows in the Google Sheet on top.
    .sort((a, b) => b._rowIndex - a._rowIndex);

  // Precompute the lowercase search haystack per record once —
  // avoids rebuilding it for every record on every keystroke.
  records.forEach((r) => {
    r._haystack = [
      r.id, r.agency, r.title, r.contractNo, r.tahun, r.value, r.officer,
      r.phone, r.bidang, r.company, r.startDate, r.endDate, r.link,
      ...r.tags, ...r.equipment,
    ]
      .join(" ")
      .toLowerCase();
  });

  // Zero valid records almost certainly means something is wrong —
  // a healthy sheet has hundreds. Fail loudly instead of showing an
  // empty-but-green page that looks like the data vanished.
  if (records.length === 0) {
    throw new Error(
      "The sheet loaded but contained no valid project rows. " +
        "Check that the TAJUK KONTRAK column has data."
    );
  }

  // Collect unique tags with counts
  const tagCount = {};
  records.forEach((r) =>
    r.tags.forEach((t) => {
      tagCount[t] = (tagCount[t] || 0) + 1;
    })
  );
  const tags = Object.keys(tagCount)
    .sort((a, b) => tagCount[b] - tagCount[a])
    .map((t) => ({ name: t, count: tagCount[t] }));

  // Collect unique years (numeric descending)
  const years = [...new Set(records.map((r) => r.tahun).filter(Boolean))]
    .sort((a, b) => b - a);

  // Collect unique owners (non-blank, alphabetical). Blanks are tracked
  // separately so the "Unassigned" option appears only when such rows exist.
  const realOwners = [...new Set(records.map((r) => r.company).filter(Boolean))].sort();
  const unassignedCount = records.filter((r) => !r.company).length;
  const owners = realOwners.map((o) => ({ name: o, isBlank: false }));
  if (unassignedCount > 0)
    owners.push({ name: "Unassigned", isBlank: true, count: unassignedCount });

  state.records = records;
  state.tags = tags;
  state.years = years;
  state.owners = owners;
}

let projectsFetchSeq = 0;
async function fetchProjects(forceRefresh = false) {
  const seq = ++projectsFetchSeq;
  let showingCached = false;

  if (!forceRefresh) {
    const cached = readCachedCSV(CACHE_KEYS.projects);
    if (cached && typeof Papa !== "undefined") {
      try {
        parseProjectsCSV(cached);
        showReady();
        els.grid.classList.add("no-anim");
        renderAll(true);
        setDot("bg-amber-500");
        els.lastSync.textContent = "Updating from Google Sheets...";
        showingCached = true;
      } catch (e) {
        // Outdated/incompatible cache — ignore and load fresh below.
      }
    }
  }

  if (!showingCached) showLoading();

  try {
    if (typeof Papa === "undefined") throw new Error("CSV parser (PapaParse) failed to load from CDN. Check connection/ad-blocker.");
    const csvText = await loadCSVText();
    if (seq !== projectsFetchSeq) return; // superseded by a newer request
    parseProjectsCSV(csvText);
    writeCachedCSV(CACHE_KEYS.projects, csvText);
    showReady();
    renderAll(showingCached); // background sync keeps scroll & loaded batches
  } catch (err) {
    if (seq !== projectsFetchSeq) return;
    if (showingCached) {
      console.warn("Background sync failed; showing cached data:", err);
      setDot("bg-amber-500");
      els.statusDot.classList.remove("pulse-dot");
      els.lastSync.textContent = "Showing cached data (couldn't reach Google Sheets)";
    } else {
      console.error("Data load failed:", err);
      showError(err);
    }
  }
}

// Header refresh forces a fresh network load of the current page's data.
let isRefreshingPage = false;
async function refreshCurrentPage() {
  if (isRefreshingPage) return;
  isRefreshingPage = true;
  els.refreshIcon.classList.add("animate-spin");
  try {
    // Each fetch function handles its own errors and updates its tab's UI.
    if (currentRoute() === "partner") await fetchPartners(true);
    else await fetchProjects(true);
  } finally {
    isRefreshingPage = false;
    els.refreshIcon.classList.remove("animate-spin");
  }
}

/* ================= Filtering ================= */

function getFiltered() {
  const q = state.query.toLowerCase();
  return state.records.filter((r) => {
    // Year filter
    if (state.activeYear && r.tahun !== state.activeYear) return false;

    // Owner filter — supports the "Unassigned" pseudo-owner
    if (state.activeOwner) {
      if (state.activeOwner === UNASSIGNED) {
        if (r.company) return false;
      } else if (r.company !== state.activeOwner) return false;
    }

    // Multi-tag filter: record must have ALL selected tags
    if (
      state.activeTags.length > 0 &&
      !state.activeTags.every((sel) =>
        r.tags.some((t) => t.toLowerCase() === sel.toLowerCase())
      )
    )
      return false;

    if (!q) return true;

    const haystack = r._haystack;

    if (q.startsWith('"') && q.endsWith('"') && q.length > 2)
      return haystack.includes(q.slice(1, -1));
    if (q.includes(" or ")) {
      const terms = q.split(" or ").map((t) => t.trim()).filter(Boolean);
      return terms.some((t) => haystack.includes(t));
    }
    return q.split(/\s+/).every((w) => haystack.includes(w));
  });
}

/* ================= Rendering ================= */

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function highlight(text) {
  const safe = escapeHtml(text || "");
  const q = state.query.trim();
  if (!q) return safe;
  let out = safe;
  q.split(/\s+/)
    .filter((w) => w.length > 1)
    .forEach((word) => {
      const re = new RegExp(
        "(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")",
        "gi"
      );
      out = out.replace(re, "<mark>$1</mark>");
    });
  return out;
}

function renderFilterTags() {
  const btn = (label, active, count) =>
    `<button class="tag flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${active ? "active" : ""}" data-tagfilter="${escapeHtml(
      label
    )}">${active ? icon("check", "w-3 h-3 inline -mt-0.5") + " " : ""}${escapeHtml(label)}${count != null ? ` <span class="ml-1 opacity-50">${count}</span>` : ""}</button>`;

  let html = btn("All", state.activeTags.length === 0, state.records.length);
  state.tags.forEach((t) => {
    html += btn(t.name, state.activeTags.includes(t.name), t.count);
  });
  els.filterTags.innerHTML = html;
}

/* Custom listbox dropdown (ARIA listbox pattern, keyboard + type-ahead support) */
const openDropdowns = new Set();

function closeAllDropdowns(except) {
  openDropdowns.forEach((d) => {
    if (d !== except) d.close(false);
  });
}

function createFilterDropdown({ rootId, defaultLabel, onSelect }) {
  const root = $(rootId);
  const btn = root.querySelector(".dd-trigger");
  const valueEl = btn.querySelector(".dd-value");
  const clearBtn = btn.querySelector(".dd-clear");
  const menu = root.querySelector(".dd-menu");

  let items = [];
  let activeValue = "";
  let isOpen = false;
  let focusedIndex = -1;
  let typeBuffer = "";
  let typeTimer = null;

  const optionEls = () => Array.from(menu.querySelectorAll('[role="option"]'));

  function focusOption(i) {
    const opts = optionEls();
    if (!opts.length) { focusedIndex = -1; return; }
    focusedIndex = (i + opts.length) % opts.length;
    opts.forEach((el, idx) => {
      el.classList.toggle("focused", idx === focusedIndex);
    });
    opts[focusedIndex].focus({ preventScroll: true });
    opts[focusedIndex].scrollIntoView({ block: "nearest" });
  }

  function renderMenu() {
    menu.innerHTML = items.map((it, i) => {
      const selected = it.value === activeValue;
      return `<div class="dd-option" role="option" aria-selected="${selected}" data-idx="${i}" tabindex="-1">
        <span class="dd-check">${icon("check", "w-3.5 h-3.5")}</span>
        <span class="dd-label">${escapeHtml(it.label)}</span>
        ${it.count != null ? `<span class="dd-count">${it.count}</span>` : ""}
      </div>`;
    }).join("");
  }

  function syncTrigger() {
    const current = items.find((it) => it.value === activeValue);
    valueEl.textContent = activeValue && current ? current.label : defaultLabel;
    btn.classList.toggle("has-value", !!activeValue);
    clearBtn.classList.toggle("hidden", !activeValue);
  }

  function update(nextItems, nextActive) {
    items = nextItems;
    activeValue = nextActive || "";
    renderMenu();
    syncTrigger();
    if (isOpen) {
      focusOption(Math.max(0, items.findIndex((it) => it.value === activeValue)));
    }
  }

  function open(target) {
    if (isOpen) return;
    closeAllDropdowns(api);
    isOpen = true;
    openDropdowns.add(api);
    menu.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    const selIdx = items.findIndex((it) => it.value === activeValue);
    const idx = target === "last" ? items.length - 1 : selIdx >= 0 ? selIdx : 0;
    focusOption(idx);
  }

  function close(returnFocus) {
    if (!isOpen) return;
    isOpen = false;
    openDropdowns.delete(api);
    menu.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    focusedIndex = -1;
    typeBuffer = "";
    if (returnFocus) btn.focus({ preventScroll: true });
  }

  function choose(value) {
    close(true);
    onSelect(value || null);
  }

  btn.addEventListener("click", () => {
    if (isOpen) close(false);
    else open();
  });

  clearBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    onSelect(null);
  });

  menu.addEventListener("mousedown", (e) => e.preventDefault());
  menu.addEventListener("click", (e) => {
    const opt = e.target.closest(".dd-option");
    if (opt) choose(items[Number(opt.dataset.idx)].value);
  });

  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        close(true);
      }
      return;
    }
    if (e.key === "Tab") {
      // Return focus to the trigger so Tab continues to the next control outside.
      if (isOpen) { close(false); btn.focus({ preventScroll: true }); }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!isOpen) open();
      else focusOption(focusedIndex + 1);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!isOpen) open("last");
      else focusOption(focusedIndex - 1);
      return;
    }
    if (isOpen && (e.key === "Home" || e.key === "End")) {
      e.preventDefault();
      focusOption(e.key === "Home" ? 0 : items.length - 1);
      return;
    }
    if (isOpen && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (focusedIndex >= 0) choose(items[focusedIndex].value);
      return;
    }
    // Type-ahead: jump to first option matching typed prefix
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!isOpen) open();
      clearTimeout(typeTimer);
      typeBuffer += e.key.toLowerCase();
      typeTimer = setTimeout(() => { typeBuffer = ""; }, 600);
      const match = items.findIndex((it) =>
        it.label.toLowerCase().startsWith(typeBuffer)
      );
      if (match !== -1) focusOption(match);
    }
  });

  document.addEventListener("click", (e) => {
    if (isOpen && !root.contains(e.target)) close(false);
  });

  const api = { update, close, isOpen: () => isOpen };
  return api;
}

const yearDropdown = createFilterDropdown({
  rootId: "yearDropdown",
  defaultLabel: "All Years",
  onSelect: (val) => {
    state.activeYear = val;
    renderAll();
  },
});

const ownerDropdown = createFilterDropdown({
  rootId: "ownerDropdown",
  defaultLabel: "All Owners",
  onSelect: (val) => {
    state.activeOwner = val;
    renderAll();
  },
});

function renderYearFilter() {
  const items = [{ value: "", label: "All Years", count: state.records.length }];
  state.years.forEach((y) => {
    const count = state.records.filter((r) => r.tahun === y).length;
    items.push({ value: y, label: String(y), count });
  });
  yearDropdown.update(items, state.activeYear || "");
}

function renderOwnerFilter() {
  const items = [{ value: "", label: "All Owners", count: state.records.length }];
  state.owners.forEach((o) => {
    const count = o.isBlank
      ? o.count
      : state.records.filter((r) => r.company === o.name).length;
    items.push({
      value: o.isBlank ? UNASSIGNED : o.name,
      label: o.isBlank ? "Unassigned" : o.name,
      count,
    });
  });
  ownerDropdown.update(items, state.activeOwner || "");
}

function companyBadge(company) {
  if (!company) return "";
  return `<span class="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium border" style="background: var(--tag-bg); border-color: var(--tag-border); color: var(--tag-text);">${escapeHtml(company)}</span>`;
}

function metaRow(iconName, label, value, useHighlight) {
  if (!value) return "";
  const v = useHighlight ? highlight(value) : escapeHtml(value);
  return `
    <div class="flex items-start gap-1.5">
      ${icon(iconName, "w-3 h-3 faint mt-0.5 flex-shrink-0")}
      <span class="text-[11px] faint w-20 flex-shrink-0">${label}</span>
      <span class="text-xs muted flex-1">${v}</span>
    </div>`;
}

function linkBtn(link) {
  if (!link) return "";
  const url = /^https?:\/\//i.test(link) ? link : "https://" + link;
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="link-btn" title="Open link: ${escapeHtml(link)}">
    ${icon("download", "w-3.5 h-3.5")}
  </a>`;
}

function cardHtml(r, i) {
  const delay = Math.min(i * 40, 400);
  const period = [r.startDate, r.endDate].filter(Boolean).join(" → ");
  const tags = r.tags
    .map(
      (t) =>
        `<button class="tag px-2 py-0.5 rounded text-[10px] font-medium" data-tag="${escapeHtml(t)}">${highlight(t)}</button>`
    )
    .join("");
  const equipment = r.equipment
    .map(
      (e) =>
        `<span class="equip-chip px-2 py-0.5 rounded text-[10px] font-medium">${highlight(e)}</span>`
    )
    .join("");

  return `
  <div class="project-card rounded-2xl p-6 flex flex-col fade-in-up" style="animation-delay: ${delay}ms">
    <div class="flex items-start justify-between gap-2 mb-3">
      <span class="text-[11px] faint uppercase tracking-wider font-medium leading-snug">${highlight(r.agency)}</span>
      <span class="flex items-center gap-1.5 flex-shrink-0">
        ${r.tahun ? `<span class="text-[11px] faint font-mono">${escapeHtml(r.tahun)}</span>` : ""}
        ${linkBtn(r.link)}
        ${companyBadge(r.company)}
      </span>
    </div>

    <h3 class="text-base font-medium mb-2 leading-snug">${highlight(r.title)}</h3>

    ${r.value ? `<div class="text-sm font-semibold mb-3" style="color: var(--accent-text);">${escapeHtml(r.value)}</div>` : ""}

    <div class="flex flex-col gap-1.5 mb-4 flex-1">
      ${metaRow("file-text", "Contract No", r.contractNo, true)}
      ${metaRow("calendar", "Period", period)}
      ${metaRow("hash", "Kod Bidang", r.bidang, true)}
      ${metaRow("user", "Pegawai", r.officer)}
      ${metaRow("phone", "Telefon", r.phone)}
      ${r.id ? metaRow("bookmark", "ID", r.id, true) : ""}
    </div>

    ${equipment ? `<div class="flex flex-wrap gap-1.5 mb-3">${equipment}</div>` : ""}
    ${tags ? `<div class="flex flex-wrap gap-1.5 pt-3" style="border-top: 1px solid var(--border);">${tags}</div>` : ""}
  </div>`;
}

// Track whether the initial data render already animated — subsequent
// re-renders (search/filter) swap cards instantly via the .no-anim class.
let hasAnimatedOnce = false;

// Progressive rendering (infinite scroll): draw PAGE_SIZE cards at a time
// and append more on scroll. Search/filters still run on all records.
const PAGE_SIZE = 30;
let currentFiltered = [];
let renderedCount = 0;

function updateLoadMoreUI() {
  const total = currentFiltered.length;
  const done = renderedCount >= total;
  els.loadMoreBar.classList.toggle("hidden", total === 0);
  els.loadMoreBtn.classList.toggle("hidden", done);
  els.loadedRange.textContent = done
    ? `Showing all ${total} project${total === 1 ? "" : "s"}`
    : `Showing ${renderedCount} of ${total} projects`;
  els.infiniteSentinel.classList.toggle("hidden", done || total === 0);
}

function appendNextBatch() {
  if (renderedCount >= currentFiltered.length) return;
  const next = currentFiltered.slice(renderedCount, renderedCount + PAGE_SIZE);
  els.grid.insertAdjacentHTML("beforeend", next.map(cardHtml).join(""));
  renderedCount += next.length;
  updateLoadMoreUI();
}

function renderAll(preserveView = false) {
  const filtered = getFiltered();
  currentFiltered = filtered;
  const prevScrollY = window.scrollY;
  renderedCount = preserveView
    ? Math.min(Math.max(PAGE_SIZE, renderedCount), filtered.length)
    : Math.min(PAGE_SIZE, filtered.length);

  // Stats
  const uniqueAgencies = new Set(state.records.map((r) => r.agency).filter(Boolean)).size;
  els.totalCount.textContent = state.records.length;
  els.statTotal.textContent = state.records.length;
  els.statClients.textContent = uniqueAgencies;
  els.statTags.textContent = state.tags.length;
  els.statShowing.textContent = filtered.length;

  renderFilterTags();
  renderYearFilter();
  renderOwnerFilter();
  updateActiveFilter();

  // Grid / empty state
  if (filtered.length === 0) {
    els.grid.innerHTML = "";
    els.noResults.classList.remove("hidden");
  } else {
    els.noResults.classList.add("hidden");
    els.grid.innerHTML = filtered.slice(0, renderedCount).map(cardHtml).join("");
  }
  updateLoadMoreUI();

  // Let this render animate, then disable animations for future re-renders.
  if (preserveView || hasAnimatedOnce) els.grid.classList.add("no-anim");
  else {
    hasAnimatedOnce = true;
    setTimeout(() => els.grid.classList.add("no-anim"), 800);
  }
  if (preserveView) window.scrollTo(0, prevScrollY);
}

function updateActiveFilter() {
  const parts = [];
  if (state.activeOwner) {
    parts.push(
      "owner: " + (state.activeOwner === UNASSIGNED ? "Unassigned" : state.activeOwner)
    );
  }
  if (state.activeYear) parts.push(`year: ${state.activeYear}`);
  if (state.activeTags.length > 0) parts.push(`tags: ${state.activeTags.join(" + ")}`);
  if (state.query) parts.push(`"${state.query}"`);
  if (parts.length) {
    els.activeFilter.classList.remove("hidden");
    els.activeFilterText.textContent = parts.join("  •  ");
  } else {
    els.activeFilter.classList.add("hidden");
  }
}

/* ================= UI states ================= */

function setDot(cls) {
  els.statusDot.className = "w-1.5 h-1.5 rounded-full pulse-dot " + cls;
}

function showLoading() {
  els.loading.classList.remove("hidden");
  els.error.classList.add("hidden");
  els.grid.classList.add("hidden");
  els.noResults.classList.add("hidden");
  setDot("bg-amber-500");
}

function showReady() {
  els.loading.classList.add("hidden");
  els.error.classList.add("hidden");
  els.grid.classList.remove("hidden");
  setDot("bg-emerald-500");
  els.lastSync.textContent =
    "Last synced " +
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function showError(err) {
  els.loading.classList.add("hidden");
  els.error.classList.remove("hidden");
  setDot("bg-rose-500");
  let hint = err && err.message ? err.message : String(err);
  if (location.protocol === "file:") {
    hint +=
      " — Note: opening via file:// is restricted by browsers. Serve with a local server (python -m http.server) or deploy to GitHub/Cloudflare Pages.";
  }
  els.errorMsg.textContent = hint;
}

/* ================= Export ================= */

// SheetJS is lazy-loaded on first use instead of shipping ~900KB to every
// visitor. The SRI hash is preserved on the dynamically injected script tag.
const XLSX_URL =
  "https://cdn.sheetjs.com/xlsx-0.20.2/package/dist/xlsx.full.min.js";
const XLSX_SRI = "sha384-gx12pQMMYnabkTgbCHqqrT65RwDnXI/f/dU2H9JUmT0KUeiMF5bf+yroQBmX0Nuk";
let xlsxPromise = null;

function loadXLSX() {
  if (typeof XLSX !== "undefined") return Promise.resolve();
  if (!xlsxPromise) {
    xlsxPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = XLSX_URL;
      s.integrity = XLSX_SRI;
      s.crossOrigin = "anonymous";
      s.onload = () => resolve();
      s.onerror = () => {
        xlsxPromise = null; // allow retry on next click
        reject(new Error("Excel library (SheetJS) could not be loaded from the CDN"));
      };
      document.head.appendChild(s);
    });
  }
  return xlsxPromise;
}

async function exportFiltered() {
  const filtered = getFiltered();
  if (filtered.length === 0) {
    alert("No results to export.");
    return;
  }

  const rows = filtered.map((r) => ({
    ID: r.id,
    "NAMA AGENSI": r.agency,
    "TAJUK KONTRAK": r.title,
    "NO SST/KONTRAK/LO": r.contractNo,
    Tahun: r.tahun,
    "TARIKH BERKUATKUASA": r.startDate,
    "TARIKH TAMAT": r.endDate,
    "NILAI (RM)": r.value,
    "Nama Pegawai": r.officer,
    Telefon: r.phone,
    "KOD BIDANG": r.bidang,
    TAG: r.tags.join(", "),
    SYARIKAT: r.company,
    Equipment: r.equipment.join(", "),
    Link: r.link,
  }));

  const stamp = new Date().toISOString().slice(0, 10);
  const nameParts = [];
  if (state.activeOwner)
    nameParts.push(state.activeOwner === UNASSIGNED ? "Unassigned" : state.activeOwner);
  if (state.activeYear) nameParts.push(state.activeYear);
  if (state.activeTags.length > 0)
    nameParts.push(state.activeTags.map((t) => t.replace(/[^\w-]+/g, "-")).join("-"));
  const namePart = nameParts.length ? "_" + nameParts.join("_") : "";

  // Prefer real Excel when SheetJS is available; fall back to CSV.
  // SheetJS (~900KB) is only downloaded on the first Export click.
  const needXlsxLoad = typeof XLSX === "undefined";
  if (needXlsxLoad) {
    els.exportBtn.disabled = true;
    els.exportBtn.style.opacity = ".6";
    els.exportBtn.style.cursor = "wait";
    els.exportBtn.title = "Loading Excel exporter...";
  }
  try {
    await loadXLSX();
  } catch (err) {
    console.warn("XLSX load failed, falling back to CSV:", err.message);
  } finally {
    if (needXlsxLoad) {
      els.exportBtn.disabled = false;
      els.exportBtn.style.opacity = "";
      els.exportBtn.style.cursor = "";
      els.exportBtn.title = "Export filtered results to Excel";
    }
  }

  if (typeof XLSX !== "undefined") {
    const ws = XLSX.utils.json_to_sheet(rows);
    ws["!cols"] = [
      { wch: 8 },  { wch: 34 }, { wch: 60 }, { wch: 22 }, { wch: 8 },
      { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 24 }, { wch: 14 },
      { wch: 18 }, { wch: 28 }, { wch: 10 }, { wch: 30 }, { wch: 34 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Experience");
    XLSX.writeFile(wb, `experience_export${namePart}_${stamp}.xlsx`);
  } else {
    const headers = Object.keys(rows[0]);
    const esc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const csv = [
      headers.map(esc).join(","),
      ...rows.map((r) => headers.map((h) => esc(r[h])).join(",")),
    ].join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `experience_export${namePart}_${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

/* ================= Partner page ================= */

function splitPartnerList(v) {
  return clean(v)
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parsePartnersCSV(csvText) {
  if (/^\s*<(!doctype|html)/i.test(csvText)) {
    throw new Error("Google Sheets returned a web page instead of CSV data for the partner sheet.");
  }
  const lines = csvText.split(/\r?\n/);
  const idx = lines.findIndex((l) => l.includes(PCOL.name));
  if (idx === -1) throw new Error("Could not find the header row (company_name) in the partner CSV.");
  const body = idx > 0 ? lines.slice(idx).join("\n") : csvText;

  const parsed = Papa.parse(body, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  const records = parsed.data
    .filter((row) => clean(row[PCOL.name]))
    .map((row) => ({
      id: clean(row[PCOL.id]),
      name: clean(row[PCOL.name]),
      website: clean(row[PCOL.website]),
      email: clean(row[PCOL.email]),
      phone: clean(row[PCOL.phone]),
      sales: splitPartnerList(row[PCOL.sales]),
      salesEmail: splitPartnerList(row[PCOL.salesEmail]),
      salesPhone: splitPartnerList(row[PCOL.salesPhone]),
      address: clean(row[PCOL.address]),
      brands: splitPartnerList(row[PCOL.brands]),
      tags: splitPartnerList(row[PCOL.tags]),
      credit: clean(row[PCOL.credit]),
    }));

  if (records.length === 0) {
    throw new Error("The partner sheet loaded but contained no valid rows (company_name column is empty).");
  }

  // Unique tags with counts
  const tagCount = {};
  records.forEach((r) =>
    r.tags.forEach((t) => {
      tagCount[t] = (tagCount[t] || 0) + 1;
    })
  );
  const tags = Object.keys(tagCount)
    .sort((a, b) => tagCount[b] - tagCount[a])
    .map((t) => ({ name: t, count: tagCount[t] }));

  partnerState.records = records;
  partnerState.tags = tags;
  partnerState.loaded = true;
}

let partnersFetchSeq = 0;
async function fetchPartners(forceRefresh = false) {
  const seq = ++partnersFetchSeq;
  let showingCached = false;

  if (!forceRefresh) {
    const cached = readCachedCSV(CACHE_KEYS.partners);
    if (cached && typeof Papa !== "undefined") {
      try {
        parsePartnersCSV(cached);
        showPartnerReady();
        renderPartners();
        showingCached = true;
      } catch (e) {
        // Outdated/incompatible cache — ignore and load fresh below.
      }
    }
  }

  if (!showingCached) showPartnerLoading();

  try {
    if (typeof Papa === "undefined") throw new Error("CSV parser (PapaParse) failed to load from CDN.");
    const csvText = await loadCSVFrom(PARTNER_CSV_URL);
    if (seq !== partnersFetchSeq) return; // superseded by a newer request
    parsePartnersCSV(csvText);
    writeCachedCSV(CACHE_KEYS.partners, csvText);
    showPartnerReady();
    renderPartners();
  } catch (err) {
    if (seq !== partnersFetchSeq) return;
    if (showingCached) {
      console.warn("Partner background sync failed; showing cached data:", err);
    } else {
      console.error("Partner load failed:", err);
      showPartnerError(err);
    }
  }
}

function getFilteredPartners() {
  const q = partnerState.query.toLowerCase();
  return partnerState.records.filter((r) => {
    if (
      partnerState.activeTags.length > 0 &&
      !partnerState.activeTags.every((sel) =>
        r.tags.some((t) => t.toLowerCase() === sel.toLowerCase())
      )
    )
      return false;
    if (!q) return true;

    const haystack = [
      r.id, r.name, r.website, r.email, r.phone, r.address,
      ...r.sales, ...r.salesEmail, ...r.salesPhone,
      ...r.brands, ...r.tags,
    ]
      .join(" ")
      .toLowerCase();

    if (q.startsWith('"') && q.endsWith('"') && q.length > 2)
      return haystack.includes(q.slice(1, -1));
    if (q.includes(" or ")) {
      const terms = q.split(" or ").map((t) => t.trim()).filter(Boolean);
      return terms.some((t) => haystack.includes(t));
    }
    return q.split(/\s+/).every((w) => haystack.includes(w));
  });
}

function partnerHighlight(text) {
  const safe = escapeHtml(text || "");
  const q = partnerState.query.trim();
  if (!q) return safe;
  let out = safe;
  q.split(/\s+/)
    .filter((w) => w.length > 1)
    .forEach((word) => {
      const re = new RegExp(
        "(" + word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")",
        "gi"
      );
      out = out.replace(re, "<mark>$1</mark>");
    });
  return out;
}

function partnerMetaRow(iconName, label, value, isLink, isMail) {
  if (!value) return "";
  let content;
  if (isLink) {
    const url = /^https?:\/\//i.test(value) ? value : "https://" + value;
    content = `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="partner-link">${partnerHighlight(value)}</a>`;
  } else if (isMail) {
    content = `<a href="mailto:${escapeHtml(value)}" class="partner-link">${partnerHighlight(value)}</a>`;
  } else {
    content = partnerHighlight(value);
  }
  return `
    <div class="flex items-start gap-1.5">
      ${icon(iconName, "w-3 h-3 faint mt-0.5 flex-shrink-0")}
      <span class="text-[11px] faint w-16 flex-shrink-0">${label}</span>
      <span class="text-xs muted flex-1 break-words">${content}</span>
    </div>`;
}

// Brand cap: show at most this many chips on the partner card; the rest
// go into a hover/tap popover attached to the "+N more" chip.
const BRAND_CAP = 6;

function partnerCardHtml(r, i) {
  const delay = Math.min(i * 40, 400);
  const tags = r.tags
    .map(
      (t) =>
        `<button class="tag px-2 py-0.5 rounded text-[10px] font-medium" data-ptag="${escapeHtml(t)}">${partnerHighlight(t)}</button>`
    )
    .join("");
  const visibleBrands = r.brands.slice(0, BRAND_CAP);
  const extraBrands = r.brands.slice(BRAND_CAP);
  const brands = visibleBrands
    .map(
      (b) =>
        `<span class="equip-chip px-2 py-0.5 rounded text-[10px] font-medium">${partnerHighlight(b)}</span>`
    )
    .join("");
  const moreChip = extraBrands.length
    ? `<button class="brand-more px-2 py-0.5 rounded text-[10px] font-medium" data-pid="${escapeHtml(r.id)}">+${extraBrands.length} more</button>`
    : "";

  const sales = r.sales.length ? escapeHtml(r.sales.join(", ")) : "";
  const salesEmails = r.salesEmail
    .map((e) => `<a href="mailto:${escapeHtml(e)}" class="partner-link">${partnerHighlight(e)}</a>`)
    .join("<span class='faint'> · </span>");
  const salesPhones = r.salesPhone
    .map((p) => partnerHighlight(p))
    .join("<span class='faint'> · </span>");
  const websiteBtn = r.website
    ? `<a href="${escapeHtml(/^https?:\/\//i.test(r.website) ? r.website : "https://" + r.website)}" target="_blank" rel="noopener noreferrer" class="link-btn" title="Visit website: ${escapeHtml(r.website)}">${icon("external-link", "w-3.5 h-3.5")}</a>`
    : "";

  return `
  <div class="project-card rounded-2xl p-6 flex flex-col fade-in-up" style="animation-delay: ${delay}ms">
    <div class="flex items-start justify-between gap-2 mb-3">
      <span class="text-[11px] faint font-mono">${partnerHighlight(r.id)}</span>
      ${websiteBtn}
    </div>

    <h3 class="text-base font-medium mb-3 leading-snug">${partnerHighlight(r.name)}</h3>

    <div class="flex flex-col gap-1.5 mb-4 flex-1">
      ${partnerMetaRow("globe", "Website", r.website, true)}
      ${partnerMetaRow("mail", "Email", r.email, false, true)}
      ${partnerMetaRow("phone", "Phone", r.phone)}
      ${r.sales ? partnerMetaRow("user", "Sales", r.sales.join(", ")) : ""}
      ${salesEmails ? `<div class="flex items-start gap-1.5">${icon("mail", "w-3 h-3 faint mt-0.5 flex-shrink-0")}<span class="text-[11px] faint w-16 flex-shrink-0">S. Email</span><span class="text-xs muted flex-1 break-words">${salesEmails}</span></div>` : ""}
      ${salesPhones ? `<div class="flex items-start gap-1.5">${icon("phone", "w-3 h-3 faint mt-0.5 flex-shrink-0")}<span class="text-[11px] faint w-16 flex-shrink-0">S. Phone</span><span class="text-xs muted flex-1">${salesPhones}</span></div>` : ""}
      ${partnerMetaRow("map-pin", "Address", r.address)}
      ${r.credit ? partnerMetaRow("wallet", "Credit", r.credit) : ""}
    </div>

    ${brands ? `<div class="flex flex-wrap gap-1.5 mb-3 items-center">${brands}${moreChip}</div>` : ""}
    ${tags ? `<div class="flex flex-wrap gap-1.5 pt-3" style="border-top: 1px solid var(--border);">${tags}</div>` : ""}
  </div>`;
}

function renderPartnerFilterTags() {
  const btn = (label, active, count) =>
    `<button class="tag flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${active ? "active" : ""}" data-ptagfilter="${escapeHtml(
      label
    )}">${active ? icon("check", "w-3 h-3 inline -mt-0.5") + " " : ""}${escapeHtml(label)}${count != null ? ` <span class="ml-1 opacity-50">${count}</span>` : ""}</button>`;

  let html = btn("All", partnerState.activeTags.length === 0, partnerState.records.length);
  partnerState.tags.forEach((t) => {
    html += btn(t.name, partnerState.activeTags.includes(t.name), t.count);
  });
  els.partnerFilterTags.innerHTML = html;
}

function renderPartners() {
  const filtered = getFilteredPartners();

  const allBrands = new Set(partnerState.records.flatMap((r) => r.brands));
  els.pStatTotal.textContent = partnerState.records.length;
  els.pStatBrands.textContent = allBrands.size;
  els.pStatTags.textContent = partnerState.tags.length;
  els.pStatShowing.textContent = filtered.length;

  renderPartnerFilterTags();

  const parts = [];
  if (partnerState.activeTags.length > 0) parts.push(`tags: ${partnerState.activeTags.join(" + ")}`);
  if (partnerState.query) parts.push(`"${partnerState.query}"`);
  if (parts.length) {
    els.partnerActiveFilter.classList.remove("hidden");
    els.partnerActiveFilterText.textContent = parts.join("  •  ");
  } else {
    els.partnerActiveFilter.classList.add("hidden");
  }

  if (filtered.length === 0) {
    els.partnerGrid.innerHTML = "";
    els.partnerNoResults.classList.remove("hidden");
  } else {
    els.partnerNoResults.classList.add("hidden");
    els.partnerGrid.innerHTML = filtered.map(partnerCardHtml).join("");
  }
}

function showPartnerLoading() {
  els.partnerLoading.classList.remove("hidden");
  els.partnerError.classList.add("hidden");
  els.partnerGrid.classList.add("hidden");
  els.partnerNoResults.classList.add("hidden");
}

function showPartnerReady() {
  els.partnerLoading.classList.add("hidden");
  els.partnerError.classList.add("hidden");
  els.partnerGrid.classList.remove("hidden");
}

function showPartnerError(err) {
  els.partnerLoading.classList.add("hidden");
  els.partnerError.classList.remove("hidden");
  let hint = err && err.message ? err.message : String(err);
  if (location.protocol === "file:") {
    hint += " — Note: opening via file:// is restricted by browsers. Serve with a local server or deploy.";
  }
  els.partnerErrorMsg.textContent = hint;
}

function clearPartnerSearchAndFilters() {
  partnerState.query = "";
  partnerState.activeTags = [];
  els.partnerSearch.value = "";
  els.partnerClearBtn.classList.add("hidden");
  renderPartners();
}

/* ================= Router (Pengalaman / Partner) ================= */

function showPage(page) {
  const isPartner = page === "partner";
  els.pagePengalaman.classList.toggle("hidden", isPartner);
  els.pagePartner.classList.toggle("hidden", !isPartner);
  els.navPengalaman.classList.toggle("active", !isPartner);
  els.navPartner.classList.toggle("active", isPartner);

  // Export/refresh buttons only make sense on the Pengalaman page
  els.exportBtn.classList.toggle("hidden", isPartner);
  closeAllDropdowns();

  // Replay the entrance animation on each visit (mirrors the Partner page).
  if (!isPartner && hasAnimatedOnce) {
    els.grid.classList.remove("no-anim");
    setTimeout(() => els.grid.classList.add("no-anim"), 800);
  }

  if (isPartner && !partnerState.loaded) fetchPartners();
  window.scrollTo({ top: 0 });
}

function currentRoute() {
  return location.hash.startsWith("#/partner") ? "partner" : "pengalaman";
}

window.addEventListener("hashchange", () => showPage(currentRoute()));

/* ================= Partner events ================= */

let partnerDebounce;
els.partnerSearch.addEventListener("input", (e) => {
  clearTimeout(partnerDebounce);
  partnerDebounce = setTimeout(() => {
    partnerState.query = e.target.value.trim();
    els.partnerClearBtn.classList.toggle("hidden", !partnerState.query);
    renderPartners();
  }, 180);
});

els.partnerClearBtn.addEventListener("click", () => {
  clearPartnerSearchAndFilters();
  els.partnerSearch.focus();
});
els.partnerClearAllBtn.addEventListener("click", clearPartnerSearchAndFilters);
els.partnerRetryBtn.addEventListener("click", () => fetchPartners(true));

function togglePartnerTag(tag) {
  const i = partnerState.activeTags.indexOf(tag);
  if (i === -1) partnerState.activeTags.push(tag);
  else partnerState.activeTags.splice(i, 1);
}

// Partner tag clicks (card tags + filter bar) via delegation
document.addEventListener("click", (e) => {
  const cardTag = e.target.closest("[data-ptag]");
  if (cardTag) {
    togglePartnerTag(cardTag.dataset.ptag);
    renderPartners();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const filterTag = e.target.closest("[data-ptagfilter]");
  if (filterTag) {
    const t = filterTag.dataset.ptagfilter;
    if (t === "All") partnerState.activeTags = [];
    else togglePartnerTag(t);
    renderPartners();
  }
});

/* ================= Brand popover (hover / tap) ================= */

// One shared popover element, repositioned to whichever "+N more" chip is
// hovered or tapped. Hidden by default; styled to match the theme.
const brandPopover = document.createElement("div");
brandPopover.className = "brand-popover";
document.body.appendChild(brandPopover);

let popoverTarget = null; // chip currently bound to the popover
let popoverHideTimer = null;

function findPartnerById(pid) {
  return partnerState.records.find((r) => r.id === pid);
}

function openBrandPopover(chip, partner) {
  const extras = partner.brands.slice(BRAND_CAP);
  if (!extras.length) return;
  popoverTarget = chip;
  chip.classList.add("open");
  brandPopover.innerHTML =
    "<h4>All brands (" + partner.brands.length + ")</h4>" +
    '<div class="pop-brands">' +
    partner.brands.map((b) => "<span>" + escapeHtml(b) + "</span>").join("") +
    "</div>";

  // Make it invisible first so measurements don't flash at the wrong spot
  brandPopover.style.visibility = "hidden";
  brandPopover.classList.add("show");

  // Position near the chip using fixed coordinates (viewport space —
  // same space as getBoundingClientRect, immune to page scroll).
  const cr = chip.getBoundingClientRect();
  const pw = brandPopover.offsetWidth;
  const ph = brandPopover.offsetHeight;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = cr.left + cr.width / 2 - pw / 2;
  left = Math.max(8, Math.min(left, vw - pw - 8));

  // Prefer above the chip; flip below if not enough room
  let top = cr.top - ph - 8;
  if (top < 8) top = cr.bottom + 8;
  top = Math.max(8, Math.min(top, vh - ph - 8));

  brandPopover.style.left = Math.round(left) + "px";
  brandPopover.style.top = Math.round(top) + "px";
  brandPopover.style.visibility = "";
}

function closeBrandPopover() {
  if (popoverTarget) popoverTarget.classList.remove("open");
  popoverTarget = null;
  brandPopover.classList.remove("show");
}

// Hover intent: small delay on close so moving the mouse to the popover
// (or between chips) doesn't flicker it closed.
function scheduleHide() {
  clearTimeout(popoverHideTimer);
  popoverHideTimer = setTimeout(closeBrandPopover, 250);
}
function cancelHide() {
  clearTimeout(popoverHideTimer);
}

// Hover intent: only schedule a hide when the pointer has genuinely left
// both the chip and the popover; moving across intermediate elements or
// toward the popover keeps it open.
function isInsidePopoverArea(el) {
  return !!el && !!(el.closest && (el.closest(".brand-popover") || el.closest("[data-pid].brand-more")));
}

document.addEventListener("mouseover", (e) => {
  const chip = e.target.closest("[data-pid].brand-more");
  if (chip) {
    cancelHide();
    if (chip !== popoverTarget) {
      const partner = findPartnerById(chip.dataset.pid);
      if (partner) openBrandPopover(chip, partner);
    }
    return;
  }
  if (popoverTarget && !isInsidePopoverArea(e.target)) {
    scheduleHide();
  }
});
brandPopover.addEventListener("mouseenter", cancelHide);
brandPopover.addEventListener("mouseleave", scheduleHide);

// Mobile / touch: tap toggles the popover on the chip
document.addEventListener("click", (e) => {
  const chip = e.target.closest("[data-pid].brand-more");
  if (chip) {
    e.preventDefault();
    if (popoverTarget === chip) {
      closeBrandPopover();
    } else {
      const partner = findPartnerById(chip.dataset.pid);
      if (partner) openBrandPopover(chip, partner);
    }
    return;
  }
  // tap anywhere else closes it
  if (popoverTarget && !e.target.closest(".brand-popover")) closeBrandPopover();
});

// Close on scroll/resize (position would be stale)
window.addEventListener("scroll", () => { if (popoverTarget) closeBrandPopover(); }, { passive: true });
window.addEventListener("resize", closeBrandPopover);

/* ================= Events ================= */

let debounceTimer;
els.search.addEventListener("input", (e) => {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    state.query = e.target.value.trim();
    els.clearBtn.classList.toggle("hidden", !state.query);
    renderAll();
  }, 180);
});

function clearSearchAndFilters() {
  state.query = "";
  state.activeTags = [];
  state.activeYear = null;
  state.activeOwner = null;
  els.search.value = "";
  els.clearBtn.classList.add("hidden");
  renderAll();
}

// Toggle a tag in/out of the multi-select set
function toggleTag(tag) {
  const i = state.activeTags.indexOf(tag);
  if (i === -1) state.activeTags.push(tag);
  else state.activeTags.splice(i, 1);
}

els.clearBtn.addEventListener("click", () => {
  clearSearchAndFilters();
  els.search.focus();
});
els.clearAllBtn.addEventListener("click", clearSearchAndFilters);
els.loadMoreBtn.addEventListener("click", appendNextBatch);

// Auto-append next batch when the sentinel nears the viewport (800px ahead,
// so new cards are usually already rendered before the user reaches them).
if ("IntersectionObserver" in window) {
  const infiniteObserver = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) appendNextBatch();
    },
    { rootMargin: "800px 0px" }
  );
  infiniteObserver.observe(els.infiniteSentinel);
}
els.retryBtn.addEventListener("click", () => fetchProjects(true));
els.refreshBtn.addEventListener("click", refreshCurrentPage);
els.exportBtn.addEventListener("click", exportFiltered);
// Tag clicks (card tags + filter bar) via delegation
document.addEventListener("click", (e) => {
  const cardTag = e.target.closest("[data-tag]");
  if (cardTag) {
    toggleTag(cardTag.dataset.tag);
    renderAll();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  const filterTag = e.target.closest("[data-tagfilter]");
  if (filterTag) {
    const t = filterTag.dataset.tagfilter;
    if (t === "All") state.activeTags = [];
    else toggleTag(t);
    renderAll();
  }
});

// Keyboard shortcuts (page-aware)
document.addEventListener("keydown", (e) => {
  if (currentRoute() === "partner") {
    if (e.key === "/" && document.activeElement !== els.partnerSearch) {
      e.preventDefault();
      els.partnerSearch.focus();
    }
    if (e.key === "Escape") {
      clearPartnerSearchAndFilters();
      els.partnerSearch.blur();
    }
    return;
  }
  if (e.key === "/" && document.activeElement !== els.search) {
    e.preventDefault();
    closeAllDropdowns();
    els.search.focus();
  }
  if (e.key === "Escape") {
    if (openDropdowns.size > 0) {
      closeAllDropdowns();
      return;
    }
    clearSearchAndFilters();
    els.search.blur();
  }
});

/* ================= Init ================= */

initTheme();
showPage(currentRoute());
fetchProjects();
