#!/usr/bin/env python3
"""Builds the HTML pages of the Pailworks site.

Every page shares the same <head>, navigation and footer, so they live here once.
Edit the page bodies in tools/pages/*.html, then run:   python3 tools/build.py
The finished pages are written to the site folder (index.html, pricing.html, ...).
"""
import html
import pathlib
import random
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ROOT / 'tools' / 'pages'

NAV = [('/pricing', 'Pricing'), ('/process', 'Process'), ('/faq', 'FAQ')]

# 12×12 pixel icons. a = outline (text colour), b = light fill, c = accent
ICONS = {
    'coin': [
        '....aaaa....', '..aabbbbaa..', '.abbbbbbbba.', '.abbaaaabba.',
        'abbac..cabba', 'abba....abba', 'abba....abba', 'abbac..cabba',
        '.abbaaaabba.', '.abbbbbbbba.', '..aabbbbaa..', '....aaaa....'],
    'chest': [
        '............', '.aaaaaaaaaa.', '.abbbbbbbba.', '.abbbbbbbba.',
        '.aaaaccaaaa.', '.abbbccbbba.', '.abbbbbbbba.', '.abbbbbbbba.',
        '.abbbbbbbba.', '.aaaaaaaaaa.', '............', '............'],
    'sword': [
        '..........aa', '.........aba', '........aba.', '.......aba..',
        '......aba...', '..c..aba....', '...caba.....', '....cc......',
        '...a.cc.....', '..a.........', '.a..........', 'a...........'],
    'network': [
        'aaaa........', 'abba........', 'abba........', 'aaaa........',
        '.c..........', '.c..........', '.cccccccc...', '.........c..',
        '........aaaa', '........abba', '........abba', '........aaaa'],
    'hammer': [
        '............', '..aaaaaaa...', '..abbbbba...', '..abbbbba...',
        '..aaaaaaa...', '.....c......', '.....c......', '.....c......',
        '.....c......', '.....c......', '....ccc.....', '............'],
    'gem': [
        '............', '...aaaaaa...', '..abbbbbba..', '.abbbccbbba.',
        'aaaaaaaaaaaa', '.abbbbbbbba.', '..abbbbbba..', '...abbbba...',
        '....abba....', '.....aa.....', '............', '............'],
}


def icon(name):
    rows = ICONS[name]
    paths = {'a': [], 'b': [], 'c': []}
    for y, row in enumerate(rows):
        x = 0
        while x < len(row):
            ch = row[x]
            if ch in paths:
                start = x
                while x < len(row) and row[x] == ch:
                    x += 1
                paths[ch].append(f'M{start} {y}h{x - start}v1h-{x - start}z')
            else:
                x += 1
    out = ['<svg class="px" viewBox="0 0 12 12" aria-hidden="true">']
    for cls, fill in (('b', ''), ('c', ''), ('a', ' fill="currentColor"')):
        if paths[cls]:
            klass = '' if cls == 'a' else f' class="{cls}"'
            out.append(f'<path{klass}{fill} d="{"".join(paths[cls])}"/>')
    out.append('</svg>')
    return ''.join(out)


ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5"/></svg>'


# ---------- isometric blocks, drawn as SVG (no images) ----------
# A block sits at grid (x, y, z), z is up. Visible faces: top, left (+y side), right (+x side).
ISO_W, ISO_H, ISO_D = 28, 16, 32


