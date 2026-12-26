/* «Словарь ЛА»: необязательный аккаунт: логин — имя и фамилия, как в «Расписании», пароль любой. Нужен только затем, чтобы своё (OWN в host.js) не терялось и было на всех устройствах.
   База та же, что у «Расписания» (scripts/vault.sql), номера с приставкой sla: — аккаунты не пересекаются. Данные шифруются на телефоне: на сервер уходят отпечаток пароля и шифр. */
(function(){
const tx = (r, z) => Z() ? z : r, te = new TextEncoder(), td = new TextDecoder(), AES = {name:"AES-GCM"};
const b64 = u => { let s = ""; new Uint8Array(u).forEach(x => s += String.fromCharCode(x)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), rnd = n => crypto.getRandomValues(new Uint8Array(n)), hx = u => [...u].map(b => b.toString(16).padStart(2, "0")).join("");
const pb = async (s, salt, n, bits) => new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2", salt:te.encode(salt), iterations:n, hash:"SHA-256"}, await crypto.subtle.importKey("raw", te.encode(s), "PBKDF2", false, ["deriveBits"]), bits));
const key = raw => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt","decrypt"]);
const seal = async (k, u) => { const iv = rnd(12); return b64(iv) + "." + b64(await crypto.subtle.encrypt({...AES, iv}, k, u)); }, open1 = async (k, s) => { const [iv, c] = s.split(".").map(un); return new Uint8Array(await crypto.subtle.decrypt({...AES, iv}, k, c)); };
const norm = s => s.toLowerCase().replace(/ё/g, "е").replace(/([一-鿿])\s+(?=[一-鿿])/g, "$1").replace(/[^a-zа-я0-9一-鿿]+/g, " ").trim().split(/\s+/).filter(Boolean).sort().join(" ");   // порядок «имя фамилия» не важен
const norm0 = s => s.trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " "), idOf = async n => "sla:" + hx(await pb(n, "slovar-acct-v1", 100000, 256));   // norm0 — логины первых часов, 26.12.2026
const uidOf = async id => "a" + hx(new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode("slovar|" + id)))).slice(0, 16);   // в отчёт идёт свой номер, а не номер аккаунта
const derive = async (pw, salt) => { const u = await pb(pw, salt + "|pw", 200000, 512); return {v:hx(u.slice(0, 32)), k:await key(u.slice(32))}; };
const me = () => LS.get("acc"), call = async (f, a) => { try{ return await rpc(f, a); }catch(e){ throw "net"; } };
const NET = () => tx("Нет связи. Проверьте интернет и попробуйте ещё раз","没有网络，请检查后再试"), say = t => { const m = $("ac_m"); if(m) m.textContent = t; };

/* ---------- сохранение: у каждой записи время изменения; что меняли только здесь — уходит, только там — приходит, и там и там — объединяем ---------- */
let busy = false, again = false, tm = 0, quiet = false;
async function sync(){ const a = me(); if(!a) return; if(busy){ again = true; return; } busy = true; let ok = false;
  try{ const r = await call("v_load", {p_id:a.id, p_vpw:a.v}); if(!me() || me().id!==a.id) return; if(!r.length){ LS.del("acc"); LS.del("accS"); head(); toast(tx("Войдите в аккаунт словаря заново","请重新登录词典账号")); return; }
    const k = await key(un(a.dk)), srv = JSON.parse(td.decode(await open1(k, r[0].blob))), T = LS.get("accT", {}), S = LS.get("accS", {}), out = {_c:srv._c || a.c}; let up = !srv._c, down = false;
    OWN.forEach(q => { const l = LS.get(q), s = srv[q], lt = T[q]||0, st = s ? s.t : 0, seen = S[q]||0, first = !(q in S), lc = first ? l!==null : lt>seen, sc = st>seen;
      let v = l, t = lt || (l!==null ? 1 : 0); if(sc && !lc){ v = s.v; t = st; } else if(sc && lc){ v = merge(l, s.v); t = JSON.stringify(v)===JSON.stringify(s.v) ? st : Math.max(Date.now(), st + 1); }
      if(JSON.stringify(v)!==JSON.stringify(l)){ quiet = true; v===null ? LS.del(q) : LS.set(q, v); quiet = false; down = true; }
      if(v!==null || s) out[q] = {t, v}; T[q] = t; S[q] = t; if(!s ? v!==null : JSON.stringify(s)!==JSON.stringify(out[q])) up = true; });
    if(up){ const x = await call("v_save", {p_id:a.id, p_vpw:a.v, p_blob:await seal(k, te.encode(JSON.stringify(out)))}); if(!x) throw "net"; }
    const T2 = LS.get("accT", {}); Object.keys(T).forEach(q => { if((T2[q]||0) > T[q]) T[q] = T2[q]; }); LS.set("accT", T); LS.set("accS", S); ok = true;   // пока сохраняли, могли что-то изменить — это уйдёт следующим разом
    if(tin()) down = true; if(down){ theme(); head(); if(!$("modal").classList.contains("open") && !(document.activeElement && document.activeElement.id==="gsearch")) render(); }
  }catch(e){} finally{ busy = false; if(again){ again = false; later(); } } return ok; }
