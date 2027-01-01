const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = "partner-tree-v3", DAY = 864e5;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sheet = $("#sheet"), svg = $("#svg");

// ---------- данные ----------
const seed = () => DEMO.map(({ days, ...p }) => ({ ...p, at: Date.now() - days * DAY }));
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(v)) return v;
    const old = JSON.parse(localStorage.getItem("partner-tree-v2")); // прошлая версия: без лиц и дат
    const same = Array.isArray(old) && old.length === 8 && old.every((p, i) => p.name === DEMO[i].name);
    if (Array.isArray(old) && !same) { const s = seed(); return old.map((p, i) => ({ ...p, face: s.find(d => d.name === p.name)?.face ?? randomFace(), at: Date.now() - (old.length - i) * 7 * DAY })); }
  } catch {}
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(people)); } catch { toast("Не удалось сохранить на этом устройстве"); } }
let people = load(), me = null, tab = "home", fresh = null, playing = 0, focus = "", query = "", draftFace = "";

const byId = id => people.find(p => p.id === id), byNo = no => people.find(p => p.no === no);
const kids = (id, list = people) => list.filter(p => p.parent === id);
const total = (id, list = people) => kids(id, list).reduce((n, k) => n + 1 + total(k.id, list), 0);
const depth = (id, list = people) => Math.max(0, ...kids(id, list).map(k => 1 + depth(k.id, list)));
const roots = (list = people) => list.filter(p => !list.some(q => q.id === p.parent));
const line = p => p.parent ? 1 + line(byId(p.parent)) : 0;
const above = p => p.parent ? [byId(p.parent), ...above(byId(p.parent))] : [];
const inBranch = (p, id) => p.id === id || Boolean(p.parent && inBranch(byId(p.parent), id));
const branch = id => people.filter(p => inBranch(p, id));
const nextNo = () => String(Math.max(FIRST_NUMBER - 1, ...people.map(p => +p.no)) + 1);
const who = p => `${p.name}, № ${p.no}`;
const cut = n => n.length > 12 ? n.slice(0, 11) + "…" : n;
const date = t => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
const plural = (n, a, b, c) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);

// ---------- права: партнёр видит свою ветку и добавляет только под собой ----------
const shown = () => me ? branch(me) : focus ? branch(focus) : people;
const canSee = id => !me || (byId(id) && inBranch(byId(id), me));
const canAddTo = id => !me || id === me;
const canEdit = () => !me;

// ---------- игра ----------
function rank(n) {
  const i = LEVELS.findLastIndex(l => n >= l[0]), next = LEVELS[i + 1];
  return { i, name: LEVELS[i][1], next: next?.[1], left: next ? next[0] - n : 0, part: next ? (n - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) : 1 };
}
function goals(id) {
  const d = kids(id).length, t = total(id), h = depth(id), helped = kids(id).filter(k => kids(k.id).length).length;
  return [["Первое приглашение", "Пригласите первого партнёра", d, 1], ["Сильный старт", "Пригласите лично троих", d, 3], ["Хороший наставник", "Помогите своему партнёру пригласить человека", helped, 1], ["Три линии", "Сеть вырастает на три линии в глубину", h, 3], ["Десятка", "Соберите сеть из 10 партнёров", t, 10]]
    .map(([name, text, now, need]) => ({ name, text, now: Math.min(now, need), need, got: now >= need }));
}
function events() {
  const count = new Map(), out = [], see = new Set(shown().map(p => p.id));
  for (const p of people) {
    if (see.has(p.id)) out.push({ at: p.at, p });
    for (const a of above(p)) {
      const before = count.get(a.id) || 0; count.set(a.id, before + 1);
      if (rank(before + 1).i > rank(before).i && see.has(a.id)) out.push({ at: p.at, p: a, level: rank(before + 1).name });
    }
  }
  return out.reverse();
}

