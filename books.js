/* «Словарь ЛА»: «Источники» — книги, на которых стоят статьи, источники преподавателя для всех и свои.
   Общий список — BOOKS. Преподавательские лежат в той же таблице, что правки (sl_put, номер bk-<8hex>), шифром ключа словаря: {t, a, url, f:{id, n, s, k}, at}.
   Файлы преподавателя — в базе кусками и тоже шифром (scripts/slovar_files.sql); пока вставки нет, выбор файла для всех не показываем.
   Свои: запись — LS myBk (едет с аккаунтом), сам файл — только в памяти этого устройства (IndexedDB). */
(function(){
const X = SLG.x, tx = (r, z) => Z() ? z : r, te = new TextEncoder(), td = new TextDecoder(), hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, "0")).join("");
const b64 = u => { u = new Uint8Array(u); let s = ""; for(let i = 0; i<u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i+32768)); return btoa(s); }, un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/* m — файл лежит в курсе Moodle; u — страница или файл; k: pdf | doc | site | uni (нужен вход университета); re — как источник записан в статьях; gy — статьи гимнастики без своего источника */
const BOOKS = [
  {id:"belova", t:"Лёгкая атлетика. Техника и методика обучения", a:"Белова Т. Ю., Ковальчук О. Г., Семенова Ю. В. Омск: ОмГТУ, 2008. 132 с.", m:1, re:/Белова|Учебное пособие «Легкая/},
  {id:"kolod", t:"Внеурочная деятельность учащихся. Лёгкая атлетика", a:"Колодницкий Г. А., Кузнецов В. С., Маслов М. В. М.: Просвещение, 2011. 93 с.", m:1, re:/Колодницк/},
  {id:"slovar", t:"Словарь терминов гимнастики и основ хореографии", a:"Рябчиков А. И., Фирилева Ж. Е. СПб.: Детство-Пресс, 2009. 287 с.", gy:1},
  {id:"mak97", t:"Методика обучения технике легкоатлетических упражнений", a:"Сост. Макиенко В. В. Калининград: КГУ, 1997. 44 с.", m:1, re:/Макиенко (1997|\()/},
  {id:"zhilkin", t:"Лёгкая атлетика", a:"Жилкин А. И., Кузьмин В. С., Сидорчук Е. В. М.: Академия, 2003 (переиздания 2010, 2013). 464 с.", re:/Жилкин/},
  {id:"bgufk", t:"Планы-конспекты уроков по предмету «Лёгкая атлетика и методика преподавания»", a:"Юшкевич Т. П. и др. Минск: БГУФК, 2021. 61 с.", u:"https://www.sportedu.by/wp-content/uploads/2014/11/PLANY-KONSPEKTY_PO_LEGKOJ_ATLETIKE_praktikum_2021g.pdf", k:"pdf", re:/БГУФК/},
  {id:"mak98", t:"Методика обучения технике прыжка в длину с разбега", a:"Сост. Макиенко В. В. Калининград: КГУ, 1998. 25 с.", m:1, re:/Макиенко 1998/},
  {id:"sizon", t:"Обучение метанию гранаты на занятиях физической культуры в вузе", a:"Сизоненко К. Н. Благовещенск: АмГУ, 2021. 24 с.", m:1, re:/Сизоненко/},
  {id:"flop", t:"Техника и методика обучения прыжку в высоту способом «фосбери-флоп»", a:"Сост. Трущенко В. В. и др. Витебск: ВГУ им. П. М. Машерова, 2016. 28 с.", u:"https://rep.vsu.by/bitstream/123456789/14173/1/37_5_timop845.pdf", k:"pdf", re:/ВГУ, 2016|Витебский ГУ/},
  {id:"baran", t:"Совершенствование компонентов техники скоростного бега учащихся (1–4 классы)", a:"Баранцев С. А. М.: Институт возрастной физиологии РАО, 2016. 28 с.", u:"https://irzar.ru/storage/2023/11/sovershenstvovanie-komponentov-tehniki-skorostnogo-bega-1-4-klassy.pdf", k:"pdf", re:/Баранцев/},
  {id:"nedos", t:"Бег на короткие, средние и длинные дистанции. Эстафетный бег", a:"Недосеков Ю. В. Витебск: ВГАВМ, 2022. 72 с.", u:"https://repo.vsavm.by/bitstream/123456789/22009/1/m-2022-5-5.pdf", k:"pdf", re:/Недосеков/},
  {id:"germ", t:"Физическая культура в школе. Лёгкая атлетика", a:"Германов Г. Н., Никитушкин В. Г., Цуканова Е. Г. М.: Юрайт. 461 с.", u:"https://urait.ru/bcode/585754", k:"uni", re:/Германов/},
  {id:"alhas", t:"Базовые виды физкультурно-спортивной деятельности с методикой преподавания. Лёгкая атлетика", a:"Алхасов Д. С., Пономарев А. К. М.: Юрайт, 2023. 301 с.", u:"https://urait.ru/bcode/518851", k:"uni", re:/Алхасов/},
  {g:"r", id:"wa", t:"Правила соревнований World Athletics", a:"Book of Rules: Competition Rules, Technical Rules", z:"世界田联竞赛规则（英文原版）", u:"https://worldathletics.org/about-iaaf/documents/book-of-rules", k:"site", en:1, re:/World Athletics/},
  {g:"r", id:"tpu", t:"Правила соревнований по лёгкой атлетике. Учебная лекция", a:"Томский политехнический университет", u:"https://portal.tpu.ru/SHARED/o/OLGABOBINA/ins/disc1/Tab1/lec2.doc", k:"doc", re:/ТПУ/},
  {g:"r", id:"gto", t:"Государственные требования комплекса ГТО", a:"Приказ Минспорта России от 22.02.2023 № 117", u:"https://legalacts.ru/doc/prikaz-minsporta-rossii-ot-22022023-n-117-ob-utverzhdenii/", k:"site", re:/ГТО/},
  {g:"r", id:"prog", t:"Комплексная программа физического воспитания учащихся 1–11 классов", a:"Лях В. И., Зданевич А. А. М.: Просвещение, 2004", re:/Программа по физической культуре/},
  {g:"r", id:"kurs", t:"Лекции и презентации курса «Лёгкая атлетика»", a:"Сабурова Е. В. РГПУ им. А. И. Герцена", m:1, re:/Сабурова|презентация курса|материалы курса|Материалы курса|Лекция \d|Задание 7|Рабочий план курса|Фирсин/},
  {g:"e", id:"pavlov", t:"Лёгкая атлетика в школе", a:"Павлов С. Н., Вахитов И. Х., Мартынов В. П. Казань: КФУ, 2011. 195 с.", u:"https://kpfu.ru/staff_files/F1882737294/UChEBNOE_POSOBIE_PO_LEGKOJ_ATL..pdf", k:"pdf"},
  {g:"e", id:"iaaf", t:"Бегай! Прыгай! Метай! Официальное руководство ИААФ по обучению лёгкой атлетике", a:"Под ред. Балахничева В. В., Зеличенка В. Б. М.: Спорт-Человек, 2013. 216 с.", u:"https://e.lanbook.com/book/97602", k:"uni"},
  {g:"e", id:"popov", t:"555 специальных упражнений в подготовке легкоатлетов", a:"Попов В. Б. М.: Спорт-Человек, 2012. 224 с.", u:"https://e.lanbook.com/book/97609", k:"uni"}];
const uses = (b, it) => b.gy ? !it.src && !it.own && !it.my : !!(b.re && it.src && b.re.test(it.src));
let CNT = null; const cnt = b => { if(!CNT && GYM.items().length){ CNT = {}; GYM.items().forEach(it => BOOKS.forEach(x => { if(uses(x, it)) CNT[x.id] = (CNT[x.id]||0)+1; })); } return (CNT||{})[b.id] || 0; };
const nS = n => Z() ? `用于 ${n} 个词条` : `${n} ${n%10===1 && n%100!==11 ? "статья" : n%10>1 && n%10<5 && (n%100<12 || n%100>14) ? "статьи" : "статей"} в словаре`;

/* ---------- файлы ---------- */
const MIME = {pdf:"application/pdf", jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp", txt:"text/plain;charset=utf-8", doc:"application/msword", docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document", ppt:"application/vnd.ms-powerpoint", pptx:"application/vnd.openxmlformats-officedocument.presentationml.presentation", xls:"application/vnd.ms-excel", xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", rtf:"application/rtf", odt:"application/vnd.oasis.opendocument.text", epub:"application/epub+zip", djvu:"image/vnd.djvu", fb2:"application/octet-stream", mp3:"audio/mpeg", mp4:"video/mp4"};
const ext = n => (/\.([a-z0-9]+)$/i.exec(n||"")||["",""])[1].toLowerCase(), VIEW = ["pdf","jpg","jpeg","png","webp","txt"], MB = 1048576, PART = 450000;   // html и svg не берём: открылись бы с правами сайта
const size = s => s>=MB ? (s/MB).toFixed(1).replace(".0", "").replace(".", Z() ? "." : ",") + tx(" МБ"," MB") : Math.max(1, Math.round(s/1024)) + tx(" КБ"," KB");
let dbP = null; const db = () => dbP || (dbP = new Promise((ok, no) => { const r = indexedDB.open("slovar-la", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; no(r.error); }; }));
const tr = async (m, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction("f", m), q = fn(t.objectStore("f")); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
const fput = (k, v) => tr("readwrite", s => s.put(v, k)), fget = k => tr("readonly", s => s.get(k)), fdel = k => tr("readwrite", s => s.delete(k)).catch(() => {});
let HAVE = new Set(); const have = () => tr("readonly", s => s.getAllKeys()).then(k => { HAVE = new Set(k); }).catch(() => {});
let CAN = false; const probe = async () => { if(CAN || !X.code()) return; try{ await rpc("sl_file_get", {p_id:"0".repeat(16), p_i:0}); CAN = true; }catch(e){} };   // вставлена ли в базу часть про файлы
async function upload(buf, id, on){ const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM", iv}, await X.kkey(true), buf)), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12); const k = Math.ceil(all.length/PART);
  for(let i = 0; i<k; i++){ on(Math.round(i/k*100)); let r; for(let q = 0; q<3; q++){ try{ r = await rpc("sl_file_put", {p_code:X.code(), p_id:id, p_i:i, p_d:b64(all.subarray(i*PART, (i+1)*PART))}); break; }catch(e){ r = {err:"net"}; } } if(r.err) return {err:r.err}; } return {k}; }
async function download(f, on){ const P = []; for(let i = 0; i<f.k; i++){ on(Math.round(i/f.k*100)); const d = await rpc("sl_file_get", {p_id:f.id, p_i:i}); if(!d) throw new Error("part"); P.push(un(d)); }
  const all = new Uint8Array(P.reduce((s, x) => s + x.length, 0)); let o = 0; P.forEach(x => { all.set(x, o); o += x.length; }); return crypto.subtle.decrypt({name:"AES-GCM", iv:all.slice(0, 12)}, await X.kkey(true), all.slice(12)); }

/* ---------- записи ---------- */
let TB = {}; const RAW = {};
async function load(){ let ch = false; const ids = SLED.auxIds("bk-"); for(const id of ids){ const v = SLED.aux(id), t = v ? v.c : ""; if((RAW[id]||"")===t) continue;
    try{ if(t){ const [iv, c] = t.split(".").map(un); TB[id] = {...JSON.parse(td.decode(await crypto.subtle.decrypt({name:"AES-GCM", iv}, await X.kkey(true), c))), id}; } else delete TB[id]; RAW[id] = t; ch = true; }catch(e){} }
  if(ch && $("bk_live")) refreshSheet(); }
async function putT(id, o){ let v = null; if(o){ const iv = crypto.getRandomValues(new Uint8Array(12)); v = {c:[iv, await crypto.subtle.encrypt({name:"AES-GCM", iv}, await X.kkey(true), te.encode(JSON.stringify(o)))].map(b64).join(".")}; }
  const e = await SLED.auxPut(id, v); if(e) return e; if(o) TB[id] = {...o, id}; else delete TB[id]; RAW[id] = v ? v.c : ""; return ""; }
const teach = () => Object.values(TB).sort((a, b) => b.at-a.at), mine = () => LS.get("myBk", []), find = id => TB[id] || mine().find(x => x.id===id);

/* ---------- вид ---------- */
const BTN = "btn small ghost tw:no-underline tw:inline-flex tw:items-center tw:gap-2", hosts = u => { try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return ""; } };
const link = (u, i, s) => `<a class="${BTN}" href="${esc(u)}" target="_blank" rel="noopener">${icon(i,"sm")}${s}</a>`;
const course = () => (X.mine().filter(g => g.moodle).sort((a, b) => b.year-a.year)[0] || {}).moodle;
const shell = (t, a, sm, bt) => `<div class="tw:border-0 tw:border-b tw:border-solid tw:border-[var(--line)] tw:py-3 tw:last:border-b-0"><b class="tw:block tw:text-base tw:leading-6 tw:break-words">${t}</b>${a ? `<span class="tw:block tw:text-sm tw:leading-5 tw:break-words">${a}</span>` : ""}${sm ? `<small class="muted tw:mt-1 tw:block">${sm}</small>` : ""}${bt ? `<div class="tw:mt-2 tw:flex tw:flex-wrap tw:gap-2">${bt}</div>` : ""}</div>`;
function base(b){ const n = cnt(b), c = b.m && course(), sm = [n ? nS(n) : "", b.m ? tx("Файл есть в курсе Moodle","文件在 Moodle 课程中") : b.k==="uni" ? tx("Нужен вход через университет","需要用学校账号登录") : b.en ? tx("На английском","英文") : ""].filter(Boolean).join(" · ");
  return shell(esc(b.t), esc(Z() && b.z || b.a), sm, b.u ? link(b.u, b.k==="pdf" || b.k==="doc" ? "download" : "globe", b.k==="pdf" ? tx("Открыть PDF","打开 PDF") : b.k==="doc" ? tx("Скачать Word","下载 Word") : tx("Открыть на сайте","打开网站")) : c ? link(c, "globe", tx("Открыть курс","打开课程")) : ""); }
function own(o, me){ const f = o.f, here = f && HAVE.has(f.id || o.id), lost = f && !f.id && !here, ed = me || X.code();
  return shell(esc(o.t), esc(o.a||""), f ? esc(f.n) + " · " + size(f.s) + (lost ? ". " + tx("Файл остался на другом устройстве","文件在另一台设备上") : "") : "", (o.url ? link(o.url, "globe", esc(hosts(o.url))) : "") + (f && !lost ? `<button class="${BTN}" data-bk="file" data-id="${o.id}">${icon("note","sm")}${tx("Открыть файл","打开文件")}</button>` : "") + (ed ? `<button class="${BTN}" data-bk="edit" data-id="${o.id}">${icon("edit","sm")}${tx("Изменить","修改")}</button>` : "")); }
const sec = (h, L) => L.length ? `<h3>${h}</h3><div class="tw:rounded-2xl tw:bg-[var(--card)] tw:px-4">${L.join("")}</div>` : "";
function page(){ const T = teach(), g = k => BOOKS.filter(b => (b.g||"")===k), by = L => L.slice().sort((a, b) => cnt(b)-cnt(a)).map(base);
  openSheet(`<div id="bk_live"><h2>${tx("Источники","参考资料")}</h2><button class="btn wide ghost" data-bk="add">${icon("plus","sm")} ${X.code() ? "Добавить для всех" : tx("Добавить свой источник","添加自己的资料")}</button>
    ${sec(tx("Мои","我的资料"), mine().map(o => own(o, true)))}${sec(tx("От преподавателя","老师添加的资料"), T.map(o => own(o)))}
    ${sec(tx("Учебники и пособия","教材"), by(g("")))}${sec(tx("Правила, программы, лекции","规则、大纲、讲义"), by(g("r")))}${sec(tx("Что ещё почитать","延伸阅读"), g("e").map(base))}</div>`); }
const open = () => { have().then(() => { if($("bk_live") && SH[SH.length-1]===page) refreshSheet(); }); probe(); pushSheet(page); };
/* источник одной статьи */
function ofItem(id){ const it = GYM.item(id), L = BOOKS.filter(b => uses(b, it)); pushSheet(() => openSheet(`<h2>${tx("Источник статьи","词条来源")}</h2>${it.src ? `<p class="muted">${esc(it.src)}</p>` : ""}${sec("", L.map(base)).replace("<h3></h3>", "")}<button class="btn wide ghost tw:mt-4" data-bk="open">${tx("Все источники","全部资料")}</button>`)); }
const srcBtn = (it, s) => s && BOOKS.some(b => uses(b, it)) ? `<button data-bk="src" data-id="${esc(it.id)}" class="gsrc tw:block tw:min-h-11 tw:w-full tw:border-0 tw:bg-transparent tw:p-0 tw:text-left tw:underline tw:underline-offset-4">${s}</button>` : `<div class="gsrc">${s}</div>`;
const row = () => `<button class="gzmtog tw:mt-2" data-bk="open"><b>${icon("notes","sm")}</b><span>${tx("Источники","参考资料")}<small>${tx("Учебники, правила, свои материалы","教材、规则、自己的资料")}</small></span>${icon("chev","sm muted")}</button>`, more = () => `<button class="btn small ghost" data-bk="open">${tx("Все источники","全部资料")}</button>`;

/* ---------- открыть файл ---------- */
let URLS = null; async function openFile(id){ const o = find(id), f = o.f, key = f.id || o.id, x = ext(f.n); let st = "…", dead = false;
  const view = () => openSheet(`<h2>${esc(o.t)}</h2><p class="muted">${esc(f.n)} · ${size(f.s)}</p>${URLS && URLS.key===key ? `<div class="btnrow tw:flex-wrap">${VIEW.includes(x) ? `<a class="btn tw:no-underline" href="${URLS.u}" target="_blank" rel="noopener">${tx("Открыть","打开")}</a>` : ""}<a class="btn ghost tw:no-underline" href="${URLS.u}" download="${esc(f.n)}">${tx("Скачать","下载")}</a></div>` : `<p id="bk_p" role="status">${st}</p>`}`);
  const say = s => { st = s; const p = $("bk_p"); if(p) p.textContent = s; }; if(!URLS || URLS.key!==key){ if(URLS) URL.revokeObjectURL(URLS.u); URLS = null; } pushSheet(view); if(URLS) return;
  try{ let b = await fget(key).catch(() => null); if(!b){ if(!f.id) return say(tx("Этого файла нет на устройстве","此设备上没有该文件")); b = await download(f, p => say(tx("Загружаем: ","正在下载：") + p + "%")); fput(key, b).then(() => HAVE.add(key)).catch(() => {}); }
    URLS = {key, u:URL.createObjectURL(new Blob([b], {type:MIME[x] || "application/octet-stream"}))}; if(SH[SH.length-1]===view) refreshSheet(); }
  catch(e){ say(tx("Файл не загрузился. Проверьте интернет и откройте ещё раз.","文件没有加载，请检查网络后重试。")); } }

/* ---------- добавить и изменить ---------- */
let F = null, busy = false; const all = () => !!X.code() && !(F && F.my), lim = () => all() ? 20 : 50;
const pickRow = () => { const f = F.file || F.f; return `<div id="bk_f">${f ? `<p class="tw:flex tw:items-center tw:justify-between tw:gap-2"><span class="tw:min-w-0 tw:break-words">${esc(F.file ? f.name : f.n)} · ${size(F.file ? f.size : f.s)}</span><button type="button" class="btn small ghost" data-bk="nof">${tx("Убрать","移除")}</button></p>` : `<label class="btn wide ghost tw:cursor-pointer">${tx("Выбрать файл","选择文件")}<input type="file" data-bkf class="tw:sr-only" accept="${Object.keys(MIME).map(x => "." + x).join(",")}"></label>`}<p class="muted small">${all() ? "До 20 МБ. Файл увидят все, у кого есть словарь." : tx("До 50 МБ. Файл хранится только на этом устройстве.","最大 50 MB。文件只保存在这台设备上。")}</p></div>`; };
function form(o){ F = o ? {...o, my:!TB[o.id]} : {id:"", t:"", a:"", url:"", my:!X.code()}; const go = () => { if(!F) return openSheet(`<p class="muted">${tx("Сохранено.","已保存。")}</p>`); openSheet(`<h2>${F.id ? tx("Изменить источник","修改资料") : all() ? "Источник для всех" : tx("Свой источник","自己的资料")}</h2>
    <div class="form"><label>${tx("Название","名称")}<input id="bk_t" maxlength="300" value="${esc(F.t)}"></label><label>${tx("Автор, год (необязательно)","作者、年份（可不填）")}<input id="bk_a" maxlength="300" value="${esc(F.a||"")}"></label><label>${tx("Ссылка (необязательно)","链接（可不填）")}<input id="bk_u" inputmode="url" autocomplete="off" autocapitalize="off" value="${esc(F.url||"")}" placeholder="https://"></label></div>
    ${!all() || CAN || F.f ? `<h3>${tx("Файл (необязательно)","文件（可不填）")}</h3>${pickRow()}` : ""}
    <div class="btnrow tw:mt-4 tw:flex-wrap"><button class="btn" data-bk="save">${F.id ? tx("Сохранить","保存") : tx("Добавить","添加")}</button>${F.id ? `<button class="btn ghost" data-bk="del">${tx("Удалить","删除")}</button>` : ""}</div><p id="bk_m" role="status" class="muted"></p>`); };
  if(all() && !CAN) probe().then(() => { if(CAN && SH[SH.length-1]===go){ keepF(); go(); } }); pushSheet(go); }
const keepF = () => { if(F && $("bk_t")){ F.t = $("bk_t").value; F.a = $("bk_a").value; F.url = $("bk_u").value; } }, say = s => { const m = $("bk_m"); if(m) m.textContent = s; }, redo = () => { const e = $("bk_f"); if(e) e.outerHTML = pickRow(); };
document.addEventListener("change", e => { if(!e.target.matches || !e.target.matches("[data-bkf]") || !F) return; const f = e.target.files[0]; if(!f) return; if(!MIME[ext(f.name)]) return say(tx("Такой файл не подойдёт. Можно PDF, Word, PowerPoint, Excel, книгу или картинку.","不支持这种文件。可以上传 PDF、Word、PowerPoint、Excel、电子书或图片。")); if(f.size>lim()*MB) return say(tx(`Файл больше ${lim()} МБ. Добавьте ссылку на него.`, `文件超过 ${lim()} MB，请改用链接。`)); say(""); F.file = f; if(!$("bk_t").value.trim()) $("bk_t").value = f.name.replace(/\.[^.]+$/, "").replace(/_/g, " "); redo(); });
async function save(b){ if(busy) return; keepF(); let u = F.url.trim(); const t = F.t.trim(), a = F.a.trim(); if(/^[^\s:/]+\.[^\s:/]+/.test(u)) u = "https://" + u; if(!t) return say(tx("Напишите название","请填写名称")); if(u && !/^https?:\/\/[^\s"<>]{4,600}$/.test(u)) return say(tx("Проверьте ссылку","请检查链接"));
  busy = true; b.disabled = true; const old = F.id ? find(F.id) : null, g = all(), id = F.id || (g ? "bk-" : "my-") + hex(4), o = {t, a, url:u, at:F.at || Date.now()}; let err = "";
  try{ const buf = F.file ? await F.file.arrayBuffer() : null;
    if(g){ if(buf){ const fid = hex(8), r = await upload(buf, fid, p => say(`Загружаем файл: ${p}%`)); if(r.err){ err = r.err; rpc("sl_file_del", {p_code:X.code(), p_id:fid}).catch(() => {}); } else o.f = {id:fid, n:F.file.name, s:F.file.size, k:r.k}; } else if(F.f) o.f = F.f;
      if(!err){ say("Сохраняем…"); err = await putT(id, o); if(err && buf) rpc("sl_file_del", {p_code:X.code(), p_id:o.f.id}).catch(() => {}); } if(!err && old && old.f && (!o.f || o.f.id!==old.f.id)){ rpc("sl_file_del", {p_code:X.code(), p_id:old.f.id}).catch(() => {}); fdel(old.f.id); } }
    else { if(buf){ await fput(id, buf); HAVE.add(id); if(URLS && URLS.key===id){ URL.revokeObjectURL(URLS.u); URLS = null; } o.f = {n:F.file.name, s:F.file.size}; if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } else if(F.f) o.f = F.f; else if(old && old.f) fdel(id); const L = mine(); LS.set("myBk", old ? L.map(x => x.id===id ? {...o, id} : x) : [{...o, id}, ...L]); }
  }catch(e){ err = "mem"; }
  busy = false; b.disabled = false; if(err) return say(err==="full" ? "Место для файлов закончилось. Добавьте ссылку на файл." : err==="mem" ? tx("Файл не сохранился: не хватает памяти на устройстве.","文件未保存：设备存储空间不足。") : X.err(err)); F = null; sheetBack(); toast(tx(g ? "Готово, источник видят все" : "Источник сохранён", "已保存")); }
async function del(b){ if(busy) return; if(!b.dataset.sure){ b.dataset.sure = 1; b.textContent = tx("Точно удалить?","确定删除？"); return; } const id = F.id, o = find(id); busy = true; b.disabled = true; let e = "";
  if(all()){ e = await putT(id, null); if(!e && o.f){ rpc("sl_file_del", {p_code:X.code(), p_id:o.f.id}).catch(() => {}); fdel(o.f.id); } } else { LS.set("myBk", mine().filter(x => x.id!==id)); if(o.f) fdel(id); } busy = false; b.disabled = false; if(e) return say(X.err(e)); F = null; sheetBack(); toast(tx("Источник удалён","已删除")); }
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-bk]"); if(!b) return; e.stopPropagation(); const k = b.dataset.bk, id = b.dataset.id;
  if(k==="open") open(); else if(k==="src") ofItem(id); else if(k==="add") form(); else if(k==="edit") form(find(id)); else if(k==="file") openFile(id); else if(k==="save") save(b); else if(k==="del") del(b); else if(k==="nof"){ delete F.file; delete F.f; redo(); } }, true);
Object.assign(SLG, {srcBtn, books:{load, row, more, open, list:BOOKS, cnt}});
})();
