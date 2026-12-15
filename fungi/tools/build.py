#!/usr/bin/env python3
"""Builds the fungi site's HTML pages from content.py.

Run from anywhere:  python3 fungi/tools/build.py
Writes fungi/index.html, fungi/<chapter id>.html and fungi/sources.html.
"""
import html
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)  # fungi/
sys.path.insert(0, HERE)
from content import CHAPTERS  # noqa: E402
from photos import PHOTOS  # noqa: E402
from articles import ARTICLES  # noqa: E402
from urllib.parse import quote  # noqa: E402

SITES = [  # same order and paths as /shared/sites.js
    ('plants', '/', 'Растения'),
    ('fungi', '/fungi/', 'Грибы'),
    ('animals', '/animals/', 'Животные'),
]

FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600&family=Unbounded:wght@500;600&display=swap">')

LOGO = ('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 11.5C3.5 6.5 7.3 3.5 12 3.5s8.5 3 9.5 8c-3 1.2-6.2 1.6-9.5 1.6s-6.5-.4-9.5-1.6z" fill="#ff6a45"/>'
        '<circle cx="8" cy="8.2" r="1.1" fill="#efe7d8"/><circle cx="13.5" cy="6.6" r="1" fill="#efe7d8"/><circle cx="16.8" cy="9.6" r=".9" fill="#efe7d8"/>'
        '<path d="M10 13.2h4l.6 7.3h-5.2z" fill="#efe7d8"/></svg>')

E = html.escape


def strip(s):
    return re.sub(r'<[^>]+>', '', s)


def switch_html():
    cur = ' aria-current="page"'
    return ''.join(f'<a href="{href}"{cur if sid == "fungi" else ""}>{label}</a>' for sid, href, label in SITES)


def menu_html(cur):
    items = []
    for i, ch in enumerate(CHAPTERS, 1):
        c = ' class="cur" aria-current="page"' if ch['id'] == cur else ''
        items.append(f'<li><a href="{ch["id"]}.html"{c}><span class="m-t">{i}. {E(ch["title"])}</span>'
                     f'<span class="m-w">{E(ch["when"])}</span></a></li>')
    return f'''<nav class="menu" id="menu" hidden aria-label="Главы">
  <div class="menu-in">
    <ol class="trail">{''.join(items)}</ol>
    <div class="menu-side">
      <p>Тринадцать глав по порядку: от одноклеточного предка до дрожжей в тесте. Каждую можно читать отдельно.</p>
      <a href="./">Главная и древо грибов</a>
      <a href="articles.html">Статьи: как грибы общаются и управляют другими</a>
      <a href="game/">Игра: стань грибницей</a>
      <a href="sources.html">Источники</a>
      <a href="/">Сайт про растения</a>
      <a href="/animals/">Сайт про животных</a>
    </div>
  </div>
</nav>'''


def page(title, desc, body, cur=None, home=False):
    full = title if home else f'{title} · Грибница'
    return f'''<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{E(full)}</title>
<meta name="description" content="{E(desc)}">
<meta name="theme-color" content="#221812">
<link rel="icon" href="img/favicon.svg" type="image/svg+xml">
{FONTS}
<link rel="stylesheet" href="css/f.css">
<script type="importmap">{{ "imports": {{ "three": "/vendor/three.module.min.js" }} }}</script>
</head>
<body>
<a class="skip" href="#main">К тексту</a>
<header class="top">
  <a class="brand" href="./">{LOGO}<span>Грибница</span></a>
  <nav class="site-switch" data-site-switch aria-label="Сайты">{switch_html()}</nav>
  <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu">Главы</button>
</header>
{menu_html(cur)}
<main id="main">
{body}
</main>
<footer class="foot band">
  <div class="wrap">
    <nav class="site-switch" data-site-switch aria-label="Сайты">{switch_html()}</nav>
    <div class="links"><a href="./">Главная</a><a href="articles.html">Статьи</a><a href="sources.html">Источники</a></div>
  </div>
</footer>
<script type="module" src="js/page.js"></script>
</body>
</html>
'''


def body_html(items):
    out = []
    for b in items:
        if isinstance(b, str):
            out.append(f'<p>{b}</p>')
        elif b[0] == 'note':
            out.append(f'<aside class="note"><b>{b[1]}</b><span>{b[2]}</span></aside>')
        elif b[0] == 'h':
            out.append(f'<h2>{b[1]}</h2>')
    return '\n'.join(out)