// ---------- общие части ----------
const ICON = {
  call: '<path d="M6 3h3l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/>',
  chat: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>', meet: '<path d="M4 6h16v14H4zM4 10.500h16M8 3v5M16 3v5"/>',
  report: '<path d="M6 3h8l4 4v14H6zM9 17v-3M12 17v-6M15 17v-4"/>', star: '<path d="M12 4l2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.700-5 2.700 1.100-5.500L4 9.700 9.600 9z"/>', lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>'
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const STUB = { call: "Здесь начнётся звонок", chat: "Здесь откроется переписка", meet: "Здесь откроется выбор даты встречи", report: "Здесь сформируется отчёт" };
const acts = `<div class="acts">${[["call", "Позвонить"], ["chat", "Написать"], ["meet", "Встреча"], ["report", "Получить отчёт"]].map(([k, t]) => `<button data-stub="${k}">${icon(k)}${t}</button>`).join("")}</div>`;
function levelStrip(id) {
  const r = rank(total(id));
  return `<div class="strip-gold"><div class="top"><strong>${r.name}</strong><span>${r.next ? `До уровня «${r.next}»: ещё ${r.left}` : "Высший уровень"}</span></div><div class="meter"><i style="width:${Math.round(r.part * 100)}%"></i></div></div>`;
}
const personRow = (p, sub) => `<button class="row" data-open="${esc(p.id)}">${avatar(p.face)}<span class="grow"><b>${esc(p.name)}</b><span class="mute">${sub ?? `№ ${esc(p.no)}. ${rank(total(p.id)).name}`}</span></span><span class="mute">сеть: ${total(p.id)}</span></button>`;
const month = list => list.filter(p => Date.now() - p.at < 30 * DAY).length;
let toastTimer; const toastEl = $("#toast"); // держим ссылку: окно при обновлении стирает содержимое
function toast(t) {
  const el = toastEl; (sheet.open ? sheet : document.body).append(el); el.textContent = t; el.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 2400);
}

