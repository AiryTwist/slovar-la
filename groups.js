/* «Словарь ЛА»: группы и ссылки на Moodle, учёт времени и отчёт. Пароль от Moodle словарь нигде не спрашивает: ссылка открывает сам Moodle.
   Учёт: телефон шифрует сводку захода открытым ключом (ECDH P-256 + AES-GCM); закрытый ключ лежит в базе под учительским кодовым словом. База — scripts/slovar2.sql.
   Учёт идёт, только если учитель включил его для группы, а студент завёл аккаунт словаря (acc.js) и согласился: trk. */
(function(){
const tx = (r, z) => Z() ? z : r, MD = "https://moodle.herzen.spb.ru/", te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ""; new Uint8Array(u).forEach(x => s += String.fromCharCode(x)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, "0")).join("");
const call = async (f, a) => { try{ return await rpc(f, a); }catch(e){ return {err:"net"}; } };
const ERR = {net:["Нет связи. Проверьте интернет и попробуйте ещё раз","没有网络，请检查后再试"], code:["Код для правок больше не подходит. Войдите заново"], wait:["Слишком много неверных попыток. Подождите 15 минут"], bad:["Не получилось сохранить: проверьте название и ссылку"], dup:["Такая группа уже есть"], full:["Слишком много групп"], have:["Отчёт уже настроен. Откройте его ещё раз"]};
const err = k => { const e = ERR[k]; return e ? tx(e[0], e[1] || e[0]) : k; }, say = (k, id) => { const m = $(id || "sg_m"); if(m) m.textContent = k ? err(k) : ""; };
const yr = (d = new Date()) => d.getFullYear() - (d.getMonth() < 7 ? 1 : 0), yl = y => `${y}/${String(y+1).slice(2)}`;   // учебный год: с августа
const code = () => (LS.get("slMe") || {}).code, byId = id => R.rows.find(g => g.id===id);
let R = LS.get("grps", null) || {pub:null, rows:[]}, busy = false;
const myG = () => LS.get("myG", {});   // {учебный год: название} — группа, которую студент выбрал сам; my — номера групп из ссылок
/* «когорта»: 1об ПО_фо-1/25 → 2об ПО_фо-1/25 — та же группа через год. Поэтому прошлые курсы Moodle видны без входа, а в сентябре группа переходит сама */
const coh = (n, y) => { const m = /^(\d)(.+)$/.exec(nrm(n)); return m ? (y - m[1] + 1) + "|" + m[2] : y + "|" + nrm(n); };
function mine(){ const g = myG(), my = LS.get("my", []), C = new Set([...Object.keys(g).map(y => coh(g[y], +y)), ...my.map(byId).filter(Boolean).map(x => coh(x.name, x.year))]); const L = R.rows.filter(x => my.includes(x.id) || !x.hid && C.has(coh(x.name, x.year)));
  return [...L, ...Object.values(MDA).filter(a => C.has(coh(a.name, a.year)) && !R.rows.some(x => x.year===a.year && nrm(x.name)===nrm(a.name) && LA(x.subj)))]; }
/* ссылки на Moodle робот берёт из расписания Герцена (groups.json → md): и этот год, и прошлые. Преподаватель может вписать свою — тогда главная она */
let MDA = {}; const mdA = g => LA(g.subj||"") ? (MDA[g.year + "|" + nrm(g.name)] || {}).moodle || "" : "";
const fill = () => R.rows.forEach(g => { if(g.au || !g.moodle){ g.moodle = mdA(g); g.au = !!g.moodle; } });
function curName(){ const y = yr(), g = myG(); if(g[y]) return g[y]; const w = mine().find(x => x.year===y); if(w) return w.name; const l = Math.max(0, ...Object.keys(g).map(Number)); if(!l || l>y) return ""; const c = coh(g[l], l); return GJ && GJ.year===y && (GJ.all.find(a => coh(a[1], y)===c)||[])[1] || ""; }
async function pull(){ const r = await call("sl_grps", {}); if(r && r.rows){ R = r; fill(); LS.set("grps", R); redraw(); words(); } }
const redraw = () => { const a = document.querySelector("#sg_top"), g = $("sg_page"); if(a) a.innerHTML = top(); if(g) g.innerHTML = page(); if($("sg_live")) refreshSheet(); };

/* ---------- студент ---------- */
const gname = g => `${esc(g.name)}<small>${esc(what(g))}<br>${esc(g.subj)} · ${yl(g.year)}</small>`;
/* groups.json собирает робот (slovar/robot/groups.py): группы учителя из расписания и все группы вуза с расшифровкой */
const TEACH0 = "3226", nrm = n => n.replace(/\/\d\d\s*$/, "").toLowerCase().replace(/[^a-zа-яё0-9]/g, "");
let GJ = null, IX = {}, gjP = null;
const loadG = () => gjP || (gjP = fetch("groups.json").then(r => r.json()).then(j => { GJ = j; IX = {}; j.all.forEach(a => { IX[j.year + "|" + nrm(a[1])] = [a[5] + " курс", a[4], a[3], a[6]<0 ? "" : j.dir[a[6]], j.fac[a[2]]]; }); Object.values(j.t).forEach(t => t.forEach(x => { IX[x[0] + "|" + nrm(x[1])] = x[3].split("|"); })); MDA = {}; (j.md || []).forEach(([y, n, id]) => { MDA[y + "|" + nrm(n)] = {id:"", year:y, name:n, subj:"Легкая атлетика", moodle:MD + "course/view.php?id=" + (+id)}; }); fill(); redraw(); }).catch(() => { gjP = null; }));
const FORM = {"очная":["очно","全日制"], "заочная":["заочно","函授"], "очно-заочная":["очно-заочно","半脱产"]}, LVL = {"бакалавриат":"本科", "магистратура":"硕士", "аспирантура":"博士", "специалитет":"专家"};
function what(g){   // «1 курс, бакалавриат, очно. Педагогическое образование: физическая культура»; группы нет в списке — читаем само название
  let d = IX[g.year + "|" + nrm(g.name)]; if(!d){ const m = /^\s*(\d)\s*(оз|о|з)\s*([бмса])/i.exec(g.name); if(!m) return ""; d = [m[1] + " курс", {б:"бакалавриат", м:"магистратура", с:"специалитет", а:"аспирантура"}[m[3].toLowerCase()], {о:"очная", з:"заочная", оз:"очно-заочная"}[m[2].toLowerCase()], ""]; }
  const f = FORM[d[2]] || [d[2], d[2]]; return Z() ? [parseInt(d[0]) + "年级", LVL[d[1]] || d[1], f[1]].filter(Boolean).join(" · ") : [d[0], d[1], f[0]].filter(Boolean).join(", ") + (d[3] ? ". " + d[3] : ""); }
const mdRow = g => g.moodle ? `<a class="row tw:no-underline tw:text-[var(--ink)]" href="${esc(g.moodle)}" target="_blank" rel="noopener">${icon("globe")}<span><b>Moodle</b>${gname(g)}</span>${icon("chev","sm muted")}</a>` : `<div class="row">${icon("groups")}<span><b>${gname(g)}</b></span></div>`;
const BOX = "tw:mb-3 tw:rounded-2xl tw:bg-[var(--card)] tw:p-4 tw:shadow-[var(--shadow)]";
function top(){   // блок на главной словаря: группа студента и её Moodle
  if(!GJ && (Object.keys(myG()).length || LS.get("my", []).length)) loadG();
  const m = mine().sort((a, b) => b.year-a.year), y = yr(), nm = curName(), now = m.filter(g => g.year===y), old = m.filter(g => g.year<y && g.moodle), md1 = now.filter(g => g.moodle);
  let h = md1.length ? `<div class="list tw:mb-3">${md1.map(g => mdRow(g) + wRow(g)).join("")}</div>` : "";
  if(!md1.length && (nm || now.length)){ const g = now[0] || {name:nm, year:y}; h = `<div class="${BOX}"><b>${esc(g.name)}</b><small class="tw:block tw:text-sm tw:text-[var(--muted)]">${esc(what(g))}</small><p class="tw:mt-2 tw:mb-0 tw:text-sm">${tx("Ссылки на Moodle у этой группы пока нет. Она появится здесь сама.","该班级暂时没有 Moodle 链接，有了会自动显示在这里。")}</p></div>`; }
  if(!nm && !now.length && !code()) h = `<div class="${BOX}"><b>${tx("В какой вы группе?","你在哪个班？")}</b><p class="tw:mt-1 tw:mb-3 tw:text-sm tw:text-[var(--muted)]">${tx("Выберите группу, и здесь будет ссылка на ваш курс в Moodle.","选择班级后，这里会显示你的 Moodle 课程链接。")}</p><button class="btn wide" data-sg="pick">${tx("Выбрать группу","选择班级")}</button></div>`;
  if(old.length) h += `<h3>${tx("Прошлые курсы Moodle","往期 Moodle 课程")}</h3><div class="list">${old.map(mdRow).join("")}</div>`;
  if(canTrack()) h += `<button class="btn wide ghost tw:mb-3" data-sg="trk">${tx("Показывать занятия преподавателю","让老师看到我的学习")}</button>`;
  return h;
}
/* учёт: только если он включён у группы, есть аккаунт словаря и студент согласился */
const who = () => { const a = window.ACC && ACC.me(); return a && a.u && LS.get("trk") ? {id:a.u, name:a.login} : null; };
const trkOn = () => !!R.pub && mine().some(g => g.track), canTrack = () => !code() && !who() && trkOn();
function openTrk(){ pushSheet(() => { const on = !!who(); openSheet(`<h2>${on ? tx("Преподаватель видит ваши занятия","老师可以看到你的学习情况") : tx("Показывать занятия преподавателю?","让老师看到你的学习情况？")}</h2>
  <p>${tx("Преподаватель видит ваше имя, когда вы открывали словарь, какие статьи смотрели и сколько минут, что слушали и что искали. Записи хранятся зашифрованными около года.","老师可以看到你的姓名、打开词典的时间、看了哪些词条、看了多少分钟、听了什么、搜索了什么。记录加密保存约一年。")}</p>
  ${on ? "" : `<p class="muted">${tx("Без вашего согласия ничего не записывается.","未经你同意，不会记录任何内容。")}</p>`}<div class="btnrow tw:flex-wrap">${on ? `<button class="btn ghost" data-sg="trk0">${tx("Больше не показывать","停止显示")}</button>` : `<button class="btn" data-sg="trk1">${tx("Показывать","同意")}</button><button class="btn ghost" data-act="close">${tx("Не показывать","不同意")}</button>`}</div>`); }); }
function trk1(){ const ok = () => { LS.set("trk", true); toast(tx("Преподаватель увидит ваши занятия","老师可以看到你的学习情况了")); }; if(ACC.me()) closeSheet(() => { ok(); render(); }); else ACC.form("reg", ok); }
/* преподаватель (вошёл по кодовому слову): сверху три вкладки, первой — группы. Студенты этого не видят */
const mode = () => LS.get("tm") || "g";
function wrap(h){ if(!code() || (history.state||{}).gym) return h; const m = mode();
  return `<div class="seg tw:mb-4">${[["g","Группы"],["r","Отчёт"],["d","Словарь"]].map(([k, n]) => `<button data-sg="tm" data-v="${k}" class="${m===k ? "on" : ""}" aria-pressed="${m===k}">${n}</button>`).join("")}</div>` + (m==="d" ? h : `<div id="sg_page">${page()}</div>`); }
const page = () => mode()==="r" ? repPage() : grpPage();
function setMode(m, g){ LS.set("tm", m); if(g) F.g = g; if(m==="r") unlock(); else if(m==="g") pull(); render(); scrollTo(0, 0); }
const bottom = () => (code() ? SLED.row() : "") + insRow();
/* группа и Moodle — в окне аккаунта (человечек слева вверху), есть он или нет */
function setup(){ if(code()) return `<div class="list"><button class="row" data-sl="out">${icon("user")}<span><b>Выйти из режима преподавателя</b><small>${esc((LS.get("slMe")||{}).who||"")}</small></span></button></div>`; const nm = curName(), row = (k, ic, a, b) => `<button class="row" data-sg="${k}">${icon(ic)}<span><b>${a}</b><small>${b}</small></span>${icon("chev","sm muted")}</button>`;
  return `<div class="list">${row("pick", "groups", tx("Моя группа","我的班级"), nm ? esc(nm) : tx("Не выбрана","未选择"))}${trkOn() ? row("trk", "stats", tx("Занятия для преподавателя","学习情况"), who() ? tx("Преподаватель видит","老师可以看到") : tx("Не показываются","未显示")) : ""}</div>`; }
const door = () => code() || Z() ? "" : `<p class="tw:mt-8 tw:mb-0 tw:text-center"><button data-sl="enter" class="tw:min-h-11 tw:border-0 tw:bg-transparent tw:px-3 tw:text-sm tw:text-[var(--muted)]">Вход для преподавателя</button></p>`;

/* выбор группы студентом: сначала группы учителя, по курсу и форме; остальные группы вуза — поиском */
let PQ = {q:"", c:"", f:""};
const pinf = g => { const d = IX[g.year + "|" + nrm(g.name)] || []; return {c:(/^\s*(\d)/.exec(d[0]||g.name)||[])[1] || "", f:d[2] || (/^\s*\d\s*з/i.test(g.name) ? "заочная" : "очная")}; };
/* группы преподавателя: все нынешние и те, у кого она вела лёгкую атлетику раньше (сейчас они на 3–4 курсе) */
function pown(){ const y = yr(), m = {}, T = (GJ && GJ.t[TEACH0]) || [], was = new Set(T.filter(x => x[0]<y && LA(x[2])).map(x => coh(x[1], x[0]))), add = n => { m[nrm(n)] = m[nrm(n)] || {year:y, name:n}; };
  T.filter(x => x[0]===y).forEach(x => add(x[1])); if(GJ && GJ.year===y) GJ.all.forEach(a => { if(was.has(coh(a[1], y))) add(a[1]); }); R.rows.forEach(g => { if(!g.hid && g.year===y) add(g.name); }); return Object.values(m).sort((a, b) => a.name.localeCompare(b.name, "ru")); }
function plist(){ if(!GJ && gjP) return `<p class="muted">${SPIN}</p>`; const q = nrm(PQ.q), cur = nrm(curName()), hit = g => { const i = pinf(g); return (!PQ.c || i.c===PQ.c) && (!PQ.f || i.f===PQ.f) && (!q || nrm(g.name).includes(q) || nrm((IX[g.year + "|" + nrm(g.name)]||[])[3] || "").includes(q)); };
  const A = pown(), a = A.filter(hit), keys = new Set(A.map(g => nrm(g.name))), b = q.length>1 && GJ && GJ.year===yr() ? GJ.all.map(x => ({year:GJ.year, name:x[1], fac:GJ.fac[x[2]]})).filter(g => !keys.has(nrm(g.name)) && hit(g)) : [];
  const li = L => `<div class="list">${L.map(g => `<button class="row" data-sg="mygrp" data-name="${esc(g.name)}"><span><b>${esc(g.name)}</b><small>${esc(what(g))}${g.fac ? "<br>" + esc(g.fac) : ""}</small></span>${nrm(g.name)===cur ? icon("check","sm") : ""}</button>`).join("")}</div>`;
  return (a.length ? li(a) : "") + (b.length ? `<h3>${tx("Другие группы университета","大学其他班级")}</h3>${li(b.slice(0, 30))}${b.length>30 ? `<p class="muted">${tx("Показаны не все. Допишите название.","未全部显示，请输入更多字。")}</p>` : ""}` : "") + (!a.length && !b.length ? `<p class="muted">${tx("Не нашли. Введите часть названия из расписания, например «ФК фр».","没有找到。请输入课程表上的部分班级名称，例如“ФК фр”。")}</p>` : !q ? `<p class="muted">${tx("Нет вашей группы? Введите её название в поиске.","没有你的班级？请在上面搜索名称。")}</p>` : ""); }
const pdraw = () => { const e = $("sg_pl"); if(e) e.innerHTML = plist(); };
function openPick(){ PQ = {q:"", c:"", f:""}; loadG().then(() => { if($("sg_pl")) refreshSheet(); });
  pushSheet(() => { const I = pown().map(pinf), cs = [...new Set(I.map(i => i.c))].filter(Boolean).sort(), fs = [...new Set(I.map(i => i.f))].filter(f => FORM[f]).sort().reverse(), chip = (k, v, n) => `<button class="${PQ[k]===v ? "on" : ""}" aria-pressed="${PQ[k]===v}" data-sg="pf" data-k="${k}" data-v="${v}">${n}</button>`;
    openSheet(`<h2>${tx("В какой вы группе?","你在哪个班？")}</h2><div class="form"><label>${tx("Поиск по названию","按名称搜索")}<input id="sg_pq" autocomplete="off" value="${esc(PQ.q)}" placeholder="${tx("например, ФК фр","例如 ФК фр")}"></label></div>
      <div class="pick tw:mt-3">${cs.map(c => chip("c", c, tx(c + " курс", c + "年级"))).join("")}</div><div class="pick tw:my-3">${fs.map(f => chip("f", f, tx(FORM[f][0][0].toUpperCase() + FORM[f][0].slice(1), FORM[f][1]))).join("")}</div>
      <div id="sg_pl">${plist()}</div><button class="btn wide ghost tw:mt-3" data-act="close">${tx("Пока не выбирать","暂不选择")}</button>`); }); }
function choose(n){ const y = yr(); LS.set("myG", {...myG(), [y]:n}); LS.set("my", LS.get("my", []).filter(id => { const g = byId(id); return g && g.year!==y; })); closeSheet(() => { toast(tx("Группа выбрана","班级已选择")); render(); }); }
/* ---------- учёт времени ---------- */
let S = null, last = Date.now(), dirty = false, sent = 0, qT = 0; const PUBK = {};
const tracked = () => { if(!who() || !R.pub) return null; const g = mine().filter(x => x.track).sort((a, b) => b.year-a.year)[0]; return g || null; };
["pointerdown","keydown","scroll","touchmove"].forEach(k => addEventListener(k, () => { last = Date.now(); }, {passive:true, capture:true}));
const ses = () => { const g = tracked(), U = who(); if(!g) return S = null; const now = Date.now();
  if(!S || S.g!==g.id || S.uid!==U.id || now - S.e > 30*60e3 || new Date(now).getDate()!==new Date(S.s).getDate()){ if(S && dirty) push(S); S = {v:1, k:hex(16), g:g.id, uid:U.id, name:U.name, s:now, e:now, t:0, a:{}, q:[]}; } return S; };
let cur0 = null;
setInterval(() => { if(document.visibilityState!=="visible") return; const x = document.querySelector("#modal.open .gitem"), id = x && x.dataset.gid || null;
  if(Date.now() - last > 90e3 && !(document.querySelector("canvas[data-gan]") && Date.now() - last < 180e3)) return;   // полторы минуты не трогали экран — не считаем
  const s = ses(); if(!s){ cur0 = id; return; } s.t++; s.e = Date.now(); dirty = true; if(id){ const a = s.a[id] || (s.a[id] = [0, 0, 0]); a[0]++; if(id!==cur0) a[1]++; } cur0 = id; if(s.e - sent > 60e3) flush(); }, 1000);
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("#sheet .gitem [data-gsay]"); const s = b && ses(); if(!s) return; const id = b.closest(".gitem").dataset.gid; (s.a[id] || (s.a[id] = [0, 0, 0]))[2]++; dirty = true; }, true);
document.addEventListener("input", e => { if(e.target.id!=="gsearch") return; clearTimeout(qT); const v = e.target.value.trim().slice(0, 40); qT = setTimeout(() => { if(v.length>1 && ses()){ const q = S.q; if(q.length && v.startsWith(q[q.length-1])) q[q.length-1] = v; else if(q.length<40) q.push(v); dirty = true; } }, 1500); });
document.addEventListener("visibilitychange", () => { if(document.visibilityState==="hidden") flush(); else pull(); }); addEventListener("pagehide", () => flush()); addEventListener("online", () => drain());
async function kdf(priv, pub){ return crypto.subtle.deriveKey({name:"HKDF", hash:"SHA-256", salt:new Uint8Array(32), info:te.encode("slovar-la-log")}, await crypto.subtle.importKey("raw", await crypto.subtle.deriveBits({name:"ECDH", public:pub}, priv, 256), "HKDF", false, ["deriveKey"]), {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"]); }
const EC = {name:"ECDH", namedCurve:"P-256"};
async function sealTo(pub, o){ const P = PUBK[pub] || (PUBK[pub] = await crypto.subtle.importKey("raw", un(pub), EC, false, [])), e = await crypto.subtle.generateKey(EC, false, ["deriveBits"]), iv = crypto.getRandomValues(new Uint8Array(12));
  return b64(await crypto.subtle.exportKey("raw", e.publicKey)) + "." + b64(iv) + "." + b64(await crypto.subtle.encrypt({name:"AES-GCM", iv}, await kdf(e.privateKey, P), te.encode(JSON.stringify(o)))); }
async function openFrom(priv, s){ const [e, iv, c] = s.split("."); return JSON.parse(td.decode(await crypto.subtle.decrypt({name:"AES-GCM", iv:un(iv)}, await kdf(priv, await crypto.subtle.importKey("raw", un(e), EC, false, [])), un(c)))); }
function flush(){ if(S && dirty && S.t >= 5){ dirty = false; sent = Date.now(); push(S); } }
async function push(s){ const id = s.k, o = {...s}; delete o.k; try{ const q = LS.get("queue", {}); q[id] = await sealTo(R.pub, o); const k = Object.keys(q); k.slice(0, -40).forEach(x => delete q[x]); LS.set("queue", q); }catch(e){ return; } drain(); }   // сначала в память телефона, потом в базу: без сети ничего не теряется
let dr = false; async function drain(){ if(dr) return; dr = true; try{ const q = LS.get("queue", {}); for(const id in q){ const r = await call("sl_log_put", {p_id:id, p_blob:q[id]}); if(r.err==="net") break; const n = LS.get("queue", {}); if(n[id]===q[id]) delete n[id]; LS.set("queue", n); } }finally{ dr = false; } }

/* ---------- учитель: группы ---------- */
let TI = null, FOUND = null, FT = null, TQ = "";   // FOUND — предметы и группы выбранного преподавателя
function parse(html){ const doc = new DOMParser().parseFromString(html, "text/html"), out = {}; let y = null; const sp = s => s.replace(/\s+/g, " ").trim();
  for(const row of doc.querySelectorAll("table.datasheet tr")){ const th = row.querySelector("th"), d = th && /(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(th.textContent); if(d){ y = yr(new Date(+d[3], d[2]-1, +d[1])); continue; }
    const c = row.querySelectorAll("td"); if(c.length<4 || y===null) continue; const s = c[2].cloneNode(true); s.querySelectorAll("strong,em").forEach(x => x.remove()); s.querySelectorAll("br").forEach(x => x.replaceWith(" ")); const subj = sp(s.textContent).replace(/^Модуль\s+"[^"]*"\.\s*/, ""); if(!subj) continue;
    const g0 = c[1].cloneNode(true); g0.querySelectorAll("br").forEach(x => x.replaceWith(" "));
    sp(g0.textContent).replace(/^.*?групп[аы]:?\s*/, "").split(/,\s*(?=\S*\d)/).map(x => x.replace(/\(\s*(?:бак|маг)\s*\)|\*/g, "").replace(/,?\s*подгр\.?\s*\d+/g, "").replace(/^[\s,]+|[\s,]+$/g, "")).filter(x => /\d/.test(x)).forEach(name => { out[y+"|"+subj+"|"+name] = {year:y, subj, name}; }); }
  return Object.values(out).sort((a, b) => b.year-a.year || a.subj.localeCompare(b.subj, "ru") || a.name.localeCompare(b.name, "ru")); }
async function sched(tid){ const end = Date.now() + 45e3; for(;;){ const d = await call("tsched_get", {p_id:tid}); if(d && d.html) return parse(d.html); if(!d || !d.wait || Date.now()>end) return null; await new Promise(r => setTimeout(r, 1500)); } }
const teach = () => LS.get("teach") || {id:TEACH0, name:""};
async function loadSched(){ const t = teach(); FT = t.id; FOUND = "wait"; redraw(); await loadG(); if(FT!==t.id) return; const own = GJ && GJ.t[t.id];
  const f = own ? own.map(x => ({year:x[0], name:x[1], subj:x[2]})) : await sched(t.id); if(FT!==t.id) return; FOUND = f || "err"; redraw(); }
const tname = () => { const t = teach(); return t.name || ((TI || []).find(x => String(x[0])===t.id) || [])[1] || ""; };
const same = (g, x) => g.year===x.year && g.subj===x.subj && nrm(g.name)===nrm(x.name);
const stat = g => { const w = KW[g.id]; return [g.moodle || mdA(g) || !LA(g.subj) ? "" : "нет ссылки на Moodle", w && w.w ? (w.on ? "слово видят студенты" : "слово скрыто") : LA(g.subj) && g.year===yr() ? "кодовое слово не вписано" : "", g.track ? "учёт включён" : ""].filter(Boolean).join(" · "); };
const grow1 = g => `<button class="row" ${g.id ? `data-sg="one" data-id="${g.id}"` : `data-sg="mk" data-i="${g.i}"`}><span><b>${esc(g.name)}</b><small>${[LA(g.subj) ? "" : esc(g.subj), stat(g)].filter(Boolean).join("<br>")}</small></span>${icon("chev","sm muted")}</button>`;
const LA = s => /л[её]гк\S* атлет/i.test(s);
/* группы одного курса, формы и направления — одним блоком: у них обычно общий курс Moodle */
function blocks(L){ const B = {}; L.forEach(g => { (B[what(g)] = B[what(g)] || []).push(g); }); const w = k => (/заочно/.test(k) ? 10 : 0) + (parseInt(k) || 9);
  return Object.keys(B).sort((a, b) => w(a)-w(b) || a.localeCompare(b, "ru")).map(k => { const i = k.indexOf(". "), [a, b] = i<0 ? [k, ""] : [k.slice(0, i), k.slice(i+2)]; return `<div class="tw:mt-5 tw:mb-2 tw:px-1"><b class="tw:block tw:text-base">${esc(a)}</b>${b ? `<small class="muted">${esc(b)}</small>` : ""}</div><div class="list">${B[k].sort((x, y) => x.name.localeCompare(y.name, "ru") || LA(y.subj)-LA(x.subj)).map(grow1).join("")}</div>`; }).join(""); }
const SUM = "tw:flex tw:min-h-11 tw:cursor-pointer tw:list-none tw:items-center tw:gap-2 tw:font-semibold tw:text-[var(--accent)]";
const fold = (n, h) => `<details class="gext"><summary class="${SUM}">${icon("chev","sm")}<span>${n}</span></summary>${h}</details>`;
let FO = {f:"", c:""};
function grpPage(){ const t = teach(); if(FT!==t.id) setTimeout(loadSched, 0); needT();
  const F1 = Array.isArray(FOUND) ? FOUND.map((x, i) => ({...x, i})) : [], shown = R.rows.filter(g => !g.hid), hid = R.rows.filter(g => g.hid), isMine = g => g.tid===t.id || F1.some(x => same(g, x));
  const M = [...shown.filter(isMine), ...F1.filter(x => !R.rows.some(g => same(g, x)))], cy = Math.max(yr(), ...M.map(g => g.year)), now = M.filter(g => g.year===cy), rest = shown.filter(g => !isMine(g) && g.year===cy), old = [...M, ...shown.filter(g => !isMine(g))].filter(g => g.year<cy), oy = [...new Set(old.map(g => g.year))].sort((a, b) => b-a);
  const inf = g => { const w = what(g); return {f:/заочно/.test(w) ? "z" : "o", c:String(parseInt(w) || "")}; }, I = now.map(inf), cs = [...new Set(I.map(i => i.c))].filter(Boolean).sort(), two = new Set(I.map(i => i.f)).size>1, L = now.filter((g, i) => (!FO.c || !cs.includes(FO.c) || I[i].c===FO.c) && (!FO.f || !two || I[i].f===FO.f));
  const chip = (k, v, n) => `<button class="${FO[k]===v ? "on" : ""}" aria-pressed="${FO[k]===v}" data-sg="fo" data-k="${k}" data-v="${v}">${n}</button>`;
  return `<h2 class="tw:mt-0 tw:mb-1">Мои группы, ${yl(cy)}</h2><p class="muted tw:mt-0">${esc(tname())}</p>
    ${FOUND==="wait" ? `<p class="muted" role="status">${SPIN} Загружаем группы…</p>` : FOUND==="err" ? `<p class="muted">Сайт Герцена не ответил.</p><button class="btn small ghost" data-sg="again">Попробовать ещё раз</button>` : ""}
    ${cs.length>1 ? `<div class="pick tw:my-3">${cs.map(c => chip("c", c, c + " курс")).join("")}</div>` : ""}${two ? `<div class="pick tw:my-3">${chip("f", "o", "Очные")}${chip("f", "z", "Заочные")}</div>` : ""}
    <div id="sg_now">${L.length ? blocks(L) : now.length ? `<p class="muted">Таких групп нет.</p>` : Array.isArray(FOUND) ? `<p class="muted">В расписании на этот год групп нет.</p>` : ""}</div>
    ${rest.length ? `<h3>Добавлены вручную</h3>${blocks(rest)}` : ""}
    <button class="btn wide ghost tw:my-5" data-sg="allg">Добавить другую группу</button><p id="sg_m" role="status" class="muted"></p>
    ${old.length ? fold("Прошлые годы", oy.map(y => `<h3>${yl(y)}</h3>${blocks(old.filter(g => g.year===y))}`).join("")) : ""}
    ${hid.length ? fold(`Убранные · ${hid.length}`, `<div class="list">${hid.map(g => `<button class="row" data-sg="one" data-id="${g.id}"><span><b>${gname(g)}</b></span></button>`).join("")}</div>`) : ""}
    <p class="tw:mt-5"><button class="btn small ghost" data-sg="tchg">Другой преподаватель</button></p>`; }
/* все группы вуза: поиск, институт, уровень */
let AQ = {q:"", fac:"", lvl:""}; const N1 = 40;
function alist(){ if(!GJ) return `<p class="muted">${SPIN} Загружаем…</p>`; const q = nrm(AQ.q), L = GJ.all.filter(a => (AQ.fac==="" || a[2]===+AQ.fac) && (!AQ.lvl || a[4]===AQ.lvl) && (!q || nrm(a[1]).includes(q) || (a[6]>=0 && nrm(GJ.dir[a[6]]).includes(q))));
  if(!q && AQ.fac==="" && !AQ.lvl) return `<p class="muted">Начните вводить название или выберите институт.</p>`; if(!L.length) return `<p class="muted">Такой группы нет. Проверьте название или уберите фильтр.</p>`;
  return `<div class="list">${L.slice(0, N1).map(a => `<button class="row" data-sg="alpick" data-id="${a[0]}"><span><b>${esc(a[1])}</b><small>${esc(what({year:GJ.year, name:a[1]}))}${AQ.fac==="" ? "<br>" + esc(GJ.fac[a[2]]) : ""}</small></span></button>`).join("")}</div>${L.length>N1 ? `<p class="muted">Показаны ${N1} из ${L.length}. Уточните поиск.</p>` : ""}`; }
const adraw = () => { const e = $("sg_al"); if(e) e.innerHTML = alist(); };
function openAll(){ loadG().then(() => { if($("sg_al")) refreshSheet(); }); const fk = GJ ? GJ.fac.findIndex(x => /физической культуры/.test(x)) : -1; AQ = {q:"", fac:fk<0 ? "" : String(fk), lvl:""};
  pushSheet(() => { const opt = (v, n, c) => `<option value="${esc(v)}" ${String(v)===c ? "selected" : ""}>${esc(n)}</option>`;
    openSheet(`<h2>Все группы университета</h2><div class="form"><label>Название или направление<input id="sg_aq" autocomplete="off" value="${esc(AQ.q)}"></label><label>Институт<select id="sg_af">${opt("", "Все", AQ.fac)}${GJ ? GJ.fac.map((x, i) => opt(i, x[0].toUpperCase() + x.slice(1), AQ.fac)).join("") : ""}</select></label><label>Уровень<select id="sg_av">${opt("", "Любой", AQ.lvl)}${GJ ? [...new Set(GJ.all.map(a => a[4]))].map(x => opt(x, x[0].toUpperCase() + x.slice(1), AQ.lvl)).join("") : ""}</select></label></div><div id="sg_al" class="tw:mt-3">${alist()}</div>`); }); }
function openAdd(id){ const a = GJ.all.find(x => String(x[0])===id), g = {year:GJ.year, name:a[1]}; pushSheet(() => openSheet(`<h2>${esc(g.name)}</h2><p>${esc(what(g))}</p><p class="muted">${esc(GJ.fac[a[2]])}</p><div class="form"><label>Какой предмет<input id="sg_as" autocomplete="off" maxlength="250" value="Легкая атлетика"></label></div><div class="btnrow"><button class="btn" data-sg="adda" data-id="${esc(id)}">Добавить</button></div><p id="sg_m" role="status" class="muted"></p>`)); }
async function addAny(b){ const a = GJ.all.find(x => String(x[0])===b.dataset.id), s = $("sg_as").value.trim(); if(!s) return say("Напишите предмет"); b.disabled = true; const r = await putG({year:GJ.year, name:a[1], subj:s, tid:""}); b.disabled = false; if(r.err || !r.id) return say(r.err || "net"); await pull(); closeSheet(() => openOne(r.id)); }
async function mkOne(b){ const x = FOUND[+b.dataset.i]; b.disabled = true; const r = await putG({...x, tid:FT}); b.disabled = false; if(r.err || !r.id) return say(r.err || "net"); await pull(); openOne(r.id); }   // группа из расписания попадает в базу, когда её открыли
let tiP = null; const needT = () => tiP || (tiP = sfetch("gym/teachers.json").then(r => r.json()).then(x => { TI = x || []; const e = $("sg_tl"); if(e) e.innerHTML = tlist(); else redraw(); }).catch(() => { tiP = null; }));
const tlist = () => { const q = TQ.toLowerCase().replace(/ё/g, "е").trim(); if(q.length<3 || !TI) return ""; const r = TI.filter(x => x[1].toLowerCase().replace(/ё/g, "е").includes(q)).slice(0, 30);
  return r.length ? `<div class="list">${r.map(x => `<button class="row" data-sg="tset" data-id="${esc(x[0])}"><span><b>${esc(x[1])}</b><small>${esc(x[2] ? "Кафедра " + x[2] : "кафедра не указана")}</small></span></button>`).join("")}</div>` : `<p class="muted">Не нашли. Проверьте фамилию.</p>`; };
function openTeach(){ TQ = ""; needT();
  pushSheet(() => { openSheet(`<h2>Преподаватель</h2><div class="form"><label>Фамилия<input id="sg_tq" autocomplete="off" value="${esc(TQ)}"></label></div><div id="sg_tl" class="tw:mt-3">${tlist()}</div><p id="sg_m" class="muted"></p>`); }); }
document.addEventListener("input", e => { if(e.target.id==="sg_pq"){ PQ.q = e.target.value; pdraw(); } else if(e.target.id==="sg_tq"){ TQ = e.target.value; const l = $("sg_tl"); if(l) l.innerHTML = tlist(); } else if(e.target.id==="sg_aq"){ AQ.q = e.target.value; adraw(); } });
document.addEventListener("change", e => { const k = {sg_af:"fac", sg_av:"lvl"}[e.target.id]; if(k){ AQ[k] = e.target.value; adraw(); } });
const putG = (g, o={}) => { const x = {...g, ...o}; return call("sl_grp_put", {p_code:code(), p_id:x.id||"", p_name:x.name, p_subj:x.subj, p_tid:x.tid||"", p_year:x.year, p_moodle:x.moodle && x.moodle!==mdA(x) ? x.moodle : "", p_track:!!x.track, p_hid:!!x.hid}); };
const link = (g, zh) => location.origin + location.pathname + "#g=" + g.id + (LS.get("rc") ? "&k=" + encodeURIComponent(LS.get("rc")) : "") + (zh ? "&zh" : "");
/* кодовое слово для записи на курс Moodle лежит рядом с правками (sl_put, номер kw-<группа>), в базе — только шифр.
   Показано студентам — ключ тот же, что у самого словаря (есть у всех, кто открыл его по ссылке); скрыто — ключ из учительского слова */
let KW = {}, TK = null; const RAW = {}, kid = g => "kw-" + g.id;
const kkey = async on => on ? crypto.subtle.importKey("raw", LS.get("key") ? un(LS.get("key")) : await crypto.subtle.digest("SHA-256", te.encode("open")), "AES-GCM", false, ["encrypt","decrypt"]) : (TK && TK.c===code() ? TK : TK = {c:code(), k:await passKey(code(), te.encode("slovar-kw-v1"))}).k;
async function words(){ let ch = false; for(const g of R.rows){ const v = SLED.aux(kid(g)), t = v ? v.c + v.on : ""; if((RAW[g.id]||"")===t) continue; if(v && !v.on && !code()){ if(KW[g.id]){ delete KW[g.id]; ch = true; } continue; }
    try{ if(v){ const [iv, c] = v.c.split(".").map(un); KW[g.id] = {on:!!v.on, w:td.decode(await crypto.subtle.decrypt({name:"AES-GCM", iv}, await kkey(v.on), c))}; } else delete KW[g.id]; RAW[g.id] = t; ch = true; }catch(e){} } if(ch) redraw(); }
async function putW(g, w, on){ const o = KW[g.id] || {w:"", on:false}; if(o.w===w && (!w || o.on===on)) return ""; let v = null; if(w){ const iv = crypto.getRandomValues(new Uint8Array(12)); v = {on, c:[iv, await crypto.subtle.encrypt({name:"AES-GCM", iv}, await kkey(on), te.encode(w))].map(b64).join(".")}; }
  const e = await SLED.auxPut(kid(g), v); if(e) return e; if(v){ KW[g.id] = {w, on}; RAW[g.id] = v.c + v.on; } else { delete KW[g.id]; RAW[g.id] = ""; } return ""; }
const wRow = g => { const w = KW[g.id]; return g.year===yr() && w && w.on ? `<div class="row">${icon("key")}<span><b>${tx("Кодовое слово:","选课密码：")} <span class="tw:select-all">${esc(w.w)}</span></b><small>${tx("Moodle спросит его при первой записи на курс","首次加入课程时 Moodle 会要求输入")}</small></span><button class="btn small ghost" data-sg="cpw" data-id="${g.id}">${tx("Копировать","复制")}</button></div>` : ""; };
/* группы того же курса Moodle: слово у них обычно одно */
const sibs = g => { const F1 = Array.isArray(FOUND) ? FOUND : [], c = g.moodle; return c ? [...R.rows, ...F1.filter(x => !R.rows.some(q => same(q, x))).map(x => ({...x, tid:FT, moodle:mdA(x)}))].filter(x => x.id!==g.id && !x.hid && x.year===g.year && x.moodle===c) : []; };
function openOne(id){ pushSheet(() => { const g = byId(id); if(!g) return openSheet(""); const w = KW[id] || {w:"", on:true}, sb = sibs(g), chk = (i, on, t, sm) => `<label class="tw:mt-2 tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:text-base"><input type="checkbox" id="${i}" class="tw:size-5 tw:shrink-0 tw:accent-[var(--accent)]" ${on ? "checked" : ""}><span>${t}${sm ? `<small class="muted tw:block">${sm}</small>` : ""}</span></label>`;
  openSheet(`<h2>${esc(g.name)}</h2><p>${esc(what(g))}</p>${LA(g.subj) ? "" : `<p class="muted">${esc(g.subj)}</p>`}
    <button class="btn wide" data-sg="copy" data-id="${id}">Скопировать ссылку для студентов</button><button class="btn wide ghost tw:mt-2" data-sg="copy" data-zh="1" data-id="${id}">Ссылка для китайских студентов</button>
    <p class="muted small">Словарь откроется сразу с этой группой и её курсом Moodle.</p>
    <h3>Кодовое слово курса</h3><div class="form"><input id="sg_w" aria-label="Кодовое слово курса" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="${esc(w.w)}" placeholder="для записи на курс в Moodle"></div>
    ${chk("sg_wo", w.on, "Показывать студентам этой группы", "Если выключить, слово будет видно только преподавателю")}
    ${sb.length ? chk("sg_ws", false, "Такое же слово у групп этого курса", sb.map(x => esc(x.name)).join(", ")) : ""}
    <h3>Курс Moodle</h3>${g.moodle ? `<a class="btn wide ghost" href="${esc(g.moodle)}" target="_blank" rel="noopener">Открыть курс</a>` : ""}
    <details class="gext tw:mt-2" ${g.moodle ? "" : "open"}><summary class="${SUM}">${icon("chev","sm")}<span>${g.moodle ? "Заменить ссылку" : "Добавить ссылку"}</span></summary><div class="form"><input id="sg_u" aria-label="Адрес курса" inputmode="url" autocomplete="off" value="${esc(g.moodle)}" placeholder="${MD}course/view.php?id=…"><small class="muted">${g.au ? "Ссылка взята из расписания Герцена. Если она не та, впишите свою." : "Откройте курс в Moodle и скопируйте адрес страницы."}</small></div></details>
    <h3>Учёт времени</h3>${chk("sg_t", g.track, "Записывать, кто и сколько занимался", "Только тех, у кого есть аккаунт словаря и кто сам согласился")}
    ${g.track ? `<button class="btn small ghost tw:mt-2" data-sg="rep1" data-id="${id}">Отчёт этой группы</button>` : ""}
    <div class="btnrow tw:mt-5 tw:flex-wrap"><button class="btn" data-sg="saveg" data-id="${id}">Сохранить</button><button class="btn ghost" data-sg="hide" data-id="${id}">${g.hid ? "Вернуть в список" : "Убрать из списка"}</button></div><p id="sg_m" role="status" class="muted"></p>`); }); }
const mdUrl = v => { v = v.trim(); if(!v) return ""; const m = /^(?:https?:\/\/)?moodle\.herzen\.spb\.ru\/course\/view\.php\?(?:[^#]*&)?id=(\d{1,8})/.exec(v); return m ? MD + "course/view.php?id=" + m[1] : null; };
async function saveG(b){ const g = byId(b.dataset.id), u = mdUrl($("sg_u").value), w = $("sg_w").value.trim(), on = $("sg_wo").checked, tr = $("sg_t").checked, sb = $("sg_ws") && $("sg_ws").checked ? sibs(g) : []; if(u===null) return say("Нужен адрес курса, например " + MD + "course/view.php?id=12345");
  b.disabled = true; say("Сохраняем…"); const go = async () => { if(tr && !R.pub){ const e = await ensureKey(); if(e) return e; } if(u!==g.moodle || tr!==g.track){ const r = await putG(g, {moodle:u, track:tr}); if(r.err) return r.err; }
    let e = ""; if(w!==$("sg_w").defaultValue || on!==$("sg_wo").defaultChecked) e = await putW(g, w, on); if(e) return e; for(const x of sb){ let id = x.id; if(!id){ const r = await putG(x); if(r.err || !r.id) return r.err || "net"; id = r.id; } if(e = await putW({id}, w, on)) return e; } return ""; };
  const e = await go(); b.disabled = false; if(e) return say(e); await pull(); sheetBack(); toast("Сохранено"); }
/* ---------- отчёт ---------- */
const normS = s => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]/g, "");   // как sl_h в базе
const passKey = async (s, salt) => crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:600000, hash:"SHA-256"}, await crypto.subtle.importKey("raw", te.encode(normS(s)), "PBKDF2", false, ["deriveKey"]), {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"]);
let PK = null, LOG = {}, CUR = null, LB = false, LE = "", F = {g:null, d:30, tab:"st"};
const imPriv = s => crypto.subtle.importKey("pkcs8", un(s), EC, false, ["deriveBits"]);
/* ключ отчёта лежит в базе под учительским кодовым словом: ввёл слово — отчёт открыт. Сменили слово в базе — старый ключ им не откроется */
async function ensureKey(){ if(!R.pub) await pull(); if(R.pub) return ""; const k = await crypto.subtle.generateKey(EC, true, ["deriveBits"]), pub = b64(await crypto.subtle.exportKey("raw", k.publicKey)), p8 = await crypto.subtle.exportKey("pkcs8", k.privateKey), salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const r = await call("sl_keys", {p_code:code(), p_pub:pub, p_priv:[salt, iv, await crypto.subtle.encrypt({name:"AES-GCM", iv}, await passKey(code(), salt), p8)].map(b64).join(".")}); if(r.err && r.err!=="have") return r.err; await pull(); return R.pub ? "" : "net"; }
let UL = false;
async function unlock(){ if(UL || !R.pub && !R.rows.some(g => g.track)) return; UL = true; LE = ""; redraw(); try{ const e = await ensureKey(); if(e) throw e; if(!PK || PK.pub!==R.pub){ const r = await call("sl_keys", {p_code:code(), p_pub:null, p_priv:null}); if(r.err) throw r.err;
    const [s, iv, c] = r.priv.split(".").map(un); PK = await imPriv(b64(await crypto.subtle.decrypt({name:"AES-GCM", iv}, await passKey(code(), s), c))); PK.pub = R.pub; } }catch(e){ LE = typeof e==="string" ? e : "Отчёт не открылся. Выйдите и введите кодовое слово заново."; } UL = false; if(LE) redraw(); else loadLog(); }
async function loadLog(){ if(LB) return; LB = true; LE = ""; for(let i = 0; i < 250; i++){ const r = await call("sl_log_get", {p_code:code(), p_up:CUR && CUR.up, p_n:CUR && CUR.n}); if(r.err){ LE = r.err; break; } if(!r.rows.length) break;
    await Promise.all(r.rows.map(async x => { try{ const o = await openFrom(PK, x.blob); if(o.v===1 && o.a && o.g) LOG[x.id] = o; }catch(e){} })); CUR = r.rows[r.rows.length-1]; if(r.rows.length<300) break; } LB = false; redraw(); }
const min = s => s<60 ? "меньше минуты" : s<3600 ? Math.round(s/60) + " мин" : Math.floor(s/3600) + " ч " + Math.round(s%3600/60) + " мин", dt = t => new Date(t).toLocaleString("ru-RU", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"});
const pick = () => Object.values(LOG).filter(o => o.g===F.g && (!F.d || o.s > Date.now() - F.d*864e5));
const sum = L => { const a = {}; L.forEach(o => { for(const id in o.a){ const x = a[id] || (a[id] = [0, 0, 0, new Set()]), y = o.a[id]; x[0] += +y[0]||0; x[1] += +y[1]||0; x[2] += +y[2]||0; x[3].add(o.uid); } }); return a; };
const nm = id => { const it = GYM.item && GYM.item(id); return it ? it.t.replace(/`/g, "") : id; };
const chips = (k, o) => `<div class="pick tw:my-3">${o.map(([v, n]) => `<button class="${String(F[k])===String(v) ? "on" : ""}" data-sg="f" data-k="${k}" data-v="${v}">${n}</button>`).join("")}</div>`;
function repPage(){ if(!PK && !LE) setTimeout(unlock, 0); const G = R.rows.filter(g => g.track || Object.values(LOG).some(o => o.g===g.id)); if(!F.g || !G.some(g => g.id===F.g)) F.g = (G[0]||{}).id; const L = pick(), by = {}; L.forEach(o => { const u = by[o.uid] || (by[o.uid] = {name:o.name, t:0, e:0, a:new Set()}); u.t += +o.t||0; u.e = Math.max(u.e, o.e); Object.keys(o.a).forEach(x => u.a.add(x)); });
    const us = Object.entries(by).sort((a, b) => b[1].t-a[1].t), A = sum(L), T = Object.entries(A).sort((a, b) => b[1][0]-a[1][0]), no = (GYM.items ? GYM.items() : []).filter(i => !i.my && !A[i.id]).length;
    return `${LB || UL ? `<p class="muted">${SPIN} Загружаем…</p>` : LE ? `<p class="muted">${err(LE)}</p>` : ""}${!G.length ? `<div class="${BOX}"><b>Здесь будет видно, кто и сколько занимался</b><p class="tw:mt-1 tw:mb-3">Откройте группу и включите «Учёт времени».</p><button class="btn" data-sg="tm" data-v="g">К группам</button></div>` : `
      <div class="form"><label>Группа<select id="sg_g">${G.map(g => `<option value="${g.id}" ${g.id===F.g ? "selected" : ""}>${esc(g.name)}${LA(g.subj) ? "" : " · " + esc(g.subj)} · ${yl(g.year)}</option>`).join("")}</select></label></div>
      ${chips("d", [[7,"Неделя"],[30,"Месяц"],[0,"Всё время"]])}${chips("tab", [["st","Студенты"],["tm","Термины"]])}
      ${!L.length ? `<p class="muted">За это время никто не занимался.</p>` : F.tab==="st" ? `<div class="list">${us.map(([id, u]) => `<button class="row" data-sg="stu" data-id="${esc(id)}"><span><b>${esc(u.name)}</b><small>${min(u.t)} · статей: ${u.a.size} · последний заход ${dt(u.e)}</small></span>${icon("chev","sm muted")}</button>`).join("")}</div>`
        : `<p class="muted">Не открывал никто: ${no}</p><div class="list">${T.slice(0, 60).map(([id, x]) => `<button class="row" data-gopen="${esc(id)}"><span><b>${esc(nm(id))}</b><small>студентов: ${x[3].size} · ${min(x[0])}</small></span></button>`).join("")}</div>`}`}
      ${G.length ? `<p class="muted small tw:mt-6">Время идёт, только пока словарь на экране и им пользуются. Это не доказывает, что студент читал.</p>` : ""}`; }
function openStu(uid){ pushSheet(() => { const L = pick().filter(o => String(o.uid)===uid).sort((a, b) => b.s-a.s); if(!L.length) return openSheet(""); const T = Object.entries(sum(L)).sort((a, b) => b[1][0]-a[1][0]), q = [...new Set([].concat(...L.map(o => o.q||[])))];
  openSheet(`<h2>${esc(L[0].name)}</h2><p class="muted">Имя студент вписал сам, когда создавал аккаунт</p><h3>Когда открывали словарь</h3><div class="list">${L.slice(0, 40).map(o => `<div class="row"><span><b>${dt(o.s)}</b><small>${min(o.t)} · статей: ${Object.keys(o.a).length}</small></span></div>`).join("")}</div>
    <h3>Какие статьи</h3><div class="list">${T.slice(0, 80).map(([id, x]) => `<button class="row" data-gopen="${esc(id)}"><span><b>${esc(nm(id))}</b><small>${min(x[0])} · открытий: ${x[1]}${x[2] ? ` · прослушиваний: ${x[2]}` : ""}</small></span></button>`).join("")}</div>${q.length ? `<h3>Что искали</h3><p>${q.slice(0, 60).map(esc).join(", ")}</p>` : ""}`); }); }
document.addEventListener("change", e => { if(e.target.id==="sg_g"){ F.g = e.target.value; redraw(); } });

document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-sg]"); if(!b) return; const k = b.dataset.sg, id = b.dataset.id, d = b.dataset;
  if(k==="pick") openPick(); else if(k==="mygrp") choose(d.name); else if(k==="pf"){ PQ[d.k] = PQ[d.k]===d.v ? "" : d.v; refreshSheet(); } else if(k==="trk") openTrk(); else if(k==="trk1") trk1(); else if(k==="trk0"){ flush(); S = null; LS.set("trk", false); closeSheet(() => render()); }
  else if(k==="tm") setMode(d.v); else if(k==="rep1") closeSheet(() => setMode("r", id)); else if(k==="fo"){ FO[d.k] = FO[d.k]===d.v ? "" : d.v; redraw(); } else if(k==="cpw") copyText((KW[id]||{}).w || "", b); else if(k==="tchg") openTeach(); else if(k==="again") loadSched(); else if(k==="mk") mkOne(b); else if(k==="allg") openAll(); else if(k==="alpick") openAdd(id); else if(k==="adda") addAny(b); else if(k==="one") openOne(id);
  else if(k==="tset"){ const t = TI.find(x => String(x[0])===id); LS.set("teach", {id, name:t[1]}); sheetBack(); setTimeout(loadSched, 150); }
  else if(k==="copy"){ copyText(link(byId(id), d.zh), b); }
  else if(k==="saveg") saveG(b); else if(k==="hide"){ const g = byId(id); b.disabled = true; putG(g, {hid:!g.hid}).then(async r => { b.disabled = false; if(r.err) return say(r.err); await pull(); sheetBack(); }); }
  else if(k==="f"){ F[d.k] = d.k==="d" ? +d.v : d.v; redraw(); } else if(k==="stu") openStu(id); });
window.SLG = {flush, group:curName, wrap, words, top:() => `<div id="sg_top">${top()}</div>`, bottom, setup, door, start(g){ if(g){ const m = LS.get("my", []); if(!m.includes(g)) LS.set("my", [...m, g]); }
  LS.del("user"); LS.del("mc"); const p = pull(); p.then(drain); if(LS.get("my", []).length || Object.keys(myG()).length) loadG();
  if(!g && !code() && !LS.get("asked") && !Object.keys(myG()).length && !LS.get("my", []).length) Promise.all([p, loadG()]).then(() => { if(LS.get("asked") || $("modal").classList.contains("open") || (history.state||{}).gym) return; LS.set("asked", true); openPick(); }); }};   // первый заход: сразу спрашиваем группу, один раз
})();