const later = () => { clearTimeout(tm); tm = setTimeout(sync, 3000); };
document.addEventListener("visibilitychange", () => { if(me()) sync(); }); addEventListener("online", () => sync());
/* host.js зовёт при каждом изменении своего */
function touch(q, was, now){ if(quiet || !OWN.includes(q)) return; if(me()){ const T = LS.get("accT", {}); T[q] = Math.max(Date.now(), (T[q]||0) + 1); LS.set("accT", T); if(q!=="gymRecent") later(); return; }
  if((q==="gymFav" || q==="myWords") && Array.isArray(now) && now.length > (was||[]).length) offer(); }
/* предлагаем один раз: после первого избранного, или своей записи. Открытую статью не перебиваем — ждём, пока её закроют */
let ot = 0; function offer(){ if(me() || LS.get("accAsked")) return; clearTimeout(ot); ot = setTimeout(() => { if(me()) return; if($("modal").classList.contains("open")) return offer(); LS.set("accAsked", true); form("reg", true); }, 900); }

/* режим преподавателя в аккаунте: slAcc = {code, who} лежит вместе с остальным, зашифрованным паролем; slMe — включён ли он на этом устройстве, slView — вышли посмотреть, как у студентов.
   Одного имени мало: зарегистрироваться под чужой фамилией может любой. Права даёт кодовое слово: из личной ссылки (#t=…&tn=имя) или введённое один раз */
