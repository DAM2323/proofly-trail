"""Draws the synthetic sample documents used by the demo upload.

Values come from demo-data (exported to JSON by the caller), so the AI-read
result matches the synthetic persona. Every image is watermarked SYNTHETIC.
Each page is then made to look like a phone photo of a printed sheet on a
table (paper grain, a fold, slight tilt, shadow, uneven light). The effect is
seeded, so the output is the same on every run.
Usage: python3 scripts/make_samples.py bills.json apps/web/public/samples
"""
import json
import random
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f = lambda s, b=False: ImageFont.truetype(BOLD if b else FONT, s)
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def fmt_date(iso):
    y, m, d = iso.split("-")
    return f"{d} {MONTHS[int(m) - 1]} {y}"


def draw_history(path, company, service, account, rows):
    W, H = 1200, 900 + 0 * len(rows)
    img = Image.new("RGB", (W, H), (250, 248, 241))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 110], fill=(30, 64, 120))
    d.text((50, 30), company, font=f(40, True), fill="white")
    d.text((50, 120 + 20), f"{service} payment history", font=f(34, True), fill=(20, 20, 20))
    d.text((50, 190), f"Account holder: Lucia Example (synthetic)    Account: {account}", font=f(22), fill=(60, 60, 60))
    d.text((50, 225), "Currency: PEN (Peruvian soles)    Period: June to November 2026", font=f(22), fill=(60, 60, 60))
    y = 290
    cols = [50, 330, 620, 900]
    for x, h in zip(cols, ["Billing month", "Due date", "Paid on", "Amount (PEN)"]):
        d.text((x, y), h, font=f(24, True), fill=(20, 20, 20))
    d.line([50, y + 40, W - 50, y + 40], fill=(180, 180, 180), width=2)
    y += 60
    for r in rows:
        m = r["dueDate"][:7]
        label = f"{MONTHS[int(m[5:]) - 1]} {m[:4]}"
        for x, v in zip(cols, [label, fmt_date(r["dueDate"]), fmt_date(r["paidDate"]) if r["paidDate"] else "Unpaid", f"{r['amount']:.2f}"]):
            d.text((x, y), v, font=f(24), fill=(30, 30, 30))
        y += 50
    d.text((50, H - 80), "This document is SYNTHETIC demo data generated for Proofly Trail. It is not a real bill.", font=f(20), fill=(150, 60, 0))
    # diagonal watermark
    wm = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(wm).text((230, 390), "SYNTHETIC SAMPLE", font=f(84, True), fill=(220, 80, 0, 45))
    img = Image.alpha_composite(img.convert("RGBA"), wm.rotate(18, center=(W / 2, H / 2))).convert("RGB")
    photo(img, seed=len(company)).save(path, quality=86, optimize=True)


def photo(page, seed):
    """Turns a flat page into what a phone photo of it on a table looks like."""
    rnd = np.random.default_rng(seed)
    random.seed(seed)
    W, H = page.size
    # Paper grain and a horizontal fold, both faint so the text stays sharp.
    a = np.asarray(page, dtype=np.float32)
    a += rnd.normal(0, 3.2, a.shape[:2])[..., None]
    fold = int(H * 0.46)
    ys = np.arange(H)[:, None]
    a *= (1 - 0.05 * np.exp(-((ys - fold) / 5.0) ** 2) + 0.025 * np.exp(-((ys - fold - 9) / 10.0) ** 2))[..., None]
    page = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

    # Table: warm wood with grain lines, blurred.
    TW, TH = 1500, 1125
    t = np.zeros((TH, TW, 3), np.float32) + np.array([112, 78, 52], np.float32)
    grain = rnd.normal(0, 1, (TH, 1)).repeat(TW, 1)
    grain = np.asarray(Image.fromarray(((grain + 4) * 30).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 30 - 4
    t += grain[..., None] * np.array([9, 7, 5], np.float32)
    t += rnd.normal(0, 4, (TH, TW))[..., None]
    table = Image.fromarray(t.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))

    # Slight perspective: the top edge a little narrower than the bottom.
    k = 28
    sheet = page.convert("RGBA").transform(
        (W, H), Image.Transform.PERSPECTIVE,
        perspective_coeffs([(0, 0), (W, 0), (W, H), (0, H)], [(k, 0), (W - k, 6), (W, H), (0, H - 4)]),
        Image.Resampling.BICUBIC,
    )
    sheet = sheet.rotate(random.uniform(-2.4, -1.2), Image.Resampling.BICUBIC, expand=True)
    ox, oy = (TW - sheet.width) // 2, (TH - sheet.height) // 2

    # Soft shadow under the sheet.
    shadow = Image.new("L", (TW, TH), 0)
    shadow.paste(sheet.getchannel("A").point(lambda v: 150 if v > 0 else 0), (ox + 14, oy + 20))
    shadow = shadow.filter(ImageFilter.GaussianBlur(18))
    table = Image.composite(Image.new("RGB", (TW, TH), (25, 16, 10)), table, shadow)
    table.paste(sheet, (ox, oy), sheet)

    # Uneven light: brighter top left, darker bottom right corner.
    yy, xx = np.mgrid[0:TH, 0:TW].astype(np.float32)
    light = 1.06 - 0.22 * (((xx - TW * 0.3) / TW) ** 2 + ((yy - TH * 0.25) / TH) ** 2)
    out = np.asarray(table, np.float32) * light[..., None]
    out = out * np.array([1.0, 0.99, 0.95], np.float32)  # warm indoor white balance
    return Image.fromarray(out.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.35))


def perspective_coeffs(src, dst):
    """Coefficients for Image.transform, mapping output points back to source points."""
    m = []
    for (x, y), (u, v) in zip(dst, src):
        m.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        m.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    return np.linalg.solve(np.array(m, float), np.array([c for p in src for c in p], float)).tolist()


bills = json.load(open(sys.argv[1]))
out = sys.argv[2]
draw_history(f"{out}/synthetic-electricity-history-2026.jpg", "Lumina Electric (synthetic)", "Electricity", "EL-000-123",
             [b for b in bills if b["kind"] == "electricity"])
draw_history(f"{out}/synthetic-phone-history-2026.jpg", "Ondas Mobile (synthetic)", "Mobile phone", "PH-000-456",
             [b for b in bills if b["kind"] == "phone"])
print("ok")
