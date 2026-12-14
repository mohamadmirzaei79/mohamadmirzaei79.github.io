const theme = document.querySelector(".theme");
function setTheme(value) {
  const dark = value === "dark";
  document.documentElement.dataset.theme = value;
  theme.setAttribute("aria-pressed", String(!dark));
  document.querySelector('meta[name="theme-color"]').content = dark ? "#0b1012" : "#f3f7ef";
}
let preference = "dark";
try { if (localStorage.getItem("mm-theme") === "light") preference = "light"; } catch {}
setTheme(preference);
theme.hidden = false;
theme.addEventListener("click", () => {
  preference = preference === "dark" ? "light" : "dark";
  setTheme(preference);
  try { localStorage.setItem("mm-theme", preference); } catch {}
});

const menu = document.querySelector(".menu");
const navigation = document.getElementById("navigation");
function setMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  navigation.dataset.collapsed = String(!open);
}
menu.hidden = false;
setMenu(false);
menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
navigation.addEventListener("click", event => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  setMenu(false);
  const target = document.getElementById(link.hash.slice(1));
  if (menu.getClientRects().length && target) {
    target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
});

const sectionLinks = [...navigation.querySelectorAll('a[href^="#"]')].map(link => ({
  link,
  section: document.getElementById(link.hash.slice(1))
}));
let currentLink;
function highlightSection() {
  const marker = innerHeight * 0.4;
  const current = sectionLinks.find(({section}) => {
    const {top, bottom} = section.getBoundingClientRect();
    return top <= marker && bottom > marker;
  })?.link;
  if (current === currentLink) return;
  currentLink?.removeAttribute("aria-current");
  current?.setAttribute("aria-current", "location");
  currentLink = current;
}
addEventListener("scroll", highlightSection, {passive:true});
addEventListener("resize", highlightSection);
highlightSection();

const languageToggle = document.querySelector(".language");
const translations = [];
for (const [marker, attribute] of [["i18n", null], ["i18n-label", "aria-label"], ["i18n-alt", "alt"]]) {
  for (const element of document.querySelectorAll(`[data-${marker}]`)) {
    translations.push({
      element, attribute,
      key: element.getAttribute(`data-${marker}`),
      english: attribute ? element.getAttribute(attribute) : element.textContent
    });
  }
}
let language = "en";
const text = (key, fallback) => language === "fa" ? (persian[key] ?? fallback) : fallback;

const projectFilters = [...document.querySelectorAll("[data-project-filter]")];
const projectPaths = [...document.querySelectorAll("[data-project-path]")];
const projectGrid = document.querySelector(".project-grid");
const projectCards = [...document.querySelectorAll("[data-project-group]")];
const pageParameters = new URL(location.href).searchParams;
const preset = pageParameters.get("projects");
let projectGroup = projectFilters.some(button => button.dataset.projectFilter === preset) ? preset : "all";
function filterProjects() {
  let visible = 0;
  for (const card of projectCards) {
    card.hidden = projectGroup !== "all" && !card.dataset.projectGroup.split(" ").includes(projectGroup);
    if (!card.hidden) visible++;
  }
  projectGrid.toggleAttribute("data-filtered", projectGroup !== "all");
  for (const button of projectFilters) button.setAttribute("aria-pressed", String(button.dataset.projectFilter === projectGroup));
  for (const path of projectPaths) {
    if (path.dataset.projectPath === projectGroup) path.setAttribute("aria-current", "true");
    else path.removeAttribute("aria-current");
  }
  document.getElementById("project-count").textContent = text("projectCount", "{visible} of {total} projects")
    .replace("{visible}", visible.toLocaleString(language))
    .replace("{total}", projectCards.length.toLocaleString(language));
}
document.getElementById("project-controls").hidden = false;
for (const button of projectFilters) button.addEventListener("click", () => {
  projectGroup = button.dataset.projectFilter;
  filterProjects();
  const current = new URL(location.href);
  if (projectGroup === "all") current.searchParams.delete("projects");
  else current.searchParams.set("projects", projectGroup);
  history.replaceState(null, "", current);
});

const copyEmail = document.getElementById("copy-email");
const email = document.getElementById("email-address");
const copyStatus = document.getElementById("copy-status");
if (navigator.clipboard?.writeText) {
  copyEmail.hidden = false;
  copyEmail.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email.textContent);
      copyStatus.textContent = text("copied", "Email copied.");
    } catch {
      copyStatus.textContent = text("copyFailed", "Copy unavailable. Use the email link below.");
    }
  });
}

const metricOptions = {
  p99: {label:"p99 latency", unit:"ms", format:value => value.toFixed(0)},
  rps: {label:"Throughput", unit:"req/s", format:value => value.toFixed(1)},
  errors: {label:"HTTP 5xx rate", unit:"%", format:value => value.toFixed(2)}
};
const chartHost = document.getElementById("lab-chart");
const cards = document.getElementById("lab-metrics");
const select = document.getElementById("metric");
const buttons = [...document.querySelectorAll("[data-scenario]")];
const scenarioPreset = pageParameters.get("scenario");
const metricPreset = pageParameters.get("metric");
let active = buttons.some(button => button.dataset.scenario === scenarioPreset) ? scenarioPreset : "steady";
if (Object.hasOwn(metricOptions, metricPreset)) select.value = metricPreset;
let scenarios;
let labFailed = false;
const number = new Intl.NumberFormat("en-US");
const show = (key, value) => {
  const {format,unit} = metricOptions[key];
  return format(value) + (unit === "%" ? "" : " ") + unit;
};