const tkeep = () => { LS.del("slView"); const s = LS.get("slMe"); if(me() && s) LS.set("slAcc", s); }, tdrop = () => { if(me()) LS.del("slAcc"); }, tout = () => { if(me() && LS.get("slAcc")) LS.set("slView", 1); };
const tin = () => { const s = LS.get("slAcc"); if(!me() || !s || !s.code || LS.get("slMe") || LS.get("slView")) return false; LS.set("slMe", s); SLED.feed(); return true; };
let INV = "";
async function invite(){ const c = /[#&]t=([^&]+)/.exec(HASH0), n = /[#&]tn=([^&]+)/.exec(HASH0); if(!c) return; let code = "", who = "Преподаватель"; try{ code = decodeURIComponent(c[1]); if(n) who = decodeURIComponent(n[1]).slice(0, 40); }catch(e){ return; }
  let r; try{ r = await rpc("sl_check", {p_code:code}); }catch(e){ return toast(NET()); } if(!r.ok) return toast(r.err==="wait" ? "Слишком много попыток. Откройте ссылку через 15 минут" : "Ссылка больше не действует"); LS.set("slMe", {code, who}); LS.set("asked", true); LS.set("accAsked", true); SLED.feed(); render(); if(me()){ tkeep(); return toast("Включён режим преподавателя"); } INV = who; form("reg"); }
async function isT(l){ try{ const L = await (await sfetch("gym/teachers.json")).json(), w = norm(l).split(" "); return w.length>1 && L.some(t => { const q = norm(t[1]).split(" "); return w.every(x => q.includes(x)); }); }catch(e){ return false; } }

let TAB = "reg", ASK = false, CB = null;   // CB — что сделать после входа (согласие на учёт)
function form(tab, ask){ TAB = tab; ASK = ask===true; CB = typeof ask==="function" ? ask : null; pushSheet(() => { if(me()) return card(); const reg = TAB==="reg"; openSheet(`<h2>${ASK ? tx("Сохранить ваши записи?","保存你的记录？") : tx("Аккаунт словаря","词典账号")}</h2>
  ${INV ? `<p><b>Режим преподавателя включён.</b> Придумайте пароль, и он будет включаться на любом телефоне и компьютере: достаточно войти с этим именем.</p>` : ""}<p class="${INV ? "tw:hidden" : ""}">${tx("Избранное, свои записи, группа и настройки не пропадут и откроются на любом телефоне. Аккаунт не обязателен.","收藏、自己的记录、班级和设置不会丢失，换手机也能用。账号不是必须的。")}</p>
  <div class="seg">${[["reg", tx("Создать","注册")], ["in", tx("Войти","登录")]].map(([k, n]) => `<button data-acc="tab" data-v="${k}" class="${TAB===k ? "on" : ""}" aria-pressed="${TAB===k}">${n}</button>`).join("")}</div>
  <form class="form" data-accform novalidate><label>${tx("Имя и фамилия","姓名")}<input id="ac_l" name="username" type="text" maxlength="60" autocomplete="username" autocapitalize="words" autocorrect="off" spellcheck="false" value="${esc(INV)}" placeholder="${tx("например, Ван Сяомин","例如：王小明 或 Ван Сяомин")}"></label>
  <label>${tx("Пароль","密码")}<input id="ac_p" name="password" type="password" autocomplete="${reg ? "new-password" : "current-password"}" ${reg ? `placeholder="${tx("любой, от 4 знаков","任意，至少 4 位")}"` : ""}></label>
  ${reg ? `<p class="muted tw:m-0">${tx("Запомните пароль: восстановить его нельзя.","请记住密码，无法找回。")}</p>` : ""}
  <div class="btnrow"><button class="btn" type="submit">${reg ? tx("Создать","注册") : tx("Войти","登录")}</button>${ASK ? `<button class="btn ghost" type="button" data-act="close">${tx("Не сейчас","以后再说")}</button>` : ""}</div><p id="ac_m" role="status" class="muted"></p></form>${ASK ? "" : `<div class="tw:mt-5">${SLG.setup()}</div>${SLG.door()}`}`); }); }
async function submit(){ const l = $("ac_l").value.trim(), p = $("ac_p").value, reg = TAB==="reg"; if(reg && norm(l).split(" ").length<2 && !/^[一-鿿]{2,}$/.test(norm(l))) return say(tx("Введите имя и фамилию","请输入姓和名")); if(!l) return say(tx("Введите имя и фамилию","请输入姓名")); if(p.length<4) return say(tx("Пароль: хотя бы 4 знака","密码至少 4 位"));
  say(tx("Секунду…","请稍候…")); try{ let id = await idOf(norm(l)), dk, v, c;
    if(reg){ const salt = b64(rnd(16)), P = await derive(p, salt); c = b64(rnd(32)); dk = rnd(32); v = P.v;
      if(!await call("v_register", {p_id:id, p_salt:salt, p_vpw:v, p_vcode:c, p_kpw:await seal(P.k, dk), p_kcode:"-", p_blob:await seal(await key(dk), te.encode(JSON.stringify({_c:c}))), p_email:""})) return say(tx("Такой аккаунт уже есть. Если это вы, войдите. Если нет, добавьте к имени группу, например «Ван Сяомин ПО-3»","该账号已存在。如果是你，请登录；如果不是，请在名字后加上班级，例如“Ван Сяомин ПО-3”")); }
    else { let salt = await call("v_salt", {p_id:id}); if(!salt) salt = await call("v_salt", {p_id:id = await idOf(norm0(l))}); if(!salt) return say(tx("Такого аккаунта нет. Проверьте имя или создайте аккаунт","没有这个账号，请检查姓名或注册")); const P = await derive(p, salt), r = await call("v_load", {p_id:id, p_vpw:P.v}); if(!r.length) return say(tx("Пароль не подошёл","密码不正确")); dk = await open1(P.k, r[0].k_pw); v = P.v; c = JSON.parse(td.decode(await open1(await key(dk), r[0].blob)))._c; }
    LS.del("trk"); LS.set("acc", {id, login:l, v, dk:b64(dk), c, u:await uidOf(id)}); LS.del("accS"); LS.del("accT"); LS.set("accAsked", true); LS.set("asked", true); if(reg || INV) tkeep(); INV = "";
    try{ if(window.PasswordCredential) navigator.credentials.store(new PasswordCredential({id:l, name:l + tx(" · Словарь"," · 词典"), password:p})).catch(() => {}); }catch(e){}
    const ok = await sync(), cb = CB, tch = reg && !LS.get("slMe") && await isT(l), done = () => { if(cb){ CB = null; cb(); render(); refreshSheet(); return; } toast(!ok ? tx("Вы вошли, записи сохранятся, когда появится сеть","已登录，联网后会保存") : reg ? tx("Аккаунт создан, записи сохранены","账号已创建，记录已保存") : tx("Вы вошли, записи на месте","已登录，记录已恢复")); }; if(ASK) closeSheet(() => { render(); head(); done(); if(tch) SLED.login(); }); else { refreshSheet(); $("sheet").scrollTop = 0; render(); head(); done(); if(tch && !cb) SLED.login(); }
  }catch(e){ say(NET()); } }
let sub = false; document.addEventListener("submit", async e => { if(!e.target.matches("[data-accform]")) return; e.preventDefault(); if(sub) return; sub = true; try{ await (e.target.dataset.accform==="pw" ? pwSave() : submit()); }finally{ sub = false; } });
/* человечек или своё фото: квадрат 192×192, сохраняется в аккаунте вместе с остальным, то есть зашифрованным */
const pic = () => { const v = me() && LS.get("ava"); return /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(v || "") ? v : ""; };
const face = z => pic() ? `<img src="${pic()}" alt="" class="tw:size-full tw:object-cover">` : `<svg class="${z} tw:shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>`;
async function photo(f){ if(!f) return; const u = URL.createObjectURL(f), m = new Image(); try{ m.src = u; await m.decode(); const n = 192, k = Math.min(m.naturalWidth, m.naturalHeight), c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, n, n);
    x.drawImage(m, (m.naturalWidth-k)/2, (m.naturalHeight-k)/2, k, k, 0, 0, n, n); LS.set("ava", c.toDataURL("image/jpeg", .85)); $("ac_f").value = ""; refreshSheet(); head(); }catch(e){ say(tx("Это фото не открылось. Выберите другое","照片无法打开，请换一张")); } finally{ URL.revokeObjectURL(u); } }