COMMONS = 'https://upload.wikimedia.org/wikipedia/commons'


def photo_html(latin, ru):
    key = re.sub(r'<[^>]+>', '', latin).strip()
    if key not in PHOTOS:
        return ''
    name, path, author, lic, width = PHOTOS[key]
    q = quote(name)

    def src(w):
        return f'{COMMONS}/{path}/{q}' if width <= w else f'{COMMONS}/thumb/{path}/{q}/{w}px-{q}'
    return (f'<figure class="ph-wrap"><div class="ph"><img src="{src(500)}" '
            f'srcset="{src(500)} 500w, {src(960)} 960w" sizes="(min-width: 900px) 30vw, 92vw" '
            f'alt="{E(ru)}" loading="lazy" decoding="async" width="500" height="375"></div>'
            f'<figcaption class="credit">Фото: <a href="https://commons.wikimedia.org/wiki/File:{q}" rel="noopener">'
            f'{E(author)}, {E(lic)}</a></figcaption></figure>')


def specs_html(ch):
    rows = []
    for latin, ru, text, facts in ch['specs']:
        dl = ''.join(f'<dt>{E(k)}</dt><dd>{E(v)}</dd>' for k, v in facts)
        rows.append(f'<li class="spec">{photo_html(latin, ru)}<h3>{latin}</h3><p class="ru">{E(ru)}</p><p>{text}</p><dl>{dl}</dl></li>')
    return f'''<section class="specs band" aria-labelledby="specs-h">
  <div class="wrap">
    <h2 id="specs-h">Кого посмотреть</h2>
    <p class="sub">Живые родственники героев главы. Их можно найти в определителе или в лесу.</p>
    <ul class="spec-list">{''.join(rows)}</ul>
  </div>
</section>'''


def sources_html(ch):
    li = ''.join(f'<li><a href="{E(u)}" rel="noopener">{t}</a></li>' if u else f'<li>{t}</li>'
                 for t, u in ch['sources'])
    return f'<section class="srcs band"><div class="wrap"><h2>Откуда это известно</h2><ul>{li}</ul></div></section>'


def pager_html(i):
    parts = []
    if i > 0:
        p = CHAPTERS[i - 1]
        parts.append(f'<a class="prev" href="{p["id"]}.html"><img src="img/{p["id"]}.webp" alt="" loading="lazy" width="120" height="80">'
                     f'<span><span class="dir">Глава {i}, назад</span><span class="t">{E(p["title"])}</span></span></a>')
    if i < len(CHAPTERS) - 1:
        n = CHAPTERS[i + 1]
        solo = ' solo' if i == 0 else ''
        parts.append(f'<a class="next{solo}" href="{n["id"]}.html"><img src="img/{n["id"]}.webp" alt="" loading="lazy" width="120" height="80">'
                     f'<span><span class="dir">Глава {i + 2}, дальше</span><span class="t">{E(n["title"])}</span></span></a>')
    else:
        parts.append('<a class="next" href="./"><img src="img/hero.webp" alt="" loading="lazy" width="120" height="80">'
                     '<span><span class="dir">Конец книги</span><span class="t">К древу грибов</span></span></a>')
    return f'<nav class="pager" aria-label="Соседние главы">{"".join(parts)}</nav>'


def chapter(i, ch):
    n = i + 1
    stage = f'''<section class="stage" data-model="{ch['model']}" aria-label="Объёмная модель: {E(strip(ch['model_note']))}">
  <canvas></canvas>
  <img class="fallback" src="img/{ch['id']}.webp" alt="{E(strip(ch['model_note']))}" hidden>
  <div class="stage-meta">
    <p class="ch">Глава {n} из {len(CHAPTERS)}</p>
    <p class="fig">{E(ch['fig'])}</p>
    <p class="figsub">{E(ch['figsub'])}</p>
  </div>
  <div class="stage-ctl">
    <p class="hint">Потяните, чтобы повернуть</p>
    <button class="regrow" type="button">Вырастить заново</button>
  </div>
</section>'''
    head = f'''<section class="head band">
  <div class="wrap">
    <div>
      <p class="kicker">{E(ch['when'])}</p>
      <h1>{E(ch['title'])}</h1>
    </div>
    <div>
      <p class="lede">{ch['lede']}</p>
    </div>
  </div>
</section>'''
    prose = f'''<article class="prose band">
  <div class="wrap"><div class="col">
    <p class="model-note"><b>В модели.</b> {ch['model_note']}</p>
{body_html(ch['body'])}
  </div></div>
</article>'''
    body = stage + head + prose + specs_html(ch) + sources_html(ch) + pager_html(i)
    return page(ch['title'], strip(ch['lede']), body, cur=ch['id'])