def _n(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.').replace('-0', '0') if round(v, 1) != 0 else '0'


def _pt(p):
    return f'{_n(p[0])},{_n(p[1])}'


_FILLS = {
    't': 'fill:var(--ft);stroke:var(--ft)', 'l': 'fill:var(--fl);stroke:var(--fl)', 'r': 'fill:var(--fr);stroke:var(--fr)',
    'dk': 'fill:rgba(0,0,0,.09)', 'lt': 'fill:rgba(255,255,255,.1)', 'rim-l': 'fill:#739541', 'rim-r': 'fill:#5d7d33',
}


def _inline(svg):
    for cls, style in _FILLS.items():
        svg = svg.replace(f'class="{cls}"', f'style="{style}"')
    return svg.replace('<polygon ', '<polygon stroke-width=".7" stroke-linejoin="round" ')


def _cube(x, y, z, mat, rng):
    px = (x - y) * ISO_W
    py = (x + y) * ISO_H - z * ISO_D
    t0, t1, t2, t3 = (px, py), (px + ISO_W, py + ISO_H), (px, py + 2 * ISO_H), (px - ISO_W, py + ISO_H)
    down = lambda p: (p[0], p[1] + ISO_D)
    faces = {
        't': [t0, t1, t2, t3],
        'l': [t3, t2, down(t2), down(t3)],
        'r': [t2, t1, down(t1), down(t2)],
    }
    out = []
    for f, pts in faces.items():
        out.append(f'<polygon class="{f}" points="{" ".join(_pt(p) for p in pts)}"/>')

    # a few darker and lighter texels per face, so a face reads like a block texture
    def cell(origin, du, dv, i, j, n=4):
        a = lambda u, v: (origin[0] + du[0] * u + dv[0] * v, origin[1] + du[1] * u + dv[1] * v)
        return [a(i / n, j / n), a((i + 1) / n, j / n), a((i + 1) / n, (j + 1) / n), a(i / n, (j + 1) / n)]
    spans = {
        't': (t0, (ISO_W, ISO_H), (-ISO_W, ISO_H)),
        'l': (t3, (ISO_W, ISO_H), (0, ISO_D)),
        'r': (t2, (ISO_W, -ISO_H), (0, ISO_D)),
    }
    # every texel class of one cube goes into a single path, which keeps the page small
    groups = {}
    sub = lambda pts: 'M' + 'L'.join(_pt(p).replace(',', ' ') for p in pts) + 'Z'
    for f, (o, du, dv) in spans.items():
        if mat == 'grass' and f != 't':
            # the green rim on the sides of a grass block
            for i in range(4):
                h = 1 if rng.random() < 0.5 else 0
                groups.setdefault(f'rim-{f}', []).append(sub(cell(o, du, dv, i, h)))
                if h:
                    groups[f'rim-{f}'].append(sub(cell(o, du, dv, i, 0)))
        cells = [(i, j) for i in range(4) for j in range(4)]
        rng.shuffle(cells)
        for k, (i, j) in enumerate(cells[:5]):
            if mat == 'grass' and f != 't' and j < 2:
                continue
            groups.setdefault('dk' if k < 3 else 'lt', []).append(sub(cell(o, du, dv, i, j)))
    for cls, subs in groups.items():
        out.append(f'<path class="{cls}" d="{"".join(subs)}"/>')
    return ''.join(out), [t0, t1, t2, t3, down(t1), down(t2), down(t3)]


def _scene(name):
    c = []
    if name in ('hero', 'cta'):
        big = name == 'hero'
        nx, ny = (5, 4) if big else (4, 3)
        for x in range(nx):
            for y in range(ny):
                c.append((x, y, 0, 'stone' if (x, y) in ((nx - 1, 0),) else 'grass'))
                if x == nx - 1 or y == ny - 1:
                    c.append((x, y, -1, 'dirt'))
        fx, fy = nx - 1, ny - 1
        for x, y in [(fx, 1), (fx, 2), (fx, fy), (1, fy), (2, fy), (fx - 1, fy)]:
            if x < nx and y < ny:
                c.append((x, y, -2, 'stone'))
        for x, y in [(fx, fy), (fx - 1, fy), (fx, fy - 1)]:
            c.append((x, y, -3, 'stone'))
        # a tree
        for z in (1, 2, 3):
            c.append((1, 1, z, 'log'))
        for x in range(3):
            for y in range(3):
                if (x, y) != (0, 0):
                    c.append((x, y, 4, 'leaf'))
        for x, y in [(1, 1), (0, 1), (1, 0), (2, 1), (1, 2)]:
            c.append((x, y, 5, 'leaf'))
        # a small build in the corner
        if big:
            c += [(fx, fy, 1, 'plank'), (fx - 1, fy, 1, 'plank'), (fx, fy - 1, 1, 'stone'), (fx, fy, 2, 'plank')]
        else:
            c += [(fx, fy, 1, 'plank'), (fx, fy - 1, 1, 'stone')]
        pail = (fx, 0.6, 2.6) if big else (fx, 0.4, 2.4)
    elif name == 'trio':
        c = [(0, 0, 0, 'grass'), (3.0, -2.6, 0.2, 'stone')]
        pail = (1.6, -1.0, 1.0)
    else:  # one block, for the loader
        c = []
        pail = (0, 0, 0)

    rng = random.Random(7 if name == 'hero' else 11)
    build_order = {id(b): i for i, b in enumerate(sorted(c, key=lambda b: (b[2], b[0] + b[1])))}
    parts, pts = [], []
    # each block is drawn a few times at the origin and then reused: one texture variant per <use>
    defs = []
    if c:
        for kind, count in ((('c', 1), ('g', 1)) if name == 'trio' else (('c', 3), ('g', 2))):
            for v in range(count):
                svg, _ = _cube(0, 0, 0, 'grass' if kind == 'g' else 'other', rng)
                defs.append(f'<g id="{name}-{kind}{v}">{_inline(svg)}</g>')
    for b in sorted(c, key=lambda b: (b[0] + b[1] + b[2], b[2])):
        _, p = _cube(*b, rng)
        pts += p
        o = build_order[id(b)]
        kind, count = ('g', 2) if b[3] == 'grass' else ('c', 3)
        if name == 'trio':
            count = 1
        ux, uy = (b[0] - b[1]) * ISO_W, (b[0] + b[1]) * ISO_H - b[2] * ISO_D
        use = f'<use href="#{name}-{kind}{rng.randrange(count)}" x="{_n(ux)}" y="{_n(uy)}"/>'
        parts.append(f'<g class="b m-{b[3]}" style="--o:{o}">{use}</g>')
    svg, p = _cube(*pail, 'pail', rng)
    pts += p
    # the floating orange block: our "plugin", with a few sparks rising from it
    cx = (pail[0] - pail[1]) * ISO_W
    cy = (pail[0] + pail[1]) * ISO_H - pail[2] * ISO_D
    sparks = ''.join(
        f'<rect class="spark" x="{cx + dx:.1f}" y="{cy + 6:.1f}" width="4" height="4" style="--s:{k}"/>'
        for k, dx in enumerate((-14, 6, -4, 16)))
    parts.append(f'<g class="b pail" style="--o:{len(c)}"><g class="bob">{svg}</g>{sparks if name != "loader" else ""}</g>')
    xs, ys = [q[0] for q in pts], [q[1] for q in pts]
    pad = 24 if name != 'loader' else 2
    vb = f'{min(xs) - pad:.0f} {min(ys) - pad - (14 if name != "loader" else 0):.0f} {max(xs) - min(xs) + 2 * pad:.0f} {max(ys) - min(ys) + 2 * pad:.0f}'
    return f'<svg class="blocks blocks-{name}" viewBox="{vb}" aria-hidden="true">{f'<defs>{"".join(defs)}</defs>' if defs else ''}{"".join(parts)}</svg>'


def loader():
    letters = ''.join(f'<span style="--k:{k}">{ch}</span>' for k, ch in enumerate('Pailworks'))
    bar = ''.join(f'<i style="--k:{k}"></i>' for k in range(8))
    return f'''
  <div class="loader" aria-hidden="true">
    <div class="loader-inner">
      {_scene('loader')}
      <p class="loader-word">{letters}</p>
      <div class="loader-bar">{bar}</div>
    </div>
  </div>
'''

HEAD = '''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{title}</title>
  <meta name="description" content="{description}">{robots}
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{description}">
  <meta property="og:type" content="website">
  <meta name="theme-color" content="#f4f2ec" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#121110" media="(prefers-color-scheme: dark)">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="preload" href="/fonts/geist-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/instrument-serif-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
  <script>(function () {{ var d = document.documentElement; d.classList.add('js'); try {{ var t = localStorage.getItem('theme'); if (t === 'light' || t === 'dark') d.dataset.theme = t; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {{ var n = performance.getEntriesByType('navigation')[0]; if (!sessionStorage.getItem('pw-intro') || (n && n.type === 'reload')) {{ d.classList.add('play-intro'); sessionStorage.setItem('pw-intro', '1'); }} }} }} catch (e) {{}} }})();</script>
  <link rel="stylesheet" href="/assets/style.css">
  <script src="/assets/site.js" defer></script>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
'''


def nav(current):
    links = []
    for href, label in NAV:
        cur = ' aria-current="page"' if href == current else ''
        links.append(f'<a href="{href}"{cur}>{label}</a>')
    menu = []
    for i, (href, label) in enumerate(NAV + [('/request', 'Request a plugin')]):
        cur = ' aria-current="page"' if href == current else ''
        menu.append(f'<a href="{href}" style="--i:{i}"{cur}>{label}</a>')
    return f'''
  <header class="nav" id="nav">
    <div class="nav-inner">
      <a class="wordmark" href="/" aria-label="Pailworks, home">Pailworks</a>
      <nav class="nav-links" aria-label="Main">
        {"\n        ".join(links)}
      </nav>
      <a class="btn btn-primary btn-sm nav-cta" href="/request">Request a plugin</a>
      <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open menu"><span></span><span></span></button>
    </div>
    <nav class="menu" id="menu" aria-label="Menu" hidden>
      {"\n      ".join(menu)}
    </nav>
  </header>
'''


def footer(current):
    def link(href, label):
        cur = ' aria-current="page"' if href == current else ''
        return f'<a href="{href}"{cur}>{label}</a>'
    return f'''
  <footer class="footer">
    <div class="container footer-grid">
      <div class="footer-brand">
        <a class="wordmark" href="/">Pailworks</a>
        <p class="fine">Custom plugins for Minecraft servers.<br>Paper · Spigot · Folia · Velocity · BungeeCord</p>
      </div>
      <nav class="footer-col" aria-label="Pages">
        <p class="footer-h">Pages</p>
        {link('/pricing', 'Pricing')}
        {link('/process', 'Process')}
        {link('/faq', 'FAQ')}
        {link('/request', 'Request a plugin')}
      </nav>
      <nav class="footer-col" aria-label="Legal">
        <p class="footer-h">Legal</p>
        {link('/imprint', 'Imprint')}
        {link('/privacy', 'Privacy')}
      </nav>
      <div class="theme" role="radiogroup" aria-label="Colour theme">
        <button type="button" role="radio" data-theme-choice="system" aria-checked="true">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="M10 3.5v13a6.5 6.5 0 0 0 0-13z" class="fill"/></svg>System
        </button>
        <button type="button" role="radio" data-theme-choice="light" aria-checked="false">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="3.5"/><path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3 6 14M14 6l1.3-1.3"/></svg>Light
        </button>
        <button type="button" role="radio" data-theme-choice="dark" aria-checked="false">
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 12.2A6.5 6.5 0 0 1 7.8 4a6.5 6.5 0 1 0 8.2 8.2z"/></svg>Dark
        </button>
      </div>
    </div>
    <div class="container">
      <p class="fine disclaimer">© <span id="year">2026</span> Pailworks. Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</p>
    </div>
  </footer>
</body>
</html>
'''


def build(name, src):
    text = src.read_text()
    meta, body = text.split('\n---\n', 1)
    m = dict(re.findall(r'^(\w+):\s*(.*)$', meta, re.M))
    current = m.get('path', '/' + name)
    body = re.sub(r'\{\{icon:(\w+)\}\}', lambda mm: icon(mm.group(1)), body)
    body = body.replace('{{arrow}}', ARROW)
    page = HEAD.format(
        title=html.escape(m['title'], quote=True),
        description=html.escape(m['description'], quote=True),
        robots='\n  <meta name="robots" content="noindex">' if m.get('noindex') else '',
    )
    body = re.sub(r'\{\{blocks:(\w+)\}\}', lambda mm: _scene(mm.group(1)), body)
    page += loader() + nav(current) + '\n  <main id="main"' + (' class="' + m['main'] + '"' if m.get('main') else '') + '>\n' + body.rstrip() + '\n  </main>\n' + footer(current)
    (ROOT / f'{name}.html').write_text(page)
    print('built', f'{name}.html')


if __name__ == '__main__':
    for src in sorted(PAGES.glob('*.html')):
        build(src.stem, src)
