/* Karkas CRM — Obsidian Workspace state, DnD Kanban, SVG charts & Command Palette */
const STAGES = [
  { id: "new", label: "Новые" },
  { id: "work", label: "В работе" },
  { id: "review", label: "На показе" },
  { id: "done", label: "Готово" },
];
const STAGE_MAP = Object.fromEntries(STAGES.map((s) => [s.id, s.label]));
const PRIO_LABEL = { high: "HIGH", med: "MED", low: "LOW" };
const SOURCE_COLORS = {
  Telegram: "#FF7A2F",
  Website: "#FFB07F",
  Referral: "#EDEAE4",
  GitHub: "#6F6B65",
};

const SEED_DEALS = [
  { id: 101, title: "Лендинг для архитектурного бюро", client: "Forma Studio", budget: 65000, status: "done", priority: "high", source: "Website", due: "2026-12-20", notes: "Сдано раньше срока, подключена заявка в Telegram." },
  { id: 102, title: "Telegram-магазин одежды", client: "Sever Apparel", budget: 95000, status: "work", priority: "high", source: "Telegram", due: "2027-01-08", notes: "Каталог + корзина + ЮKassa." },
  { id: 103, title: "AI-ассистент по базе знаний", client: "MedLine Clinic", budget: 120000, status: "review", priority: "high", source: "Referral", due: "2026-12-29", notes: "RAG на FastAPI + админка загрузки PDF." },
  { id: 104, title: "CRM и личный кабинет", client: "LogiCore", budget: 180000, status: "work", priority: "high", source: "Website", due: "2027-01-22", notes: "Роли менеджеров, фильтры, экспорт." },
  { id: 105, title: "Парсер цен конкурентов", client: "TechStore RU", budget: 45000, status: "new", priority: "med", source: "GitHub", due: "2027-01-05", notes: "Ежедневные отчёты в Telegram." },
  { id: 106, title: "Редизайн портфолио", client: "Vektor Lab", budget: 55000, status: "new", priority: "low", source: "Telegram", due: "2027-01-15", notes: "Нужен бриф и референсы." },
  { id: 107, title: "REST API для мобильного приложения", client: "Pulse Fit", budget: 140000, status: "done", priority: "med", source: "Referral", due: "2026-12-12", notes: "FastAPI + PostgreSQL + Docker." },
];

const STORAGE_KEY = "karkas_crm_v2";
let deals = loadDeals();
let currentView = "dashboard";
let dragId = null;

function loadDeals() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return structuredClone(SEED_DEALS);
}
function saveDeals() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(deals));
}
function rub(n) {
  return `${Number(n || 0).toLocaleString("ru-RU")} ₽`;
}
function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 1800);
}
function getFiltered() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  const pr = document.getElementById("priorityFilter").value;
  return deals.filter((d) => {
    const matchQ = !q || d.title.toLowerCase().includes(q) || d.client.toLowerCase().includes(q);
    const matchP = pr === "all" || d.priority === pr;
    return matchQ && matchP;
  });
}

// View switching
const VIEW_META = {
  dashboard: ["01 / ОБЗОР", "Сводка продаж"],
  kanban: ["02 / ВОРОНКА", "Kanban-доска"],
  table: ["03 / РЕЕСТР", "Все сделки"],
  clients: ["04 / БАЗА", "Клиенты и LTV"],
};
function setView(view) {
  currentView = view;
  document.querySelectorAll(".side-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("hidden", v.id !== `view-${view}`));
  document.getElementById("viewKicker").textContent = VIEW_META[view][0];
  document.getElementById("viewTitle").textContent = VIEW_META[view][1];
  render();
}
document.querySelectorAll(".side-btn").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
document.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.jump)));

