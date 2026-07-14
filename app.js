/* ============================================================
   Employee Onboarding & Offboarding Automation
   Front-end simulation of the ServiceNow implementation.
   All state lives in localStorage — no backend required.
   ============================================================ */

const STORE_KEY = "oobrd_data_v1";

const TASK_TEMPLATES = {
  onboard: [
    { team: "IT", title: "Provision AD account, email & VPN access" },
    { team: "IT", title: "Image and ship laptop / assign hardware" },
    { team: "Facilities", title: "Allocate desk and issue physical badge" },
    { team: "Security", title: "Run background check sign-off" },
    { team: "HR", title: "Schedule day-one induction session" },
  ],
  offboard: [
    { team: "IT", title: "Disable AD account, email & VPN access" },
    { team: "IT", title: "Wipe and recover issued hardware" },
    { team: "Facilities", title: "Deactivate badge and recover desk" },
    { team: "Security", title: "Revoke building & system clearances" },
    { team: "HR", title: "Conduct exit interview and final settlement" },
  ],
};

const SLA_HOURS = { onboard: 72, offboard: 24 }; // 3 business days / 1 business day
const COLUMN_ORDER = ["new", "in_progress", "pending_approval", "completed"];
const COLUMN_LABEL = { new: "New", in_progress: "In Progress", pending_approval: "Pending Approval", completed: "Completed" };
const TEAM_CLASS = { IT: "team-it", Facilities: "team-facilities", Security: "team-security", HR: "team-hr" };

let state = null;

/* ---------------- Seed data ---------------- */
function seedData() {
  const now = Date.now();
  const H = 3600 * 1000;
  const requests = [
    mkRequest("REQ0010041", "onboard", "Ananya Rao", "EMP10452", "Engineering", "Priya Menon", "Hyderabad HQ", now - 40 * H),
    mkRequest("REQ0010042", "offboard", "Karan Bhatt", "EMP10287", "Sales", "Devika Iyer", "Bengaluru", now - 18 * H),
    mkRequest("REQ0010043", "onboard", "Farida Sheikh", "EMP10460", "Customer Support", "Rohan Das", "Remote — India", now - 6 * H),
    mkRequest("REQ0010044", "offboard", "Wei Chen", "EMP10199", "Finance", "Devika Iyer", "Hyderabad HQ", now - 26 * H),
  ];

  let seq = 101;
  const tasks = [];
  const statusCycle = ["completed", "in_progress", "new", "pending_approval"];
  requests.forEach((req, ri) => {
    TASK_TEMPLATES[req.type].forEach((t, ti) => {
      const id = "SCTASK00101" + String(seq++).padStart(2, "0");
      let status = "new";
      if (ri === 0) status = ti < 3 ? "completed" : (ti === 3 ? "in_progress" : "pending_approval");
      else if (ri === 1) status = ti < 1 ? "completed" : "new"; // offboard, tight SLA, mostly new -> will look urgent/breached
      else if (ri === 2) status = ti === 0 ? "in_progress" : "new";
      else status = ti < 2 ? "completed" : "in_progress";

      tasks.push({
        id, reqId: req.id, team: t.team, title: t.title,
        status, type: req.type,
        employeeName: req.employeeName,
        createdAt: req.createdAt,
        slaHours: SLA_HOURS[req.type],
        completedAt: status === "completed" ? req.createdAt + (SLA_HOURS[req.type] * H * 0.5) : null,
      });
    });
  });

  return { requests, tasks, seq };
}

function mkRequest(id, type, employeeName, employeeId, department, manager, location, createdAt) {
  return { id, type, employeeName, employeeId, department, manager, location, createdAt, notes: "" };
}

function load() {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw) {
    try { state = JSON.parse(raw); return; } catch (e) { /* fallthrough to reseed */ }
  }
  state = seedData();
  save();
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

