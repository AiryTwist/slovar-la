/* «Словарь ЛА»: группы и ссылки на Moodle, вход студента через Moodle, учёт времени и отчёт.
   Пароль: уходит с телефона сразу в Moodle (login/token.php), у нас не хранится ни он, ни ключ Moodle — только имя и логин на самом телефоне.
   Учёт: телефон шифрует сводку захода открытым ключом (ECDH P-256 + AES-GCM); закрытый ключ лежит в базе под учительским кодовым словом. База — scripts/slovar2.sql.
   Учёт идёт, только если учитель включил его для группы, а студент вошёл и согласился. */
(function(){
const tx = (r, z) => Z() ? z : r, MD = "https://moodle.herzen.spb.ru/", te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ""; new Uint8Array(u).forEach(x => s += String.fromCharCode(x)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, "0")).join("");
const call = async (f, a) => { try{ return await rpc(f, a); }catch(e){ return {err:"net"}; } };
const ERR = {net:["Нет связи. Проверьте интернет и попробуйте ещё раз","没有网络，请检查后再试"], code:["Код для правок больше не подходит. Войдите заново"], wait:["Слишком много неверных попыток. Подождите 15 минут"], bad:["Не получилось сохранить: проверьте название и ссылку"], dup:["Такая группа уже есть"], full:["Слишком много групп"], have:["Отчёт уже настроен. Откройте его ещё раз"]};
const err = k => { const e = ERR[k]; return e ? tx(e[0], e[1] || e[0]) : k; }, say = (k, id) => { const m = $(id || "sg_m"); if(m) m.textContent = k ? err(k) : ""; };
const yr = (d = new Date()) => d.getFullYear() - (d.getMonth() < 7 ? 1 : 0), yl = y => `${y}/${String(y+1).slice(2)}`;   // учебный год: с августа
const code = () => (LS.get("slMe") || {}).code, byId = id => R.rows.find(g => g.id===id);
let R = LS.get("grps", null) || {pub:null, rows:[]}, U = LS.get("user", null), TMP = null, busy = false;   // U — {id, name, login}; TMP — ключ Moodle учителя, только до закрытия страницы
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

/* ---------- Moodle ---------- */
async function mdLogin(login, pw){   // → ключ; пароль дальше этой функции не идёт
  let r; try{ r = await (await fetch(MD + "login/token.php", {method:"POST", credentials:"omit", referrerPolicy:"no-referrer", body:new URLSearchParams({username:login, password:pw, service:"moodle_mobile_app"})})).json(); }catch(e){ throw "net"; }
  if(r.token) return r.token; throw r.errorcode==="invalidlogin" ? tx("Логин или пароль не подошли", "账号或密码不正确") : tx("Moodle не пустил: зайдите сначала на сам сайт Moodle и проверьте, нет ли там сообщений", "Moodle 拒绝登录：请先在 Moodle 网站登录，看看有没有提示");
}
async function md(token, fn, a){ let r; try{ r = await (await fetch(MD + "webservice/rest/server.php", {method:"POST", credentials:"omit", referrerPolicy:"no-referrer", body:new URLSearchParams({wstoken:token, wsfunction:fn, moodlewsrestformat:"json", ...a})})).json(); }catch(e){ throw "net"; } if(r && r.errorcode) throw tx("Moodle не ответил как надо. Попробуйте позже", "Moodle 没有正确响应，请稍后再试"); return r; }
/* настоящая форма: браузер узнаёт вход, предлагает сохранить пароль и дальше вставляет сам. Адрес общий с «Расписанием», поэтому в списке браузера могут быть оба пароля */
const mdForm = b => `<form class="form" data-mdform novalidate><p class="tw:m-0 tw:text-base">${tx("Логин и пароль те же, что и от Moodle.","账号和密码与 Moodle 相同。")}</p><label>${tx("Логин","账号")}<input id="sg_l" name="username" type="text" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false"></label><label>${tx("Пароль","密码")}<input id="sg_p" name="password" type="password" autocomplete="current-password"></label>${b}<p id="sg_m" role="status" class="muted"></p></form>`;
document.addEventListener("submit", e => { if(e.target.matches("[data-mdform]")) e.preventDefault(); });   // вход идёт по нажатию кнопки, Enter нажимает её же
function pwKeep(l, p){ try{ if(window.PasswordCredential) navigator.credentials.store(new PasswordCredential({id:l, name:l + " · Moodle", password:p})).catch(() => {}); }catch(e){} document.querySelectorAll("[data-mdform]").forEach(f => f.remove()); }   // сохранять или нет — спрашивает сам браузер; форму убираем, чтобы пароль не остался на странице

/* ---------- студент ---------- */
const courseId = u => (/[?&]id=(\d+)/.exec(u||"")||[])[1];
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
  if(!md1.length && (nm || now.length)){ const g = now[0] || {name:nm, year:y}; h = `<div class="${BOX}"><b>${esc(g.name)}</b><small class="tw:block tw:text-sm tw:text-[var(--muted)]">${esc(what(g))}</small><p class="tw:mt-2 tw:mb-0 tw:text-sm">${tx("Ссылку на Moodle преподаватель ещё не добавил. Она появится здесь сама.","老师还没有添加 Moodle 链接，添加后会自动显示在这里。")}</p></div>`; }
  if(!nm && !now.length && !code()) h = `<div class="${BOX}"><b>${tx("В какой вы группе?","你在哪个班？")}</b><p class="tw:mt-1 tw:mb-3 tw:text-sm tw:text-[var(--muted)]">${tx("Выберите группу, и здесь будет ссылка на ваш курс в Moodle.","选择班级后，这里会显示你的 Moodle 课程链接。")}</p><button class="btn wide" data-sg="pick">${tx("Выбрать группу","选择班级")}</button></div>`;
  const mc = LS.get("mc"), have = new Set(m.map(g => courseId(g.moodle))), rest = (mc || []).filter(c => !have.has(String(c.id))), la = rest.filter(c => LAC(c.name));
  if(la.length || old.length) h += `<h3>${md1.length || !la.length ? tx("Прошлые курсы Moodle","往期 Moodle 课程") : tx("Мои курсы Moodle","我的 Moodle 课程")}</h3><div class="list">${old.map(mdRow).join("")}${la.map(mcRow).join("")}</div>`;
  // ссылки приходят по группе сами; вход нужен, только если их нет или включён учёт
  if(canTrack()) h += `<button class="btn wide ghost tw:mb-3" data-sg="login">${tx("Показывать занятия преподавателю","让老师看到我的学习")}</button>`; else if(!mc && !md1.length && !old.length && (nm || !code())) h += `<button class="btn wide ghost tw:mb-3" data-sg="login">${tx("Найти мой курс через Moodle","通过 Moodle 查找我的课程")}</button>`;
  return h;
}
/* вход нужен студенту ради ссылок на свои курсы; учёт — отдельная галочка и только там, где учитель его включил */
const LAC = n => /л[её]гк\S*\s+атлет/i.test(n);
const mcRow = c => `<a class="row tw:no-underline tw:text-[var(--ink)]" href="${MD}course/view.php?id=${+c.id}" target="_blank" rel="noopener">${icon("globe")}<span><b>${esc(c.name)}</b></span>${icon("chev","sm muted")}</a>`;
const canTrack = () => !(U && U.ok) && !!R.pub && mine().some(g => g.track);
/* преподаватель (вошёл по кодовому слову): сверху три вкладки, первой — группы. Студенты этого не видят */
const mode = () => LS.get("tm") || "g";
function wrap(h){ if(!code() || (history.state||{}).gym) return h; const m = mode();
  return `<div class="seg tw:mb-4">${[["g","Группы"],["r","Отчёт"],["d","Словарь"]].map(([k, n]) => `<button data-sg="tm" data-v="${k}" class="${m===k ? "on" : ""}" aria-pressed="${m===k}">${n}</button>`).join("")}</div>` + (m==="d" ? h : `<div id="sg_page">${page()}</div>`); }