function renderDashboard(list) {
  const totalSum = list.reduce((s, d) => s + Number(d.budget || 0), 0);
  const doneSum = list.filter((d) => d.status === "done").reduce((s, d) => s + Number(d.budget || 0), 0);
  const activeCount = list.filter((d) => d.status !== "done").length;
  const avg = list.length ? Math.round(totalSum / list.length) : 0;

  document.getElementById("kpiGrid").innerHTML = `
    <div class="kpi"><div class="kpi__label">ОБЪЁМ ВОРОНКИ</div><div class="kpi__val">${rub(totalSum)}</div><div class="kpi__sub">${list.length} сделок</div></div>
    <div class="kpi"><div class="kpi__label">ЗАКРЫТО</div><div class="kpi__val">${rub(doneSum)}</div><div class="kpi__sub">${totalSum ? Math.round((doneSum / totalSum) * 100) : 0}% от воронки</div></div>
    <div class="kpi"><div class="kpi__label">В РАБОТЕ</div><div class="kpi__val">${activeCount}</div><div class="kpi__sub">активных проектов</div></div>
    <div class="kpi"><div class="kpi__label">СРЕДНИЙ ЧЕК</div><div class="kpi__val">${rub(avg)}</div><div class="kpi__sub">по фильтру</div></div>
  `;

  // Stage bars
  const maxStage = Math.max(1, ...STAGES.map((st) => list.filter((d) => d.status === st.id).reduce((s, d) => s + Number(d.budget), 0)));
  document.getElementById("revenueChart").innerHTML = `<div class="bar-list">${STAGES.map((st) => {
    const items = list.filter((d) => d.status === st.id);
    const sum = items.reduce((s, d) => s + Number(d.budget), 0);
    const pct = Math.round((sum / maxStage) * 100);
    return `<div class="bar-row"><div class="bar-row__top"><span>${st.label} (${items.length})</span><span>${rub(sum)}</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div></div>`;
  }).join("")}</div>`;

  // Source SVG Donut
  const counts = {};
  for (const d of list) counts[d.source] = (counts[d.source] || 0) + 1;
  const total = Math.max(1, list.length);
  const r = 46;
  const circ = 2 * Math.PI * r;
  let offset = 0;
  const segs = Object.entries(counts).map(([src, cnt]) => {
    const frac = cnt / total;
    const len = frac * circ;
    const color = SOURCE_COLORS[src] || "#A6A199";
    const el = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-dasharray="${len} ${circ - len}" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
    offset += len;
    return el;
  }).join("");
  const legend = Object.entries(counts).map(([src, cnt]) => `
    <div class="legend__item"><span><i class="legend__dot" style="background:${SOURCE_COLORS[src] || "#A6A199"}"></i>${src}</span><span>${Math.round((cnt / total) * 100)}%</span></div>
  `).join("");
  document.getElementById("sourceChart").innerHTML = `
    <div class="donut-wrap">
      <svg width="120" height="120" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="#181B20" stroke-width="14"/>
        ${segs}
        <text x="60" y="64" text-anchor="middle" fill="#EDEAE4" font-family="JetBrains Mono" font-size="16" font-weight="600">${list.length}</text>
      </svg>
      <div class="legend">${legend || '<span class="mono-dim">Нет данных</span>'}</div>
    </div>`;

  // Top deals
  const top = [...list].sort((a, b) => b.budget - a.budget).slice(0, 4);
  document.getElementById("topDeals").innerHTML = `<table><tbody>${top.map((d) => `
    <tr style="cursor:pointer" onclick="openDrawer(${d.id})">
      <td><strong>${d.title}</strong></td>
      <td style="color:var(--text-2)">${d.client}</td>
      <td><span class="prio prio--${d.priority}">${PRIO_LABEL[d.priority]}</span></td>
      <td style="color:var(--text-2)">${STAGE_MAP[d.status]}</td>
      <td class="num">${rub(d.budget)}</td>
    </tr>`).join("")}</tbody></table>`;
}