/* ---------------- SLA math ---------------- */
function slaInfo(task) {
  const H = 3600 * 1000;
  const total = task.slaHours * H;
  const end = task.createdAt + total;
  if (task.status === "completed") {
    const onTime = (task.completedAt || end) <= end;
    return { fraction: 1, remainingMs: 0, statusKey: "done", label: onTime ? "Closed on time" : "Closed late" };
  }
  const remainingMs = end - Date.now();
  const fraction = Math.max(0, Math.min(1, remainingMs / total));
  let statusKey = "ontrack";
  if (remainingMs < 0) statusKey = "breached";
  else if (fraction < 0.34) statusKey = "atrisk";
  return { fraction, remainingMs, statusKey, label: fmtRemaining(remainingMs) };
}

function fmtRemaining(ms) {
  if (ms <= 0) {
    const over = Math.abs(ms);
    const h = Math.floor(over / 3600000);
    return h >= 1 ? `${h}h over` : `${Math.round(over/60000)}m over`;
  }
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 24) return `${Math.floor(h/24)}d ${h%24}h left`;
  return `${h}h ${m}m left`;
}

const STATUS_COLOR = { ontrack: "var(--teal)", atrisk: "var(--amber)", breached: "var(--red)", done: "var(--text-faint)" };
const STATUS_CLASS = { ontrack: "status-ontrack", atrisk: "status-atrisk", breached: "status-breached", done: "status-done" };
const STATUS_TEXT = { ontrack: "On track", atrisk: "At risk", breached: "Breached", done: "Closed" };

/* ---------------- SLA ring renderer ---------------- */
function renderRing(el, fraction, colorVar, sizePx, strokeW, centerLabel, centerUnit) {
  const r = (sizePx - strokeW) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - fraction);
  el.innerHTML = `
    <svg width="${sizePx}" height="${sizePx}" viewBox="0 0 ${sizePx} ${sizePx}">
      <circle class="sla-ring-track" cx="${sizePx/2}" cy="${sizePx/2}" r="${r}" stroke-width="${strokeW}"></circle>
      <circle class="sla-ring-fill" cx="${sizePx/2}" cy="${sizePx/2}" r="${r}" stroke-width="${strokeW}"
        stroke="${colorVar}" stroke-dasharray="${c}" stroke-dashoffset="${offset}"></circle>
    </svg>
    <div class="sla-ring-label"><span class="t">${centerLabel}</span><span class="u">${centerUnit}</span></div>
  `;
}

/* ---------------- Navigation ---------------- */
function showView(name) {
  document.querySelectorAll(".view").forEach(v => v.hidden = true);
  document.getElementById("view-" + name).hidden = false;
  document.querySelectorAll(".rail-link").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  renderView(name);
}

function renderView(name) {
  if (name === "overview") renderOverview();
  if (name === "board") renderBoard();
  if (name === "sla") renderSla();
  if (name === "reports") renderReports();
  if (name === "access") renderAccess();
}