// ---------- экраны ----------
const pages = {
  admin: () => `<h1>Партнёры</h1>
    <div class="stats"><div><b>${people.length}</b><span class="mute">всего</span></div><div><b>+${month(people)}</b><span class="mute">за 30 дней</span></div><div><b>${Math.max(0, ...people.map(line))}</b><span class="mute">линий в глубину</span></div></div>
    <button class="btn wide" data-add>${people.length ? "Добавить партнёра" : "Создать первого партнёра"}</button>
    <h2>Все партнёры</h2><input id="search" type="search" placeholder="Имя или номер" aria-label="Поиск партнёра" value="${esc(query)}" style="margin-bottom:10px"><div class="list" id="results">${results()}</div>
    <div class="pair"><button class="btn line" data-reset="demo">Вернуть пример</button><button class="btn line" data-reset="empty">Начать с нуля</button></div>`,
  cabinet() {
    const p = byId(me), team = branch(me).filter(x => x.id !== me), up = byId(p.parent), g = goals(me), todo = g.find(x => !x.got);
    return `<div class="card"><div class="who">${avatar(p.face)}<div><h1>${esc(p.name)}</h1><p class="mute">Партнёр № ${esc(p.no)}<br>В сети с ${date(p.at)}</p></div></div>${levelStrip(me)}</div>
    <div class="stats"><div><b>${kids(me).length}</b><span class="mute">приглашены лично</span></div><div><b>${team.length}</b><span class="mute">вся моя сеть</span></div><div><b>+${month(team)}</b><span class="mute">за 30 дней</span></div></div>
    <button class="btn wide" data-add="${esc(me)}">Пригласить партнёра</button><button class="btn line wide" data-stub="report">Получить отчёт</button>
    <h2>Награды: ${g.filter(x => x.got).length} из ${g.length}</h2>${todo ? `<p class="mute" style="margin-bottom:12px">Следующая награда: «${todo.name}»</p>` : ""}
    <div class="goals">${g.map(x => `<div class="goal ${x.got ? "got" : ""}"><span class="medal">${icon(x.got ? "star" : "lock")}</span><span class="grow"><b>${x.name}</b><span class="mute">${x.text}</span></span><span class="num">${x.got ? "Есть" : `${x.now} из ${x.need}`}</span></div>`).join("")}</div>
    <h2>Мои партнёры</h2><div class="list">${kids(me).map(k => personRow(k)).join("") || `<p class="empty">Пока никого нет. Пригласите первого, и ваша сеть начнёт расти.</p>`}</div>
    ${up ? `<h2>Мой наставник</h2><div class="card"><div class="row">${avatar(up.face)}<span class="grow"><b>${esc(up.name)}</b><span class="mute">№ ${esc(up.no)}</span></span></div></div><div class="pair"><button class="btn line" data-stub="call">Позвонить</button><button class="btn line" data-stub="chat">Написать</button></div>` : ""}`;
  },
  feed() {
    let last = "";
    return `<h1>События</h1><p class="mute">Кто присоединился и кто вырос</p>` + (events().map(e => {
      const d = date(e.at), head = d === last ? "" : `${last ? "</div>" : ""}<p class="day">${d}</p><div class="list">`; last = d;
      return head + `<button class="row ${e.level ? "lvl" : ""}" data-open="${esc(e.p.id)}">${avatar(e.p.face)}<span class="grow"><b>${esc(e.p.name)}</b><span class="mute">${e.level ? `Новый уровень: ${e.level}` : e.p.parent && canSee(e.p.parent) ? `Теперь в сети. Пригласивший: ${esc(byId(e.p.parent).name)}` : "Начало сети"}</span></span></button>`;
    }).join("") + (last ? "</div>" : `<p class="empty">Событий пока нет</p>`));
  }
};
function results() {
  const q = query.trim().toLowerCase();
  return people.filter(p => who(p).toLowerCase().includes(q)).map(p => personRow(p, `№ ${esc(p.no)}<br>${p.parent ? "Пригласивший: № " + esc(byId(p.parent).no) : "Первый партнёр"}`)).join("")
    || `<p class="empty">${people.length ? "Никого не найдено" : "Пока никого нет. Создайте первого партнёра, от него начнётся сеть."}</p>`;
}
function go(t) {
  tab = t; const p = me && byId(me);
  document.body.classList.toggle("cab", Boolean(me));
  $("#strip").innerHTML = p ? `<span>Кабинет партнёра</span><button data-exit>Выйти к администратору</button>` : `<span>Администратор</span><span>Демо</span>`;
  $("#me").innerHTML = p ? avatar(p.face) : "";
  $("#tabs").innerHTML = [["home", me ? "Кабинет" : "Партнёры"], ["tree", me ? "Моя сеть" : "Дерево"], ["feed", "События"]].map(([k, v]) => `<button data-tab="${k}" ${k === t ? 'aria-current="page"' : ""}>${v}</button>`).join("");
  $("#page").hidden = t === "tree"; $("#tree").hidden = t !== "tree"; $("#scope").hidden = Boolean(me);
  stopPlay();
  if (t === "tree") showTree(); else { $("#page").innerHTML = t === "feed" ? pages.feed() : me ? pages.cabinet() : pages.admin(); $("#page").scrollTop = 0; }
}
function enter(id) { // id = null: администратор
  me = id; focus = ""; fresh = null; pos.clear(); if (sheet.open) sheet.close();
  history.replaceState(null, "", id ? "#" + byId(id).no : location.pathname + location.search); go("home");
}

