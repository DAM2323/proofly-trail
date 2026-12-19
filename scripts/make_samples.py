"""Draws the synthetic sample documents used by the demo upload.

Values come from demo-data (exported to JSON by the caller), so the AI-read
result matches the synthetic persona. Every image is watermarked SYNTHETIC.
Usage: python3 scripts/make_samples.py bills.json apps/web/public/samples
"""
import json
import sys
from PIL import Image, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f = lambda s, b=False: ImageFont.truetype(BOLD if b else FONT, s)
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def fmt_date(iso):
    y, m, d = iso.split("-")
    return f"{d} {MONTHS[int(m) - 1]} {y}"


def draw_history(path, company, service, account, rows):
    W, H = 1200, 900 + 0 * len(rows)
    img = Image.new("RGB", (W, H), "white")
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
    img.save(path, optimize=True)


bills = json.load(open(sys.argv[1]))
out = sys.argv[2]
draw_history(f"{out}/synthetic-electricity-history-2026.png", "Lumina Electric (synthetic)", "Electricity", "EL-000-123",
             [b for b in bills if b["kind"] == "electricity"])
draw_history(f"{out}/synthetic-phone-history-2026.png", "Ondas Mobile (synthetic)", "Mobile phone", "PH-000-456",
             [b for b in bills if b["kind"] == "phone"])
print("ok")