/* ---------------- Overview ---------------- */
function renderOverview() {
  const allTasks = state.tasks;
  const open = allTasks.filter(t => t.status !== "completed");
  const breached = open.filter(t => slaInfo(t).statusKey === "breached").length;
  const atrisk = open.filter(t => slaInfo(t).statusKey === "atrisk").length;
  const done = allTasks.filter(t => t.status === "completed").length;
  const onTimeDone = allTasks.filter(t => t.status === "completed" && slaInfo(t).label === "Closed on time").length;
  const compliance = done ? Math.round((onTimeDone / done) * 100) : 100;

  renderRing(document.getElementById("heroRing"), compliance/100, compliance >= 90 ? "var(--teal)" : compliance >= 75 ? "var(--amber)" : "var(--red)", 132, 11, compliance + "%", "compliant");

  document.getElementById("statRow").innerHTML = `
    ${statCard(state.requests.length, "Requests this month", "▲ +2 vs last month", "up")}
    ${statCard(open.length, "Open catalog tasks", `${atrisk} at risk`, atrisk ? "warn" : "up")}
    ${statCard(breached, "SLA breaches", breached ? "Needs escalation" : "None outstanding", breached ? "down" : "up")}
    ${statCard(compliance + "%", "SLA compliance (30d)", "Target 90%", compliance >= 90 ? "up" : "warn")}
  `;

  document.getElementById("inFlightTag").textContent = state.requests.length + " total";
  const openReqIds = [...new Set(open.map(t => t.reqId))];
  document.getElementById("overviewTable").innerHTML = openReqIds.slice(0,6).map(rid => {
    const req = state.requests.find(r => r.id === rid);
    const reqTasks = allTasks.filter(t => t.reqId === rid);
    const doneCt = reqTasks.filter(t => t.status === "completed").length;
    const worst = reqTasks.map(slaInfo).sort((a,b) => a.fraction - b.fraction)[0];
    return `<tr>
      <td class="mono">${req.id}</td>
      <td>${req.employeeName}</td>
      <td><span class="team-pill ${req.type === 'onboard' ? 'team-hr' : 'team-security'}">${req.type}</span></td>
      <td>${doneCt}/${reqTasks.length} tasks done</td>
      <td><span class="status-pill ${STATUS_CLASS[worst.statusKey]}">${STATUS_TEXT[worst.statusKey]}</span></td>
    </tr>`;
  }).join("") || `<tr><td colspan="5" class="mono">No requests in flight.</td></tr>`;

  const teams = ["IT", "Facilities", "Security", "HR"];
  const max = Math.max(1, ...teams.map(tm => open.filter(t => t.team === tm).length));
  document.getElementById("teamLoadBars").innerHTML = teams.map(tm => {
    const n = open.filter(t => t.team === tm).length;
    const color = tm === "IT" ? "var(--indigo)" : tm === "Facilities" ? "var(--amber)" : tm === "Security" ? "var(--red)" : "var(--teal)";
    return `<div class="bar-row"><span>${tm}</span><div class="bar-track"><div class="bar-fill" style="width:${(n/max*100)||0}%; background:${color}"></div></div><span class="mono">${n}</span></div>`;
  }).join("");
}

function statCard(n, l, d, kind) {
  return `<div class="stat-card"><div class="n">${n}</div><div class="l">${l}</div><div class="d ${kind}">${d}</div></div>`;
}

/* ---------------- Catalog / form ---------------- */
function setupCatalog() {
  document.querySelectorAll("[data-form]").forEach(btn => {
    btn.addEventListener("click", () => openForm(btn.dataset.form));
  });
  document.getElementById("cancelForm").addEventListener("click", () => {
    document.getElementById("requestFormPanel").hidden = true;
  });
  document.getElementById("requestForm").addEventListener("submit", onSubmitRequest);
}

let currentFormType = "onboard";
function openForm(type) {
  currentFormType = type;
  document.getElementById("requestFormPanel").hidden = false;
  document.getElementById("formTitle").textContent = type === "onboard" ? "New Employee Onboarding" : "Employee Offboarding";
  document.getElementById("formSlaTag").textContent = "SLA " + (SLA_HOURS[type]/24) + " business day(s) per task";
  document.getElementById("checklistBox").innerHTML = TASK_TEMPLATES[type].map((t,i) => `
    <label><input type="checkbox" checked data-idx="${i}" /> ${t.title} <span class="team-pill ${TEAM_CLASS[t.team]}" style="margin-left:6px;">${t.team}</span></label>
  `).join("");
  document.getElementById("requestFormPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function onSubmitRequest(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const now = Date.now();
  state.seq = (state.seq || 101) + 1;
  const reqId = "REQ00100" + (40 + state.requests.length + 1);
  const req = mkRequest(reqId, currentFormType, fd.get("employeeName") || "Unnamed employee",
    fd.get("employeeId") || "EMP?????", fd.get("department"), fd.get("manager") || "—",
    fd.get("location"), now);
  req.notes = fd.get("notes") || "";
  state.requests.push(req);

  const checked = [...e.target.querySelectorAll('#checklistBox input[type=checkbox]')].map(c => c.checked);
  TASK_TEMPLATES[currentFormType].forEach((t, i) => {
    if (!checked[i]) return;
    const id = "SCTASK00101" + String(state.seq++).padStart(2, "0");
    state.tasks.push({
      id, reqId, team: t.team, title: t.title, status: "new", type: currentFormType,
      employeeName: req.employeeName, createdAt: now, slaHours: SLA_HOURS[currentFormType], completedAt: null,
    });
  });
  save();
  e.target.reset();
  document.getElementById("requestFormPanel").hidden = true;
  toast("Request submitted", `${reqId} created — ${checked.filter(Boolean).length} catalog tasks assigned.`);
  showView("board");
}

/* ---------------- Board ---------------- */
let activeTeamFilter = "All";
function setupBoardToolbar() {
  const teams = ["All", "IT", "Facilities", "Security", "HR"];
  document.getElementById("teamFilters").innerHTML = teams.map(t => `<button class="chip ${t==='All'?'active':''}" data-team="${t}">${t}</button>`).join("");
  document.getElementById("teamFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-team]");
    if (!btn) return;
    activeTeamFilter = btn.dataset.team;
    document.querySelectorAll("#teamFilters .chip").forEach(c => c.classList.toggle("active", c === btn));
    renderBoard();
  });
}

