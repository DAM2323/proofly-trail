"""Makes the persona's synthetic documents that are not uploaded in the demo
(wallet statement, rent receipts, water bills), shown so a visitor can see what
the report was built from. They look like phone photos of printed or handwritten
sheets: the text is typeset here and laid on the blank sheet of the phone bill
photo (synthetic-phone-photo-2026.jpg), which was generated with AI, as was the
electricity one.

Values come from demo-data (exported to JSON by the caller), so the documents
match the synthetic persona. Every sheet says it is synthetic.
Usage: python3 scripts/make_samples.py lucia.json apps/web/public/samples Caveat.ttf
where lucia.json is {"tx": LUCIA.input.transactions, "bills": LUCIA.input.billPayments}
and Caveat.ttf is the handwriting font (SIL OFL, github.com/google/fonts/tree/main/ofl/caveat).
Needs: pip install pillow numpy opencv-python-headless
"""
import json
import random
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FONTS = "/usr/share/fonts/truetype/liberation/LiberationSans-"
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
W, H = 1650, 2290  # the flat sheet, before it is laid on the photo
SCALE = 2  # the photo is enlarged so small print stays readable
CORNERS = [(121, 160), (735, 167), (782, 1077), (76, 1079)]  # the sheet in the phone bill photo
INK, BLUE, GREY = (38, 38, 42), (44, 62, 118), (95, 95, 100)

data = json.load(open(sys.argv[1]))
out, hand_font = sys.argv[2], sys.argv[3]
bills = data["bills"]
rng = random.Random(7)


def f(size, bold=False):
    return ImageFont.truetype(f"{FONTS}{'Bold' if bold else 'Regular'}.ttf", size)


def hand(size, weight=600):
    font = ImageFont.truetype(hand_font, size)
    font.set_variation_by_axes([weight])
    return font


def fmt_date(iso):
    y, m, d = iso.split("-")
    return f"{d} {MONTHS[int(m) - 1]} {y}"


def month(iso):
    return f"{MONTHS[int(iso[5:7]) - 1]} {iso[:4]}"


def blank_photo():
    """The phone bill photo with its text removed, keeping folds, shadows and the desk."""
    img = cv2.imread(f"{out}/synthetic-phone-photo-2026.jpg")
    grey = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    inside = np.zeros_like(grey)
    cv2.fillConvexPoly(inside, np.array(CORNERS), 255)
    inside = cv2.erode(inside, np.ones((25, 25)))
    marks = cv2.morphologyEx(grey, cv2.MORPH_BLACKHAT, np.ones((41, 41)))
    mask = ((marks > 9) & (inside > 0)).astype(np.uint8) * 255
    cv2.fillConvexPoly(mask, np.array([(158, 532), (704, 532), (706, 574), (156, 574)]), 255)  # shaded table header
    cv2.fillConvexPoly(mask, np.array([(455, 855), (640, 855), (640, 970), (455, 970)]), 255)  # stamp
    mask = cv2.dilate(mask, np.ones((7, 7)))
    clean = cv2.inpaint(img, mask, 5, cv2.INPAINT_TELEA)
    soft = cv2.GaussianBlur(clean, (0, 0), 6)
    a = cv2.GaussianBlur(mask, (0, 0), 3)[..., None] / 255
    noise = np.random.default_rng(7).normal(0, 1.6, grey.shape)[..., None]
    clean = np.clip(clean * (1 - a) + (soft + noise) * a, 0, 255).astype(np.uint8)
    return cv2.resize(clean, None, fx=SCALE, fy=SCALE, interpolation=cv2.INTER_CUBIC)


BLANK = blank_photo()