// ---------- дерево ----------
let pos = new Map(), cam = { x: 0, y: 0, k: 1 }, raf = 0;
const GHOST = "+", RING = 2 * Math.PI * 30;
function layout(list) {
  const out = new Map(); let leaf = 0;
  const walk = (p, d) => {
    const ch = kids(p.id, list); ch.forEach(c => walk(c, d + 1));
    out.set(p.id, { x: ch.length ? (out.get(ch[0].id).x + out.get(ch.at(-1).id).x) / 2 : leaf++ * 106, y: d * 146, s: 1 });
  };
  roots(list).forEach(p => walk(p, 0)); return out;
}
const size = () => svg.getBoundingClientRect();
function fitCam(to) {
  const r = size(), pts = [...to.values()], xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs) - 58, x1 = Math.max(...xs) + 58, y0 = Math.min(...ys) - 42, y1 = Math.max(...ys) + 76, top = me ? 60 : 104, h = Math.max(80, r.height - top - 80);
  const k = Math.max(.08, Math.min(1.15, r.width / (x1 - x0), h / (y1 - y0)));
  return { k, x: r.width / 2 - k * (x0 + x1) / 2, y: top + (h - k * (y1 - y0)) / 2 - k * y0 };
}
function drawCam() { $("#cam").setAttribute("transform", `translate(${cam.x} ${cam.y}) scale(${cam.k})`); }
function nodeHtml(p, list) {
  if (p.id === GHOST) return `<g class="node ghost" data-id="+" tabindex="0" role="button" aria-label="Пригласить партнёра"><circle r="27"/><text class="plus" y="9">+</text><text y="50">Пригласить</text></g>`;
  const n = total(p.id, list), r = rank(n);
  return `<g class="node" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(who(p))}, сеть ${n}, уровень ${r.name}">${p.id === fresh ? '<circle class="pulse" r="30"/>' : ""}<circle class="track" r="30"/><g clip-path="url(#round)"><g transform="translate(-27 -27) scale(.844)">${face(p.face)}</g></g>${r.part ? `<circle class="arc" r="30" transform="rotate(-90)" stroke-dasharray="${RING * r.part} ${RING}"/>` : ""}<text y="50">${esc(cut(p.name))}</text><text class="no" y="66">${n ? r.name : "№ " + esc(p.no)}</text>${n ? `<circle class="badge" cx="24" cy="-22" r="12"/><text class="cnt" x="24" y="-18">${n}</text>` : ""}</g>`;
}
function showTree(list = shown(), ms = 500) {
  cancelAnimationFrame(raf); drawScope();
  if (!list.length) { pos.clear(); $("#edges").innerHTML = $("#nodes").innerHTML = ""; return; }
  const real = list; if (me && !playing) list = [...list, { id: GHOST, parent: me }]; // свободное место для нового партнёра
  const to = layout(list), from = new Map(), has = new Set(list.map(p => p.id)), linked = list.filter(p => has.has(p.parent));
  list.forEach(p => from.set(p.id, pos.get(p.id) || { ...(pos.get(p.parent) || to.get(p.parent) || to.get(p.id)), s: 0 }));
  const camTo = fitCam(to), camFrom = { ...cam };
  $("#edges").innerHTML = linked.map(p => `<path class="${p.id === GHOST ? "dash" : ""}"/>`).join("");
  $("#nodes").innerHTML = list.map(p => nodeHtml(p, real)).join("");
  const nodeEls = [...$("#nodes").children], edgeEls = [...$("#edges").children], t0 = performance.now(), mix = (a, b, t) => a + (b - a) * t;
  (function frame(now) {
    const raw = calm || !ms ? 1 : Math.min(1, Math.max(0, (now - t0) / ms)), t = 1 - (1 - raw) ** 3;
    pos = new Map(list.map(p => { const a = from.get(p.id), b = to.get(p.id); return [p.id, { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), s: mix(a.s, 1, t) }]; }));
    list.forEach((p, i) => { const q = pos.get(p.id); nodeEls[i].setAttribute("transform", `translate(${q.x} ${q.y}) scale(${q.s})`); });
    linked.forEach((p, i) => { const a = pos.get(p.parent), b = pos.get(p.id), m = (a.y + b.y) / 2 + 14; edgeEls[i].setAttribute("d", `M${a.x} ${a.y + 73}C${a.x} ${m + 30} ${b.x} ${m} ${b.x} ${b.y - 32}`); edgeEls[i].style.opacity = b.s; });
    cam = { x: mix(camFrom.x, camTo.x, t), y: mix(camFrom.y, camTo.y, t), k: mix(camFrom.k, camTo.k, t) }; drawCam();
    if (raw < 1) raf = requestAnimationFrame(frame);
  })(t0);
}
function drawScope() {
  if (me) return;
  const list = roots(); if (focus && !list.some(p => p.id === focus)) list.push(byId(focus));
  $("#scope").innerHTML = `<option value="">Вся структура</option>` + list.map(p => `<option value="${esc(p.id)}" ${p.id === focus ? "selected" : ""}>${p.parent ? "Ветка" : "Сеть"}: ${esc(who(p))}</option>`).join("");
}
$("#scope").addEventListener("change", e => { focus = e.target.value; fresh = null; stopPlay(); showTree(); });
function stopPlay() {
  clearTimeout(playing); playing = 0; $("[data-play]").textContent = "Показать рост";
  $("#caption").textContent = people.length ? "Золотое кольцо: путь до следующего уровня" : "Сеть пуста. Создайте первого партнёра";
}
function play() {
  if (playing) { stopPlay(); fresh = null; return showTree(); }
  const all = shown(); if (!all.length) return;
  let n = 1; pos.clear(); $("[data-play]").textContent = "Остановить"; playing = 1;
  (function step() {
    const p = all[n - 1], up = byId(p.parent); fresh = n > 1 ? p.id : null; showTree(all.slice(0, n), n === 1 ? 0 : 600);
    $("#caption").textContent = n === 1 || !up ? `${date(p.at)}. Начало сети: ${p.name}` : `${date(p.at)}. ${up.name} → ${p.name}`;
    playing = setTimeout(n++ < all.length ? step : () => { stopPlay(); showTree(); }, 1200);
  })();
}
function zoomAt(f, x, y) { cancelAnimationFrame(raf); const k = Math.max(.08, Math.min(3, cam.k * f)), r = k / cam.k; cam = { k, x: x - (x - cam.x) * r, y: y - (y - cam.y) * r }; drawCam(); }
const tapNode = id => { if (!playing) id === GHOST ? openAdd(me) : openPerson(id); };