function renderBoard() {
  const board = document.getElementById("board");
  const tasks = state.tasks.filter(t => activeTeamFilter === "All" || t.team === activeTeamFilter);
  board.innerHTML = COLUMN_ORDER.map(col => {
    const colTasks = tasks.filter(t => t.status === col);
    return `<div class="board-col" data-col="${col}">
      <div class="board-col-head"><span>${COLUMN_LABEL[col]}</span><span class="count">${colTasks.length}</span></div>
      ${colTasks.map(taskCardHtml).join("")}
    </div>`;
  }).join("");

  board.querySelectorAll(".task-card").forEach(card => {
    card.addEventListener("dragstart", e => { e.dataTransfer.setData("text/plain", card.dataset.id); });
  });
  board.querySelectorAll(".board-col").forEach(col => {
    col.addEventListener("dragover", e => e.preventDefault());
    col.addEventListener("drop", e => {
      e.preventDefault();
      const id = e.dataTransfer.getData("text/plain");
      const task = state.tasks.find(t => t.id === id);
      if (!task) return;
      const newStatus = col.dataset.col;
      task.status = newStatus;
      if (newStatus === "completed" && !task.completedAt) task.completedAt = Date.now();
      if (newStatus !== "completed") task.completedAt = null;
      save();
      renderBoard();
      toast("Task updated", `${id} moved to ${COLUMN_LABEL[newStatus]}.`);
    });
  });

  // live-update rings each render tick
  board.querySelectorAll(".ring-slot").forEach(slot => {
    const task = state.tasks.find(t => t.id === slot.dataset.id);
    const info = slaInfo(task);
    renderRing(slot, info.fraction, STATUS_COLOR[info.statusKey], 40, 4, "", "");
  });
}

function taskCardHtml(task) {
  const info = slaInfo(task);
  return `<div class="task-card" draggable="true" data-id="${task.id}">
    <div class="row">
      <span class="id">${task.id}</span>
      <span class="team-pill ${TEAM_CLASS[task.team]}">${task.team}</span>
    </div>
    <div class="title">${task.title}</div>
    <div class="row">
      <div>
        <div style="font-size:11.5px;color:var(--text-muted);">${task.employeeName}</div>
        <span class="status-pill ${STATUS_CLASS[info.statusKey]}" style="margin-top:6px;">${info.label}</span>
      </div>
      <div class="sla-ring-wrap ring-slot" data-id="${task.id}"></div>
    </div>
  </div>`;
}

