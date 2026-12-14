const theme = document.querySelector(".theme");
function setTheme(value) {
  const dark = value === "dark";
  document.documentElement.dataset.theme = value;
  theme.setAttribute("aria-pressed", String(dark));
  document.querySelector('meta[name="theme-color"]').content = dark ? "#1b2b44" : "#dce7f5";
}
let preference = "light";
try { if (localStorage.getItem("mm-desktop-theme") === "dark") preference = "dark"; } catch {}
setTheme(preference);
theme.hidden = false;
theme.addEventListener("click", () => {
  preference = preference === "dark" ? "light" : "dark";
  setTheme(preference);
  try { localStorage.setItem("mm-desktop-theme", preference); } catch {}
});

const cases = [...document.querySelectorAll(".case")];
const caseTemplate = document.getElementById("case-window");
for (const study of cases) {
  const windowContent = caseTemplate.content.cloneNode(true);
  const heading = document.createElement("div");
  heading.className = "screen-heading";
  const title = study.querySelector("h3");
  heading.append(title, study.querySelector(".eyebrow"));
  windowContent.querySelector(".browser-address span").textContent = title.textContent;
  const panels = [...windowContent.querySelectorAll(".case-panel")];
  const tabs = [...windowContent.querySelectorAll('[role="tab"]')];
  panels[0].append(study.querySelector(".case-copy > p"), study.querySelector(".tags"), study.querySelector(".case-image"));
  panels[1].append(study.querySelector(".breakdown"));
  panels[2].append(study.querySelector(".technical-panel"));
  const actions = study.querySelector(".actions");
  actions.classList.add("case-actions");
  windowContent.querySelector(".case-window").append(actions);

  function openTab(index) {
    tabs.forEach((tab, position) => {
      const selected = position === index;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[position].hidden = !selected;
    });
  }

  tabs.forEach((tab, index) => {
    tab.id = `${study.id}-tab-${tab.dataset.panel}`;
    panels[index].id = `${study.id}-panel-${tab.dataset.panel}`;
    panels[index].setAttribute("aria-labelledby", tab.id);
    tab.setAttribute("aria-controls", panels[index].id);
    tab.addEventListener("click", () => openTab(index));
    tab.addEventListener("keydown", event => {
      const direction = document.documentElement.dir === "rtl" ? -1 : 1;
      let next;
      switch (event.key) {
        case "ArrowRight": next = (index + direction + tabs.length) % tabs.length; break;
        case "ArrowLeft": next = (index - direction + tabs.length) % tabs.length; break;
        case "Home": next = 0; break;
        case "End": next = tabs.length - 1; break;
        default: return;
      }
      event.preventDefault();
      openTab(next);
      tabs[next].focus();
    });
  });
  openTab(0);
  study.replaceChildren(heading, windowContent);
}

const screenSelector = "main > [data-screen]";
const screens = [...document.querySelectorAll(screenSelector)];
const home = document.getElementById("home");
const work = document.getElementById("case-studies");
const workIndex = document.querySelector(".work-index");
const workDetails = document.querySelector(".project-details");
const navigation = [...document.querySelectorAll('#navigation a')];
const allowMotion = matchMedia("(prefers-reduced-motion: no-preference)");
let previousView;
function showScreen(focusHeading = false) {
  const target = document.getElementById(location.hash.slice(1));
  const screen = target?.closest(screenSelector) ?? home;
  const study = target?.closest(".case");
  for (const section of screens) section.hidden = section !== screen;
  workIndex.hidden = Boolean(study);
  workDetails.hidden = !study;
  for (const article of cases) article.hidden = article !== study;
  const navHash = screen === home ? "#top" :
    screen.id === "observability-evidence" ? `#${work.id}` : `#${screen.id}`;
  for (const link of navigation) {
    if (link.hash === navHash) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const view = study ?? screen;
  if (view !== previousView) {
    desktop.show(screen === home);
    if (focusHeading && view !== home && allowMotion.matches) {
      view.animate([{opacity:0, transform:"translateY(8px)"}, {opacity:1, transform:"none"}],
        {duration:290, easing:"ease-out"});
    }
    previousView = view;
  }

  const innerAnchor = target && target !== screen && target !== study && screen.contains(target);
  requestAnimationFrame(() => {
    if (innerAnchor) target.scrollIntoView({behavior:"instant"});
    else window.scrollTo({top:0, behavior:"instant"});
    if (focusHeading) {
      const heading = (innerAnchor ? target : study ?? screen).querySelector("h1, h2, h3") ??
        screen.querySelector("h1, h2, h3");
      heading.tabIndex = -1;
      heading.focus({preventScroll:true});
    }
  });
}
addEventListener("hashchange", () => showScreen(true));
document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  const main = document.getElementById("main");
  main.tabIndex = -1;
  main.focus();
});

const languageToggle = document.querySelector(".language");
const clock = document.querySelector(".local-clock");
const chatTime = document.querySelector(".conversation-time time");
const translations = [];
for (const [marker, attribute] of [["i18n", null], ["i18n-label", "aria-label"], ["i18n-alt", "alt"], ["i18n-placeholder", "placeholder"]]) {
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
const desktop = setupDesktop(home, text);
function updateClock() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = new Intl.DateTimeFormat(language === "fa" ? "fa-IR" : "en-GB", {
    timeZone:"Asia/Tehran", weekday:"short", day:"numeric", month:"short",
    hour:"2-digit", minute:"2-digit", hourCycle:"h23"
  }).format(now);
  chatTime.dateTime = now.toISOString();
  const localTime = new Intl.DateTimeFormat(language === "fa" ? "fa-IR" : "en-GB", {
    timeZone:"Asia/Tehran", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
  }).format(now);
  chatTime.textContent = text("chatToday", "Today · {time}").replace("{time}", localTime);
}

const projectFilters = [...document.querySelectorAll("[data-project-filter]")];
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
  for (const button of projectFilters) button.setAttribute("aria-pressed", String(button.dataset.projectFilter === projectGroup));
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
      copyStatus.textContent = text("copyFailed", "Copy unavailable. Use the email link.");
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

const contactForm = document.getElementById("contact-form");
const message = document.getElementById("contact-message");
contactForm.hidden = false;
message.addEventListener("input", () => message.setCustomValidity(""));
contactForm.addEventListener("submit", event => {
  event.preventDefault();
  const body = message.value.trim();
  if (!body) {
    message.setCustomValidity(text("emptyMessage", "Enter a message first."));
    message.reportValidity();
    return;
  }
  const subject = text("mailSubject", "Portfolio inquiry");
  location.href = `${email.href}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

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
  updateClock();
  desktop.syncLanguage();
}

let savedLanguage = "en";
try { if (localStorage.getItem("mm-language") === "fa") savedLanguage = "fa"; } catch {}
setLanguage(savedLanguage);
clock.hidden = false;
setInterval(updateClock, 15000);
languageToggle.hidden = false;
languageToggle.addEventListener("click", () => {
  setLanguage(language === "en" ? "fa" : "en");
  try { localStorage.setItem("mm-language", language); } catch {}
});

showScreen();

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
