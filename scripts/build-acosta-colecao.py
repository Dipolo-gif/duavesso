# Fotos da coleção da A Costa Store (Onda e Farol, em 4 modelagens e até 3 cores).
# Cada PNG original é um grid 2×3 (frente, lado, costas; modelo e modelo). Cada cor vira 4 fotos 2:3:
#   1 costas (ele) · 2 frente (ele) · 3 costas (ela) · 4 frente (ela)
# A célula quadrada fica colada embaixo e o topo é completado com o próprio fundo do estúdio.
#   uso: python3 scripts/build-acosta-colecao.py <pasta com os PNGs>   (nomes: <id>-image.png)
# Saída: dist/assets/<conjunto>-<n>-{400,800,1024}.webp + <conjunto>-<n>-1024.jpg
import sys
from PIL import Image, ImageFilter
SRC = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
SETS = {
 'acosta-onda-marmo-preto':'b45315ae','acosta-onda-marmo-offwhite':'15670fdc','acosta-onda-marmo-cinza':'6de4afb6',
 'acosta-farol-marmo-preto':'d5d38216','acosta-farol-marmo-offwhite':'adee5a37','acosta-farol-marmo-cinza':'9e50db09',
 'acosta-onda-bulk-preto':'fd781e89','acosta-onda-bulk-offwhite':'f71b0320','acosta-onda-bulk-cinza':'42f0353e',
 'acosta-farol-bulk-preto':'1cb02223','acosta-farol-bulk-offwhite':'9a9c2c25','acosta-farol-bulk-cinza':'c51d9e32',
 'acosta-onda-suedine-preto':'edb4363c','acosta-onda-suedine-offwhite':'2bda9058','acosta-onda-suedine-cinza':'6a2cb475',
 'acosta-farol-suedine-preto':'7b31b8ee','acosta-farol-suedine-offwhite':'06346410','acosta-farol-suedine-cinza':'387804ee',
 'acosta-onda-tshirt-preto':'e7b451fd','acosta-onda-tshirt-offwhite':'1c522f0d',
 'acosta-farol-tshirt-preto':'20b2025f','acosta-farol-tshirt-offwhite':'bb955bde'}
CELLS = [(2, 0), (0, 0), (2, 1), (0, 1)]  # (linha, coluna)
def photo(cell):
    # Centraliza a pessoa e troca o resto da célula (inclusive o braço do outro modelo na borda)
    # pelo fundo do estúdio, com transição suave.
    w, h = cell.size
    sm = cell.filter(ImageFilter.GaussianBlur(2)); px = sm.load()
    ref = [sum(px[x, 4][c] for x in range(0, w, 8)) / len(range(0, w, 8)) for c in range(3)]
    diff = lambda p: max(abs(p[c] - ref[c]) for c in range(3))  # cor, não só claro/escuro (cinza no cinza)
    fg = [sum(1 for y in range(h // 4, h, 6) if diff(px[x, y]) > 16) > 5 for x in range(w)]
    # faixa contínua de colunas com gente que passa mais perto do centro (tolera buracos de até 6 px)
    runs, start, gap = [], None, 0
    for x, f in enumerate(fg + [False] * 8):
        if f: start = x if start is None else start; gap = 0
        elif start is not None:
            gap += 1
            if gap > 6: runs.append((start, x - gap)); start, gap = None, 0
    x0, x1 = min(runs, key=lambda r: 0 if r[0] <= w // 2 <= r[1] else min(abs(r[0] - w // 2), abs(r[1] - w // 2))) if runs else (0, w - 1)
    if x1 - x0 < w * 0.35: x0, x1 = int(w * 0.12), int(w * 0.88)  # não achou direito: não mexe
    dx = w // 2 - (x0 + x1) // 2
    W, H = w, int(w * 1.5)
    fill = cell.crop((0, 0, w, 6)).resize((w, 1)).resize((W, H)).filter(ImageFilter.GaussianBlur(24))
    mask = Image.new('L', (w, h), 0)
    m = 18
    mask.paste(255, (max(0, x0 - m), 14, min(w, x1 + m), h))
    mask = mask.filter(ImageFilter.GaussianBlur(9))
    out = fill.copy()
    out.paste(cell, (dx, H - h), mask)
    cut = int(H * 0.14); cw = int((H - cut) / 1.5); x0c = (W - cw) // 2
    return out.crop((x0c, cut, x0c + cw, H)).resize((1024, 1536), Image.LANCZOS)
for name, src in SETS.items():
    im = Image.open(f'{SRC}/{src}-image.png').convert('RGB')
    cw, ch = im.size[0] // 2, im.size[1] // 3
    for n, (r, c) in enumerate(CELLS, 1):
        p = photo(im.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)))
        p.save(f'dist/assets/{name}-{n}-1024.jpg', quality=80, optimize=True, progressive=True)
        for wdt in (400, 800, 1024):
            p.resize((wdt, int(wdt * 1.5)), Image.LANCZOS).save(f'dist/assets/{name}-{n}-{wdt}.webp', quality=78, method=6)
    print(name)