function drawChart(buckets, key) {
  const {label,format,unit} = metricOptions[key];
  const view = 600;
  const left = 68, right = 580, top = 18, bottom = 202;
  const values = buckets.map(row => row[key]);
  const maximum = Math.max(...values, key === "errors" ? 1 : 4);
  const magnitude = 10 ** Math.floor(Math.log10(maximum / 4));
  const step = Math.ceil(maximum / 4 / magnitude) * magnitude;
  const x = i => left + (right - left) * i / (values.length - 1);
  const y = value => bottom - (bottom - top) * value / (step * 4);
  const points = values.map((value, i) => x(i) + "," + y(value)).join(" ");
  const mid = (x(11) + x(12)) / 2;
  const grid = Array.from({length:5}, (_, i) => {
    const level = step * i;
    const pos = y(level);
    return '<path d="M' + left + ' ' + pos + 'H' + right + '" stroke="var(--grid)"/><text x="59" y="' + (pos + 4) + '" text-anchor="end">' + format(level) + '</text>';
  }).join("");
  const chartLabel = text("chartLabel", "{metric} in {unit} across 24 five-minute windows. Exact readings are in the table below.")
    .replace("{metric}", text(key, label)).replace("{unit}", unit);
  return '<svg role="img" aria-label="' + chartLabel + '" viewBox="0 0 ' + view + ' 225"><g fill="var(--muted)" font-family="monospace" font-size="13">' +
    grid + '<path d="M' + mid + ' ' + top + 'V' + bottom + '" stroke="var(--muted)" stroke-dasharray="4 5"/>' +
    '<polygon fill="var(--chart)" opacity=".12" points="' + left + ',' + bottom + ' ' + points + ' ' + right + ',' + bottom + '"/>' +
    '<polyline points="' + points + '" fill="none" stroke="var(--chart)" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"/>' +
    '<text x="' + left + '" y="220">' + unit + '</text></g></svg><div class="graph-labels" dir="ltr"><span>−60 min</span><span>' +
    text("windowBoundary", "Window boundary") + '</span><span>+60 min</span></div>';
}

function render() {
  const {buckets,baseline,comparison,note} = scenarios[active];
  const signed = new Intl.NumberFormat(language, {signDisplay:"exceptZero", maximumFractionDigits:2});
  cards.innerHTML = Object.entries(metricOptions).map(([key, {label, unit, format}]) => {
    const difference = comparison[key] - baseline[key];
    const change = Number(format(difference));
    const changeUnit = key === "errors" ? text("percentagePoints", " pp") : " " + unit;
    const worse = key === "rps" ? change < 0 : change > 0;
    const trend = change === 0 ? "flat" : worse ? "worse" : "better";
    return '<div><dt>' + text(key, label) + '</dt><dd><bdi class="metric-value">' + show(key, comparison[key]) +
      '</bdi><span class="metric-change" data-trend="' + trend + '"><span class="visually-hidden">' +
      text("changeFromBaseline", "Change from baseline:") + ' </span><bdi>' + signed.format(change) + changeUnit +
      '</bdi></span><small>' + text("before", "Before") + ' <bdi>' + show(key, baseline[key]) + '</bdi></small></dd></div>';
  }).join("");
  chartHost.innerHTML = drawChart(buckets, select.value);
  document.getElementById("lab-note").textContent = text(active + "Note", note);
  document.getElementById("lab-rows").innerHTML = buckets.map(row =>
    '<tr><td>' + row.minute + ' min</td><td>' + number.format(row.requests) + '</td><td>' +
    show("p99", row.p99) + '</td><td>' + show("rps", row.rps) + '</td><td>' + show("errors", row.errors) + '</td></tr>'
  ).join("");
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.scenario === active));
}

function updateLab() {
  const current = new URL(location.href);
  current.searchParams.set("scenario", active);
  current.searchParams.set("metric", select.value);
  current.hash = "observability-evidence";
  history.replaceState(null, "", current);
  render();
}

function showLabError() {
  chartHost.textContent = text("labError", "Sample traffic could not be loaded. Refresh to try again.");
}

function setLanguage(value) {
  language = value;
  document.documentElement.lang = value;
  document.documentElement.dir = value === "fa" ? "rtl" : "ltr";
  languageToggle.lang = value === "fa" ? "en" : "fa";
  languageToggle.textContent = value === "fa" ? "English" : "فارسی";
  for (const {element, attribute, key, english} of translations) {
    const translation = text(key, english);
    if (attribute) element.setAttribute(attribute, translation);
    else element.textContent = translation;
  }
  copyStatus.textContent = "";
  filterProjects();
  if (scenarios) render();
  if (labFailed) showLabError();
  highlightSection();
}

let savedLanguage = "en";
try { if (localStorage.getItem("mm-language") === "fa") savedLanguage = "fa"; } catch {}
setLanguage(savedLanguage);
languageToggle.hidden = false;
languageToggle.addEventListener("click", () => {
  setLanguage(language === "en" ? "fa" : "en");
  try { localStorage.setItem("mm-language", language); } catch {}
});

fetch("./telemetry-data.json?v=stitch2")
  .then(response => { if (!response.ok) throw Error("Sample request failed"); return response.json(); })
  .then(data => {
    scenarios = data;
    select.addEventListener("change", updateLab);
    for (const button of buttons) button.addEventListener("click", () => {
      active = button.dataset.scenario;
      updateLab();
    });
    render();
  })
  .catch(() => {
    labFailed = true;
    showLabError();
  });