const page = () => mode()==="r" ? repPage() : grpPage();
function setMode(m, g){ LS.set("tm", m); if(g) F.g = g; if(m==="r") unlock(); else if(m==="g") pull(); render(); scrollTo(0, 0); }
const bottom = () => (code() ? SLED.row() : "") + insRow();
/* группа и Moodle — в окне аккаунта (человечек слева вверху), есть он или нет */
function setup(){ if(code()) return `<div class="list"><button class="row" data-sl="out">${icon("user")}<span><b>Выйти из режима преподавателя</b><small>${esc((LS.get("slMe")||{}).who||"")}</small></span></button></div>`; const nm = curName(), row = (k, ic, a, b) => `<button class="row" data-sg="${k}">${icon(ic)}<span><b>${a}</b><small>${b}</small></span>${icon("chev","sm muted")}</button>`;
  return `<div class="list">${row("pick", "groups", tx("Моя группа","我的班级"), nm ? esc(nm) : tx("Не выбрана","未选择"))}${U ? row("me", "user", esc(U.name), tx("Вход выполнен","已登录")) : row("login", "user", tx("Мои курсы Moodle","我的 Moodle 课程"), tx("Войти и показать ссылки","登录后显示链接"))}</div>`; }
const door = () => code() || Z() ? "" : `<p class="tw:mt-8 tw:mb-0 tw:text-center"><button data-sl="enter" class="tw:min-h-11 tw:border-0 tw:bg-transparent tw:px-3 tw:text-sm tw:text-[var(--muted)]">Вход для преподавателя</button></p>`;

