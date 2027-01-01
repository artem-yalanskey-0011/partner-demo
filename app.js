const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = "partner-tree-v2", SVG = "http://www.w3.org/2000/svg";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sheet = $("#sheet");
let people = load(), tab = "people", fresh = null, playing = 0, focus = "", query = "";

function load() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) return v;
    const old = JSON.parse(localStorage.getItem("partner-tree-v1")); // первая версия, без номеров
    if (Array.isArray(old)) return old.map((p, i) => ({ ...p, no: String(FIRST_NUMBER + i), name: p.name === "Вы" ? DEMO[0].name : p.name })); } catch {}
  return structuredClone(DEMO);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(people)); } catch {} }
const byId = id => people.find(p => p.id === id);
const kids = (id, list = people) => list.filter(p => p.parent === id);
const total = (id, list = people) => kids(id, list).reduce((n, k) => n + 1 + total(k.id, list), 0);
const byNo = no => people.find(p => p.no === no);
const roots = (list = people) => list.filter(p => !list.some(q => q.id === p.parent));
const nextNo = () => String(Math.max(FIRST_NUMBER - 1, ...people.map(p => +p.no)) + 1);
const who = p => `${p.name}, № ${p.no}`;
const inBranch = (p, id) => p.id === id || Boolean(p.parent && inBranch(byId(p.parent), id));
const shown = () => focus ? people.filter(p => inBranch(p, focus)) : people;
const level = p => p.parent ? 1 + level(byId(p.parent)) : 0;
const initials = n => n.split(/\s+/).slice(0, 2).map(w => w[0]).join("").toUpperCase();
const cut = n => n.length > 12 ? n.slice(0, 11) + "…" : n;

function renderPeople() {
  $("#people").innerHTML = `<h1>Партнёры</h1>
  <div class="stats"><div><b>${people.length}</b><span class="mute">всего партнёров</span></div><div><b>${roots().length}</b><span class="mute">первых партнёров</span></div><div><b>${Math.max(0, ...people.map(level))}</b><span class="mute">линий в глубину</span></div></div>
  <button class="btn wide" data-add>${people.length ? "Добавить партнёра" : "Создать первого партнёра"}</button>
  <h2>Все партнёры</h2><input id="search" type="search" placeholder="Имя или номер" aria-label="Поиск партнёра" value="${esc(query)}"><div class="list" id="results">${results()}</div>
  <div class="pair"><button class="btn soft" data-reset="demo">Вернуть пример</button><button class="btn soft" data-reset="empty">Начать с нуля</button></div>`;
}
function results() {
  const q = query.trim().toLowerCase();
  return people.filter(p => who(p).toLowerCase().includes(q)).map(p => `<button class="row" data-open="${esc(p.id)}"><span><b>${esc(p.name)}</b><span class="mute">№ ${esc(p.no)}. ${p.parent ? "Пригласивший: № " + esc(byId(p.parent).no) : "Первый партнёр"}</span></span><span class="mute">в структуре: ${total(p.id)}</span></button>`).join("") || `<p class="empty">${people.length ? "Никого не найдено" : "Пока никого нет. Создайте первого партнёра, от него начнётся сеть."}</p>`;
}

