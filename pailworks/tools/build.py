#!/usr/bin/env python3
"""Builds the HTML pages of the Pailworks site.

Every page shares the same <head>, navigation and footer, so they live here once.
Edit the page bodies in tools/pages/*.html, then run:   python3 tools/build.py
The finished pages are written to the site folder (index.html, pricing.html, ...).
"""
import html
import pathlib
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
  <script>(function () {{ document.documentElement.classList.add('js'); try {{ var t = localStorage.getItem('theme'); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; }} catch (e) {{}} }})();</script>
  <link rel="stylesheet" href="/assets/style.css">
  <script src="/assets/site.js" defer></script>{extra_head}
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
        extra_head='\n  <script src="/assets/world.js" defer></script>' if m.get('world') else '',
    )
    page += nav(current) + '\n  <main id="main"' + (' class="' + m['main'] + '"' if m.get('main') else '') + '>\n' + body.rstrip() + '\n  </main>\n' + footer(current)
    (ROOT / f'{name}.html').write_text(page)
    print('built', f'{name}.html')


if __name__ == '__main__':
    for src in sorted(PAGES.glob('*.html')):
        build(src.stem, src)