/* выбор группы студентом: сначала группы учителя, по курсу и форме; остальные группы вуза — поиском */
let PQ = {q:"", c:"", f:""};
const pinf = g => { const d = IX[g.year + "|" + nrm(g.name)] || []; return {c:(/^\s*(\d)/.exec(d[0]||g.name)||[])[1] || "", f:d[2] || (/^\s*\d\s*з/i.test(g.name) ? "заочная" : "очная")}; };
function pown(){ const y = yr(), m = {}; [...((GJ && GJ.t[TEACH0]) || []).filter(x => x[0]===y && LA(x[2])).map(x => ({year:y, name:x[1]})), ...R.rows.filter(g => !g.hid && g.year===y)].forEach(g => { m[nrm(g.name)] = m[nrm(g.name)] || {year:y, name:g.name}; }); return Object.values(m).sort((a, b) => a.name.localeCompare(b.name, "ru")); }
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
/* второй способ — аккаунт приложения «Расписание»: та же база и та же проверка, что в app.js (acLogin). Пароль с телефона не уходит, уходит только отпечаток */
let LT = "m", OKC = false;
const rAcct = () => { try{ const a = JSON.parse(localStorage.getItem("acct")); return a && a.id && a.name && a.v ? a : null; }catch(e){ return null; } };   // «Расписание» на этом же телефоне: адрес общий, память тоже
const pb = async (s, salt, n, bits) => new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2", salt:te.encode(salt), iterations:n, hash:"SHA-256"}, await crypto.subtle.importKey("raw", te.encode(s), "PBKDF2", false, ["deriveBits"]), bits)), hx = u => [...u].map(b => b.toString(16).padStart(2, "0")).join("");
async function rCheck(id, v){ const r = await call("v_load", {p_id:id, p_vpw:v}); if(!Array.isArray(r)) throw "net"; if(!r.length) throw tx("Имя или пароль не подошли","姓名或密码不正确"); }
async function rLogin(name, pw){ const n = name.toLowerCase().replace(/ё/g,"е").replace(/[^a-zа-я0-9一-鿿]+/g," ").trim().split(/\s+/).filter(Boolean).sort().join(" "); let id = "h:" + hx(await pb(n, "raspisanie-acct-v1", 100000, 256)), salt = await call("v_salt", {p_id:id}); if(salt===null) salt = await call("v_salt", {p_id:id = n});
  if(salt && salt.err) throw "net"; if(!salt) throw tx("Такого аккаунта нет. Имя должно быть как в «Расписании»","没有这个账号，姓名要与“课程表”中的一致"); await rCheck(id, hx((await pb(pw, salt + "|pw", 200000, 512)).slice(0, 32))); return {id, name:name.trim()}; }