# ------------------------------------------------------------------ articles
def commons_src(path, name, width, w):
    q = quote(name)
    return f'{COMMONS}/{path}/{q}' if width <= w else f'{COMMONS}/thumb/{path}/{q}/{w}px-{q}'


def art_thumb(a):
    name, path, author, lic, width, alt, shape = a['photo']
    return (f'<img src="{commons_src(path, name, width, 500)}" alt="" loading="lazy" decoding="async" width="500" height="333">')


def art_cards(items, cls='art-grid'):
    li = ''.join(f'<li><a href="{a["id"]}.html">{art_thumb(a)}<span class="n">{E(a["topic"])}</span>'
                 f'<span class="t">{E(a["title"])}</span><span class="w">{strip(a["lede"]).split(". ")[0].rstrip(".")}.</span></a></li>'
                 for a in items)
    return f'<ul class="{cls}">{li}</ul>'


def article(i, a):
    name, path, author, lic, width, alt, shape = a['photo']
    q = quote(name)
    sizes = [500, 960, 1280]
    srcset = ', '.join(f'{commons_src(path, name, width, w)} {min(w, width)}w' for w in sizes if w <= width or w == sizes[0])
    big = 960 if shape == 'tall' else 1280
    photo = f'''<section class="art-photo {shape}" aria-label="Фотография">
  <figure>
    <img src="{commons_src(path, name, width, big)}" srcset="{srcset}" sizes="(min-width: 1240px) 1200px, 100vw" alt="{E(alt)}" decoding="async">
    <figcaption class="credit">Фото: <a href="https://commons.wikimedia.org/wiki/File:{q}" rel="noopener">{E(author)}, {E(lic)}</a></figcaption>
  </figure>
</section>'''
    head = f'''<section class="head band">
  <div class="wrap">
    <div>
      <p class="kicker">Статья {i + 1} из {len(ARTICLES)} · {E(a['topic'])}</p>
      <h1>{E(a['title'])}</h1>
    </div>
    <div>
      <p class="lede">{a['lede']}</p>
    </div>
  </div>
</section>'''
    cid, ctitle = a['chapter']
    n = next(k for k, c in enumerate(CHAPTERS, 1) if c['id'] == cid)
    prose = f'''<article class="prose band">
  <div class="wrap"><div class="col">
{body_html(a['body'])}
    <p class="see-ch">Связанная глава: <a href="{cid}.html">{n}. {E(ctitle)}</a></p>
  </div></div>
</article>'''
    others = [b for b in ARTICLES if b['id'] != a['id']]
    more = f'''<section class="more-art band" aria-labelledby="more-h">
  <div class="wrap">
    <div class="sec-h"><h2 id="more-h">Другие статьи</h2><p><a href="articles.html">Все статьи</a></p></div>
    {art_cards(others, 'art-grid three')}
  </div>
</section>'''
    body = head + photo + prose + sources_html(a) + more
    return page(a['title'], strip(a['lede']), body)


def articles_page():
    body = f'''<section class="head band"><div class="wrap"><div><p class="kicker">{len(ARTICLES)} статьи</p><h1>Как грибы общаются и управляют другими</h1></div>
<div><p class="lede">Отдельные истории в стороне от главной линии эволюции: про грибы, которые водят муравьёв, накачивают цикад веществами, рисуют ложные цветы и, возможно, переговариваются импульсами.</p></div></div></section>
<section class="band art-index"><div class="wrap">{art_cards(ARTICLES)}</div></section>'''
    return page('Статьи', 'Статьи о том, как грибы общаются и управляют насекомыми и растениями.', body)