// ---------- дерево ----------
let pos = new Map(), cam = { x: 0, y: 0, k: 1 }, raf = 0;
function layout(list) {
  const out = new Map(); let leaf = 0;
  const walk = (p, depth) => {
    const ch = kids(p.id, list); ch.forEach(c => walk(c, depth + 1));
    const x = ch.length ? (out.get(ch[0].id).x + out.get(ch.at(-1).id).x) / 2 : leaf++ * 104;
    out.set(p.id, { x, y: depth * 142, s: 1 });
  };
  roots(list).forEach(p => walk(p, 0));
  return out;
}
const size = () => $("#svg").getBoundingClientRect();
function fitCam(target) {
  const r = size(), pts = [...target.values()], xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs) - 56, x1 = Math.max(...xs) + 56, y0 = Math.min(...ys) - 40, y1 = Math.max(...ys) + 72;
  const top = 104, h = r.height - top - 84;
  const k = Math.max(.08, Math.min(1.15, r.width / (x1 - x0), h / (y1 - y0)));
  return { k, x: r.width / 2 - k * (x0 + x1) / 2, y: top + (h - k * (y1 - y0)) / 2 - k * y0 };
}
function drawCam() { $("#cam").setAttribute("transform", `translate(${cam.x} ${cam.y}) scale(${cam.k})`); }
function showTree(list = shown(), ms = 500) {
  cancelAnimationFrame(raf); drawScope();
  if (!list.length) { pos.clear(); $("#edges").innerHTML = $("#nodes").innerHTML = ""; return; }
  const to = layout(list), from = new Map();
  list.forEach(p => from.set(p.id, pos.get(p.id) || { ...(pos.get(p.parent) || to.get(p.parent) || to.get(p.id)), s: 0 }));
  const camTo = fitCam(to), camFrom = { ...cam };
  $("#edges").innerHTML = list.filter(p => list.some(q => q.id === p.parent)).map(() => "<path/>").join("");
  $("#nodes").innerHTML = list.map(p => { const n = total(p.id, list);
    return `<g class="node ${p.parent ? "" : "root"} ${p.id === fresh ? "fresh" : ""}" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(who(p))}, в структуре ${n}"><circle class="disc" r="27"/><text class="ini" y="6">${esc(initials(p.name))}</text><text y="46">${esc(cut(p.name))}</text><text class="no" y="62">№ ${esc(p.no)}</text>${n ? `<circle class="badge" cx="22" cy="-20" r="11"/><text class="cnt" x="22" y="-16">${n}</text>` : ""}</g>`; }).join("");
  const has = new Set(list.map(p => p.id));
  const nodeEls = [...$("#nodes").children], edgeEls = [...$("#edges").children], linked = list.filter(p => has.has(p.parent));
  const t0 = performance.now(), mix = (a, b, t) => a + (b - a) * t;
  function frame(now) {
    const raw = calm || !ms ? 1 : Math.min(1, Math.max(0, (now - t0) / ms)), t = 1 - (1 - raw) ** 3;
    pos = new Map(list.map(p => { const a = from.get(p.id), b = to.get(p.id); return [p.id, { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), s: mix(a.s, 1, t) }]; }));
    list.forEach((p, i) => { const q = pos.get(p.id); nodeEls[i].setAttribute("transform", `translate(${q.x} ${q.y}) scale(${q.s})`); });
    linked.forEach((p, i) => { const a = pos.get(p.parent), b = pos.get(p.id), m = (a.y + b.y) / 2 + 12; edgeEls[i].setAttribute("d", `M${a.x} ${a.y + 68}C${a.x} ${m + 30} ${b.x} ${m} ${b.x} ${b.y - 28}`); edgeEls[i].style.opacity = b.s; });
    cam = { x: mix(camFrom.x, camTo.x, t), y: mix(camFrom.y, camTo.y, t), k: mix(camFrom.k, camTo.k, t) }; drawCam();
    if (raw < 1) raf = requestAnimationFrame(frame);
  }
  frame(t0);
}
function drawScope() {
  const list = roots(); if (focus && !list.some(p => p.id === focus)) list.push(byId(focus));
  $("#scope").innerHTML = `<option value="">Вся структура</option>` + list.map(p => `<option value="${esc(p.id)}" ${p.id === focus ? "selected" : ""}>${p.parent ? "Ветка" : "Сеть"}: ${esc(who(p))}</option>`).join("");
}
$("#scope").addEventListener("change", e => { focus = e.target.value; fresh = null; stopPlay(); showTree(); });
function stopPlay() { clearTimeout(playing); playing = 0; $("[data-play]").textContent = "Показать рост"; $("#caption").textContent = people.length ? "Нажмите на партнёра, чтобы добавить приглашённого" : "Сеть пуста. Нажмите «Добавить», чтобы создать первого партнёра"; }
function play() {
  if (playing) { stopPlay(); fresh = null; return showTree(); }
  const all = shown(); if (!all.length) return;
  let n = 1; pos.clear(); $("[data-play]").textContent = "Остановить";
  (function step() {
    const p = all[n - 1]; fresh = n > 1 ? p.id : null; showTree(all.slice(0, n), n === 1 ? 0 : 600);
    $("#caption").textContent = n === 1 || !p.parent ? `Первый партнёр: ${p.name}` : `Партнёров ${n}: ${byId(p.parent).name} → ${p.name}`;
    playing = setTimeout(n++ < all.length ? step : stopPlay, 1100);
  })();
}
function zoomAt(f, x, y) { cancelAnimationFrame(raf); const k = Math.max(.08, Math.min(3, cam.k * f)), r = k / cam.k; cam = { k, x: x - (x - cam.x) * r, y: y - (y - cam.y) * r }; drawCam(); }