/* ---------------- SLA dashboard ---------------- */
function renderSla() {
  const open = state.tasks.filter(t => t.status !== "completed");
  const breached = open.filter(t => slaInfo(t).statusKey === "breached").length;
  const atrisk = open.filter(t => slaInfo(t).statusKey === "atrisk").length;
  const ontrack = open.length - breached - atrisk;
  const done = state.tasks.filter(t => t.status === "completed");
  const onTime = done.filter(t => slaInfo(t).label === "Closed on time").length;

  document.getElementById("slaStatRow").innerHTML = `
    ${statCard(ontrack, "On track", "Within SLA window", "up")}
    ${statCard(atrisk, "At risk", "< 34% of window left", atrisk ? "warn" : "up")}
    ${statCard(breached, "Breached", "Past SLA deadline", breached ? "down" : "up")}
    ${statCard(done.length ? Math.round(onTime/done.length*100)+"%" : "—", "Closed on time (all-time)", `${onTime}/${done.length} tasks`, "up")}
  `;

  const sorted = [...open].sort((a,b) => slaInfo(a).remainingMs - slaInfo(b).remainingMs);
  document.getElementById("slaTable").innerHTML = sorted.map(t => {
    const info = slaInfo(t);
    return `<tr>
      <td class="mono">${t.id}<br/><span style="color:var(--text-faint)">${t.title}</span></td>
      <td><span class="team-pill ${TEAM_CLASS[t.team]}">${t.team}</span></td>
      <td>${t.employeeName}</td>
      <td class="mono">${info.label}</td>
      <td><span class="status-pill ${STATUS_CLASS[info.statusKey]}">${STATUS_TEXT[info.statusKey]}</span></td>
    </tr>`;
  }).join("") || `<tr><td colspan="5" class="mono">All caught up — no open SLA clocks.</td></tr>`;

  const teams = ["IT", "Facilities", "Security", "HR"];
  document.getElementById("slaByTeam").innerHTML = teams.map(tm => {
    const teamDone = done.filter(t => t.team === tm);
    const teamOnTime = teamDone.filter(t => slaInfo(t).label === "Closed on time").length;
    const pct = teamDone.length ? Math.round(teamOnTime/teamDone.length*100) : 100;
    const color = pct >= 90 ? "var(--teal)" : pct >= 75 ? "var(--amber)" : "var(--red)";
    return `<div class="bar-row"><span>${tm}</span><div class="bar-track"><div class="bar-fill" style="width:${pct}%; background:${color}"></div></div><span class="mono">${pct}%</span></div>`;
  }).join("");
}

/* ---------------- Reports ---------------- */
function renderReports() {
  const weeks = ["W1","W2","W3","W4","W5","W6","W7","W8"];
  const onboardSeries = [3,4,2,5,6,4,7,5];
  const offboardSeries = [2,1,3,2,1,3,2,4];
  drawTrend(document.getElementById("trendChart"), weeks, onboardSeries, offboardSeries);

  const teams = ["IT", "Facilities", "Security", "HR"];
  const cycle = { IT: 1.4, Facilities: 0.9, Security: 1.8, HR: 2.1 };
  const max = Math.max(...Object.values(cycle));
  document.getElementById("cycleTimeBars").innerHTML = teams.map(tm => {
    const color = tm === "IT" ? "var(--indigo)" : tm === "Facilities" ? "var(--amber)" : tm === "Security" ? "var(--red)" : "var(--teal)";
    return `<div class="bar-row"><span>${tm}</span><div class="bar-track"><div class="bar-fill" style="width:${cycle[tm]/max*100}%; background:${color}"></div></div><span class="mono">${cycle[tm]}d</span></div>`;
  }).join("");

  document.getElementById("exportCsv").onclick = () => exportCsv();
}