const fingers = new Map(); let press = null;
const at = e => { const r = size(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
svg.addEventListener("pointerdown", e => {
  fingers.set(e.pointerId, at(e)); press = fingers.size === 1 ? { ...at(e), id: e.target.closest(".node")?.dataset.id } : null; svg.setPointerCapture(e.pointerId);
});
svg.addEventListener("pointermove", e => {
  const old = fingers.get(e.pointerId); if (!old) return; const now = at(e);
  if (press && Math.hypot(now.x - press.x, now.y - press.y) < 8) return;
  press = null; cancelAnimationFrame(raf);
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  if (other) zoomAt(Math.hypot(now.x - other.x, now.y - other.y) / (Math.hypot(old.x - other.x, old.y - other.y) || 1), (now.x + other.x) / 2, (now.y + other.y) / 2);
  else { cam.x += now.x - old.x; cam.y += now.y - old.y; drawCam(); }
  fingers.set(e.pointerId, now);
});
svg.addEventListener("pointerup", e => { fingers.delete(e.pointerId); const id = press?.id; press = null; if (id) tapNode(id); });
svg.addEventListener("pointercancel", e => { fingers.delete(e.pointerId); press = null; });
svg.addEventListener("wheel", e => { e.preventDefault(); const p = at(e); zoomAt(Math.exp(-e.deltaY / 400), p.x, p.y); }, { passive: false });
svg.addEventListener("keydown", e => { const n = e.target.closest(".node"); if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); tapNode(n.dataset.id); } });
addEventListener("resize", () => { if (tab === "tree" && !playing) showTree(shown(), 0); });

