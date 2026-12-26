#!/usr/bin/env python3
"""Робот сайта «Словарь ЛА»: раз в сутки собирает groups.json — группы учителя из расписания и список всех групп вуза с расшифровкой.
Данные открытые: old-guide.herzen.spb.ru и old-atlas.herzen.spb.ru. Имён в файле нет, только номер преподавателя.
Ссылки на Moodle по лёгкой атлетике стоят на страницах групп (у преподавателя их нет): институты, где учитель ведёт (их определяет inst), — по понедельникам, группы учителя без ссылки — каждый день.

  python3 groups.py <groups.json> [сколько страниц групп открыть за раз, по умолчанию 250]

Живая загрузка через базу (tsched_get) большую страницу не успевает скачать за 25 секунд, поэтому учитель словаря — здесь.
groups.json: {at, year, fac:[институт], dir:[направление и профиль], all:[[id, название, институт, форма, уровень, курс, направление|-1]], t:{преподаватель:[[год, группа, предмет, расшифровка]]}, md:[[год, группа, номер курса Moodle]]}"""
import datetime as dt, html, json, re, sys, time, urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

TEACH = ["3226"]
G, A = "https://old-guide.herzen.spb.ru/static/", "https://old-atlas.herzen.spb.ru/"
sp = lambda s: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s)).replace("\xa0", " ")).strip()
norm = lambda s: re.sub(r"[\W_]+", "", re.sub(r"/\d\d$", "", s.strip()).lower())   # «1об ФК_ас/26» и «1об ФК_ас» — одна группа


def get(url, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
                return r.read().decode("utf-8", "replace")
        except OSError:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def acad(d):   # учебный год — с августа, как в groups.js
    return d.year - (d.month < 8)


def all_groups(page):
    out, fac, form = [], "", ""
    for m in re.finditer(r'<h3><a name[^>]*>(.*?)</a>|<h4[^>]*>(.*?)</h4>|<li[^>]*>\s*([^<]*?),\s*(\d)\s*курс,\s*группа\s+([^<]+?)\s*<div.*?id_group=(\d+)', page, re.S):
        if m[1]:
            fac = sp(m[1])
        elif m[2]:
            form = sp(m[2]).replace(" форма обучения", "")
        else:
            out.append([int(m[6]), sp(m[5]), fac, form, sp(m[3]), int(m[4])])
    return out


def direction(gid):
    """«Педагогическое образование: физическая культура» — со страницы группы; не вышло — None, попробуем завтра"""
    try:
        p = get(f"{G}schedule_dates.php?id_group={gid}", 2)
    except OSError:
        return None
    m = re.search(r"<tr[^>]*>(?:(?!</tr>).)*?Направление.*?</tr>\s*(<tr.*?</tr>)?", p, re.S)
    if not m:
        return "" if "Группа" in p else None
    cells = [sp(x) for x in re.findall(r'<td class="b"[^>]*>(.*?)</td>', m[0], re.S)]
    a = re.sub(r"^[\d.]+\s*", "", cells[0]) if cells else ""
    a = re.sub(r"^Физическая культура для лиц с отклонениями.*", "Адаптивная физическая культура", a)
    b = cells[1] if len(cells) > 1 else ""
    if re.fullmatch(r"(бакалавр|магистр|специалист).*|", b, re.I) or b.lower() == a.lower():
        b = ""
    return a + (": " + (b if re.match(r"[А-ЯЁA-Z]{2}", b) else b[0].lower() + b[1:]) if b else "")


def inst(t, groups, year):
    """Институты, где учитель ведёт в этом году: его группы и определяют, что собирать"""
    own = {norm(r[1]) for v in t.values() for r in v if r[0] == year}
    return {g[2] for g in groups if norm(g[1]) in own}


def moodle(gid, year):
    """Курс Moodle по лёгкой атлетике со страницы группы за весь учебный год: самый частый. Нет — 0, не открылось — None"""
    try:
        p = get(f"{G}schedule_dates.php?id_group={gid}&date1={year}-09-01&date2={year + 1}-08-20", 2)
    except OSError:
        return None
    c = Counter(re.findall(r'<a href="https?://moodle\.herzen\.spb\.ru/course/view\.php\?id=(\d+)"[^>]*>[^<]*[Лл][её]гк\w+ атлет[^<]*</a>', p))
    return int(c.most_common(1)[0][0]) if c else 0


def teacher(tid, year):
    page = get(f"{A}schedule_dates.php?id={tid}&date1={year}-09-01&date2=")
    if "Вывести расписание" not in page:
        raise OSError("страница преподавателя не та")
    out, y = {}, None
    for row in re.findall(r"<tr.*?</tr>", page, re.S):
        d = re.search(r"<th[^>]*>.*?(\d{1,2})\.(\d{1,2})\.(\d{4})", row, re.S)
        if d:
            y = acad(dt.date(int(d[3]), int(d[2]), int(d[1])))
            continue
        c = re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)
        if len(c) < 4 or y is None:
            continue
        subj = re.sub(r'^Модуль\s+"[^"]*"\.\s*', "", sp(re.sub(r"<(strong|em)\b.*?</\1>", "", c[2], flags=re.S)))
        subj = re.sub(r"\s+\d{1,2}\.\d\d\b.*$|\s+\(?\d{1,2}:\d\d.*$", "", subj)   # даты и часы после предмета
        info = sp(c[1])
        if not subj or "групп" not in info:
            continue
        head, names = re.split(r"\s*групп[аы]:?\s*", info, maxsplit=1)
        names = re.sub(r"(\d[зо][бм][ _]\S*?-)(\d),(\d)(/\d\d)", r"\1\2\4, \1\3\4", names)   # «ПО_фо-1,2/24» — две группы
        for n in re.split(r",\s*(?=\S*\d)", names):
            lvl = "магистратура" if "(маг" in n else "бакалавриат" if "(бак" in n else ""
            n = re.sub(r",?\s*подгр\.?\s*\d+", "", re.sub(r"\(\s*[а-я]+\.?\s*\)|\*", "", n)).strip(" ,")
            m = re.match(r"\d[зо]([бм])", n)
            lvl = lvl or ({"б": "бакалавриат", "м": "магистратура"}[m[1]] if m else "")
            if re.search(r"\d", n):
                out[(y, n, subj)] = (head, lvl)
    return out


