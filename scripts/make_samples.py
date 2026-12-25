"""Draws the persona's synthetic documents that are not uploaded in the demo
(wallet statement, rent receipts, water bills), shown so a visitor can see what
the report was built from. The two upload samples (electricity, phone) are photos
of printed synthetic bills generated with AI from the same values.

Values come from demo-data (exported to JSON by the caller), so the AI-read
result matches the synthetic persona. Every image is watermarked SYNTHETIC.
Usage: python3 scripts/make_samples.py lucia.json apps/web/public/samples
where lucia.json is {"tx": LUCIA.input.transactions, "bills": LUCIA.input.billPayments}
Add --drawn to also draw plain versions of the two upload samples.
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


def watermark_and_save(img, path, W, H):
    wm = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(wm).text((230, H / 2 - 60), "SYNTHETIC SAMPLE", font=f(84, True), fill=(220, 80, 0, 45))
    img = Image.alpha_composite(img.convert("RGBA"), wm.rotate(18, center=(W / 2, H / 2))).convert("RGB")
    img.save(path, optimize=True)


def draw_wallet(path, txs):
    """A digital wallet statement: client transfers received and bills paid. No real names."""
    W, H = 1200, 420 + 42 * len(txs)
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 110], fill=(88, 40, 140))
    d.text((50, 30), "Demo Wallet (synthetic)", font=f(40, True), fill="white")
    d.text((50, 140), "Account statement", font=f(34, True), fill=(20, 20, 20))
    d.text((50, 190), "Account holder: Lucia Example (synthetic)    Wallet: WL-000-789", font=f(22), fill=(60, 60, 60))
    d.text((50, 225), "Currency: PEN (Peruvian soles)    Period: June to November 2026", font=f(22), fill=(60, 60, 60))
    y = 290
    cols = [50, 330, 820]
    for x, h in zip(cols, ["Date", "Description", "Amount (PEN)"]):
        d.text((x, y), h, font=f(24, True), fill=(20, 20, 20))
    d.line([50, y + 40, W - 50, y + 40], fill=(180, 180, 180), width=2)
    y += 56
    names = {"rent": "Room rent payment", "electricity": "Electricity bill payment", "water": "Water bill payment", "phone": "Phone bill payment"}
    client = 0
    for t in txs:
        if t["direction"] == "in":
            what, sign = f"Transfer from client {chr(65 + client % 6)} (synthetic)", "+"
            client += 1
        else:
            what, sign = names[next(b["kind"] for b in bills if b["paidDate"] == t["occurredOn"] and b["amount"] == t["amount"])], "-"
        for x, v in zip(cols, [fmt_date(t["occurredOn"]), what, f"{sign}{t['amount']:.2f}"]):
            d.text((x, y), v, font=f(22), fill=(30, 30, 30))
        y += 42
    d.text((50, H - 60), "This document is SYNTHETIC demo data generated for Proofly Trail. It is not a real statement.", font=f(20), fill=(150, 60, 0))
    watermark_and_save(img, path, W, H)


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
    watermark_and_save(img, path, W, H)


data = json.load(open(sys.argv[1]))
bills = data["bills"] if isinstance(data, dict) else data
out = sys.argv[2]
# The electricity and phone upload samples are photos of printed synthetic bills
# (synthetic-*-photo-2026.jpg, AI-generated with the persona's exact values), not drawn here.
# Pass --drawn to also draw plain versions of them.
if "--drawn" in sys.argv:
    draw_history(f"{out}/synthetic-electricity-history-2026.png", "Lumina Electric (synthetic)", "Electricity", "EL-000-123",
                 [b for b in bills if b["kind"] == "electricity"])
    draw_history(f"{out}/synthetic-phone-history-2026.png", "Ondas Mobile (synthetic)", "Mobile phone", "PH-000-456",
                 [b for b in bills if b["kind"] == "phone"])
if isinstance(data, dict):
    draw_wallet(f"{out}/synthetic-wallet-statement-2026.png", data["tx"])
    draw_history(f"{out}/synthetic-rent-receipts-2026.png", "Room rent (synthetic landlord)", "Rent", "Room 3B",
                 [b for b in bills if b["kind"] == "rent"])
    draw_history(f"{out}/synthetic-water-history-2026.png", "Aqua Lima (synthetic)", "Water", "WA-000-321",
                 [b for b in bills if b["kind"] == "water"])
print("ok")
