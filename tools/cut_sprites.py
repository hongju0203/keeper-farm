"""마젠타(#FF00FF) 배경의 스프라이트 시트를 포즈별 투명 이미지로 잘라 낸다.

사용: python tools/cut_sprites.py <시트.png> <출력 폴더> <이름1,이름2,...> [--size 512] [--tight]
이름은 시트의 왼쪽 위부터 읽는 순서대로 적는다.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage


def key_out_magenta(img):
    rgb = np.asarray(img.convert("RGB")).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # 마젠타일수록 min(R,B)-G 가 크다. 캐릭터 색(갈색·크림·분홍·초록)은 0 이하.
    m = np.clip((np.minimum(r, b) - g) / 255.0, 0, 1)
    alpha = np.clip(1.0 - (m - 0.08) / 0.55, 0, 1)
    # 가장자리에 섞인 배경색을 걷어 낸다.
    a = np.maximum(alpha, 1e-3)[..., None]
    magenta = np.array([255.0, 0.0, 255.0])
    clean = np.clip((rgb - (1 - a) * magenta) / a, 0, 255)
    out = np.dstack([clean, alpha * 255]).astype(np.uint8)
    return out


def main():
    sheet, out_dir, names = sys.argv[1], Path(sys.argv[2]), sys.argv[3].split(",")
    size = int(sys.argv[sys.argv.index("--size") + 1]) if "--size" in sys.argv else 512
    out_dir.mkdir(parents=True, exist_ok=True)

    rgba = key_out_magenta(Image.open(sheet))
    solid = rgba[..., 3] > 128
    # 머리 위 하트처럼 떨어진 조각이 같은 포즈로 묶이도록 살짝 부풀려서 덩어리를 센다.
    grown = ndimage.binary_dilation(solid, iterations=18)
    labels, n = ndimage.label(grown)
    areas = ndimage.sum(solid, labels, range(1, n + 1))
    keep = np.argsort(areas)[::-1][: len(names)] + 1
    if len(keep) < len(names):
        sys.exit(f"포즈를 {len(names)}개 찾아야 하는데 {len(keep)}개만 찾았습니다.")

    boxes = []
    for lab in keep:
        ys, xs = np.where((labels == lab) & (rgba[..., 3] > 8))
        boxes.append((ys.min(), ys.max() + 1, xs.min(), xs.max() + 1))
    # 읽는 순서(위 줄 → 아래 줄, 왼쪽 → 오른쪽)로 정렬
    h = rgba.shape[0]
    rows = sorted(set(round(((b[0] + b[1]) / 2) / h * 2 - 0.5) for b in boxes))
    boxes.sort(key=lambda b: (rows.index(round(((b[0] + b[1]) / 2) / h * 2 - 0.5)), b[2]))

    biggest = max(max(b[1] - b[0], b[3] - b[2]) for b in boxes)
    scale = (size * 0.94) / biggest  # 모든 포즈에 같은 배율을 써서 크기 관계를 지킨다
    tight = "--tight" in sys.argv
    for name, (y0, y1, x0, x1), lab in zip(names, boxes, [None] * len(boxes)):
        crop = Image.fromarray(rgba[y0:y1, x0:x1], "RGBA")
        if tight:  # 물건: 여백 없이, 긴 쪽이 size 가 되게
            k = size / max(crop.size)
            crop = crop.resize((max(1, round(crop.width * k)), max(1, round(crop.height * k))), Image.LANCZOS)
            crop.save(out_dir / f"{name}.webp", quality=92, method=6)
            print(name, crop.size)
            continue
        w, hh = max(1, round(crop.width * scale)), max(1, round(crop.height * scale))
        crop = crop.resize((w, hh), Image.LANCZOS)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        canvas.paste(crop, ((size - w) // 2, size - hh - round(size * 0.03)), crop)  # 발이 바닥에 닿게
        canvas.save(out_dir / f"{name}.webp", quality=92, method=6)
        print(name, crop.size)


if __name__ == "__main__":
    main()