def lay_on_photo(sheet, name, turn=None, tint=(1.0, 1.0, 1.0)):
    """Prints the sheet on the blank paper. turn mirrors or rotates the desk so the photos differ."""
    photo, corners = BLANK.copy(), np.float32(CORNERS) * SCALE
    h, w = photo.shape[:2]
    if turn == "mirror":
        photo = photo[:, ::-1].copy()
        corners = np.float32([(w - x, y) for x, y in corners[[1, 0, 3, 2]]])
    elif turn == "rotate":
        photo = photo[::-1, ::-1].copy()
        corners = np.float32([(w - x, h - y) for x, y in corners[[2, 3, 0, 1]]])
    # A slight wave, so lines of text are not perfectly straight on folded paper.
    x, y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    ink = cv2.cvtColor(np.array(sheet.filter(ImageFilter.GaussianBlur(0.8))), cv2.COLOR_RGB2BGR)
    ink = cv2.remap(ink, x + 2.5 * np.sin(y / 310), y + 4 * np.sin(x / 270 + 1), cv2.INTER_LINEAR, borderValue=(255, 255, 255))
    m = cv2.getPerspectiveTransform(np.float32([(0, 0), (W, 0), (W, H), (0, H)]), corners)
    warped = cv2.warpPerspective(ink, m, (w, h), flags=cv2.INTER_AREA, borderValue=(255, 255, 255)).astype(np.float32) / 255
    paper = np.zeros((h, w), np.uint8)
    cv2.fillConvexPoly(paper, corners.astype(np.int32), 255)
    # Only the light pixels are paper; the desk keeps its colour.
    light = cv2.GaussianBlur(((photo.min(axis=2) > 105) & (cv2.dilate(paper, np.ones((31, 31))) > 0)).astype(np.float32), (0, 0), 1.5)[..., None]
    result = photo * warped * (1 + light * (np.float32(tint) - 1))
    path = f"{out}/synthetic-{name}-photo-2026.jpg"
    cv2.imwrite(path, np.clip(result, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 80, cv2.IMWRITE_JPEG_OPTIMIZE, 1])


def new_sheet():
    img = Image.new("RGB", (W, H), "white")
    return img, ImageDraw.Draw(img)


def label(d, x, y, key, value, size):
    d.text((x, y), key, font=f(size, True), fill=INK)
    d.text((x + d.textlength(key + " ", font=f(size, True)), y), value, font=f(size), fill=INK)


def stamp(img, lines, xy, angle, colour=(96, 92, 176)):
    s = Image.new("RGBA", (520, 230), (0, 0, 0, 0))
    d = ImageDraw.Draw(s)
    d.text((260, 80), lines[0], font=f(92, True), fill=(*colour, 215), anchor="mm")
    d.text((260, 160), lines[1], font=f(46, True), fill=(*colour, 205), anchor="mm")
    worn = Image.effect_noise((520, 230), 90).point(lambda v: 255 if v > 70 else 120)
    s.putalpha(Image.fromarray((np.array(s.getchannel("A"), float) * np.array(worn) / 255).astype(np.uint8)))
    s = s.rotate(angle, expand=True, resample=Image.BICUBIC)
    img.paste(s, xy, s)


def table(d, x0, y0, widths, rows, row_h, size):
    total = sum(widths)
    d.rectangle([x0, y0, x0 + total, y0 + row_h], fill=(226, 229, 236))
    for i, row in enumerate(rows):
        x = x0
        for w, v in zip(widths, row):
            d.text((x + w / 2, y0 + row_h * (i + 0.5)), v, font=f(size, i == 0), fill=INK, anchor="mm")
            x += w
    for i in range(len(rows) + 1):
        d.line([x0, y0 + row_h * i, x0 + total, y0 + row_h * i], fill=(110, 116, 136), width=3)
    x = x0
    for w in [0, *widths]:
        x += w
        d.line([x, y0, x, y0 + row_h * len(rows)], fill=(110, 116, 136), width=3)


def water():
    rows = [b for b in bills if b["kind"] == "water"]
    img, d = new_sheet()
    d.text((W / 2, 200), "Aqua Lima (synthetic)", font=f(66, True), fill=(20, 110, 140), anchor="mm")
    d.text((W / 2, 275), "Synthetic demo document, not a real bill", font=f(32), fill=GREY, anchor="mm")
    d.text((W / 2, 365), "WATER SERVICE - PAYMENT HISTORY", font=f(48, True), fill=INK, anchor="mm")
    d.rectangle([150, 470, W - 150, 740], outline=(110, 116, 136), width=3)
    for i, (k, v) in enumerate([("Account holder:", "Lucia Example (synthetic)"), ("Account:", "WA-000-321"), ("Currency:", "PEN"), ("Period:", "June to November 2026")]):
        label(d, 185, 492 + i * 60, k, v, 42)
    cells = [["Billing month", "Due date", "Paid on", "Amount (PEN)"]]
    cells += [[month(b["dueDate"]), fmt_date(b["dueDate"]), fmt_date(b["paidDate"]), f"{b['amount']:.2f}"] for b in rows]
    table(d, 150, 830, [337, 337, 337, 339], cells, 92, 42)
    label(d, 150, 1530, "Total paid:", f"{sum(b['amount'] for b in rows):.2f} PEN", 46)
    stamp(img, ["PAID", "AQUA LIMA"], (980, 1640), 5, (40, 110, 150))
    lay_on_photo(img, "water-history", "mirror")


