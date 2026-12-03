"""
Gera a textura de luz da onda da abertura (src/assets/lume-wave-portrait.webp)
a partir da prancha de referência (docs/conversa/referencias/07-prancha-identidade.webp).

Recorta a metade de baixo da tela de abertura da prancha, remove botão, "Entrar",
barra de início e cantos do aparelho (interpolação vertical + inpainting), amplia
para 1170 px de largura, suaviza e aplica um granulado fino.

Uso (na raiz do repositório):
  pip install opencv-python-headless numpy pillow
  python apps/web/scripts/build-wave-texture.py \
    docs/conversa/referencias/07-prancha-identidade.webp apps/web/src/assets/lume-wave-portrait.webp [saturação=1.4]
"""
import sys

import cv2, numpy as np
from PIL import Image, ImageEnhance, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
# saturação extra das cores (1 = igual à prancha)
SATURATE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.4
board = np.array(Image.open(SRC).convert('RGB'))
X0, X1, Y0, Y1 = 55, 290, 712, 968          # metade de baixo da tela do celular na prancha
crop = board[Y0:Y1, X0:X1].copy()
h, w = crop.shape[:2]
mask = np.zeros((h, w), np.uint8)
def rect(x0, y0, x1, y1, pad=3):
    mask[max(0, y0-Y0-pad):y1-Y0+pad, max(0, x0-X0-pad):x1-X0+pad] = 255
# botão "Começar", "Entrar", barra de início (coordenadas da prancha)
rect(44+37, 690+167, 44+221, 690+207, pad=4)
rect(44+110, 690+221, 44+147, 690+236)
rect(44+88, 690+266, 44+171, 690+274)
# cantos inferiores arredondados do aparelho (fora de um retângulo com raio ~26px)
r = 26
yy, xx = np.mgrid[0:h, 0:w]
for cx in (r, w-1-r):
    cy = h-1-r
    out = ((xx-cx)**2 + (yy-cy)**2 > r*r) & (yy > cy) & ((xx < r) if cx == r else (xx > w-1-r))
    mask[out] = 255
mask[-3:, :] = 255  # última linha (borda do aparelho)
# 1) áreas retangulares (botões, barra): interpolação vertical coluna a coluna,
#    que continua o degradê de cima para baixo sem criar faixa plana
def vfill(x0, y0, x1, y1, pad):
    a, b = y0-Y0-pad-1, y1-Y0+pad+1
    l, r = max(0, x0-X0-pad-2), min(w, x1-X0+pad+2)
    top = crop[a-2:a+1, l:r].astype(np.float32).mean(axis=0)
    bot = crop[min(h-1, b):min(h, b+3), l:r].astype(np.float32).mean(axis=0) if b < h else top
    for y in range(a+1, min(b, h)):
        t = (y-a)/(b-a)
        crop[y, l:r] = ((1-t)*top + t*bot).astype(np.uint8)
    # suaviza as laterais do retângulo
    region = crop[max(0,a-3):min(h,b+3), max(0,l-4):min(w,r+4)]
    crop[max(0,a-3):min(h,b+3), max(0,l-4):min(w,r+4)] = cv2.GaussianBlur(region, (0,0), 2.2)
vfill(44+37, 690+167, 44+221, 690+207, 4)
vfill(44+110, 690+221, 44+147, 690+236, 3)
vfill(44+88, 690+266, 44+171, 690+274, 2)
for y0_, y1_, x0_, x1_ in [(690+167,690+207,44+37,44+221),(690+221,690+236,44+110,44+147),(690+266,690+274,44+88,44+171)]:
    mask[max(0,y0_-Y0-6):y1_-Y0+6, max(0,x0_-X0-6):x1_-X0+6] = 0
bgr = cv2.cvtColor(crop, cv2.COLOR_RGB2BGR)
fixed = cv2.inpaint(bgr, mask, 9, cv2.INPAINT_TELEA)
fixed = cv2.cvtColor(fixed, cv2.COLOR_BGR2RGB)
# amplia para largura de iPhone (1170) e suaviza os blocos da compressão
W = 1170; H = round(h * W / w)
big = Image.fromarray(fixed).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.2))
big = ImageEnhance.Color(big).enhance(SATURATE)
arr = np.asarray(big).astype(np.float32)
# granulado fino, mais visível nas áreas iluminadas (como na prancha)
rng = np.random.default_rng(7)
lum = arr.mean(axis=2, keepdims=True) / 255
noise = rng.normal(0, 1, (H, W, 1)) * (2.0 + 5.0 * lum)
arr = np.clip(arr + noise, 0, 255).astype(np.uint8)
Image.fromarray(arr).save(OUT, quality=84, method=6)
print(w, h, '->', W, H)