# ------------------------------------------------------------------ home
def tree_svg(sx=1.0, width=720, cls='wide'):
    ch = {c['id']: (i + 1, c) for i, c in enumerate(CHAPTERS)}
    leaves = [  # (name, latin, link, chapter id or None)
        ('Животные', 'Metazoa', '/animals/', None),
        ('Нуклерии', 'Nucleariida', 'opisto.html', 'opisto'),
        ('Хитридиевые', 'Chytridiomycota', 'chytrid.html', 'chytrid'),
        ('Мукоровые', 'Mucoromycota', 'hypha.html', 'hypha'),
        ('Гломеромицеты', 'Glomeromycotina', 'mycorrhiza.html', 'mycorrhiza'),
        ('Сумчатые', 'Ascomycota', 'asco.html', 'asco'),
        ('Базидиальные', 'Basidiomycota', 'agaric.html', 'agaric'),
    ]
    Y = [36 + k * 50 for k in range(len(leaves))]
    X = lambda v: round(v * sx, 1)
    X_END = X(470)
    my = (Y[3] + Y[4]) / 2
    dy = (Y[5] + Y[6]) / 2
    ty = (my + dy) / 2
    fy = (Y[2] + ty) / 2
    hy = (Y[1] + fy) / 2
    ry = (Y[0] + hy) / 2
    nodes = {'R': (X(40), ry), 'H': (X(110), hy), 'F': (X(190), fy), 'T': (X(280), ty), 'M': (X(380), my), 'D': (X(380), dy)}
    lines = []

    def join(px, py, kids, cls='ln'):
        ys = [k[1] for k in kids]
        lines.append(f'<path class="{cls}" d="M{px} {min(ys)}V{max(ys)}"/>')
        for kx, ky in kids:
            lines.append(f'<path class="{cls}" d="M{px} {ky}H{kx}"/>')

    lines.append(f'<path class="ln" d="M4 {ry}H{X(40)}"/>')
    lines.append(f'<path class="ln" d="M{X(40)} {Y[0]}V{hy}"/>')
    lines.append(f'<path class="ln out" d="M{X(40)} {Y[0]}H{X_END}"/>')
    lines.append(f'<path class="ln" d="M{X(40)} {hy}H{X(110)}"/>')
    join(X(110), hy, [(X_END, Y[1]), (X(190), fy)])
    join(X(190), fy, [(X_END, Y[2]), (X(280), ty)])
    join(X(280), ty, [(X(380), my), (X(380), dy)])
    join(X(380), my, [(X_END, Y[3]), (X_END, Y[4])])
    join(X(380), dy, [(X_END, Y[5]), (X_END, Y[6])])
    labels = []
    for k, (name, latin, href, cid) in enumerate(leaves):
        sub = f'{latin}, глава {ch[cid][0]}' if cid else f'{latin}, отдельный сайт'
        labels.append(f'<a href="{href}"><text class="lf" x="{X_END + 10}" y="{Y[k] - 2}">{name}</text>'
                      f'<text class="sm" x="{X_END + 10}" y="{Y[k] + 16}">{sub}</text></a>')
    dots = []
    for key, text, dy_ in (('R', 'опистоконты', -9), ('F', 'грибы', -9), ('D', 'дикарии', 5)):
        x, y = nodes[key]
        dots.append(f'<circle class="nd" cx="{x}" cy="{y}" r="5"/><text class="nl" x="{x + 9}" y="{y + dy_}">{text}</text>')
    h = Y[-1] + 40
    return (f'<svg class="tree {cls}" viewBox="0 0 {width} {h}" role="img" aria-label="Родословное древо грибов: от общих с животными предков до сумчатых и базидиальных грибов">'
            + ''.join(lines) + ''.join(dots) + ''.join(labels) + '</svg>')