function renderKanban(list) {
  const board = document.getElementById("kanbanBoard");
  board.innerHTML = STAGES.map((st) => {
    const items = list.filter((d) => d.status === st.id);
    const sum = items.reduce((s, d) => s + Number(d.budget), 0);
    return `
      <div class="col" data-stage="${st.id}">
        <div class="col__head">
          <div class="col__title">${st.label} <span class="mono-dim">· ${items.length}</span></div>
          <div class="col__sum">${rub(sum)}</div>
        </div>
        <div class="col__list">
          ${items.map((d) => `
            <article class="card" draggable="true" data-id="${d.id}">
              <div class="card__top">
                <span class="prio prio--${d.priority}">${PRIO_LABEL[d.priority]}</span>
                <span class="mono-dim">${d.source}</span>
              </div>
              <div class="card__title">${d.title}</div>
              <div class="card__client">${d.client}</div>
              <div class="card__foot">
                <span class="card__budget">${rub(d.budget)}</span>
                <span class="card__due">${d.due || "—"}</span>
              </div>
            </article>`).join("")}
        </div>
      </div>`;
  }).join("");

  // Bind HTML5 Drag and Drop
  board.querySelectorAll(".card").forEach((card) => {
    card.addEventListener("dragstart", () => { dragId = Number(card.dataset.id); card.style.opacity = "0.45"; });
    card.addEventListener("dragend", () => { card.style.opacity = "1"; });
    card.addEventListener("click", () => openDrawer(Number(card.dataset.id)));
  });
  board.querySelectorAll(".col").forEach((col) => {
    col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("drag-over"); });
    col.addEventListener("dragleave", () => col.classList.remove("drag-over"));
    col.addEventListener("drop", (e) => {
      e.preventDefault();
      col.classList.remove("drag-over");
      const targetStage = col.dataset.stage;
      if (dragId != null) {
        deals = deals.map((d) => (d.id === dragId ? { ...d, status: targetStage } : d));
        saveDeals();
        render();
        toast(`Перемещено → ${STAGE_MAP[targetStage]}`);
        dragId = null;
      }
    });
  });
}

function renderTable(list) {
  document.getElementById("dealsTableBody").innerHTML = list.map((d) => `
    <tr>
      <td><strong>${d.title}</strong></td>
      <td style="color:var(--text-2)">${d.client}</td>
      <td>${STAGE_MAP[d.status]}</td>
      <td><span class="prio prio--${d.priority}">${PRIO_LABEL[d.priority]}</span></td>
      <td style="color:var(--text-2)">${d.source}</td>
      <td class="num">${rub(d.budget)}</td>
      <td style="text-align:right"><button class="link-btn" onclick="openDrawer(${d.id})">Открыть</button></td>
    </tr>`).join("");
}

function renderClients(list) {
  const map = new Map();
  for (const d of list) {
    const cur = map.get(d.client) || { name: d.client, ltv: 0, count: 0, source: d.source };
    cur.ltv += Number(d.budget || 0);
    cur.count += 1;
    map.set(d.client, cur);
  }
  const clients = [...map.values()].sort((a, b) => b.ltv - a.ltv);
  document.getElementById("clientsGrid").innerHTML = clients.map((c) => `
    <div class="client-card">
      <span class="kicker">${c.source}</span>
      <h3>${c.name}</h3>
      <div class="client-card__ltv">${rub(c.ltv)}</div>
      <div class="mono-dim">${c.count} ${c.count === 1 ? "сделка" : "сделки"}</div>
    </div>`).join("");
}

function render() {
  const list = getFiltered();
  if (currentView === "dashboard") renderDashboard(list);
  else if (currentView === "kanban") renderKanban(list);
  else if (currentView === "table") renderTable(list);
  else renderClients(list);
}

// Drawer CRUD
window.openDrawer = (id = null) => {
  const form = document.getElementById("dealForm");
  const delBtn = document.getElementById("deleteDealBtn");
  if (id) {
    const d = deals.find((x) => x.id === id);
    if (!d) return;
    document.getElementById("drawerMode").textContent = `СДЕЛКА #${d.id}`;
    document.getElementById("drawerTitle").textContent = "Редактирование";
    document.getElementById("dId").value = d.id;
    document.getElementById("dTitle").value = d.title;
    document.getElementById("dClient").value = d.client;
    document.getElementById("dBudget").value = d.budget;
    document.getElementById("dDue").value = d.due || "";
    document.getElementById("dStatus").value = d.status;
    document.getElementById("dPriority").value = d.priority;
    document.getElementById("dSource").value = d.source;
    document.getElementById("dNotes").value = d.notes || "";
    delBtn.classList.remove("hidden");
  } else {
    form.reset();
    document.getElementById("dId").value = "";
    document.getElementById("drawerMode").textContent = "НОВАЯ СДЕЛКА";
    document.getElementById("drawerTitle").textContent = "Создание сделки";
    document.getElementById("dBudget").value = 50000;
    delBtn.classList.add("hidden");
  }
  document.getElementById("drawerBackdrop").classList.remove("hidden");
  document.getElementById("dealDrawer").classList.remove("hidden");
};
function closeDrawer() {
  document.getElementById("drawerBackdrop").classList.add("hidden");
  document.getElementById("dealDrawer").classList.add("hidden");
}
document.getElementById("newDealBtn").addEventListener("click", () => openDrawer(null));
document.getElementById("closeDrawer").addEventListener("click", closeDrawer);
document.getElementById("drawerBackdrop").addEventListener("click", closeDrawer);