const fingers = new Map(); let press = null;
const svg = $("#svg"), at = e => { const r = size(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
svg.addEventListener("pointerdown", e => {
  fingers.set(e.pointerId, at(e));
  press = fingers.size === 1 ? { ...at(e), id: e.target.closest(".node")?.dataset.id } : null;
  svg.setPointerCapture(e.pointerId);
});
svg.addEventListener("pointermove", e => {
  const old = fingers.get(e.pointerId); if (!old) return; const now = at(e);
  if (press && Math.hypot(now.x - press.x, now.y - press.y) < 8) return;
  press = null; cancelAnimationFrame(raf);
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  if (other) { zoomAt(Math.hypot(now.x - other.x, now.y - other.y) / (Math.hypot(old.x - other.x, old.y - other.y) || 1), (now.x + other.x) / 2, (now.y + other.y) / 2); }
  else { cam.x += now.x - old.x; cam.y += now.y - old.y; drawCam(); }
  fingers.set(e.pointerId, now);
});
svg.addEventListener("pointerup", e => { fingers.delete(e.pointerId); if (press?.id && !playing) openPerson(press.id); press = null; });
svg.addEventListener("pointercancel", e => { fingers.delete(e.pointerId); press = null; });
svg.addEventListener("wheel", e => { e.preventDefault(); const p = at(e); zoomAt(Math.exp(-e.deltaY / 400), p.x, p.y); }, { passive: false });
svg.addEventListener("keydown", e => { const n = e.target.closest(".node"); if (n && !playing && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openPerson(n.dataset.id); } });
addEventListener("resize", () => { if (tab === "tree" && !playing) showTree(shown(), 0); });

// ---------- окна ----------
const head = (t, s) => `<div class="head"><div><h1>${esc(t)}</h1><p class="mute">${esc(s)}</p></div><button class="close" data-close aria-label="Закрыть">×</button></div>`;
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
function openPerson(id) {
  const p = byId(id), direct = kids(id);
  openSheet(`${head(p.name, `№ ${p.no}. ` + (p.parent ? `Пригласивший: ${who(byId(p.parent))}` : "Первый партнёр своей сети"))}
  <div class="stats"><div><b>${direct.length}</b><span class="mute">приглашены лично</span></div><div><b>${total(id)}</b><span class="mute">всего в структуре</span></div><div><b>${level(p)}</b><span class="mute">линия</span></div></div>
  <button class="btn wide" data-add="${esc(id)}">Добавить приглашённого</button>
  ${direct.length ? `<button class="btn soft wide" style="margin-top:10px" data-focus="${esc(id)}">Показать эту ветку</button>` : ""}
  ${direct.length ? `<h2>Приглашённые лично</h2><div class="list">${direct.map(k => `<button class="row" data-open="${esc(k.id)}"><span><b>${esc(k.name)}</b><span class="mute">№ ${esc(k.no)}</span></span><span class="mute">в структуре: ${total(k.id)}</span></button>`).join("")}</div>` : ""}
  <form data-form="rename" data-id="${esc(id)}"><label>Имя<input name="name" required maxlength="40" value="${esc(p.name)}" autocomplete="off"></label>
  <div class="pair"><button class="btn soft">Сохранить имя</button>${!direct.length ? `<button type="button" class="btn soft" data-remove="${esc(id)}">Удалить</button>` : ""}</div></form>`);
}
function openAdd(parent) {
  const first = !people.length;
  openSheet(`${head(first ? "Первый партнёр" : "Новый партнёр", first ? "С него начнётся сеть" : "Укажите, по чьему приглашению он пришёл")}
  <form data-form="add"><label>Имя<input name="name" required maxlength="40" autocomplete="off"></label>
  <label>Номер партнёра<input name="no" required inputmode="numeric" pattern="[0-9]{1,12}" title="Только цифры" value="${nextNo()}" autocomplete="off"></label><p class="hint bad" data-hint="no"></p>
  ${first ? "" : `<fieldset><legend>Как пришёл</legend>
  <label class="choice"><input type="radio" name="kind" value="invited" checked>По приглашению партнёра</label>
  <label class="choice"><input type="radio" name="kind" value="first">Первый партнёр новой сети</label></fieldset>
  <div data-inviter><label>Номер пригласившего<input name="inviter" inputmode="numeric" value="${parent ? esc(byId(parent).no) : ""}" placeholder="Например: ${esc(people[0].no)}" autocomplete="off"></label><p class="hint" data-hint="inviter" role="status"></p></div>`}
  <div class="pair"><button class="btn">${first ? "Создать" : "Добавить"}</button></div></form>`);
  hint(); sheet.querySelector("[name=name]").focus();
}
function hint() {
  const f = sheet.querySelector('[data-form="add"]'), taken = byNo(f.elements.no.value.trim());
  f.querySelector('[data-hint="no"]').textContent = taken ? `Этот номер уже занят: ${taken.name}` : "";
  const box = f.querySelector("[data-inviter]"); if (!box) return;
  box.hidden = f.elements.kind.value === "first";
  const no = f.elements.inviter.value.trim(), p = byNo(no), h = box.querySelector(".hint");
  h.textContent = p ? `Пригласивший: ${p.name}` : no ? "Партнёра с таким номером нет" : "Введите номер того, кто пригласил";
  h.classList.toggle("bad", Boolean(no && !p));
}
function go(t) {
  tab = t; stopPlay(); $("#people").hidden = t !== "people"; $("#tree").hidden = t !== "tree";
  document.querySelectorAll("nav button").forEach(b => b.dataset.tab === t ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current"));
  t === "tree" ? showTree() : renderPeople();
}
document.addEventListener("click", e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.tab) { fresh = null; go(d.tab); }
  else if ("add" in d) { if (playing) { stopPlay(); fresh = null; showTree(shown(), 0); } openAdd(d.add); }
  else if (d.focus) { focus = d.focus; fresh = null; sheet.close(); go("tree"); }
  else if (d.open) openPerson(d.open);
  else if ("close" in d) sheet.close();
  else if ("play" in d) play();
  else if ("fit" in d) { if (!playing) showTree(); }
  else if (d.zoom) { const r = size(); zoomAt(+d.zoom, r.width / 2, r.height / 2); }
  else if (d.remove && confirm("Удалить партнёра из структуры?")) { people = people.filter(p => p.id !== d.remove); pos.delete(d.remove); if (focus === d.remove) focus = ""; save(); sheet.close(); go(tab); }
  else if (d.reset && confirm("Текущая структура на этом устройстве будет заменена. Продолжить?")) { people = structuredClone(d.reset === "demo" ? DEMO : []); pos.clear(); fresh = null; focus = query = ""; save(); go("people"); }
});
sheet.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), name = v.name.trim(); if (!name) return;
  if (f.dataset.form === "add") {
    const no = v.no.trim(), invited = people.length > 0 && v.kind !== "first", inviter = invited ? byNo(v.inviter.trim()) : null;
    if (byNo(no)) { hint(); return f.elements.no.focus(); }
    if (invited && !inviter) { hint(); return f.elements.inviter.focus(); }
    fresh = Date.now().toString(36); people.push({ id: fresh, no, name, parent: inviter?.id ?? null });
    if (focus && !inBranch(people.at(-1), focus)) focus = ""; save(); sheet.close(); go("tree"); }
  else { byId(f.dataset.id).name = name; save(); sheet.close(); go(tab); }
});
document.addEventListener("input", e => {
  if (e.target.id === "search") { query = e.target.value; $("#results").innerHTML = results(); }
  else if (e.target.closest('[data-form="add"]')) hint();
});
$("#brand").innerHTML = LOGO ? `<img src="${esc(LOGO)}" alt="${esc(COMPANY)}">` : esc(COMPANY);
go("people");