document.addEventListener("change", e => { if(e.target.id==="ac_f") photo(e.target.files[0]); });
const btn = () => `<button class="lang tw:inline-flex tw:items-center tw:justify-center tw:overflow-hidden ${pic() ? "tw:p-0!" : ""} ${me() ? "tw:bg-[var(--accent)] tw:text-[var(--accent-ink)]" : "tw:text-[var(--accent)]"}" data-acc="open" aria-label="${tx("Аккаунт","账号")}">${face("tw:size-6")}</button>`;
function card(){ const a = me(); openSheet(`<div class="tw:flex tw:items-center tw:gap-3 tw:pr-12"><label for="ac_f" class="tw:flex tw:size-18 tw:shrink-0 tw:cursor-pointer tw:overflow-hidden tw:items-center tw:justify-center tw:rounded-full tw:bg-[var(--accent)] tw:text-[var(--accent-ink)]">${face("tw:size-11")}</label><div class="tw:min-w-0"><h2 class="tw:m-0 tw:break-words">${esc(a.login)}</h2><small class="muted">${tx("Записи сохраняются сами","记录自动保存")}</small></div></div>
  <div class="btnrow tw:mt-3"><label for="ac_f" class="btn small ghost tw:cursor-pointer">${pic() ? tx("Сменить фото","更换照片") : tx("Поставить фото","设置照片")}</label>${pic() ? `<button class="btn small ghost" data-acc="nopic">${tx("Убрать","移除")}</button>` : ""}<input id="ac_f" type="file" accept="image/*" class="tw:sr-only"></div>
  <div class="tw:mt-5">${SLG.setup()}</div>
  <div class="list tw:mt-3"><button class="row" data-acc="pw">${icon("key")}<span><b>${tx("Сменить пароль","修改密码")}</b></span>${icon("chev","sm muted")}</button></div>
  <div class="btnrow tw:mt-4 tw:flex-wrap"><button class="btn ghost" data-acc="out">${tx("Выйти","退出")}</button><button class="btn danger" data-acc="del">${tx("Удалить аккаунт","删除账号")}</button></div><p class="muted small">${tx("После выхода записи останутся и на этом телефоне, и в аккаунте.","退出后，记录仍保留在本机和账号中。")}</p><p id="ac_m" role="status" class="muted"></p>${SLG.door()}`); }
