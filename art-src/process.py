"""
원본 캐릭터 그림(흰 배경 전신 JPG)을 게임용 스탠딩 PNG로 다듬는다.

  1) 흰 배경 제거 (테두리와 연결된 흰 영역 + 머리카락 사이에 갇힌 흰 틈) → 투명
  2) 경계선은 color-to-alpha 로 부드럽게 처리 (흰 테두리 잔상 제거)
  3) 머리 크기를 기준으로 네 캐릭터의 배율을 맞추고, 머리~허벅지 구도로 잘라냄
  4) 표정 변형(볼 홍조 등)을 얼굴 위치에 덧입혀 여러 장 생성

사용법:  python3 art-src/process.py
결과:    public/characters/<id>/<표정>.webp
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', 'public', 'characters')
CONF = json.load(open(os.path.join(ROOT, 'characters.json'), encoding='utf-8'))

# 출력 캔버스: 800x1200, 머리 꼭대기 ~ y=HEAD_TOP, 머리 높이(정수리~턱) = HEAD_H
W, H = 800, 1200
HEAD_TOP = 60
HEAD_H = 250


def remove_bg(img: Image.Image) -> Image.Image:
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    mn = a.min(axis=2)
    mx = a.max(axis=2)
    cand = (mn >= 236) & ((mx - mn) <= 14)
    lab, n = ndimage.label(cand)
    bg = np.zeros_like(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    border.discard(0)
    sizes = ndimage.sum(cand, lab, index=np.arange(1, n + 1))
    means = ndimage.mean(mn, lab, index=np.arange(1, n + 1))
    for i in range(1, n + 1):
        if i in border:
            bg |= lab == i
        elif sizes[i - 1] > 350 and means[i - 1] > 250.5:
            # 머리카락/팔 사이에 갇힌 순백 틈 (셔츠는 음영이 있어 평균이 더 낮다)
            bg |= lab == i
    alpha = np.where(bg, 0.0, 1.0)
    # 경계 띠: color-to-alpha
    band = ndimage.binary_dilation(bg, iterations=3) & ~bg
    c2a = ((255.0 - a) / 255.0).max(axis=2)
    c2a = np.clip(c2a * 1.15, 0, 1)
    alpha = np.where(band, np.maximum(c2a, 0.0), alpha)
    # 색 복원 (흰색과 섞인 부분 제거)
    al = np.clip(alpha, 1e-3, 1)[..., None]
    rgb = np.where(band[..., None], (a - 255.0 * (1 - al)) / al, a)
    rgb = np.clip(rgb, 0, 255)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    im = Image.fromarray(out, 'RGBA')
    # 아주 작은 떠다니는 조각 제거
    return im


def frame(im: Image.Image, c: dict) -> Image.Image:
    """머리 크기 기준으로 배율을 맞추고 800x1200 캔버스에 배치"""
    top, chin, cx = c['head_top'], c['chin'], c['face_x']
    s = HEAD_H / (chin - top)
    im2 = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ox = round(W / 2 - cx * s + c.get('shift_x', 0))
    oy = round(HEAD_TOP - top * s)
    canvas.alpha_composite(im2, (max(ox, 0), max(oy, 0)), (max(-ox, 0), max(-oy, 0)))
    # 아래쪽은 자연스럽게 흐려지도록 (텍스트 상자 뒤로 사라짐)
    fade = np.ones((H,), np.float32)
    f0 = int(H * 0.86)
    fade[f0:] = np.linspace(1, 0, H - f0)
    arr = np.asarray(canvas).astype(np.float32)
    arr[..., 3] *= fade[:, None]
    return Image.fromarray(arr.astype(np.uint8), 'RGBA'), s, ox, oy


def soft_ellipse(size, box, color, blur, opacity):
    layer = Image.new('RGBA', size, (0, 0, 0, 0))
    from PIL import ImageDraw
    d = ImageDraw.Draw(layer)
    d.ellipse(box, fill=color + (int(255 * opacity),))
    return layer.filter(ImageFilter.GaussianBlur(blur))


def variant(base: Image.Image, c: dict, s: float, ox: int, oy: int, kind: str) -> Image.Image:
    im = base.copy()
    if kind in ('blush', 'shy'):
        # 양 볼에 홍조
        for (x, y) in c['cheeks']:
            X, Y = x * s + ox, y * s + oy
            r = 0.09 * HEAD_H
            layer = soft_ellipse(im.size, (X - r, Y - r * 0.45, X + r, Y + r * 0.45), (255, 120, 140), r * 0.35, 0.55 if kind == 'blush' else 0.75)
            # 캐릭터 영역 안에서만
            la = np.asarray(layer).astype(np.float32)
            la[..., 3] *= np.asarray(im)[..., 3] / 255.0
            im.alpha_composite(Image.fromarray(la.astype(np.uint8), 'RGBA'))
    if kind == 'shy':
        from PIL import ImageDraw
        d = ImageDraw.Draw(im)
        for (x, y) in c['cheeks']:
            X, Y = x * s + ox, y * s + oy
            for k in range(3):
                bx = X - 14 + k * 11
                d.line((bx, Y + 8, bx + 7, Y - 6), fill=(225, 90, 110, 200), width=3)
    if kind == 'dark':
        # 얼굴에 그늘 (우울 / 심각)
        arr = np.asarray(im).astype(np.float32)
        yy = np.arange(H)[:, None]
        top = HEAD_TOP + HEAD_H * 0.15
        bot = HEAD_TOP + HEAD_H * 0.55
        g = np.clip((bot - yy) / (bot - top), 0, 1) * 0.28
        g = np.broadcast_to(g, arr.shape[:2])
        arr[..., :3] *= (1 - g[..., None] * np.array([0.9, 0.95, 0.75]))
        im = Image.fromarray(arr.astype(np.uint8), 'RGBA')
    return im


def main():
    only = sys.argv[1:] or list(CONF.keys())
    for cid in only:
        c = CONF[cid]
        src = Image.open(os.path.join(ROOT, 'original', f'{cid}.jpg'))
        cut = remove_bg(src)
        base, s, ox, oy = frame(cut, c)
        d = os.path.join(OUT, cid)
        os.makedirs(d, exist_ok=True)
        base.save(os.path.join(d, 'normal.webp'), quality=90, method=6)
        for name, kind in c.get('variants', {}).items():
            variant(base, c, s, ox, oy, kind).save(os.path.join(d, f'{name}.webp'), quality=90, method=6)
        print(cid, 'scale %.3f' % s, 'variants', list(c.get('variants', {}).keys()))


if __name__ == '__main__':
    main()
