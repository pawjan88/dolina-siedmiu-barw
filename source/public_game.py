"""Build the static, player-only site, without the private project downloads."""
from html import escape
from pathlib import Path
import re
import json
from hashlib import sha256
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public-game'
OUT.mkdir(exist_ok=True, parents=True)
if any(OUT.iterdir()):
    sys.exit('Wybierz nowy lub pusty katalog docelowy.')

# Only ship runtime code, assets, dependencies and attribution.
for folder in ('assets', 'vendor'):
    for path in (DIST / folder).rglob('*'):
        if path.is_file() and (path.suffix in {
            '.bin', '.glb', '.js', '.ktx2', '.mp3', '.png', '.svg', '.wasm', '.webp', '.woff2'
        } or path.name == 'LICENSE'):
            target = OUT / path.relative_to(DIST)
            target.parent.mkdir(exist_ok=True, parents=True)
            shutil.copyfile(path, target)
for path in [DIST / 'style.css', *DIST.glob('*.js')]:
    shutil.copyfile(path, OUT / path.name)
html = (DIST / 'index.html').read_text(encoding='utf-8')
old = 'href="projekt/">Pliki gry</a>'
if html.count(old) != 1:
    sys.exit('Sprawdź odnośnik do prywatnego katalogu projektu.')
html = html.replace(old, 'href="licencje/">Licencje</a>')
if 'projekt/' in html:
    sys.exit('Wykryto odnośnik do katalogu projektu.')
# Give returning players a consistent module graph even if their browser
# cached the previous release. Models, voices and vendor libraries keep URLs.
scripts = sorted(DIST.glob('*.js'))
stamp = sha256(b''.join(p.read_bytes() for p in [*scripts, DIST / 'style.css'])).hexdigest()[:10]
pattern = r'<script type="importmap">(.*?)</script>'
def versioned(match):
    data = json.loads(match[1])
    for script in scripts:
        name = './' + script.name
        data['imports'][name] = name + '?v=' + stamp
    return '<script type="importmap">' + json.dumps(data, separators=(',', ':')) + '</script>'
html = re.sub(pattern, versioned, html)
html = html.replace('href="style.css"', f'href="style.css?v={stamp}"')
for name in ['icons.js', 'game.js']:
    html = html.replace(f'src="{name}"', f'src="{name}?v={stamp}"')
(OUT / 'index.html').write_text(html, encoding='utf-8')

credits = OUT / 'licencje'
credits.mkdir()
notes = (ROOT / 'licenses/ZASOBY.md').read_text(encoding='utf-8')
notes = notes.replace(' i zawierającą ją próbkę dźwiękową `projekt/dzwieki.mp3`', '')
def item(line):
    s = escape(line)
    s = re.sub(r'\[([^\]]+)\]\((https://[^)]+)\)', r'<a href="\2">\1</a>', s)
    return '<li>' + re.sub(r'`([^`]+)`', r'<code>\1</code>', s) + '</li>'

sources = '\n'.join(item(line[2:]) for line in notes.splitlines() if line.startswith('- '))
legal = []
for path in sorted((ROOT / 'licenses').iterdir()):
    if path.suffix == '.txt' or path.name == 'Piper-gosia-model-card.md':
        dest = path.stem + '.txt'
        shutil.copyfile(path, credits / dest)
        legal.append(f'<a href="{dest}">{escape(path.stem.replace("-", " "))}</a>')
page = """<!doctype html>
<html lang="pl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Źródła i licencje · Lila i Iskra</title>
  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="../style.css">
  <style>
    html,body{height:auto;min-height:100%;overflow:auto}
    body{padding:clamp(20px,6vw,74px);user-select:text;background:#1f463a;line-height:1.55}
    main,nav{max-width:780px;margin:0 auto}
    nav{margin-bottom:1.5rem}
    a{color:inherit;text-underline-offset:.2em}
    main{border-radius:1.6rem;background:#fff9e9;color:#16392e;padding:clamp(20px,5vw,56px);overflow-wrap:anywhere}
    h1{font:600 clamp(2rem,6vw,3.8rem)/1.12 "Playfair Display",serif;text-shadow:none;margin:0 0 1.1rem}
    ul{padding-left:1.1rem}
    li{margin-bottom:1rem}
    footer{border-top:1px solid #16392e44;padding-top:1.2rem;display:flex;gap:.8rem 1.5rem;flex-wrap:wrap}
  </style>
</head>
<body>
  <nav><a href="../">Wróć do gry Lila i Iskra</a></nav>
  <main><h1>Źródła i licencje</h1><ul>""" + sources + '</ul><footer>' + '\n'.join(legal) + '</footer></main></body></html>'
(credits / 'index.html').write_text(page, encoding='utf-8')
print(f'Gotowa strona dla graczy w {OUT}')