function pwForm(){ pushSheet(() => openSheet(`<h2>${tx("Сменить пароль","修改密码")}</h2><form class="form" data-accform="pw" novalidate><input class="tw:hidden" name="username" autocomplete="username" value="${esc(me().login)}" readonly>
  <label>${tx("Нынешний пароль","当前密码")}<input id="ac_o" type="password" autocomplete="current-password"></label><label>${tx("Новый пароль","新密码")}<input id="ac_n" type="password" autocomplete="new-password" placeholder="${tx("любой, от 4 знаков","任意，至少 4 位")}"></label>
  <div class="btnrow"><button class="btn" type="submit">${tx("Сменить","修改")}</button></div><p id="ac_m" role="status" class="muted"></p></form>`)); }
async function pwSave(){ const a = me(), o = $("ac_o").value, n = $("ac_n").value; if(n.length<4) return say(tx("Пароль: хотя бы 4 знака","密码至少 4 位")); say(tx("Секунду…","请稍候…"));
  try{ const salt = await call("v_salt", {p_id:a.id}); if(!salt || (await derive(o, salt)).v!==a.v) return say(tx("Нынешний пароль не подошёл","当前密码不正确")); const P = await derive(n, salt);
    if(!await call("v_set_password", {p_id:a.id, p_vcode:a.c || "", p_vpw:P.v, p_kpw:await seal(P.k, un(a.dk))})) return say(NET()); LS.set("acc", {...a, v:P.v});
    document.querySelectorAll("[data-accform]").forEach(f => f.remove()); sheetBack(); toast(tx("Пароль изменён. На других устройствах войдите заново","密码已修改，其他设备需重新登录")); }catch(e){ say(NET()); } }
async function out(){ SLG.flush(); await sync(); ["acc","accS","accT","trk","slAcc","slMe","slView"].forEach(k => LS.del(k)); closeSheet(() => { render(); head(); }); }
async function del(b){ if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = tx("Точно удалить?","确定删除？"); return; } const a = me(); try{ await call("v_delete", {p_id:a.id, p_vpw:a.v}); ["acc","accS","accT","trk","slAcc","slView"].forEach(k => LS.del(k)); closeSheet(() => { render(); head(); toast(tx("Аккаунт удалён, записи на телефоне остались","账号已删除，本机记录仍保留")); }); }catch(e){ say(NET()); } }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-acc]"); if(!b) return; const k = b.dataset.acc; if(k==="open") form("reg"); else if(k==="tback"){ LS.del("slView"); tin(); closeSheet(() => { render(); toast("Включён режим преподавателя"); }); } else if(k==="pw") pwForm(); else if(k==="nopic"){ LS.del("ava"); refreshSheet(); head(); } else if(k==="tab"){ TAB = b.dataset.v; refreshSheet(); } else if(k==="out") out(); else if(k==="del") del(b); });
{ const a = me(); if(a && !a.u) uidOf(a.id).then(u => LS.set("acc", {...a, u})); }
window.ACC = {tkeep, tdrop, tout, tin, invite, me, form, touch, offer, btn, sync};
})();
