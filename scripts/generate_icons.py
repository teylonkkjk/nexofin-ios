"""Gera ícones PNG reais (180x180 Apple Touch, 192x192, 512x512) e favicon.svg usando apenas stdlib."""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC_DIR = ROOT / "public"
ICONS_DIR = PUBLIC_DIR / "icons"


def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def _encode_rgba_png(width: int, height: int, pixels: bytearray) -> bytes:
    raw = bytearray()
    stride = width * 4
    for y in range(height):
        raw.append(0)  # Filter type 0 (None)
        start = y * stride
        raw.extend(pixels[start : start + stride])

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", idat)
        + _png_chunk(b"IEND", b"")
    )


def _dist_segment(px: float, py: float, ax: float, ay: float, bx: float, by: float) -> float:
    vx, vy = bx - ax, by - ay
    wx, wy = px - ax, py - ay
    seg_len2 = vx * vx + vy * vy
    if seg_len2 <= 1e-9:
        return math.hypot(wx, wy)
    t = max(0.0, min(1.0, (wx * vx + wy * vy) / seg_len2))
    return math.hypot(px - (ax + t * vx), py - (ay + t * vy))


def _dist_round_rect(px: float, py: float, cx: float, cy: float, hw: float, hh: float, r: float) -> float:
    qx = abs(px - cx) - hw + r
    qy = abs(py - cy) - hh + r
    out = math.hypot(max(qx, 0.0), max(qy, 0.0))
    inside = min(max(qx, qy), 0.0)
    return out + inside - r


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 0.0 if x < edge0 else 1.0
    t = max(0.0, min(1.0, (x - edge0) / (edge1 - edge0)))
    return t * t * (3.0 - 2.0 * t)


def _blend(dst: tuple[float, float, float, float], src: tuple[float, float, float, float]) -> tuple[float, float, float, float]:
    sr, sg, sb, sa = src
    dr, dg, db, da = dst
    out_a = sa + da * (1.0 - sa)
    if out_a <= 1e-6:
        return (0.0, 0.0, 0.0, 0.0)
    return (
        (sr * sa + dr * da * (1.0 - sa)) / out_a,
        (sg * sa + dg * da * (1.0 - sa)) / out_a,
        (sb * sa + db * da * (1.0 - sa)) / out_a,
        out_a,
    )


def _draw_artwork(
    col: tuple[float, float, float, float],
    nx: float,
    ny: float,
    aa: float,
) -> tuple[float, float, float, float]:
    bars = [
        (0.27, 0.64, 0.78, 0.075),  # Barra 1 (esquerda)
        (0.41, 0.50, 0.78, 0.075),  # Barra 2
        (0.55, 0.56, 0.78, 0.075),  # Barra 3
        (0.69, 0.36, 0.78, 0.075),  # Barra 4 (direita alta)
    ]
    pulse_pts = [
        (0.24, 0.48),
        (0.41, 0.34),
        (0.55, 0.42),
        (0.75, 0.22),
    ]

    # Barras de crescimento financeiro
    for bx, top, bottom, bw in bars:
        cy = (top + bottom) * 0.5
        hh = (bottom - top) * 0.5
        d = _dist_round_rect(nx, ny, bx, cy, bw * 0.5, hh, bw * 0.38)
        alpha = 1.0 - _smoothstep(-aa, aa, d)
        if alpha > 0.001:
            bar_t = max(0.0, min(1.0, (ny - top) / max(1e-5, bottom - top)))
            r = 45.0 + 25.0 * (1.0 - bar_t)
            g = 230.0 - 45.0 * bar_t
            b = 165.0 + 35.0 * (1.0 - bar_t)
            col = _blend(col, (r, g, b, alpha * 0.92))

    # Linha de tendência + seta de alta em branco puro
    d_line = 999.0
    for i in range(len(pulse_pts) - 1):
        ax, ay = pulse_pts[i]
        bx, by = pulse_pts[i + 1]
        d_line = min(d_line, _dist_segment(nx, ny, ax, ay, bx, by))
    # Ponta da seta no topo direito
    d_line = min(
        d_line,
        _dist_segment(nx, ny, 0.75, 0.22, 0.65, 0.22),
        _dist_segment(nx, ny, 0.75, 0.22, 0.75, 0.32),
    )
    line_alpha = 1.0 - _smoothstep(0.017 - aa, 0.017 + aa, d_line)
    if line_alpha > 0.001:
        col = _blend(col, (250.0, 253.0, 255.0, line_alpha))

    # Nó brilhante no ponto inicial
    d_dot = math.hypot(nx - 0.24, ny - 0.48) - 0.032
    dot_alpha = 1.0 - _smoothstep(-aa, aa, d_dot)
    if dot_alpha > 0.001:
        col = _blend(col, (110.0, 245.0, 210.0, dot_alpha))

    return col


