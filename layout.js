/* «Словарь ЛА»: как папки лежат у студентов — порядок, названия, закреплённое и скрытое. Настраивает преподаватель: для всех или для выбранных групп.
   Лежит в той же таблице, что правки (sl_put): номер ly-all — для всех, ly-<группа> — для группы. Вид: {L:{ключ списка:{o:[порядок], p:[закреплено], h:[скрыто], n:{id:[рус, кит]}}}}.
   Ключи списков те же, что у DORD: "root" — разделы, "t:<раздел>" — темы, "c:<тема>" — папки, "k:<папка>" — статьи (у них только закрепление).
   Список, настроенный для группы, у неё целиком заменяет общий. Личный порядок студента остаётся за ним, но закреплённое, скрытое и названия — от преподавателя. */
(function(){
const X = SLG.x, KD = key => key==="root" ? "t:" : key[0]==="t" ? "c:" : key[0]==="c" ? "k:" : "i:", clone = o => JSON.parse(JSON.stringify(o)), nm = s => String(s||"").replace(/`/g, "");
const rec = id => (SLED.aux("ly-" + id) || {}).L || {};
const myG = () => X.code() ? [] : X.mine().filter(g => g.year===X.yr()).map(g => g.id).filter(Boolean);   // преподаватель видит общий вид
const eff = (key, gs) => { for(const g of gs || myG()){ const r = rec(g)[key]; if(r) return r; } return rec("all")[key] || null; };
let S = null, SRC = "";   // сводка для DORD: закреплённое и скрытое одним набором
function sum(){ const t = JSON.stringify([rec("all"), myG().map(rec)]); if(t===SRC) return S; SRC = t; S = {p:new Set(), h:new Set()}; const ks = new Set([...Object.keys(rec("all")), ...myG().flatMap(g => Object.keys(rec(g)))]);
  ks.forEach(k => { const r = eff(k); (r.p||[]).forEach(i => S.p.add(KD(k) + i)); (r.h||[]).forEach(i => S.h.add(KD(k) + i)); }); return S; }
DORD.tl = {o:key => (eff(key)||{}).o, p:k => sum().p.has(k), h:k => sum().h.has(k)};
/* названия: кладём прямо в словарь, исходные помним рядом */
function apply(){ const D = GYM.tree(); if(!D) return; const f = (key, x) => { if(!x || x.my) return; const n = ((eff(key)||{}).n||{})[x.id]; if(!x._n){ if(!n) return; x._n = [x.name, x.nz]; } x.name = n ? n[0] : x._n[0]; x.nz = n ? n[1] || x._n[1] : x._n[1]; };
  D.topics.forEach(t => { f("root", t); t.chapters.forEach(c => f("t:" + t.id, D.chapters.find(x => x.id===c))); }); D.chapters.forEach(c => c.cats.forEach(k => f("c:" + c.id, D.cats.find(x => x.id===k)))); }
let was = null; function load(){ const t = JSON.stringify(SLED.auxIds("ly-").map(i => [i, SLED.aux(i)])); if(was===t) return; const first = was===null; was = t; if(!first || t!=="[]") render(); }

/* ---------- окно преподавателя ---------- */
let E = null, busy = false;
const tree = key => { const D = GYM.tree(), b = x => ({id:x.id, b:x._n || [x.name, x.nz]}); if(key==="root") return D.topics.map(b); const id = key.slice(2);
  return key[0]==="t" ? D.topics.find(x => x.id===id).chapters.map(c => D.chapters.find(x => x.id===c)).filter(Boolean).map(b) : key[0]==="c" ? D.chapters.find(x => x.id===id).cats.map(c => D.cats.find(x => x.id===c)).filter(Boolean).map(b) : D.items.filter(x => x.c===id && !x.off).map(x => ({id:x.id, b:[nm(x.t), x.zh]})); };
const from = (key, r) => { const L = tree(key), o = DORD.merge((r||{}).o || [], L.map(x => x.id)); return o.map(id => { const x = L.find(y => y.id===id), n = ((r||{}).n||{})[id]; return {id, b:x.b, n:n ? n.slice() : null, p:!!r && (r.p||[]).includes(id), h:!!r && (r.h||[]).includes(id)}; }); };
const pack = () => { const r = {}, L = E.rows, o = L.map(x => x.id), p = L.filter(x => x.p).map(x => x.id), h = L.filter(x => x.h).map(x => x.id), n = {}; L.forEach(x => { if(x.n) n[x.id] = x.n; }); if(JSON.stringify(o)!==JSON.stringify(tree(E.key).map(x => x.id))) r.o = o; if(p.length) r.p = p; if(h.length) r.h = h; if(Object.keys(n).length) r.n = n; return r; };
const ownG = () => X.rows().filter(g => g.year===X.yr() && rec(g.id)[E.key]);
const NT = {root:"Разделы словаря", t:"Темы", c:"Папки", k:"Статьи папки"};
function view(){ if(!E) return openSheet(`<p class="muted">Сохранено.</p>`); const art = E.key[0]==="k"; if(art){ const T = tree(E.key); E.rows = E.rows.filter(x => T.some(y => y.id===x.id)); E.rows.forEach(x => { x.b = T.find(y => y.id===x.id).b; }); } const ow = ownG(), seg = [["all","Для всех"],["grp","Для групп"]].map(([v, n]) => `<button data-ly="sc" data-v="${v}" class="${E.sc===v ? "on" : ""}" aria-pressed="${E.sc===v}">${n}</button>`).join("");
  const mv = (k, x, i, l, on) => `<button class="mv" data-ly="${k}" data-id="${esc(x.id)}" aria-pressed="${!!on}" aria-label="${l}" style="${on ? "background:var(--accent);color:var(--accent-ink)" : "color:var(--muted)"}">${icon(i,"sm")}</button>`;
  openSheet(`<div id="ly_w"><h2>${NT[E.key==="root" ? "root" : E.key[0]]}</h2>${E.title ? `<p class="muted">${esc(E.title)}</p>` : ""}<div class="seg">${seg}</div>
    ${E.sc==="grp" ? `<details class="gext tw:my-2" ${E.g.length && E.shut ? "" : "open"}><summary class="tw:min-h-11 tw:cursor-pointer tw:py-2 tw:font-semibold">${icon("chev","sm")}<span id="ly_n">${gn()}</span></summary><div id="ly_g">${SLG.tasks.gchecks(E.g)}</div></details>` : ow.length ? `<p class="muted small">Свой вид уже настроен: ${ow.map(g => esc(g.name)).join(", ")}. У этих групп ничего не изменится.</p>` : ""}
    <p class="muted small">${art ? "Карандаш: изменить текст или убрать статью из словаря. Кнопка: закрепить сверху. Глаз: скрыть." : "Перетащите за значок слева. Кнопки: переименовать, закрепить сверху, скрыть."}</p>
    <div class="list" ${art ? "" : `data-dord="ly"`}>${E.rows.map(x => `<div class="row ${art ? "" : "navrow"} ${x.h ? "hid" : ""}" data-k="${esc(x.id)}">${art ? "" : `<span class="grip" aria-label="Перетащить">${icon("drag")}</span>`}<span><b>${esc((x.n||x.b)[0])}</b>${x.p || x.h || x.n ? `<small>${[x.n ? "было: " + esc(x.b[0]) : "", x.p ? "закреплено" : "", x.h ? "скрыто" : ""].filter(Boolean).join(" · ")}</small>` : ""}</span>${art ? `<button class="mv" data-sl="edit" data-id="${esc(x.id)}" aria-label="Изменить статью" style="color:var(--muted)">${icon("edit","sm")}</button>` : mv("ren", x, "edit", "Переименовать")}${mv("pin", x, "tack", x.p ? "Открепить" : "Закрепить сверху", x.p)}${mv("hide", x, x.h ? "eyeoff" : "eye", x.h ? "Показать" : "Скрыть", false)}</div>`).join("")}</div>
    <div class="tw:sticky tw:-bottom-6 tw:-mx-1 tw:bg-[var(--bg)] tw:px-1 tw:pt-3 tw:pb-6"><p id="ly_m" role="status" class="muted small"></p><button class="btn wide" data-ly="save">${E.sc==="all" ? "Сохранить для всех" : "Сохранить для групп"}</button></div>
    <button class="btn wide ghost" data-ly="reset">${E.sc==="all" ? "Вернуть как было вначале" : "Вернуть группам общий вид"}</button></div>`); if(E.sc==="grp") X.ensure().then(() => { const e = $("ly_g"); if(e && !e.querySelector("[data-hwg]")) e.innerHTML = SLG.tasks.gchecks(E.g); }); }
const gn = () => E.g.length ? `Выбрано групп: ${E.g.length}` : "Выберите группы", say = s => { const m = $("ly_m"); if(m) m.textContent = s; };
function open(key, title){ E = {key, title:title||"", sc:"all", g:[], rows:from(key, rec("all")[key]), ch:false}; pushSheet(view); }
const redo = () => refreshSheet(), touch = () => { E.ch = true; redo(); };
DORD.onDrop = (key, order) => { if(key!=="ly") return false; if(E){ E.rows = order.map(id => E.rows.find(x => x.id===id)).filter(Boolean); E.ch = true; setTimeout(redo, 0); } return true; };
document.addEventListener("change", e => { if(!E || !e.target.closest || !e.target.closest("#ly_g")) return; const on = SLG.tasks.picked(); const first = on.find(k => !E.g.includes(k)); E.g = on; $("ly_n").textContent = gn();
  const g = first && SLG.tasks.byKey(first), r = g && g.id && rec(g.id)[E.key]; if(r && !E.ch && on.length===1){ E.rows = from(E.key, r); redo(); } });   // у группы уже свой вид — показываем его, если ещё ничего не меняли
function ren(id){ const x = E.rows.find(y => y.id===id); pushSheet(() => openSheet(`<h2>Переименовать</h2><p class="muted">Было: ${esc(x.b[0])}</p><div class="form"><label>Название<input id="ly_r" maxlength="80" value="${esc((x.n||x.b)[0])}"></label><label>По-китайски<input id="ly_z" maxlength="80" value="${esc((x.n||x.b)[1]||"")}"></label></div>
  <div class="btnrow tw:flex-wrap"><button class="btn" data-ly="renok" data-id="${esc(id)}">Готово</button>${x.n ? `<button class="btn ghost" data-ly="renno" data-id="${esc(id)}">Вернуть прежнее</button>` : ""}</div><p id="ly_m" role="status" class="muted"></p>`)); }
async function save(b, reset){ if(busy) return; const L = E.sc==="all" ? [{id:"all"}] : E.g.map(SLG.tasks.byKey).filter(Boolean), r = reset ? null : pack(); if(!L.length) return say("Выберите группы"); if(!reset && E.rows.every(x => x.h)) return say("Нельзя скрыть всё сразу");
  if(reset && !b.dataset.sure){ b.dataset.sure = 1; b.textContent = "Точно вернуть?"; return; } busy = true; b.disabled = true; let e = "", i = 0;
  for(const g of L){ say(L.length>1 ? `Сохраняем: ${++i} из ${L.length}…` : "Сохраняем…"); let id = g.id; if(!id){ if(!r) continue; const q = await X.putG(g); if(q.err || !q.id){ e = q.err || "net"; break; } id = q.id; }
    const all = clone(rec(id)); if(r && (id!=="all" || Object.keys(r).length)) all[E.key] = r; else delete all[E.key]; if(JSON.stringify(all)===JSON.stringify(rec(id))) continue; e = await SLED.auxPut("ly-" + id, Object.keys(all).length ? {L:all} : null); if(e) break; }
  busy = false; b.disabled = false; if(e) return say(X.err(e));
  if(E.sc==="all") ["dictOrd","dictSort"].forEach(k => { const o = {...LS.get(k, {})}; if(E.key in o){ delete o[E.key]; LS.set(k, o); } });   // иначе свой старый порядок закрыл бы преподавателю новый общий
  const n = L.length, sc = E.sc; E = null; was = JSON.stringify(SLED.auxIds("ly-").map(i => [i, SLED.aux(i)])); X.pull(); closeSheet(() => { render(); toast(sc==="all" ? "Готово, так видят все" : n===1 ? "Готово для группы" : `Готово для групп: ${n}`); }); }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-ly]"); if(!b) return; const k = b.dataset.ly, id = b.dataset.id; if(k==="open") return open(b.dataset.k, b.dataset.t); if(!E) return; const x = id && E.rows.find(y => y.id===id);
  if(k==="sc"){ if(E.sc!==b.dataset.v){ E.sc = b.dataset.v; redo(); } } else if(k==="pin"){ x.p = !x.p; touch(); } else if(k==="hide"){ x.h = !x.h; touch(); } else if(k==="ren") ren(id);
  else if(k==="renok"){ const t = $("ly_r").value.trim(), z = $("ly_z").value.trim(); if(!t) return say("Напишите название"); x.n = t===x.b[0] && z===(x.b[1]||"") ? null : [t, z]; E.ch = true; sheetBack(); } else if(k==="renno"){ x.n = null; E.ch = true; sheetBack(); }
  else if(k==="save") save(b); else if(k==="reset") save(b, true); });
const foot = c => X.code() ? `<button class="btn wide ghost tw:mt-3" data-ly="open" data-k="k:${esc(c)}" data-t="${esc(((GYM.tree().cats.find(x => x.id===c))||{}).name||"")}">Изменить, закрепить, скрыть статьи</button>` : "";
SLG.layout = {load, apply, open, foot, on:() => !!X.code()};
})();