def main():
    f, limit = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 250
    old = json.loads(f.read_text("utf-8")) if f.exists() else {}
    today = dt.date.today()
    year = acad(today)
    # расшифровка групп не меняется: берём прежнюю, открываем только новые номера
    known = {r[0]: old["dir"][r[6]] for r in old.get("all", []) if r[6] >= 0}
    try:
        L = all_groups(get(G + "schedule.php"))
    except OSError as e:
        print("список групп не открылся:", e)
        L = []
    if len(L) < 300:   # сайт отдал не то (или летом список пуст) — оставляем прежний
        print(f"групп на сайте {len(L)} — оставляю прежний список")
        L = [[r[0], r[1], old["fac"][r[2]], *r[3:6]] for r in old.get("all", [])]
        year = old.get("year", year)
    first = inst(old.get("t", {}), L, year)
    todo = sorted((g for g in L if g[0] not in known), key=lambda g: g[2] not in first)[:limit]
    with ThreadPoolExecutor(4) as ex:
        for g, d in zip(todo, ex.map(lambda g: direction(g[0]), todo)):
            if d is not None:
                known[g[0]] = d
    by = {norm(g[1]): g for g in L}
    T = dict(old.get("t", {}))
    for tid in TEACH:
        try:
            new = teacher(tid, acad(today))
        except OSError as e:
            print("расписание преподавателя не открылось:", tid, e)
            continue
        cur = {(r[0], r[1], r[2]): r[3] for r in T.get(tid, [])}   # прошлые годы остаются: у студентов живут старые ссылки
        years = {k[0] for k in new}
        cur = {k: v for k, v in cur.items() if k[0] not in years}
        for (y, n, s), (head, lvl) in new.items():
            g = by.get(norm(n)) if y == year else None
            p = [x.strip() for x in head.split(",")]   # «и.ф.к., заочная, 1 курс»
            desc = [f"{g[5]} курс", g[4], g[3], known.get(g[0], "")] if g else [p[-1], lvl, p[-2] if len(p) > 1 else "", ""]
            cur[(y, n, s)] = "|".join(desc)
        T[tid] = [[*k, v] for k, v in sorted(cur.items())]
    M = {(r[0], r[1]): r[2] for r in old.get("md", [])}   # прошлые годы остаются
    own = {norm(r[1]) for v in T.values() for r in v if r[0] == year and re.search(r"л[её]гк\S* атлет", r[2], re.I)}
    full = today.weekday() == 0 or not any(k[0] == year for k in M)
    mine = inst(T, L, year)
    todo2 = [g for g in L if (norm(g[1]) in own and (year, g[1]) not in M) or (full and g[2] in mine)]
    with ThreadPoolExecutor(4) as ex:
        for g, c in zip(todo2, ex.map(lambda g: moodle(g[0], year), todo2)):
            if c:
                M[(year, g[1])] = c
            elif c == 0 and full:
                M.pop((year, g[1]), None)
    fac, dirs = sorted({g[2] for g in L}), sorted({known[g[0]] for g in L if known.get(g[0])})
    fi, di = {x: i for i, x in enumerate(fac)}, {x: i for i, x in enumerate(dirs)}
    out = {"year": year, "fac": fac, "dir": dirs, "all": [[g[0], g[1], fi[g[2]], g[3], g[4], g[5], di.get(known.get(g[0]) or "", -1)] for g in L], "t": T, "md": [[*k, v] for k, v in sorted(M.items())]}
    same = all(old.get(k) == v for k, v in out.items())
    if same and old.get("at", "") > (today - dt.timedelta(days=20)).isoformat():   # раз в 20 дней пишем и без изменений: без движения GitHub выключает робота через 60 дней
        return print("без изменений")
    f.write_text(json.dumps({"at": today.isoformat(), **out}, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"групп {len(L)}, с расшифровкой {sum(1 for g in L if known.get(g[0]))}, открыто страниц {len(todo)}, у преподавателей: {[len(v) for v in T.values()]}, ссылок Moodle {len(M)}")


if __name__ == "__main__":
    main()