const rId = async id => "r" + hx(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("slovar|" + id)))).slice(0, 16);   // в отчёт идёт свой номер, а не номер аккаунта
async function enterR(a){ U = {id:await rId(a.id), name:a.name, login:"", src:"r", ok:true, at:Date.now()}; LS.set("user", U); document.querySelectorAll("[data-mdform]").forEach(f => f.remove()); closeSheet(() => { toast(tx("Вы вошли","登录成功")); render(); }); }
const okC = () => { if($("sg_ok") && $("sg_ok").checked) return true; say(tx("Этот вход нужен только для учёта: отметьте согласие или закройте окно","这种登录只用于学习记录：请勾选同意，或关闭窗口")); };
async function oneTap(b){ if(!okC()) return; const a = rAcct(); if(!a) return; b.disabled = true; say(tx("Проверяем…","正在验证…")); try{ await rCheck(a.id, a.v); await enterR(a); }catch(e){ say(e); b.disabled = false; } }
const rForm = b => `<form class="form" data-mdform novalidate><label>${tx("Фамилия и имя, как в «Расписании»","姓名（与“课程表”中一致）")}<input id="sg_l" name="username" type="text" autocomplete="username" autocapitalize="words" autocorrect="off" spellcheck="false"></label><label>${tx("Пароль от «Расписания»","“课程表”密码")}<input id="sg_p" name="password" type="password" autocomplete="current-password"></label>${b}<p id="sg_m" role="status" class="muted"></p></form>`;
let CT = false;   // показывать ли в окне входа галочку учёта
function openLogin(){ CT = canTrack(); LT = CT && LS.get("mc") && rAcct() ? "r" : "m"; OKC = false; pushSheet(() => { const a = rAcct(), btns = `<div class="btnrow"><button class="btn" type="submit" data-sg="dologin">${tx("Войти","登录")}</button><button class="btn ghost" type="button" data-act="close">${tx("Без входа","不登录")}</button></div>`; openSheet(`<h2>${LT==="r" ? tx("Вход","登录") : tx("Мои курсы Moodle","我的 Moodle 课程")}</h2>
  ${CT ? `<div class="seg tw:mt-3">${[["m","Moodle"],["r",tx("«Расписание»","课程表")]].map(([k, n]) => `<button data-sg="lt" data-v="${k}" class="${LT===k ? "on" : ""}" aria-pressed="${LT===k}">${n}</button>`).join("")}</div>` : ""}
  <p>${LT==="m" ? tx("Войдите, и на главной появятся ссылки на ваши курсы, нынешние и прошлые. Пароль уходит сразу в Moodle, словарь его не сохраняет.","登录后，首页会显示你现在和以前的课程链接。密码直接发送到 Moodle，词典不会保存。") : tx("Этот вход нужен только для учёта занятий. Ссылки на курсы даёт вход через Moodle.","这种登录只用于学习记录。要显示课程链接，请用 Moodle 登录。")}</p>
  ${CT ? `<div class="tw:my-3 tw:rounded-2xl tw:bg-[var(--card2)] tw:p-3 tw:text-base tw:leading-6"><label class="tw:flex tw:min-h-11 tw:items-center tw:gap-2 tw:font-semibold"><input type="checkbox" id="sg_ok" ${OKC ? "checked" : ""}><span>${tx("Показывать мои занятия преподавателю","让老师看到我的学习情况")}</span></label>${tx("Преподаватель увидит ваше имя, когда вы открывали словарь, какие статьи смотрели и сколько минут, что слушали и что искали. Записи хранятся зашифрованными около года.","老师可以看到你的姓名、打开词典的时间、看了哪些词条、看了多少分钟、听了什么、搜索了什么。记录加密保存约一年。")} ${LT==="m" ? tx("Без галочки ничего не записывается, а ссылки всё равно появятся.","不勾选就不会记录，课程链接照样显示。") : ""}</div>` : ""}
  ${LT==="m" ? mdForm(btns) : a ? `<button class="btn wide" data-sg="onetap">${tx("Войти как ","以此账号登录：")}${esc(a.name)}</button><p id="sg_m" role="status" class="muted"></p>` : rForm(btns)}`); }); }
async function doLogin(b){
  if(LT==="r" && !okC()) return; const l = $("sg_l").value.trim(), p = $("sg_p").value; if(!l || !p) return say(tx("Введите логин и пароль","请输入账号和密码"));
  b.disabled = true; say(tx("Проверяем…","正在验证…"));
  try{ if(LT==="r"){ await enterR(await rLogin(l, p)); return; }
    const t = await mdLogin(l, p); const i = await md(t, "core_webservice_get_site_info", {}), cs = await md(t, "core_enrol_get_users_courses", {userid:i.userid}), ok = !!($("sg_ok") && $("sg_ok").checked);
    LS.set("mc", cs.filter(c => LAC(c.fullname)).map(c => ({id:c.id, name:c.fullname})).sort((a, b) => b.id-a.id)); if(ok || !U || U.src!=="r") U = {id:i.userid, name:i.fullname, login:i.username, ok:ok || !!(U && U.ok && U.id===i.userid), at:Date.now()}; LS.set("user", U);
    const ids = new Set(cs.map(c => String(c.id))), my = new Set(LS.get("my", [])); R.rows.forEach(g => { if(!g.hid && g.moodle && ids.has(courseId(g.moodle))) my.add(g.id); }); LS.set("my", [...my]);   // группы — по курсам, на которые студент записан
    pwKeep(l, p); closeSheet(() => { ACC.offer(); toast(LS.get("mc").length ? tx("Курсы загружены","课程已加载") : tx("Вы вошли, но лёгкой атлетики в ваших курсах нет","已登录，但你的课程中没有田径")); render(); });
  }catch(e){ say(typeof e==="string" ? e : "net"); } b.disabled = false; }
