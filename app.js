const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = "partner-tree-v4", DAY = 864e5;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sheet = $("#sheet"), svg = $("#svg");

// ---------- данные ----------
const withContacts = p => p.org ? p : { ...p, demo: true, phone: `+380 00 000 ${p.no.slice(0, 2)} ${p.no.slice(2)}`, email: `partner${p.no}@example.com` };
const seed = () => [ORG, ...DEMO].map(({ days, ...p }) => withContacts({ ...p, at: Date.now() - days * DAY }));
function load() {
  let v; const read = k => JSON.parse(localStorage.getItem(k));
  try {
    v = read(KEY);
    if (!Array.isArray(v)) { // прошлая версия: без вершины и контактов
      const old = read("partner-tree-v3"), s = seed();
      if (Array.isArray(old)) v = [s[0], ...old.map(p => { const d = s.find(x => x.id === p.id && x.name === p.name); return { ...p, parent: p.parent ?? ORG.id, ...(d && { demo: true, phone: d.phone, email: d.email }) }; })];
    }
  } catch {}
  return Array.isArray(v) ? v : seed();
}
function save() { if (live.on) return; try { localStorage.setItem(KEY, JSON.stringify(people)); } catch { toast("Не удалось сохранить на этом устройстве"); } }
let people = load(), me = null, joinInfo = null, draftCode = "", busy = false, draftPhoto = "", tab = "home", fresh = null, playing = 0, focus = "", query = "", draftFace = "";

const byId = id => people.find(p => p.id === id), byNo = no => people.find(p => p.no === no);
const kids = (id, list = people) => list.filter(p => p.parent === id);
const team = (id, list = people) => kids(id, list).filter(p => !p.invited); // без тех, кто ещё не заполнил анкету
const total = (id, list = people) => team(id, list).reduce((n, k) => n + 1 + total(k.id, list), 0);
const depth = (id, list = people) => Math.max(0, ...team(id, list).map(k => 1 + depth(k.id, list)));
const roots = (list = people) => list.filter(p => !list.some(q => q.id === p.parent));
const line = p => p.parent ? 1 + line(byId(p.parent)) : 0;
const above = p => p.parent ? [byId(p.parent), ...above(byId(p.parent))] : [];
const inBranch = (p, id) => p.id === id || Boolean(p.parent && inBranch(byId(p.parent), id));
const branch = id => people.filter(p => inBranch(p, id));
const apex = () => people.find(p => p.org);
const nextNo = () => live.on ? live.next : String(Math.max(...people.map(p => +p.no)) + 1);
function inOrder(list) { // по дате, но пригласивший всегда раньше приглашённого
  const out = [], rest = list.filter(p => !p.invited).sort((a, b) => a.at - b.at), put = p => { if (out.includes(p)) return; const up = rest.find(q => q.id === p.parent); if (up) put(up); out.push(p); };
  rest.forEach(put); return out;
}
const who = p => `${p.name}, № ${p.no}`;
const cut = n => n.length > 12 ? n.slice(0, 11) + "…" : n;
const date = t => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
const plural = (n, a, b, c) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);

// ---------- права: партнёр видит свою ветку и добавляет только под собой ----------
const shown = () => me ? branch(me) : focus ? branch(focus) : people;
const canSee = id => !me || (byId(id) && inBranch(byId(id), me));
const canAddTo = id => !me || id === me;
const canEdit = id => !me || id === me;
const canContact = id => canSee(id) || byId(me).parent === id;
const canRevoke = p => p.invited && (!me || p.parent === me);