document.getElementById("dealForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const idRaw = document.getElementById("dId").value;
  const payload = {
    id: idRaw ? Number(idRaw) : Date.now(),
    title: document.getElementById("dTitle").value.trim(),
    client: document.getElementById("dClient").value.trim(),
    budget: Number(document.getElementById("dBudget").value || 0),
    due: document.getElementById("dDue").value,
    status: document.getElementById("dStatus").value,
    priority: document.getElementById("dPriority").value,
    source: document.getElementById("dSource").value,
    notes: document.getElementById("dNotes").value.trim(),
  };
  if (idRaw) {
    deals = deals.map((d) => (d.id === payload.id ? payload : d));
    toast("Сделка обновлена");
  } else {
    deals.unshift(payload);
    toast("Сделка создана");
  }
  saveDeals();
  closeDrawer();
  render();
});

document.getElementById("deleteDealBtn").addEventListener("click", () => {
  const id = Number(document.getElementById("dId").value);
  deals = deals.filter((d) => d.id !== id);
  saveDeals();
  closeDrawer();
  render();
  toast("Сделка удалена");
});

// Exports
function download(filename, content, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = filename;
  a.click();
}
function exportCSV() {
  const rows = ["id,title,client,status,priority,source,budget,due"];
  for (const d of deals) {
    rows.push(`${d.id},"${d.title.replace(/"/g, '""')}","${d.client.replace(/"/g, '""')}",${d.status},${d.priority},${d.source},${d.budget},${d.due || ""}`);
  }
  download("karkas-crm.csv", rows.join("\n"), "text/csv;charset=utf-8");
  toast("CSV экспортирован");
}
function exportJSON() {
  download("karkas-crm.json", JSON.stringify(deals, null, 2), "application/json");
  toast("JSON экспортирован");
}
document.getElementById("exportCsvBtn").addEventListener("click", exportCSV);
document.getElementById("exportJsonBtn").addEventListener("click", exportJSON);
document.getElementById("searchInput").addEventListener("input", render);
document.getElementById("priorityFilter").addEventListener("change", render);

// Command Palette (Ctrl+K)
const COMMANDS = [
  { label: "Открыть Обзор", action: () => setView("dashboard") },
  { label: "Открыть Воронку (Kanban)", action: () => setView("kanban") },
  { label: "Открыть Таблицу сделок", action: () => setView("table") },
  { label: "Открыть Клиентов", action: () => setView("clients") },
  { label: "Создать новую сделку", action: () => openDrawer(null) },
  { label: "Экспорт CSV", action: exportCSV },
  { label: "Экспорт JSON", action: exportJSON },
  { label: "Сбросить демо-данные", action: () => { deals = structuredClone(SEED_DEALS); saveDeals(); render(); toast("Демо-данные восстановлены"); } },
];
const cmdOverlay = document.getElementById("cmdOverlay");
const cmdInput = document.getElementById("cmdInput");
function renderCommands() {
  const q = cmdInput.value.toLowerCase();
  const list = COMMANDS.filter((c) => c.label.toLowerCase().includes(q));
  document.getElementById("cmdList").innerHTML = list.map((c, i) => `<button class="cmd-item" data-i="${i}">${c.label}<span>↵</span></button>`).join("");
  document.querySelectorAll(".cmd-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      list[Number(btn.dataset.i)].action();
      cmdOverlay.classList.add("hidden");
    });
  });
}
function openCmd() {
  cmdInput.value = "";
  renderCommands();
  cmdOverlay.classList.remove("hidden");
  cmdInput.focus();
}
document.getElementById("openCmd").addEventListener("click", openCmd);
cmdInput.addEventListener("input", renderCommands);
cmdOverlay.addEventListener("click", (e) => { if (e.target === cmdOverlay) cmdOverlay.classList.add("hidden"); });
window.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openCmd(); }
  if (e.key === "Escape") { cmdOverlay.classList.add("hidden"); closeDrawer(); }
});

render();