def render_icon(size: int, maskable_bg: bool = True, circle_mask: bool = False) -> bytes:
    pixels = bytearray(size * size * 4)
    aa = 1.35 / size

    for y in range(size):
        ny = (y + 0.5) / size
        for x in range(size):
            nx = (x + 0.5) / size

            # Fundo gradiente profundo esmeralda + safira (elegante no Dark/Light)
            grad_t = min(1.0, max(0.0, 0.15 * nx + 0.85 * ny))
            glow = math.exp(-((nx - 0.76) ** 2 + (ny - 0.18) ** 2) / 0.14)
            glow2 = math.exp(-((nx - 0.22) ** 2 + (ny - 0.85) ** 2) / 0.18)

            bg_r = 9.0 + 6.0 * (1.0 - grad_t) + 18.0 * glow + 8.0 * glow2
            bg_g = 15.0 + 18.0 * (1.0 - grad_t) + 125.0 * glow + 62.0 * glow2
            bg_b = 28.0 + 30.0 * (1.0 - grad_t) + 95.0 * glow + 90.0 * glow2
            if circle_mask:
                bg_a = 1.0 - _smoothstep(-aa, aa, math.hypot(nx - 0.5, ny - 0.5) - 0.48)
            elif maskable_bg:
                bg_a = 1.0
            else:
                bg_a = 1.0 - _smoothstep(-aa, aa, _dist_round_rect(nx, ny, 0.5, 0.5, 0.46, 0.46, 0.17))

            col = (min(255.0, bg_r), min(255.0, bg_g), min(255.0, bg_b), bg_a)

            # Anel sutil interno
            ring_d = abs(_dist_round_rect(nx, ny, 0.5, 0.5, 0.41, 0.41, 0.14)) - 0.004
            ring_a = (1.0 - _smoothstep(-aa, aa, ring_d)) * 0.22 * bg_a
            if ring_a > 0.001:
                col = _blend(col, (160.0, 245.0, 220.0, ring_a))

            col = _draw_artwork(col, nx, ny, aa)

            idx = (y * size + x) * 4
            pixels[idx] = max(0, min(255, int(round(col[0]))))
            pixels[idx + 1] = max(0, min(255, int(round(col[1]))))
            pixels[idx + 2] = max(0, min(255, int(round(col[2]))))
            pixels[idx + 3] = max(0, min(255, int(round(col[3] * 255.0))))

    return _encode_rgba_png(size, size, pixels)