// ---------- окна ----------
const head = (t, s) => `<div class="head"><div><h1>${esc(t)}</h1><p class="mute">${esc(s)}</p></div><button class="close" data-close aria-label="Закрыть">×</button></div>`;
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
function openPerson(id) {
  const p = byId(id); if (!p || !canSee(id)) return;
  const direct = kids(id), up = p.parent && canSee(p.parent) ? byId(p.parent) : null;
  openSheet(`${head(p.name, `Партнёр № ${p.no}`)}
  <div class="card"><div class="who">${avatar(p.face)}<div><p>${up ? `Пригласивший: ${esc(up.name)}` : p.parent ? "Это вы" : "Первый партнёр своей сети"}</p><p class="mute">В сети с ${date(p.at)}<br>${plural(direct.length, "личное приглашение", "личных приглашения", "личных приглашений")}, вся сеть: ${total(id)}</p></div></div>${levelStrip(id)}</div>
  ${id === me ? "" : acts}
  <div style="margin-top:16px">${canAddTo(id) ? `<button class="btn wide" data-add="${esc(id)}">${me ? "Пригласить партнёра" : "Добавить приглашённого"}</button>` : ""}
  ${canEdit() ? `<button class="btn line wide" data-enter="${esc(id)}">Войти в кабинет</button>${direct.length ? `<button class="btn line wide" data-focus="${esc(id)}">Показать эту ветку</button>` : ""}` : ""}</div>
  ${direct.length ? `<h2>Приглашены лично</h2><div class="list">${direct.map(k => personRow(k)).join("")}</div>` : ""}
  ${canEdit() ? `<h2>Данные партнёра</h2><form data-form="edit" data-id="${esc(id)}">${facePick(p.face)}<label>Имя<input name="name" required maxlength="40" value="${esc(p.name)}" autocomplete="off"></label>
  <div class="pair"><button class="btn line">Сохранить</button>${direct.length ? "" : `<button type="button" class="btn line" data-remove="${esc(id)}">Удалить</button>`}</div></form>` : ""}`);
}
function facePick(code) { draftFace = code; return `<div class="pick"><span id="draft">${avatar(code)}</span><button type="button" class="btn line" data-face>Другое лицо</button></div>`; }
function openAdd(parent) {
  if (me) parent = me;
  const first = !people.length, fixed = Boolean(me);
  openSheet(`${head(first ? "Первый партнёр" : "Новый партнёр", first ? "С него начнётся сеть" : fixed ? "Появится в вашей сети сразу под вами" : "Укажите, по чьему приглашению он пришёл")}
  <form data-form="add">${facePick(randomFace())}<label>Имя<input name="name" required maxlength="40" autocomplete="off"></label>
  ${fixed ? "" : `<label>Номер партнёра<input name="no" required inputmode="numeric" pattern="[0-9]{1,12}" title="Только цифры" value="${nextNo()}" autocomplete="off"></label><p class="hint bad" data-hint="no"></p>`}
  ${first || fixed ? "" : `<fieldset><legend>Как пришёл</legend>
  <label class="choice"><input type="radio" name="kind" value="invited" checked>По приглашению партнёра</label>
  <label class="choice"><input type="radio" name="kind" value="first">Первый партнёр новой сети</label></fieldset>
  <div data-inviter><label>Номер пригласившего<input name="inviter" inputmode="numeric" value="${parent ? esc(byId(parent).no) : ""}" placeholder="Например: ${esc(people[0].no)}" autocomplete="off"></label><p class="hint" data-hint="inviter" role="status"></p></div>`}
  <div class="pair"><button class="btn">${first ? "Создать" : fixed ? "Пригласить" : "Добавить"}</button></div></form>`);
  hint(); sheet.querySelector("[name=name]").focus();
}
function hint() {
  const f = sheet.querySelector('[data-form="add"]'); if (!f?.elements.no) return;
  const taken = byNo(f.elements.no.value.trim()); f.querySelector('[data-hint="no"]').textContent = taken ? `Этот номер уже занят: ${taken.name}` : "";
  const box = f.querySelector("[data-inviter]"); if (!box) return;
  box.hidden = f.elements.kind.value === "first";
  const no = f.elements.inviter.value.trim(), p = byNo(no), h = box.querySelector(".hint");
  h.textContent = p ? `Пригласивший: ${p.name}` : no ? "Партнёра с таким номером нет" : "Введите номер того, кто пригласил";
  h.classList.toggle("bad", Boolean(no && !p));
}
function celebrate(p, title, text) {
  const bits = calm ? "" : Array.from({ length: 28 }, (_, i) => { const a = Math.random() * 6.300, d = 90 + Math.random() * 130; return `<i class="bit" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 720}deg;background:${["#d3a66a", "#181d3d", "#ecdfc6", "#a36b00"][i % 4]}"></i>`; }).join("");
  openSheet(`<div class="party">${bits}${avatar(p.face)}<h1>${esc(title)}</h1><p>${esc(text)}</p><button class="btn wide" data-close>Отлично</button></div>`);
}
function addPerson(name, no, parent) {
  const chain = parent ? [byId(parent), ...above(byId(parent))].filter(a => canSee(a.id)) : [];
  const was = chain.map(a => rank(total(a.id)).i), had = chain[0] ? goals(chain[0].id).map(g => g.got) : [];
  fresh = Date.now().toString(36); people.push({ id: fresh, no, name, parent, face: draftFace, at: Date.now() });
  if (focus && !inBranch(people.at(-1), focus)) focus = "";
  save(); sheet.close(); go("tree");
  const up = chain.find((a, i) => rank(total(a.id)).i > was[i]), prize = chain[0] && goals(chain[0].id).find((g, i) => g.got && !had[i]);
  const show = up ? () => celebrate(up, `Новый уровень: ${rank(total(up.id)).name}`, `${up.name}: в сети уже ${plural(total(up.id), "партнёр", "партнёра", "партнёров")}`)
    : prize ? () => celebrate(chain[0], `Награда: ${prize.name}`, chain[0].name) : () => toast(`${name} теперь в сети`);
  setTimeout(() => { if (tab === "tree" && !sheet.open && !playing) show(); }, calm ? 100 : 1100);
}