def rent():
    """Receipts a landlord would write by hand on one sheet."""
    pen = (34, 52, 130)
    img, d = new_sheet()

    def write(x, y, text, size, weight=600):
        for word in text.split(" "):
            d.text((x, y + rng.uniform(-4, 4)), word, font=hand(size + rng.randint(-2, 2), weight), fill=pen, anchor="ls")
            x += d.textlength(word + " ", font=hand(size, weight)) + rng.uniform(0, 5)

    for y in range(330, H - 120, 104):  # ruled paper
        d.line([0, y, W, y], fill=(196, 212, 232), width=3)
    d.line([165, 0, 165, H], fill=(236, 176, 176), width=3)
    write(210, 218, "Rent receipts, Room 3B", 124, 700)
    write(210, 424, "Tenant: Lucia Example (synthetic)", 84)
    write(210, 528, "Rent: 700.00 PEN a month, due on the 5th", 84)
    cols = [210, 600, 890, 1220]
    for x, v in zip(cols, ["Month", "Due", "Paid on", "Amount"]):
        write(x, 736, v, 88, 700)
    d.line([205, 752, 1560, 746], fill=pen, width=5)
    rows = [b for b in bills if b["kind"] == "rent"]
    for i, b in enumerate(rows):
        y = 840 + i * 104
        for x, v in zip(cols, [month(b["dueDate"]), fmt_date(b["dueDate"])[:6], fmt_date(b["paidDate"])[:6], f"{b['amount']:.2f}"]):
            write(x + rng.uniform(-6, 6), y, v, 84)
    write(210, 1568, f"Total received: {sum(b['amount'] for b in rows):.2f} PEN", 88, 700)
    write(210, 1776, "Received by the landlord (synthetic)", 76)
    pts = [(1230 + t * 2.6, 1740 + 46 * np.sin(t / 7) * np.cos(t / 19) - t * 0.35) for t in range(120)]
    d.line(pts, fill=pen, width=6, joint="curve")
    d.text((210, H - 175), "Synthetic demo document, not a real receipt", font=f(32), fill=GREY)
    lay_on_photo(img, "rent-receipts", "rotate", (0.86, 0.95, 0.98))


def wallet():
    txs = data["tx"]
    names = {"rent": "Room rent payment", "electricity": "Electricity bill payment", "water": "Water bill payment", "phone": "Phone bill payment"}
    img, d = new_sheet()
    d.text((130, 105), "Demo Wallet (synthetic)", font=f(62, True), fill=(92, 44, 146))
    d.text((130, 185), "Account statement, June to November 2026", font=f(40, True), fill=INK)
    label(d, 130, 243, "Account holder:", "Lucia Example (synthetic)", 34)
    label(d, 850, 243, "Wallet:", "WL-000-789", 34)
    label(d, 1210, 243, "Currency:", "PEN", 34)
    top, row_h, cols = 312, 40, [150, 480, 1480]
    d.rectangle([130, top, W - 130, top + row_h + 6], fill=(230, 224, 240))
    d.text((cols[0], top + 24), "Date", font=f(32, True), fill=INK, anchor="lm")
    d.text((cols[1], top + 24), "Description", font=f(32, True), fill=INK, anchor="lm")
    d.text((cols[2], top + 24), "Amount (PEN)", font=f(32, True), fill=INK, anchor="rm")
    client = 0
    for i, t in enumerate(txs):
        if t["direction"] == "in":
            what, sign = f"Transfer from client {chr(65 + client % 6)} (synthetic)", "+"
            client += 1
        else:
            what, sign = names[next(b["kind"] for b in bills if b["paidDate"] == t["occurredOn"] and b["amount"] == t["amount"])], "-"
        y = top + 28 + row_h * (i + 1)
        d.text((cols[0], y), fmt_date(t["occurredOn"]), font=f(31), fill=INK, anchor="lm")
        d.text((cols[1], y), what, font=f(31), fill=INK, anchor="lm")
        d.text((cols[2], y), f"{sign}{t['amount']:.2f}", font=f(31, sign == "+"), fill=INK, anchor="rm")
        d.line([130, y + 20, W - 130, y + 20], fill=(205, 205, 212), width=2)
    d.text((130, H - 95), "Synthetic demo document, not a real statement", font=f(30), fill=GREY)
    lay_on_photo(img, "wallet-statement")


water()
rent()
wallet()
print("ok")