def render_adaptive_foreground(size: int) -> bytes:
    pixels = bytearray(size * size * 4)
    scale = 0.64
    aa = (1.35 / size) / scale

    for y in range(size):
        ny = (y + 0.5) / size
        sy = 0.5 + (ny - 0.5) / scale
        for x in range(size):
            nx = (x + 0.5) / size
            sx = 0.5 + (nx - 0.5) / scale

            col: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0)
            if -0.1 <= sx <= 1.1 and -0.1 <= sy <= 1.1:
                col = _draw_artwork(col, sx, sy, aa)

            idx = (y * size + x) * 4
            pixels[idx] = max(0, min(255, int(round(col[0]))))
            pixels[idx + 1] = max(0, min(255, int(round(col[1]))))
            pixels[idx + 2] = max(0, min(255, int(round(col[2]))))
            pixels[idx + 3] = max(0, min(255, int(round(col[3] * 255.0))))

    return _encode_rgba_png(size, size, pixels)


FAVICON_SVG = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0E172A"/>
      <stop offset="55%" stop-color="#0C2430"/>
      <stop offset="100%" stop-color="#09111B"/>
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#4CF4B8"/>
      <stop offset="100%" stop-color="#19B596"/>
    </linearGradient>
  </defs>
  <rect width="180" height="180" rx="40" fill="url(#bg)"/>
  <rect x="14" y="14" width="152" height="152" rx="30" fill="none" stroke="#8CF7D7" stroke-opacity="0.22" stroke-width="2"/>
  <rect x="42" y="114" width="15" height="28" rx="6" fill="url(#bar)"/>
  <rect x="67" y="90" width="15" height="52" rx="6" fill="url(#bar)"/>
  <rect x="92" y="100" width="15" height="42" rx="6" fill="url(#bar)"/>
  <rect x="117" y="64" width="15" height="78" rx="6" fill="url(#bar)"/>
  <path d="M43 86 L74 61 L99 75 L135 39 M117 39 L135 39 L135 57" fill="none" stroke="#F8FAFC" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="43" cy="86" r="6" fill="#6EF5D2"/>
</svg>
"""


IOS_ICON_PATH = (
    ROOT
    / "ios"
    / "App"
    / "App"
    / "Assets.xcassets"
    / "AppIcon.appiconset"
    / "AppIcon-512@2x.png"
)

ANDROID_RES_DIR = ROOT / "android" / "app" / "src" / "main" / "res"

ANDROID_MIPMAPS = {
    "mipmap-mdpi": (48, 108),
    "mipmap-hdpi": (72, 162),
    "mipmap-xhdpi": (96, 216),
    "mipmap-xxhdpi": (144, 324),
    "mipmap-xxxhdpi": (192, 432),
}


def main() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    # Apple Touch Icon deve ser opaco (iOS aplica sua própria máscara squircle)
    (ICONS_DIR / "apple-touch-icon.png").write_bytes(render_icon(180, maskable_bg=True))
    (ICONS_DIR / "icon-192.png").write_bytes(render_icon(192, maskable_bg=True))
    (ICONS_DIR / "icon-512.png").write_bytes(render_icon(512, maskable_bg=True))
    (PUBLIC_DIR / "favicon.svg").write_text(FAVICON_SVG, encoding="utf-8")
    if IOS_ICON_PATH.parent.exists():
        IOS_ICON_PATH.write_bytes(render_icon(1024, maskable_bg=True))
        print("Generated native iOS 1024x1024 icon at", IOS_ICON_PATH)
    if ANDROID_RES_DIR.exists():
        for folder, (legacy_size, fg_size) in ANDROID_MIPMAPS.items():
            out_dir = ANDROID_RES_DIR / folder
            out_dir.mkdir(parents=True, exist_ok=True)
            (out_dir / "ic_launcher.png").write_bytes(
                render_icon(legacy_size, maskable_bg=False)
            )
            (out_dir / "ic_launcher_round.png").write_bytes(
                render_icon(legacy_size, maskable_bg=False, circle_mask=True)
            )
            (out_dir / "ic_launcher_foreground.png").write_bytes(
                render_adaptive_foreground(fg_size)
            )
        print("Generated native Android adaptive & legacy icons in", ANDROID_RES_DIR)
    print("Generated iOS & PWA icons in", ICONS_DIR)


if __name__ == "__main__":
    main()