def home():
    cards = ''.join(
        f'<li><a href="{c["id"]}.html"><img src="img/{c["id"]}.webp" alt="" loading="lazy" width="600" height="400">'
        f'<span class="n">Глава {i}</span><span class="t">{E(c["title"])}</span><span class="w">{E(c["when"])}</span></a></li>'
        for i, c in enumerate(CHAPTERS, 1))
    body = f'''<section class="hero" data-model="hero" aria-label="Объёмная модель: грибница под лесной подстилкой и плодовые тела над ней">
  <canvas></canvas>
  <img class="fallback" src="img/hero.webp" alt="Грибница под лесной подстилкой и шляпки над ней" hidden>
  <div class="hero-text">
    <h1>Миллиард лет грибов</h1>
    <p>Как одна плавающая клетка стала грибницей размером с город, вывела растения на сушу, переварила древние леса и научилась кормить муравьёв и нас.</p>
    <a class="cta" href="{CHAPTERS[0]['id']}.html">Начать с первой главы</a>
  </div>
  <p class="scale-note">Над землёй видны только шляпки. Сам гриб состоит из нитей под ними.</p>
  <p class="hint">Потяните, чтобы повернуть</p>
</section>
<section class="facts band" aria-label="Цифры">
  <div class="wrap">
    <p class="fact"><b>2,5 млн</b><span>видов грибов на Земле, по оценке. Описано около 155 тысяч.</span></p>
    <p class="fact"><b>460 млн лет</b><span>назад грибы уже жили в союзе с первыми растениями суши.</span></p>
    <p class="fact"><b>965 га</b><span>занимает один опёнок в горах Орегона. Это один из самых больших организмов.</span></p>
    <p class="fact"><b>8 м</b><span>высота прототаксита, загадочного столба девона, который может оказаться грибом.</span></p>
  </div>
</section>
<section class="band" aria-labelledby="tree-h">
  <div class="wrap">
    <div class="sec-h">
      <h2 id="tree-h">Древо грибов</h2>
      <p>Грибы ближе к животным, чем к растениям. Ветви на схеме показывают родство, а не время. Нажмите на группу, чтобы открыть её главу.</p>
    </div>
    <div class="tree-box">{tree_svg()}{tree_svg(0.4, 380, 'narrow')}</div>
  </div>
</section>
<section class="band" aria-labelledby="ch-h">
  <div class="wrap">
    <div class="sec-h"><h2 id="ch-h">Тринадцать глав</h2><p>В каждой главе объёмная модель, которая растёт на глазах, короткий рассказ и живые родственники героев.</p></div>
    <ol class="chap-grid">{cards}</ol>
  </div>
</section>
<section class="band" aria-labelledby="art-h">
  <div class="wrap">
    <div class="sec-h"><h2 id="art-h">Статьи</h2><p>Как грибы общаются, обманывают и управляют насекомыми и растениями. <a href="articles.html">Все статьи</a></p></div>
    {art_cards(ARTICLES)}
  </div>
</section>
<section class="kingdoms band" aria-labelledby="k-h">
  <div class="wrap">
    <div class="sec-h"><h2 id="k-h">Три летописи жизни</h2><p>Грибы, растения и животные рассказаны на трёх отдельных сайтах. Переключиться можно в шапке любой страницы.</p></div>
    <div class="k-list">
      <a href="/"><span class="t">Растения</span><span class="d">От водорослей до цветов и трав.</span></a>
      <a href="./" aria-current="page"><span class="t">Грибы</span><span class="d">От клетки со жгутиком до дрожжей.</span></a>
      <a href="/animals/"><span class="t">Животные</span><span class="d">Главные ветви животных и как они расходились.</span></a>
    </div>
  </div>
</section>'''
    return page('Грибница: эволюция грибов', 'Интерактивная история грибов за миллиард лет: 13 глав с объёмными моделями.', body, home=True)


def sources_page():
    blocks = []
    for i, c in enumerate(CHAPTERS, 1):
        li = ''.join(f'<li><a href="{E(u)}" rel="noopener">{t}</a></li>' if u else f'<li>{t}</li>' for t, u in c['sources'])
        blocks.append(f'<h2><a href="{c["id"]}.html">{i}. {E(c["title"])}</a></h2><ul>{li}</ul>')
    body = f'''<section class="head band"><div class="wrap"><div><h1>Источники</h1></div>
<div><p class="lede">Научные статьи и обзоры, на которых держатся главы. Где учёные спорят, это сказано в тексте главы.</p></div></div></section>
<section class="src-page band"><div class="wrap">{''.join(blocks)}
{''.join(f'<h2><a href="{a["id"]}.html">Статья: {E(a["title"])}</a></h2><ul>' + ''.join(f'<li><a href="{E(u)}" rel="noopener">{t}</a></li>' for t, u in a['sources']) + '</ul>' for a in ARTICLES)}
<h2>Фотографии</h2><p>Фотографии взяты с Wikimedia Commons. Автор и лицензия указаны под каждой фотографией, там же ссылка на её страницу.</p>
<h2>Объёмные модели</h2><p>Модели нарисованы для этого сайта и упрощены: они показывают устройство, а не точный облик.</p></div></section>'''
    return page('Источники', 'Список источников для сайта об эволюции грибов.', body)


def main():
    def w(name, s):
        with open(os.path.join(ROOT, name), 'w', encoding='utf-8') as f:
            f.write(s)
    w('index.html', home())
    for i, ch in enumerate(CHAPTERS):
        w(f'{ch["id"]}.html', chapter(i, ch))
    w('sources.html', sources_page())
    for i, a in enumerate(ARTICLES):
        w(f'{a["id"]}.html', article(i, a))
    w('articles.html', articles_page())
    print('built', len(CHAPTERS) + 3 + len(ARTICLES), 'pages')


if __name__ == '__main__':
    main()