// ---------- события ----------
document.addEventListener("click", e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.tab) { fresh = null; go(d.tab); }
  else if ("add" in d) { if (playing) { stopPlay(); fresh = null; showTree(shown(), 0); } openAdd(d.add); }
  else if (d.stub) toast(`${STUB[d.stub]}. Пока это пример`);
  else if (d.enter) enter(d.enter);
  else if ("exit" in d) enter(null);
  else if (d.focus) { focus = d.focus; fresh = null; sheet.close(); go("tree"); }
  else if (d.open) openPerson(d.open);
  else if ("close" in d) sheet.close();
  else if ("face" in d) { draftFace = randomFace(); $("#draft").innerHTML = avatar(draftFace); }
  else if ("play" in d) play();
  else if ("fit" in d) { if (!playing) showTree(); }
  else if (d.zoom) { const r = size(); zoomAt(+d.zoom, r.width / 2, r.height / 2); }
  else if (d.remove && canEdit() && !kids(d.remove).length && confirm("Удалить партнёра из структуры?")) { people = people.filter(p => p.id !== d.remove); pos.delete(d.remove); if (focus === d.remove) focus = ""; save(); sheet.close(); go(tab); }
  else if (d.reset && canEdit() && confirm("Текущая структура на этом устройстве будет заменена. Продолжить?")) { people = d.reset === "demo" ? seed() : []; pos.clear(); fresh = null; focus = query = ""; save(); go("home"); }
});
document.addEventListener("input", e => {
  if (e.target.id === "search") { query = e.target.value; $("#results").innerHTML = results(); }
  else if (e.target.closest('[data-form="add"]')) hint();
});
sheet.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), name = v.name.trim(); if (!name) return;
  if (f.dataset.form === "edit") { if (!canEdit()) return; Object.assign(byId(f.dataset.id), { name, face: draftFace }); save(); sheet.close(); return go(tab); }
  if (me) return addPerson(name, nextNo(), me);
  const no = v.no.trim(), invited = people.length > 0 && v.kind !== "first", inviter = invited ? byNo(v.inviter.trim()) : null;
  if (byNo(no)) { hint(); return f.elements.no.focus(); }
  if (invited && !inviter) { hint(); return f.elements.inviter.focus(); }
  addPerson(name, no, inviter?.id ?? null);
});
const fromLink = () => enter(byNo(location.hash.slice(1))?.id ?? null);
addEventListener("hashchange", fromLink);
$("#brand").innerHTML = LOGO ? `<img src="${esc(LOGO)}" alt="${esc(COMPANY)}">` : esc(COMPANY);
fromLink();
