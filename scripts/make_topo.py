"""Draws apps/web/public/brand/topo.svg: abstract contour lines used as a hero background.

Deterministic (no randomness): each line is a ring whose radius is a sum of sines.
"""
import math
from pathlib import Path

W, H = 1600, 1000
OUT = Path(__file__).resolve().parent.parent / "apps/web/public/brand/topo.svg"

def ring(cx, cy, r, phase, wobble):
    pts = []
    for k in range(0, 181):
        a = 2 * math.pi * k / 180
        rr = r + wobble * (0.55 * math.sin(3 * a + phase) + 0.3 * math.sin(5 * a - 1.7 * phase) + 0.15 * math.sin(9 * a + 0.4 * phase))
        pts.append((cx + rr * math.cos(a) * 1.35, cy + rr * math.sin(a)))
    d = f"M{pts[0][0]:.1f} {pts[0][1]:.1f}" + "".join(f"L{x:.1f} {y:.1f}" for x, y in pts[1:]) + "Z"
    return f'<path d="{d}"/>'

paths = []
for cx, cy, n, start in [(1180, 330, 16, 18), (260, 820, 12, 24), (820, 1100, 8, 40)]:
    for i in range(n):
        r = start + i * 34
        paths.append(ring(cx, cy, r, phase=i * 0.37 + cx / 500, wobble=6 + i * 2.2))

svg = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" fill="none" stroke="#000" stroke-width="1.2">'
    + "".join(paths)
    + "</svg>"
)
OUT.write_text(svg)
print(OUT, len(svg))