function openMe(){ pushSheet(() => openSheet(`<h2>${esc(U.name)}</h2><p class="muted">${U.src==="r" ? tx("Аккаунт «Расписания»","“课程表”账号") : esc(U.login)}</p><p>${U.ok ? tx("Преподаватель видит ваши занятия. После выхода учёт на этом телефоне прекратится.","老师可以看到你的学习情况。退出后，本手机不再记录。") : tx("Учёт занятий выключен, ничего не записывается.","未开启学习记录。")}</p><div class="btnrow tw:flex-wrap"><button class="btn" data-sg="login">${tx("Обновить мои курсы","更新我的课程")}</button><button class="btn ghost" data-sg="logout">${tx("Выйти","退出")}</button></div>`)); }

/* ---------- учёт времени ---------- */
let S = null, last = Date.now(), dirty = false, sent = 0, qT = 0; const PUBK = {};
const tracked = () => { if(!U || !U.ok || !R.pub) return null; const g = mine().filter(x => x.track).sort((a, b) => b.year-a.year)[0]; return g || null; };
["pointerdown","keydown","scroll","touchmove"].forEach(k => addEventListener(k, () => { last = Date.now(); }, {passive:true, capture:true}));
const ses = () => { const g = tracked(); if(!g) return S = null; const now = Date.now();
  if(!S || S.g!==g.id || S.uid!==U.id || now - S.e > 30*60e3 || new Date(now).getDate()!==new Date(S.s).getDate()){ if(S && dirty) push(S); S = {v:1, k:hex(16), g:g.id, uid:U.id, name:U.name, login:U.login, s:now, e:now, t:0, a:{}, q:[]}; } return S; };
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
const stat = g => { const w = KW[g.id]; return [g.moodle || mdA(g) ? "" : "нет ссылки на Moodle", w && w.w ? (w.on ? "слово видят студенты" : "слово скрыто") : LA(g.subj) && g.year===yr() ? "кодовое слово не вписано" : "", g.track ? "учёт включён" : ""].filter(Boolean).join(" · "); };
const grow1 = g => `<button class="row" ${g.id ? `data-sg="one" data-id="${g.id}"` : `data-sg="mk" data-i="${g.i}"`}><span><b>${esc(g.name)}</b><small>${stat(g)}</small></span>${icon("chev","sm muted")}</button>`;
const LA = s => /л[её]гк\S* атлет/i.test(s);
/* группы одного курса, формы и направления — одним блоком: у них обычно общий курс Moodle */
function blocks(L){ const B = {}; L.forEach(g => { (B[what(g)] = B[what(g)] || []).push(g); }); const w = k => (/заочно/.test(k) ? 10 : 0) + (parseInt(k) || 9);
  return Object.keys(B).sort((a, b) => w(a)-w(b) || a.localeCompare(b, "ru")).map(k => { const i = k.indexOf(". "), [a, b] = i<0 ? [k, ""] : [k.slice(0, i), k.slice(i+2)]; return `<div class="tw:mt-5 tw:mb-2 tw:px-1"><b class="tw:block tw:text-base">${esc(a)}</b>${b ? `<small class="muted">${esc(b)}</small>` : ""}</div><div class="list">${B[k].sort((x, y) => x.name.localeCompare(y.name, "ru")).map(grow1).join("")}</div>`; }).join(""); }