// ---------- игра ----------
function rank(n) {
  const i = LEVELS.findLastIndex(l => n >= l[0]), next = LEVELS[i + 1];
  return { i, name: LEVELS[i][1], next: next?.[1], left: next ? next[0] - n : 0, part: next ? (n - LEVELS[i][0]) / (next[0] - LEVELS[i][0]) : 1 };
}
function goals(id) {
  const d = team(id).length, t = total(id), h = depth(id), helped = team(id).filter(k => team(k.id).length).length;
  return [["Первое приглашение", "Пригласите первого партнёра", d, 1], ["Сильный старт", "Пригласите лично троих", d, 3], ["Хороший наставник", "Помогите своему партнёру пригласить человека", helped, 1], ["Три линии", "Сеть вырастает на три линии в глубину", h, 3], ["Десятка", "Соберите сеть из 10 партнёров", t, 10]]
    .map(([name, text, now, need]) => ({ name, text, now: Math.min(now, need), need, got: now >= need }));
}
function events() {
  const count = new Map(), out = [], see = new Set(shown().map(p => p.id));
  for (const p of inOrder(people)) {
    if (see.has(p.id)) out.push({ at: p.at, p });
    for (const a of above(p)) {
      const before = count.get(a.id) || 0; count.set(a.id, before + 1);
      if (!a.org && rank(before + 1).i > rank(before).i && see.has(a.id)) out.push({ at: p.at, p: a, level: rank(before + 1).name });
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
const STUB = { meet: "Здесь откроется выбор даты встречи", report: "Здесь сформируется отчёт" };
const acts = id => `<div class="acts">${[["call", "Позвонить"], ["chat", "Написать"], ["meet", "Встреча"], ["report", "Получить отчёт"]].map(([k, t]) => `<button ${STUB[k] ? `data-stub="${k}"` : `data-${k}="${esc(id)}"`}>${icon(k)}${t}</button>`).join("")}</div>`;
function levelStrip(id) {
  const r = rank(total(id));
  return `<div class="strip-gold"><div class="top"><strong>${r.name}</strong><span>${r.next ? `До уровня «${r.next}»: ещё ${r.left}` : "Высший уровень"}</span></div><div class="meter"><i style="width:${Math.round(r.part * 100)}%"></i></div></div>`;
}
const personRow = (p, sub) => `<button class="row" data-open="${esc(p.id)}">${avatar(p)}<span class="grow"><b>${esc(p.name)}</b><span class="mute">${sub ?? `№ ${esc(p.no)}${p.invited ? "" : ". " + rank(total(p.id)).name}`}</span></span><span class="mute">${p.invited ? "ждём анкету" : "сеть: " + total(p.id)}</span></button>`;
const month = list => list.filter(p => !p.org && !p.invited && Date.now() - p.at < 30 * DAY).length;
let toastTimer; const toastEl = $("#toast"); // держим ссылку: окно при обновлении стирает содержимое
function toast(t) {
  const el = toastEl; (sheet.open ? sheet : document.body).append(el); el.textContent = t; el.classList.add("on");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 2400);
}

// ---------- экраны ----------
const pages = {
  admin() {
    const org = apex(), wait = people.filter(p => p.invited).length;
    return `<div class="card"><div class="who">${avatar(org)}<div><h1>${esc(org.name)}</h1><p class="mute">Суперадминистратор<br>Видите и меняете всю сеть</p></div></div><div class="strip-gold"><div class="top"><strong>Вся структура</strong><span>Ждём анкет: ${wait}</span></div></div></div>
    <div class="stats"><div><b>${total(org.id)}</b><span class="mute">партнёров</span></div><div><b>+${month(people)}</b><span class="mute">за 30 дней</span></div><div><b>${depth(org.id)}</b><span class="mute">линий в глубину</span></div></div>
    <button class="btn wide" data-add>Пригласить партнёра</button><button class="btn line wide" data-stub="report">Получить отчёт</button>
    <h2>Все партнёры</h2><input id="search" type="search" placeholder="Имя, номер, телефон или почта" aria-label="Поиск партнёра" value="${esc(query)}" style="margin-bottom:10px"><div class="list" id="results">${results()}</div>
    ${live.on ? "" : `<div class="pair"><button class="btn line" data-reset="demo">Вернуть пример</button><button class="btn line" data-reset="empty">Начать с нуля</button></div>`}`;
  },
  cabinet() {
    const p = byId(me), mine = branch(me).filter(x => x.id !== me && !x.invited), up = byId(p.parent), g = goals(me), todo = g.find(x => !x.got);
    return `<div class="card"><div class="who">${avatar(p)}<div><h1>${esc(p.name)}</h1><p class="mute">Партнёр № ${esc(p.no)}<br>В сети с ${date(p.at)}</p></div></div>${levelStrip(me)}</div>
    <div class="stats"><div><b>${team(me).length}</b><span class="mute">приглашены лично</span></div><div><b>${mine.length}</b><span class="mute">вся моя сеть</span></div><div><b>+${month(mine)}</b><span class="mute">за 30 дней</span></div></div>
    <button class="btn wide" data-add="${esc(me)}">Пригласить партнёра</button><button class="btn line wide" data-stub="report">Получить отчёт</button><button class="btn line wide" data-profile="${esc(me)}">Мои данные</button>${live.on ? `<button class="btn line wide" data-code="${esc(me)}">Войти на другом устройстве</button>` : ""}
    <h2>Награды: ${g.filter(x => x.got).length} из ${g.length}</h2>${todo ? `<p class="mute" style="margin-bottom:12px">Следующая награда: «${todo.name}»</p>` : ""}
    <div class="goals">${g.map(x => `<div class="goal ${x.got ? "got" : ""}"><span class="medal">${icon(x.got ? "star" : "lock")}</span><span class="grow"><b>${x.name}</b><span class="mute">${x.text}</span></span><span class="num">${x.got ? "Есть" : `${x.now} из ${x.need}`}</span></div>`).join("")}</div>
    <h2>Мои партнёры</h2><div class="list">${kids(me).map(k => personRow(k)).join("") || `<p class="empty">Пока никого нет. Пригласите первого, и ваша сеть начнёт расти.</p>`}</div>
    ${up ? `<h2>Мой наставник</h2><div class="card"><div class="row">${avatar(up)}<span class="grow"><b>${esc(up.name)}</b><span class="mute">№ ${esc(up.no)}</span></span></div></div><div class="pair"><button class="btn line" data-call="${esc(up.id)}">Позвонить</button><button class="btn line" data-chat="${esc(up.id)}">Написать</button></div>` : ""}`;
  },
  feed() {
    let last = "";
    return `<h1>События</h1><p class="mute">Кто присоединился и кто вырос</p>` + (events().map(e => {
      const d = date(e.at), head = d === last ? "" : `${last ? "</div>" : ""}<p class="day">${d}</p><div class="list">`; last = d;
      return head + `<button class="row ${e.level ? "lvl" : ""}" data-open="${esc(e.p.id)}">${avatar(e.p)}<span class="grow"><b>${esc(e.p.name)}</b><span class="mute">${e.level ? `Новый уровень: ${e.level}` : e.p.parent && canSee(e.p.parent) ? `Теперь в сети. Пригласивший: ${esc(byId(e.p.parent).name)}` : "Начало сети"}</span></span></button>`;
    }).join("") + (last ? "</div>" : `<p class="empty">Событий пока нет</p>`));
  },
  join() {
    if (!joinInfo) return `<h1>Приглашение не найдено</h1><p style="margin:10px 0 20px">Возможно, его уже использовали или отозвали. Попросите того, кто вас пригласил, отправить новую ссылку.</p>`;
    const { up, no } = joinInfo;
    return `<div class="card"><div class="who">${avatar(up)}<div><p class="mute">Вас приглашает</p><h1>${esc(up.name)}</h1></div></div><div class="strip-gold"><div class="top"><strong>Ваш номер партнёра</strong><strong>${esc(no)}</strong></div></div></div>
    <h2>Короткая анкета</h2><form data-form="join">${photoPick({ face: randomFace() })}
    <label>Имя<input name="first" required maxlength="30" autocomplete="given-name"></label><label>Фамилия<input name="last" required maxlength="30" autocomplete="family-name"></label>${contactFields({})}
    <label class="choice consent"><input type="checkbox" name="ok" required><span>Согласен с тем, что мои имя, фото, телефон и почту увидят администратор, партнёры выше меня в сети и те, кого я приглашу сам</span></label>
    <div class="pair"><button class="btn">Присоединиться</button></div></form>`;
  },
  welcome: () => `<h1>Партнёрская сеть Zepter Украина</h1><p style="margin:10px 0 20px">Чтобы вступить, откройте личную ссылку от того, кто вас пригласил.</p>
    <button class="btn wide" data-demo>Посмотреть пример</button>
    <h2>Уже в сети</h2><form data-form="code"><label>Код для входа<input name="code" required maxlength="14" autocomplete="one-time-code" autocapitalize="characters" value="${esc(draftCode)}"></label><p class="hint mute">Код есть в вашем кабинете на первом устройстве. Если его нет, попросите администратора.</p><div class="pair"><button class="btn line">Войти по коду</button></div></form>
    <h2>Администратор</h2><form data-form="admin"><label>Почта<input name="email" type="email" required autocomplete="username"></label><label>Пароль<input name="password" type="password" required autocomplete="current-password"></label><div class="pair"><button class="btn line">Войти</button></div></form>`
};
function results() {
  const q = query.trim().toLowerCase();
  return people.filter(p => !p.org && `${who(p)} ${p.phone ?? ""} ${p.email ?? ""}`.toLowerCase().includes(q)).map(p => personRow(p, `№ ${esc(p.no)}<br>Пригласивший: № ${esc(byId(p.parent).no)}`)).join("")
    || `<p class="empty">${people.length > 1 ? "Никого не найдено" : "Пока никого нет. Пригласите первого партнёра, от него начнётся сеть."}</p>`;
}
function go(t) {
  tab = t; const p = me && byId(me), join = t === "join" || t === "welcome";
  document.body.classList.toggle("cab", Boolean(me));
  $("#tabs").hidden = join;
  $("#strip").innerHTML = join ? `<span>${t === "join" ? "Приглашение в сеть" : "Добро пожаловать"}</span>`
    : p ? `<span>Кабинет партнёра</span>${live.on && !live.admin ? "" : "<button data-exit>Выйти к администратору</button>"}`
    : live.on ? `<span>Суперадминистратор</span><button data-logout>Выйти</button>` : `<span>Пример: администратор</span><button data-leave>Закрыть пример</button>`;
  $("#me").innerHTML = p && !join ? avatar(p) : "";
  $("#tabs").innerHTML = [["home", "Кабинет"], ["tree", me ? "Моя сеть" : "Вся сеть"], ["feed", "События"]].map(([k, v]) => `<button data-tab="${k}" ${k === t ? 'aria-current="page"' : ""}>${v}</button>`).join("");
  $("#page").hidden = t === "tree"; $("#tree").hidden = t !== "tree"; $("#scope").hidden = Boolean(me);
  stopPlay();
  if (t === "tree") showTree(); else { $("#page").innerHTML = join ? pages[t]() : t === "feed" ? pages.feed() : me ? pages.cabinet() : pages.admin(); $("#page").scrollTop = 0; }
}
function enter(id) { // id = null: администратор
  if (live.on && !live.admin) id = live.me;
  me = id; focus = ""; fresh = null; pos.clear(); if (sheet.open) sheet.close();
  history.replaceState(null, "", location.pathname + (live.on ? "" : "#" + (id ? byId(id).no : "demo"))); go("home"); greet();
}
function greet() { // новый уровень празднуем, когда партнёр заходит в кабинет
  const p = me && byId(me); if (!p) return;
  const now = rank(total(me)), was = p.seen ?? now.i; p.seen = now.i; save();
  if (live.on) { if (live.admin) return; if (now.i > was) mine("app_seen", { p_seen: now.i }).catch(() => {}); }
  if (now.i > was) setTimeout(() => { if (me === p.id && !sheet.open) celebrate(p, `Новый уровень: ${now.name}`, `В вашей сети уже ${plural(total(me), "партнёр", "партнёра", "партнёров")}`); }, 400);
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
  if (p.invited) return `<g class="node wait" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(who(p))}, ждём анкету"><circle class="track" r="30"/><g clip-path="url(#round)"><g transform="translate(-27 -27) scale(.844)">${portrait(p)}</g></g><text y="50">${esc(cut(p.name))}</text><text class="no" y="66">Ждём анкету</text></g>`;
  const n = total(p.id, list), r = p.org ? { part: 0, name: "Вся сеть" } : rank(n);
  return `<g class="node" data-id="${esc(p.id)}" tabindex="0" role="button" aria-label="${esc(who(p))}, сеть ${n}, уровень ${r.name}">${p.id === fresh ? '<circle class="pulse" r="30"/>' : ""}<circle class="track" r="30"/><g clip-path="url(#round)"><g transform="translate(-27 -27) scale(.844)">${portrait(p)}</g></g>${r.part ? `<circle class="arc" r="30" transform="rotate(-90)" stroke-dasharray="${RING * r.part} ${RING}"/>` : ""}<text y="50">${esc(p.org ? p.name : cut(p.name))}</text><text class="no" y="66">${n ? r.name : "№ " + esc(p.no)}</text>${n ? `<circle class="badge" cx="24" cy="-22" r="12"/><text class="cnt" x="24" y="-18">${n}</text>` : ""}</g>`;
}
function showTree(list = shown(), ms = 500) {
  cancelAnimationFrame(raf); drawScope();
  if (!list.length) { pos.clear(); $("#edges").innerHTML = $("#nodes").innerHTML = ""; return; }
  const real = list; if (!focus && !playing) list = [...list, { id: GHOST, parent: me ?? apex().id }]; // свободное место для нового партнёра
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
  const list = kids(apex().id).filter(p => !p.invited); if (focus && !list.some(p => p.id === focus)) list.push(byId(focus));
  $("#scope").innerHTML = `<option value="">Вся структура</option>` + list.map(p => `<option value="${esc(p.id)}" ${p.id === focus ? "selected" : ""}>Ветка: ${esc(who(p))}</option>`).join("");
}
$("#scope").addEventListener("change", e => { focus = e.target.value; fresh = null; stopPlay(); showTree(); });
function stopPlay() {
  clearTimeout(playing); playing = 0; $("[data-play]").textContent = "Показать рост";
  $("#caption").textContent = people.length > 1 ? "Золотое кольцо: путь до следующего уровня" : "Пригласите первого партнёра: нажмите на плюс";
}
function play() {
  if (playing) { stopPlay(); fresh = null; return showTree(); }
  const all = inOrder(shown()); if (!all.length) return;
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
const contacts = p => p.phone || p.email ? `<div class="list" style="margin-top:14px">${p.phone ? `<div class="row"><span class="grow"><span class="mute">Телефон</span><b>${esc(p.phone)}</b></span></div>` : ""}${p.email ? `<div class="row"><span class="grow"><span class="mute">Почта</span><b>${esc(p.email)}</b></span></div>` : ""}</div>` : "";
function openPerson(id) {
  const p = byId(id); if (!p || !canSee(id)) return;
  if (p.invited) return openInvite(id);
  if (p.org) return openSheet(`${head(p.name, "Суперадминистратор, вершина сети")}<div class="stats"><div><b>${team(id).length}</b><span class="mute">первая линия</span></div><div><b>${total(id)}</b><span class="mute">вся сеть</span></div></div><button class="btn wide" data-add>Пригласить партнёра</button>`);
  const direct = kids(id), up = id !== me && byId(p.parent);
  openSheet(`${head(p.name, `Партнёр № ${p.no}`)}
  <div class="card"><div class="who">${avatar(p)}<div><p>${up ? `Пригласивший: ${esc(up.name)}` : "Это вы"}</p><p class="mute">В сети с ${date(p.at)}<br>${plural(team(id).length, "личное приглашение", "личных приглашения", "личных приглашений")}, вся сеть: ${total(id)}</p></div></div>${levelStrip(id)}</div>
  ${id === me ? "" : acts(id)}${contacts(p)}
  <div style="margin-top:16px">${canAddTo(id) ? `<button class="btn wide" data-add="${esc(id)}">${me ? "Пригласить партнёра" : "Пригласить сюда партнёра"}</button>` : ""}
  ${me ? "" : `<button class="btn line wide" data-enter="${esc(id)}">Войти в кабинет</button>${direct.length ? `<button class="btn line wide" data-focus="${esc(id)}">Показать эту ветку</button>` : ""}<button class="btn line wide" data-profile="${esc(id)}">Изменить данные</button>${live.on && !p.demo ? `<button class="btn line wide" data-code="${esc(id)}">Код для входа</button>` : ""}`}</div>
  ${direct.length ? `<h2>Приглашены лично</h2><div class="list">${direct.map(k => personRow(k)).join("")}</div>` : ""}`);
}
function photoPick(p) {
  draftFace = p.face ?? randomFace(); draftPhoto = p.photo ?? "";
  return `<div class="pick"><span id="draft">${avatar({ face: draftFace, photo: draftPhoto })}</span><div><label class="btn line file">Добавить фото<input type="file" accept="image/*" data-photo></label><button type="button" class="link" data-face>Нарисованный портрет</button></div></div>`;
}
const contactFields = p => `<label>Телефон<input name="phone" type="tel" required maxlength="20" autocomplete="tel" placeholder="+380" value="${esc(p.phone ?? "")}"></label><label>Почта<input name="email" type="email" required maxlength="80" autocomplete="email" value="${esc(p.email ?? "")}"></label>`;
const cleanPhone = v => { let d = v.replace(/\D/g, ""); if (/^0\d{9}$/.test(d)) d = "38" + d; return d.length >= 10 && d.length <= 15 ? "+" + d : ""; };
function openProfile(id) {
  const p = byId(id); if (!p || p.org || p.invited || !canEdit(id)) return;
  openSheet(`${head(id === me ? "Мои данные" : p.name, `Партнёр № ${p.no}`)}<form data-form="edit" data-id="${esc(id)}">${photoPick(p)}
  <label>Имя и фамилия<input name="name" required maxlength="61" value="${esc(p.name)}" autocomplete="off"></label>${contactFields(p)}
  ${me ? "" : `<label>Номер пригласившего<input name="inviter" required inputmode="numeric" value="${esc(byId(p.parent).no)}" autocomplete="off"></label><p class="hint" data-hint="inviter" role="status"></p>`}
  <div class="pair"><button class="btn">Сохранить</button>${me ? "" : `<button type="button" class="btn line" data-remove="${esc(id)}">Удалить</button>`}</div></form>`);
  hint();
}
function openAdd(parent) {
  const up = byId(me ?? (parent || apex().id));
  openSheet(`${head("Приглашение", me ? "Новый партнёр встанет сразу под вами" : "Партнёр встанет сразу под тем, чей номер вы укажете")}
  <form data-form="add"><label>Кого приглашаете<input name="name" required maxlength="40" placeholder="Например: Ирина, коллега" autocomplete="off"></label>
  ${me ? `<p style="margin-top:14px">Номер нового партнёра: <b>${nextNo()}</b></p>` : `<label>Номер нового партнёра<input name="no" required inputmode="numeric" pattern="[0-9]{1,12}" title="Только цифры" value="${nextNo()}" autocomplete="off"></label><p class="hint bad" data-hint="no"></p>
  <label>Номер пригласившего<input name="inviter" required inputmode="numeric" value="${esc(up.no)}" autocomplete="off"></label><p class="hint" data-hint="inviter" role="status"></p>`}
  <div class="pair"><button class="btn">Создать ссылку</button></div></form>`);
  hint(); sheet.querySelector("[name=name]").focus();
}
function hint() {
  const f = sheet.querySelector("form"), el = f?.elements; if (!el?.inviter) return;
  if (el.no) { const taken = byNo(el.no.value.trim()); f.querySelector('[data-hint="no"]').textContent = taken ? `Этот номер уже занят: ${taken.name}` : ""; }
  const p = byNo(el.inviter.value.trim()), h = f.querySelector('[data-hint="inviter"]'), bad = inviterError(p, f.dataset.id);
  h.textContent = bad || `Пригласивший: ${p.name}`; h.classList.toggle("bad", Boolean(bad));
}
const inviterError = (p, id) => !p ? "Партнёра с таким номером нет" : p.invited ? "Этот человек ещё не заполнил анкету" : id && inBranch(p, id) ? "Нельзя поставить партнёра под самого себя или под его сеть" : "";
const inviteLink = p => `${location.origin}${location.pathname}${live.on ? "#i=" : "?invite="}${p.invited}`;
function openInvite(id) {
  const p = byId(id); if (!p?.invited || !canSee(id)) return;
  const up = byId(p.parent), link = inviteLink(p), text = `${up.name} приглашает вас в партнёрскую сеть Zepter. Ваш номер партнёра: ${p.no}. Заполните короткую анкету:`, t = encodeURIComponent(text), l = encodeURIComponent(link), all = encodeURIComponent(text + " " + link);
  const mine = canRevoke(p);
  openSheet(`${head(p.name, `№ ${p.no}. Ждём анкету. Пригласивший: ${up.name}`)}
  ${mine ? `<p>Отправьте ссылку любым способом. По ней откроется анкета с уже указанным номером.</p>
  <div class="ways"><a class="btn line" target="_blank" rel="noopener" href="https://wa.me/?text=${all}">WhatsApp</a><a class="btn line" target="_blank" rel="noopener" href="https://t.me/share/url?url=${l}&text=${t}">Telegram</a><a class="btn line" href="sms:?&body=${all}">SMS</a><a class="btn line" href="mailto:?subject=${encodeURIComponent("Приглашение в сеть Zepter")}&body=${all}">Почта</a></div>
  <button class="btn wide" data-copy="${esc(link)}">Скопировать ссылку</button>${live.on ? "" : `<button class="btn line wide" data-guest="${esc(id)}">Заполнить анкету здесь</button>`}
  <p class="note">${live.on ? "Ссылка одноразовая: после заполнения анкеты она перестанет работать." : "Это пример: ссылка работает только на этом устройстве."}</p>
  <button class="link" data-revoke="${esc(id)}">Отозвать приглашение</button>` : `<p>Ссылкой управляет тот, кто пригласил.</p>`}`);
}
async function openCode(id) {
  const c = await mine("app_code", { p_id: id }), own = !live.admin;
  openSheet(`${head("Код для входа", byId(id).name)}<p class="code">${esc(c.slice(0, 5))}-${esc(c.slice(5))}</p><p>${own ? "Откройте приложение на другом устройстве или с иконки на главном экране и введите код. Он действует 15 минут и один раз." : "Передайте код партнёру, если он сменил телефон. Код действует сутки и один раз."}</p><div style="margin-top:16px"><button class="btn wide" data-copy="${esc(`${location.origin}${location.pathname}#a=${c}`)}">Скопировать ссылку с кодом</button></div>`);
}
function contact(kind, id) {
  const p = byId(id); if (!p || !canContact(id)) return;
  if (p.demo) return toast("Это вымышленный партнёр, связаться с ним нельзя");
  const d = (p.phone ?? "").replace(/\D/g, ""); if (!d) return toast("Контакты пока не указаны");
  if (kind === "call") { location.href = "tel:+" + d; return; }
  openSheet(`${head("Написать", p.name)}<div class="ways"><a class="btn line" target="_blank" rel="noopener" href="https://wa.me/${d}">WhatsApp</a><a class="btn line" target="_blank" rel="noopener" href="https://t.me/+${d}">Telegram</a><a class="btn line" href="sms:+${d}">SMS</a><a class="btn line" href="mailto:${encodeURIComponent(p.email ?? "")}">Почта</a></div><p class="note">Telegram откроет чат, если человек разрешил находить себя по номеру.</p>`);
}
async function readPhoto(file) { // квадрат 320 пикселей, чтобы фото занимало мало места
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const c = document.createElement("canvas"), n = Math.min(img.naturalWidth, img.naturalHeight); c.width = c.height = 320;
    c.getContext("2d").drawImage(img, (img.naturalWidth - n) / 2, (img.naturalHeight - n) / 2, n, n, 0, 0, 320, 320);
    return c.toDataURL("image/jpeg", .82);
  } finally { URL.revokeObjectURL(url); }
}
function celebrate(p, title, text) {
  const bits = calm ? "" : Array.from({ length: 28 }, (_, i) => { const a = Math.random() * 6.300, d = 90 + Math.random() * 130; return `<i class="bit" style="--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d}px;--r:${Math.random() * 720}deg;background:${["#d3a66a", "#181d3d", "#ecdfc6", "#a36b00"][i % 4]}"></i>`; }).join("");
  openSheet(`<div class="party">${bits}${avatar(p)}<h1>${esc(title)}</h1><p>${esc(text)}</p><button class="btn wide" data-close>Отлично</button></div>`);
}
async function refresh() { // true, если в сети что-то изменилось
  const s = await mine("app_state", { p_since: live.version }); if (!s.people) return false;
  people = s.people; Object.assign(live, { on: true, admin: s.admin, me: s.me, version: s.version, next: s.next });
  if (!s.admin) me = s.me; else if (me && !byId(me)) me = null;
  if (focus && !byId(focus)) focus = "";
  return true;
}
async function invite(name, no, parent) {
  let id; fresh = null;
  if (live.on) { id = await mine("app_invite", { p_name: name, p_no: me ? null : no, p_parent: parent }); await refresh(); }
  else {
    id = Date.now().toString(36); const code = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
    people.push({ id, no, name, parent, invited: code, at: Date.now() }); save();
  }
  if (focus && !inBranch(byId(id), focus)) focus = "";
  sheet.close(); go("tree"); openInvite(id);
}
async function joined(v) {
  const phone = cleanPhone(v.phone), name = `${v.first.trim()} ${v.last.trim()}`, email = v.email.trim(); if (!phone) return toast("Проверьте номер телефона");
  let id;
  if (joinInfo.code) {
    const token = await rpc("app_join", { p_code: joinInfo.code, p_name: name, p_phone: phone, p_email: email, p_photo: draftPhoto, p_face: draftFace });
    if (!adminSession()) localStorage.setItem(TOKEN_KEY, token);
    live.version = 0; await refresh(); id = live.me;
    if (live.admin) { enter(null); return toast("Анкета заполнена. Вы остаётесь администратором"); }
  } else {
    const p = byId(joinInfo.id); if (!p?.invited) { joinInfo = null; return go("join"); } id = p.id;
    delete p.invited; Object.assign(p, { name, phone, email, face: draftFace, photo: draftPhoto, at: Date.now(), seen: 0 }); save();
  }
  enter(id); celebrate(byId(id), "Добро пожаловать!", `Ваш номер ${byId(id).no}. Теперь у вас есть свой кабинет`);
}
async function removePerson(p) {
  if (live.on) { await mine("app_remove", { p_id: p.id }); await refresh(); }
  else { kids(p.id).forEach(k => k.parent = p.parent); people = people.filter(x => x !== p); save(); }
  pos.delete(p.id); if (focus === p.id) focus = ""; sheet.close(); go(tab);
}
const run = async job => { if (busy) return; busy = true; try { await job(); } catch (e) { toast(e.code ? e.message : "Не получилось. Попробуйте ещё раз"); if (!e.code) console.error(e); } finally { busy = false; } };
function startDemo() { live.on = false; people = load(); people.forEach(p => p.seen ??= rank(total(p.id)).i); }

// ---------- события ----------
document.addEventListener("click", e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.tab) { fresh = null; go(d.tab); }
  else if ("add" in d) { if (playing) { stopPlay(); fresh = null; showTree(shown(), 0); } openAdd(d.add); }
  else if (d.call) contact("call", d.call);
  else if (d.chat) contact("chat", d.chat);
  else if (d.profile) openProfile(d.profile);
  else if (d.guest) { const p = byId(d.guest); joinInfo = { id: p.id, no: p.no, up: byId(p.parent) }; sheet.close(); go("join"); }
  else if (d.code) run(() => openCode(d.code));
  else if ("demo" in d) { startDemo(); enter(null); }
  else if ("leave" in d) { history.replaceState(null, "", location.pathname); start(); }
  else if ("logout" in d) run(async () => { await adminLogout(); location.replace(location.pathname); })
  else if (d.copy) navigator.clipboard.writeText(d.copy).then(() => toast("Ссылка скопирована"), () => toast("Не удалось скопировать"));
  else if (d.revoke) { const p = byId(d.revoke); if (p && canRevoke(p) && confirm("Отозвать приглашение? Ссылка перестанет работать.")) run(() => removePerson(p)); }
  else if (d.stub) toast(`${STUB[d.stub]}. Пока это пример`);
  else if (d.enter) enter(d.enter);
  else if ("exit" in d) enter(null);
  else if (d.focus) { focus = d.focus; fresh = null; sheet.close(); go("tree"); }
  else if (d.open) openPerson(d.open);
  else if ("close" in d) sheet.close();
  else if ("face" in d) { draftFace = randomFace(); draftPhoto = ""; $("#draft").innerHTML = avatar({ face: draftFace }); }
  else if ("play" in d) play();
  else if ("fit" in d) { if (!playing) showTree(); }
  else if (d.zoom) { const r = size(); zoomAt(+d.zoom, r.width / 2, r.height / 2); }
  else if (d.remove && !me) {
    const p = byId(d.remove), n = kids(p.id).length; if (p.org || !confirm(`Удалить ${p.name}?` + (n ? " Его личные партнёры перейдут к тому, кто его пригласил." : ""))) return;
    run(() => removePerson(p));
  }
  else if (d.reset && !me && !live.on && confirm("Текущая структура на этом устройстве будет заменена. Продолжить?")) { people = d.reset === "demo" ? seed() : seed().slice(0, 1); pos.clear(); fresh = null; focus = query = ""; save(); go("home"); }
});
document.addEventListener("input", e => {
  if (e.target.id === "search") { query = e.target.value; $("#results").innerHTML = results(); }
  else if (e.target.closest("#sheet form")) hint();
});
document.addEventListener("change", async e => {
  const file = "photo" in e.target.dataset && e.target.files[0]; if (!file) return;
  try { draftPhoto = await readPhoto(file); $("#draft").innerHTML = avatar({ photo: draftPhoto }); } catch { toast("Это фото не открылось. Выберите другое"); }
});
document.addEventListener("submit", e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  if (kind === "join") return v.first.trim() && v.last.trim() ? run(() => joined(v)) : undefined;
  if (kind === "code") return run(async () => { const t = await rpc("app_enter", { p_code: v.code }); localStorage.setItem(TOKEN_KEY, t); localStorage.removeItem(ADMIN_KEY); draftCode = ""; history.replaceState(null, "", location.pathname); await start(); });
  if (kind === "admin") return run(async () => { await adminLogin(v.email.trim(), v.password); await start(); });
  const name = v.name.trim(); if (!name) return;
  const inviter = me ? byId(me) : byNo(v.inviter.trim());
  if (kind === "edit") {
    const p = byId(f.dataset.id), phone = p.demo && v.phone === p.phone ? p.phone : cleanPhone(v.phone); if (!canEdit(p.id)) return;
    if (!phone) return toast("Проверьте номер телефона");
    if (!me) { if (inviterError(inviter, p.id)) { hint(); return f.elements.inviter.focus(); } }
    if (live.on) return run(async () => { await mine("app_update", { p_id: p.id, p_name: name, p_phone: phone, p_email: v.email.trim(), p_photo: draftPhoto, p_face: draftFace, p_parent: me ? null : inviter.id }); await refresh(); sheet.close(); go(tab); });
    if (!me) p.parent = inviter.id;
    if (phone !== p.phone) delete p.demo;
    Object.assign(p, { name, phone, email: v.email.trim(), face: draftFace, photo: draftPhoto }); save(); sheet.close(); return go(tab);
  }
  const no = me ? nextNo() : v.no.trim();
  if (byNo(no)) { hint(); return f.elements.no.focus(); }
  if (!me && inviterError(inviter)) { hint(); return f.elements.inviter.focus(); }
  run(() => invite(name, no, inviter.id));
});
async function start() {
  const hash = location.hash.slice(1), code = new URLSearchParams(location.search).get("invite");
  me = null; focus = ""; fresh = null; pos.clear(); live.on = false; live.version = 0; if (sheet.open) sheet.close();
  if (hash.startsWith("i=")) {
    try { const info = await rpc("app_invitation", { p_code: hash.slice(2) }); joinInfo = info && { ...info, code: hash.slice(2) }; } catch (e) { joinInfo = null; toast(e.message); }
    return go("join");
  }
  if (hash.startsWith("a=")) { draftCode = hash.slice(2, 16); return go("welcome"); }
  if (code || hash === "demo" || /^\d+$/.test(hash)) {
    startDemo(); const p = people.find(x => code ? x.invited === code : x.no === hash);
    if (code) { joinInfo = p ? { id: p.id, no: p.no, up: byId(p.parent) } : null; return go("join"); }
    return enter(p && !p.org && !p.invited ? p.id : null);
  }
  if (hasSession()) {
    try { await refresh(); return enter(null); }
    catch (e) { if (e.code === "no_access") localStorage.removeItem(adminSession() ? ADMIN_KEY : TOKEN_KEY); toast(e.message); }
  }
  go("welcome");
}
async function poll() { // дерево обновляется само, пока приложение открыто и человек ничего не вводит
  if (!live.on || document.hidden || busy || playing || sheet.open || document.activeElement?.matches("input,select") || tab === "join") return;
  try { if (await refresh() && !sheet.open && !playing) { const y = $("#page").scrollTop; go(tab); $("#page").scrollTop = y; greet(); } }
  catch (e) { if (e.code === "no_access") start(); }
}
setInterval(poll, 12000); document.addEventListener("visibilitychange", poll);
addEventListener("hashchange", start);
$("#brand").innerHTML = LOGO ? `<img src="${esc(LOGO)}" alt="${esc(COMPANY)}">` : esc(COMPANY);
start();
