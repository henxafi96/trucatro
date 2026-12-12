# Gera os ícones do app (provisórios): uma carta com o "T" do Trucatro sobre o feltro.
# Uso: python3 scripts/gerar-icones.py
from PIL import Image, ImageDraw, ImageFont
import os

SAIDA = os.path.join(os.path.dirname(__file__), '..', 'public', 'icones')

def icone(tam):
    img = Image.new('RGB', (tam, tam), (22, 36, 26))
    d = ImageDraw.Draw(img)
    m = tam * 0.2
    w = tam - 2 * m
    d.rounded_rectangle([m, m * 0.8, m + w, tam - m * 0.8], radius=tam * 0.06, fill=(244, 234, 210), outline=(201, 162, 39), width=max(2, tam // 40))
    try:
        fonte = ImageFont.truetype('DejaVuSerif-Bold.ttf', int(tam * 0.42))
    except OSError:
        fonte = ImageFont.load_default()
    d.text((tam / 2, tam / 2), 'T', font=fonte, fill=(150, 30, 30), anchor='mm')
    return img

for nome, tam in [('icone-192.png', 192), ('icone-512.png', 512), ('apple-touch-icon.png', 180)]:
    icone(tam).save(os.path.join(SAIDA, nome))
print('ok')