function drawTrend(svg, labels, seriesA, seriesB) {
  const W = 720, H = 160, pad = 24;
  const max = Math.max(...seriesA, ...seriesB) + 1;
  const stepX = (W - pad*2) / (labels.length - 1);
  const toPoints = (arr) => arr.map((v,i) => `${pad + i*stepX},${H - pad - (v/max)*(H-pad*2)}`).join(" ");
  svg.innerHTML = `
    <polyline points="${toPoints(seriesA)}" fill="none" stroke="var(--teal)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="${toPoints(seriesB)}" fill="none" stroke="var(--red)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${seriesA.map((v,i) => `<circle cx="${pad+i*stepX}" cy="${H-pad-(v/max)*(H-pad*2)}" r="3" fill="var(--teal)" />`).join("")}
    ${seriesB.map((v,i) => `<circle cx="${pad+i*stepX}" cy="${H-pad-(v/max)*(H-pad*2)}" r="3" fill="var(--red)" />`).join("")}
    ${labels.map((l,i) => `<text x="${pad+i*stepX}" y="${H-4}" font-size="9" fill="var(--text-faint)" text-anchor="middle" font-family="IBM Plex Mono, monospace">${l}</text>`).join("")}
  `;
}

function exportCsv() {
  const rows = [["request_id","type","employee","department","stage_tasks_done","total_tasks"]];
  const reqIds = [...new Set(state.tasks.map(t => t.reqId))];
  reqIds.forEach(rid => {
    const req = state.requests.find(r => r.id === rid);
    const ts = state.tasks.filter(t => t.reqId === rid);
    const done = ts.filter(t => t.status === "completed").length;
    rows.push([rid, req?req.type:"", req?req.employeeName:"", req?req.department:"", done, ts.length]);
  });
  const csv = rows.map(r => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "lifecycle_report_snapshot.csv";
  a.click();
  toast("Export ready", "CSV snapshot downloaded.");
}

/* ---------------- Access control ---------------- */
const ACL_ROWS = [
  ["Create lifecycle request", "Yes","No","No","No","No","Yes"],
  ["View own request", "Yes","Cond","Cond","Cond","Yes","Cond"],
  ["View all requests", "Yes","No","No","No","No","No"],
  ["Edit IT catalog task", "Yes","Yes","No","No","No","No"],
  ["Edit Facilities catalog task", "Yes","No","Yes","No","No","No"],
  ["Edit Security catalog task", "Yes","No","No","Yes","No","No"],
  ["Approve stage gate", "Yes","No","No","No","Yes","No"],
  ["Close catalog task", "Yes","Cond","Cond","Cond","No","No"],
  ["View SLA dashboard", "Yes","Yes","Yes","Yes","Yes","No"],
  ["View HR reports", "Yes","No","No","No","No","No"],
  ["Configure flows / ACLs", "Yes","No","No","No","No","No"],
];
function renderAccess() {
  document.getElementById("aclBody").innerHTML = ACL_ROWS.map(row => {
    const [label, ...cells] = row;
    return `<tr><td>${label}</td>${cells.map(c => `<td class="${c==='Yes'?'acl-yes':c==='Cond'?'acl-cond':'acl-no'}">${c==='Cond'?'Conditional':c}</td>`).join("")}</tr>`;
  }).join("");
}

/* ---------------- Global search ---------------- */
function searchData(query) {
  const q = query.trim().toLowerCase();
  if (!q) return { requests: [], tasks: [] };
  const requests = state.requests.filter(r =>
    r.id.toLowerCase().includes(q) ||
    r.employeeName.toLowerCase().includes(q) ||
    r.employeeId.toLowerCase().includes(q) ||
    r.department.toLowerCase().includes(q)
  ).slice(0, 6);
  const tasks = state.tasks.filter(t =>
    t.id.toLowerCase().includes(q) ||
    t.title.toLowerCase().includes(q) ||
    t.employeeName.toLowerCase().includes(q) ||
    t.team.toLowerCase().includes(q)
  ).slice(0, 6);
  return { requests, tasks };
}

function renderSearchResults(query) {
  const box = document.getElementById("searchResults");
  const { requests, tasks } = searchData(query);

  if (!query.trim()) { box.hidden = true; box.innerHTML = ""; return; }

  if (!requests.length && !tasks.length) {
    box.innerHTML = `<div class="search-result-empty">No matches for "${escapeHtml(query)}"</div>`;
    box.hidden = false;
    return;
  }

  let html = "";
  if (requests.length) {
    html += `<div class="search-result-group">Requests</div>`;
    html += requests.map(r => `
      <div class="search-result-item" data-kind="request" data-id="${r.id}">
        <div class="sr-main">
          <span class="sr-title">${escapeHtml(r.employeeName)}</span>
          <span class="sr-sub">${r.id} · ${r.type} · ${escapeHtml(r.department)}</span>
        </div>
        <span class="team-pill ${r.type === 'onboard' ? 'team-hr' : 'team-security'}">${r.type}</span>
      </div>`).join("");
  }
  if (tasks.length) {
    html += `<div class="search-result-group">Tasks</div>`;
    html += tasks.map(t => `
      <div class="search-result-item" data-kind="task" data-id="${t.id}">
        <div class="sr-main">
          <span class="sr-title">${escapeHtml(t.title)}</span>
          <span class="sr-sub">${t.id} · ${escapeHtml(t.employeeName)}</span>
        </div>
        <span class="team-pill ${TEAM_CLASS[t.team]}">${t.team}</span>
      </div>`).join("");
  }
  box.innerHTML = html;
  box.hidden = false;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}

function goToSearchResult(kind, id) {
  const box = document.getElementById("searchResults");
  box.hidden = true;
  document.getElementById("globalSearch").value = "";
  if (kind === "request") {
    showView("overview");
    toast("Request found", `${id} — check "Requests in flight" below.`);
  } else {
    const task = state.tasks.find(t => t.id === id);
    activeTeamFilter = task ? task.team : "All";
    showView("board");
    document.querySelectorAll("#teamFilters .chip").forEach(c => c.classList.toggle("active", c.dataset.team === activeTeamFilter));
    toast("Task found", `${id} — filtered board to ${activeTeamFilter}.`);
  }
}

function setupSearch() {
  const input = document.getElementById("globalSearch");
  const box = document.getElementById("searchResults");

  input.addEventListener("input", () => renderSearchResults(input.value));
  input.addEventListener("focus", () => { if (input.value.trim()) renderSearchResults(input.value); });

  box.addEventListener("click", (e) => {
    const item = e.target.closest(".search-result-item");
    if (!item) return;
    goToSearchResult(item.dataset.kind, item.dataset.id);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { box.hidden = true; input.blur(); }
    if (e.key === "Enter") {
      const first = box.querySelector(".search-result-item");
      if (first) goToSearchResult(first.dataset.kind, first.dataset.id);
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) box.hidden = true;
  });
}

/* ---------------- Misc UI ---------------- */
function toast(title, msg) {
  const t = document.getElementById("toast");
  t.querySelector(".tt").textContent = title;
  document.getElementById("toastMsg").textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._h);
  toast._h = setTimeout(() => t.classList.remove("show"), 3600);
}

function tickClock() {
  const el = document.getElementById("clock");
  const now = new Date();
  el.textContent = now.toLocaleTimeString([], { hour12: false });
}

/* ---------------- Boot ---------------- */
function boot() {
  load();
  document.querySelectorAll(".rail-link").forEach(btn => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
  });
  document.querySelectorAll("[data-goto]").forEach(btn => {
    btn.addEventListener("click", () => showView(btn.dataset.goto));
  });
  document.getElementById("resetData").addEventListener("click", () => {
    localStorage.removeItem(STORE_KEY);
    load();
    toast("Demo data reset", "Sample requests and tasks reseeded.");
    showView("overview");
  });

  setupCatalog();
  setupBoardToolbar();
  setupSearch();

  tickClock();
  setInterval(tickClock, 1000);
  setInterval(() => {
    const activeView = [...document.querySelectorAll(".view")].find(v => !v.hidden);
    if (activeView && (activeView.id === "view-board" || activeView.id === "view-overview" || activeView.id === "view-sla")) {
      renderView(activeView.id.replace("view-",""));
    }
  }, 15000);

  showView("overview");
}

document.addEventListener("DOMContentLoaded", boot);
