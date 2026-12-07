from base64 import b64encode
from pathlib import Path

root = Path(__file__).parent
parts = 'data simulation meteors ai render pixel-art planet-art meteor-art front interface controls research session'.split()
javascript = '\n\n'.join((root / (part + '.js')).read_text() for part in parts)
html = (root / 'frame.html').read_text()
assets = root / 'assets'

def embed(path, mime):
    encoded = b64encode(path.read_bytes()).decode('ascii')
    return f'url("data:{mime};base64,{encoded}")'

font = embed(assets / 'caveat-brush.woff2', 'font/woff2')
license_text = (assets / 'caveat-brush-OFL.txt').read_text()
font_rule = f'/*\n{license_text}\n*/\n@font-face{{font-family:"Caveat Brush";src:{font} format("woff2");font-display:swap}}'
background = embed(assets / 'home-background.jpg', 'image/jpeg')
styles = (root / 'style.css').read_text().replace('/*MENU_FONT*/', font_rule).replace('/*MENU_BACKGROUND*/', background)
html = html.replace('/*STYLES*/', styles)
html = html.replace('/*SCRIPTS*/', javascript)
(root / 'combined.js').write_text(javascript)
temporary = root / 'meridiano-estelar.html.tmp'
temporary.write_text(html)
temporary.replace(root / 'meridiano-estelar.html')