const bySubj = L => [...new Set(L.map(g => g.subj))].sort((a, b) => a.localeCompare(b, "ru")).map(s => `<h3>${esc(s)}</h3>${blocks(L.filter(g => g.subj===s))}`).join("");
const SUM = "tw:flex tw:min-h-11 tw:cursor-pointer tw:list-none tw:items-center tw:gap-2 tw:font-semibold tw:text-[var(--accent)]";
const fold = (n, h) => `<details class="gext"><summary class="${SUM}">${icon("chev","sm")}<span>${n}</span></summary>${h}</details>`;
let FO = "";
function grpPage(){ const t = teach(); if(FT!==t.id) setTimeout(loadSched, 0); needT();
  const F1 = Array.isArray(FOUND) ? FOUND.map((x, i) => ({...x, i})) : [], shown = R.rows.filter(g => !g.hid), hid = R.rows.filter(g => g.hid), isMine = g => g.tid===t.id || F1.some(x => same(g, x));
  const M = [...shown.filter(isMine), ...F1.filter(x => !R.rows.some(g => same(g, x)))], cy = Math.max(yr(), ...M.map(g => g.year)), now = M.filter(g => g.year===cy), rest = shown.filter(g => !isMine(g) && g.year===cy), old = [...M, ...shown.filter(g => !isMine(g))].filter(g => g.year<cy), oy = [...new Set(old.map(g => g.year))].sort((a, b) => b-a);
  const la = now.filter(g => LA(g.subj)), oth = now.filter(g => !LA(g.subj)), fm = g => /заочно/.test(what(g)) ? "z" : "o", two = new Set(la.map(fm)).size>1, L = two && FO ? la.filter(g => fm(g)===FO) : la;
  return `<h2 class="tw:mt-0 tw:mb-1">Лёгкая атлетика, ${yl(cy)}</h2><p class="muted tw:mt-0">${esc(tname())}</p>
    ${FOUND==="wait" ? `<p class="muted" role="status">${SPIN} Загружаем группы…</p>` : FOUND==="err" ? `<p class="muted">Сайт Герцена не ответил.</p><button class="btn small ghost" data-sg="again">Попробовать ещё раз</button>` : ""}
    ${two ? `<div class="pick tw:my-3">${[["","Все"],["o","Очные"],["z","Заочные"]].map(([k, n]) => `<button class="${FO===k ? "on" : ""}" aria-pressed="${FO===k}" data-sg="fo" data-v="${k}">${n}</button>`).join("")}</div>` : ""}
    ${L.length ? blocks(L) : Array.isArray(FOUND) ? `<p class="muted">В расписании на этот год лёгкой атлетики нет.</p>` : ""}
    ${rest.length ? `<h3>Добавлены вручную</h3>${blocks(rest)}` : ""}
    <button class="btn wide ghost tw:my-5" data-sg="allg">Добавить другую группу</button><p id="sg_m" role="status" class="muted"></p>
    ${oth.length ? fold(`Другие предметы · ${oth.length}`, bySubj(oth)) : ""}${old.length ? fold("Прошлые годы", oy.map(y => `<h3>${yl(y)}</h3>${bySubj(old.filter(g => g.year===y))}`).join("")) : ""}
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
let SUG = {};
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
function openOne(id){ pushSheet(() => { const g = byId(id); if(!g) return openSheet(""); const s = SUG[id], w = KW[id] || {w:"", on:true}, sb = sibs(g), chk = (i, on, t, sm) => `<label class="tw:mt-2 tw:flex tw:min-h-11 tw:items-center tw:gap-3 tw:text-base"><input type="checkbox" id="${i}" class="tw:size-5 tw:shrink-0 tw:accent-[var(--accent)]" ${on ? "checked" : ""}><span>${t}${sm ? `<small class="muted tw:block">${sm}</small>` : ""}</span></label>`;
  openSheet(`<h2>${esc(g.name)}</h2><p>${esc(what(g))}</p>${LA(g.subj) ? "" : `<p class="muted">${esc(g.subj)}</p>`}
    <button class="btn wide" data-sg="copy" data-id="${id}">Скопировать ссылку для студентов</button><button class="btn wide ghost tw:mt-2" data-sg="copy" data-zh="1" data-id="${id}">Ссылка для китайских студентов</button>
    <p class="muted small">Словарь откроется сразу с этой группой и её курсом Moodle.</p>
    <h3>Кодовое слово курса</h3><div class="form"><input id="sg_w" aria-label="Кодовое слово курса" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="${esc(w.w)}" placeholder="для записи на курс в Moodle"></div>
    ${chk("sg_wo", w.on, "Показывать студентам этой группы", "Если выключить, слово будет видно только преподавателю")}
    ${sb.length ? chk("sg_ws", false, "Такое же слово у групп этого курса", sb.map(x => esc(x.name)).join(", ")) : ""}
    <h3>Курс Moodle</h3>${g.moodle ? `<a class="btn wide ghost" href="${esc(g.moodle)}" target="_blank" rel="noopener">Открыть курс</a>` : ""}
    <details class="gext tw:mt-2" ${!g.moodle || s ? "open" : ""}><summary class="${SUM}">${icon("chev","sm")}<span>${g.moodle ? "Заменить ссылку" : "Добавить ссылку"}</span></summary><div class="form"><input id="sg_u" aria-label="Адрес курса" inputmode="url" autocomplete="off" value="${esc(g.moodle)}" placeholder="${MD}course/view.php?id=…"><small class="muted">${g.au ? "Ссылка взята из расписания Герцена. Если она не та, впишите свою." : "Нажмите «Найти в Moodle» или откройте курс в Moodle и скопируйте адрес страницы."}</small></div>
    <button class="btn small ghost tw:mt-2" data-sg="find" data-id="${id}">Найти в Moodle</button>
    ${s==="wait" ? `<p class="muted">${SPIN} Ищем…</p>` : s ? (s.length ? `<p class="tw:mt-3">Нажмите на нужный курс:</p><div class="list">${s.map(c => `<button class="row" data-sg="use" data-u="${c.id}"><span><b>${esc(c.name)}</b><small>${esc(c.who)}</small></span></button>`).join("")}</div>` : `<p class="muted">Похожих курсов не нашли. Скопируйте адрес курса из Moodle.</p>`) : ""}</details>
    <h3>Учёт времени</h3>${chk("sg_t", g.track, "Записывать, кто и сколько занимался", "Только тех, кто вошёл и сам отметил согласие")}
    ${g.track ? `<button class="btn small ghost tw:mt-2" data-sg="rep1" data-id="${id}">Отчёт этой группы</button>` : ""}
    <div class="btnrow tw:mt-5 tw:flex-wrap"><button class="btn" data-sg="saveg" data-id="${id}">Сохранить</button><button class="btn ghost" data-sg="hide" data-id="${id}">${g.hid ? "Вернуть в список" : "Убрать из списка"}</button></div><p id="sg_m" role="status" class="muted"></p>`); }); }
const mdUrl = v => { v = v.trim(); if(!v) return ""; const m = /^(?:https?:\/\/)?moodle\.herzen\.spb\.ru\/course\/view\.php\?(?:[^#]*&)?id=(\d{1,8})/.exec(v); return m ? MD + "course/view.php?id=" + m[1] : null; };
async function saveG(b){ const g = byId(b.dataset.id), u = mdUrl($("sg_u").value), w = $("sg_w").value.trim(), on = $("sg_wo").checked, tr = $("sg_t").checked, sb = $("sg_ws") && $("sg_ws").checked ? sibs(g) : []; if(u===null) return say("Нужен адрес курса, например " + MD + "course/view.php?id=12345");
  b.disabled = true; say("Сохраняем…"); const go = async () => { if(tr && !R.pub){ const e = await ensureKey(); if(e) return e; } if(u!==g.moodle || tr!==g.track){ const r = await putG(g, {moodle:u, track:tr}); if(r.err) return r.err; }
    let e = ""; if(w!==$("sg_w").defaultValue || on!==$("sg_wo").defaultChecked) e = await putW(g, w, on); if(e) return e; for(const x of sb){ let id = x.id; if(!id){ const r = await putG(x); if(r.err || !r.id) return r.err || "net"; id = r.id; } if(e = await putW({id}, w, on)) return e; } return ""; };
  const e = await go(); b.disabled = false; if(e) return say(e); await pull(); sheetBack(); toast("Сохранено"); }
const W = s => s.toLowerCase().replace(/ё/g, "е").split(/[^a-zа-я0-9]+/).filter(x => x.length>3 && !/^(модуль|основы|теория|методика)$/.test(x));
async function find(id){ const g = byId(id); if(!TMP){ pushSheet(() => openSheet(`<h2>Вход в Moodle</h2><p>Нужен один раз, чтобы найти ваши курсы. Пароль уходит сразу в Moodle, словарь его не сохраняет.</p>${mdForm(`<div class="btnrow"><button class="btn" data-sg="tlogin" data-id="${id}">Войти и найти</button></div>`)}`)); return; }
  SUG[id] = "wait"; refreshSheet(); const sur = tname().split(" ")[0], w = W(g.subj), gm = /([А-ЯЁа-яё]+)_?\S*?-(\d)/.exec(g.name);
  try{ const [own, all] = await Promise.all([md(TMP.t, "core_enrol_get_users_courses", {userid:TMP.id}), md(TMP.t, "core_course_search_courses", {criterianame:"search", criteriavalue:w.slice(0, 3).join(" ") || g.subj, perpage:100})]), m = {};
    (all.courses||[]).forEach(c => { m[c.id] = {id:c.id, name:c.fullname, who:[...new Set((c.contacts||[]).map(x => x.fullname))].join(", "), own:0}; }); own.forEach(c => { m[c.id] = Object.assign(m[c.id] || {id:c.id, name:c.fullname, who:""}, {own:1}); });
    SUG[id] = Object.values(m).map(c => { const cw = W(c.name).map(x => x.slice(0, 5)), hit = w.filter(x => cw.includes(x.slice(0, 5))).length / (w.length||1); return {...c, s:hit < .5 ? 0 : hit + (sur && (c.name + c.who).includes(sur) ? 1 : 0) + c.own*.5 + (gm && new RegExp(gm[1] + "\\D{0,4}" + gm[2], "i").test(c.name) ? .6 : 0) + c.id/1e6}; }).filter(c => c.s).sort((a, b) => b.s-a.s).slice(0, 8);   // при равных — более новый курс
  }catch(e){ SUG[id] = null; TMP = null; refreshSheet(); return say(e); } refreshSheet(); }
async function tLogin(b){ const l = $("sg_l").value.trim(), p = $("sg_p").value; if(!l || !p) return say("Введите логин и пароль"); b.disabled = true; say("Проверяем…"); try{ const t = await mdLogin(l, p), i = await md(t, "core_webservice_get_site_info", {}); TMP = {t, id:i.userid}; pwKeep(l, p); sheetBack(); setTimeout(() => find(b.dataset.id), 150); }catch(e){ b.disabled = false; say(e); } }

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
  openSheet(`<h2>${esc(L[0].name)}</h2><p class="muted">${L[0].login ? "Moodle, логин " + esc(L[0].login) : "Аккаунт «Расписания»: имя студент вписал сам"}</p><h3>Когда открывали словарь</h3><div class="list">${L.slice(0, 40).map(o => `<div class="row"><span><b>${dt(o.s)}</b><small>${min(o.t)} · статей: ${Object.keys(o.a).length}</small></span></div>`).join("")}</div>
    <h3>Какие статьи</h3><div class="list">${T.slice(0, 80).map(([id, x]) => `<button class="row" data-gopen="${esc(id)}"><span><b>${esc(nm(id))}</b><small>${min(x[0])} · открытий: ${x[1]}${x[2] ? ` · прослушиваний: ${x[2]}` : ""}</small></span></button>`).join("")}</div>${q.length ? `<h3>Что искали</h3><p>${q.slice(0, 60).map(esc).join(", ")}</p>` : ""}`); }); }
document.addEventListener("change", e => { if(e.target.id==="sg_g"){ F.g = e.target.value; redraw(); } });

document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-sg]"); if(!b) return; const k = b.dataset.sg, id = b.dataset.id, d = b.dataset;
  if(k==="pick") openPick(); else if(k==="mygrp") choose(d.name); else if(k==="pf"){ PQ[d.k] = PQ[d.k]===d.v ? "" : d.v; refreshSheet(); } else if(k==="login") openLogin(); else if(k==="dologin") doLogin(b); else if(k==="onetap") oneTap(b); else if(k==="lt"){ OKC = !!($("sg_ok") && $("sg_ok").checked); LT = d.v; ["sg_l","sg_p"].forEach(x => { if($(x)) $(x).value = ""; }); refreshSheet(); } else if(k==="me") openMe();
  else if(k==="logout"){ flush(); LS.del("user"); LS.del("mc"); U = null; S = null; closeSheet(() => render()); }
  else if(k==="tm") setMode(d.v); else if(k==="rep1") closeSheet(() => setMode("r", id)); else if(k==="fo"){ FO = d.v; redraw(); } else if(k==="cpw") copyText((KW[id]||{}).w || "", b); else if(k==="tchg") openTeach(); else if(k==="again") loadSched(); else if(k==="mk") mkOne(b); else if(k==="allg") openAll(); else if(k==="alpick") openAdd(id); else if(k==="adda") addAny(b); else if(k==="one") openOne(id);
  else if(k==="tset"){ const t = TI.find(x => String(x[0])===id); LS.set("teach", {id, name:t[1]}); sheetBack(); setTimeout(loadSched, 150); }
  else if(k==="copy"){ copyText(link(byId(id), d.zh), b); } else if(k==="find") find(id); else if(k==="tlogin") tLogin(b); else if(k==="use") $("sg_u").value = MD + "course/view.php?id=" + d.u, say("Проверьте и нажмите «Сохранить»");
  else if(k==="saveg") saveG(b); else if(k==="hide"){ const g = byId(id); b.disabled = true; putG(g, {hid:!g.hid}).then(async r => { b.disabled = false; if(r.err) return say(r.err); await pull(); sheetBack(); }); }
  else if(k==="f"){ F[d.k] = d.k==="d" ? +d.v : d.v; redraw(); } else if(k==="stu") openStu(id); });
window.SLG = {group:curName, wrap, words, top:() => `<div id="sg_top">${top()}</div>`, bottom, setup, door, start(g){ if(g){ const m = LS.get("my", []); if(!m.includes(g)) LS.set("my", [...m, g]); }
  const p = pull(); p.then(drain); if(LS.get("my", []).length || Object.keys(myG()).length) loadG();
  if(!g && !code() && !LS.get("asked") && !Object.keys(myG()).length && !LS.get("my", []).length) Promise.all([p, loadG()]).then(() => { if(LS.get("asked") || $("modal").classList.contains("open") || (history.state||{}).gym) return; LS.set("asked", true); openPick(); }); }};   // первый заход: сразу спрашиваем группу, один раз
})();
