"""Draw the app's pixel sprites and write components/sprite-data.ts.

All art is drawn fresh here from simple shapes (the theme image is a mood
reference only). Run:  python3 scripts/sprites.py [--png /tmp/sprites.png]
The optional PNG is a preview sheet for checking the art by eye.
"""
import json
import struct
import sys
import zlib

# One palette for every sprite: char -> CSS token (with a hex for the preview).
PALETTE = {
    "k": ("var(--ink)", "#241d19"),
    "c": ("var(--panel)", "#f7edd6"),
    "C": ("var(--panel-3)", "#e5d2ab"),
    "o": ("var(--orange)", "#f0892d"),
    "O": ("var(--orange-dark)", "#c0641a"),
    "s": ("var(--sage)", "#9db384"),
    "S": ("var(--sage-dark)", "#6d8656"),
    "b": ("var(--sky)", "#3d8fd6"),
    "B": ("var(--sky-dark)", "#2a679f"),
    "w": ("#bfe3f5", "#bfe3f5"),
    "p": ("var(--pink)", "#f2a7c3"),
    "P": ("var(--purple)", "#7d4f9f"),
    "Q": ("#5a3577", "#5a3577"),
    "y": ("var(--yellow)", "#f5cf5a"),
    "Y": ("#c9971c", "#c9971c"),
    "r": ("var(--red)", "#d2483d"),
    "t": ("#2b2726", "#2b2726"),
    "g": ("#b8b0a5", "#b8b0a5"),
    "n": ("#f1c27d", "#f1c27d"),
    "N": ("#b97a45", "#b97a45"),
    "h": ("#5a3825", "#5a3825"),
    "H": ("#2a2220", "#2a2220"),
    "W": ("var(--white)", "#fffaf0"),
    "l": ("#6fb24a", "#6fb24a"),
    "m": ("#8a4b2a", "#8a4b2a"),
    "e": ("#9aa3ad", "#9aa3ad"),
    "E": ("#6c7580", "#6c7580"),
}


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.g = [["."] * w for _ in range(h)]

    def px(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.g[y][x] = c

    def rect(self, x0, y0, x1, y1, c):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def box(self, x0, y0, x1, y1, fill, line="k"):
        self.rect(x0, y0, x1, y1, line)
        if x1 - x0 >= 2 and y1 - y0 >= 2:
            self.rect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, fill)

    def stamp(self, rows, x, y):
        for dy, row in enumerate(rows):
            for dx, c in enumerate(row):
                if c != ".":
                    self.px(x + dx, y + dy, c)

    def rows(self):
        return ["".join(r) for r in self.g]


WHEEL = [
    ".kkkk.",
    "kttttk",
    "ktggtk",
    "ktggtk",
    "kttttk",
    ".kkkk.",
]


def truck(body, dark, band, awning, logo, window_art, roof_sign=None, long=False):
    """A food truck facing right: box body, serving window with awning, cab, two wheels."""
    W = 40 if long else 36
    c = Canvas(W, 21)
    bx1 = 27 if long else 24  # body right edge
    top = 3 if roof_sign else 1
    if roof_sign:
        c.stamp(roof_sign, 6, 0)
    # Body box
    c.box(1, top, bx1, 16, body)
    # Lower band and shadow line
    c.rect(2, 13, bx1 - 1, 15, dark)
    c.rect(2, 12, bx1 - 1, 12, band)
    # Awning: stripes over the window
    for x in range(4, 21 if long else 19):
        c.px(x, top + 2, awning[(x // 2) % 2])
        c.px(x, top + 3, awning[(x // 2) % 2])
    for x in range(4, 21 if long else 19):
        if x % 2 == 0:
            c.px(x, top + 4, awning[(x // 2) % 2])
    # Serving window
    wx1 = 19 if long else 17
    c.box(5, top + 4, wx1, top + 9, "w")
    c.stamp(window_art, 6, top + 5)
    # Counter shelf
    c.rect(4, top + 10, wx1 + 1, top + 10, "C")
    c.px(3, top + 10, "k")
    c.px(wx1 + 2, top + 10, "k")
    # Logo on the side
    c.stamp(logo, wx1 + 2 if long else 19, top + 5)
    # Cab
    cx0 = bx1
    c.rect(cx0, 5, cx0 + 6, 5, "k")
    c.rect(cx0 + 7, 6, cx0 + 7, 6, "k")
    c.rect(cx0 + 8, 7, cx0 + 8, 15, "k")
    c.rect(cx0 + 1, 6, cx0 + 6, 15, body)
    c.rect(cx0 + 7, 7, cx0 + 7, 15, body)
    # Windshield
    c.rect(cx0 + 1, 6, cx0 + 6, 8, "w")
    c.px(cx0 + 7, 7, "w")
    c.px(cx0 + 7, 8, "w")
    c.rect(cx0 + 1, 9, cx0 + 7, 9, "k")
    # Cab door line and handle
    c.rect(cx0 + 3, 10, cx0 + 3, 14, dark)
    c.px(cx0 + 5, 11, "k")
    # Headlight and bumper
    c.px(cx0 + 7, 12, "y")
    c.rect(cx0 + 1, 13, cx0 + 7, 15, dark)
    c.rect(cx0, 16, cx0 + 9, 16, "k")
    c.px(cx0 + 9, 15, "k")
    c.rect(1, 16, cx0, 16, "k")
    # Wheels
    c.stamp(WHEEL, 4, 15)
    c.stamp(WHEEL, cx0 + 1, 15)
    return c.rows()


COOK = [
    "..WWW.......",
    "..nnn.......",
    ".ssSss..yy..",
    ".ssSss.yyyy.",
]
TACO_LOGO = [
    ".yyyy.",
    "ylrlry",
    "kkkkkk",
]
BUDGET_COOK = [
    "..hhh.......",
    "..nnn.......",
    ".bbbbb..oo..",
    ".bbbbb.oooo.",
]
PRICE_LOGO = [
    "kkkkk.",
    "kyyyyk",
    "kyrrykk",
    "kyyyyk",
    "kkkkk.",
]
FANCY_COOK = [
    "..WWW.........",
    "..WWW.........",
    "..nnn....Y....",
    ".kWkWk..YyY...",
]
STAR_LOGO = [
    "..Y..",
    "YYyYY",
    ".YyY.",
    "Y...Y",
]
GILDED_SIGN = [
    "kkkkkkkkkkkkkkkk",
    "kYyYyYyYyYyYyYyk",
    "kkkkkkkkkkkkkkkk",
]


def person(skin, hair, shirt, shirt_dark, pants, extra=None, hat=None, hair_style="short"):
    """A small customer, 14 wide by 22 tall."""
    c = Canvas(14, 22)
    # Head
    c.box(4, 2, 9, 7, skin)
    if hair_style == "short":
        c.rect(4, 1, 9, 2, hair)
        c.px(4, 3, hair)
        c.px(9, 3, hair)
    elif hair_style == "long":
        c.rect(4, 1, 9, 2, hair)
        c.rect(3, 2, 3, 8, hair)
        c.rect(10, 2, 10, 8, hair)
    c.rect(4, 1, 9, 1, "k")
    c.px(3, 2, "k")
    c.px(10, 2, "k")
    # Eyes and smile
    c.px(5, 4, "k")
    c.px(8, 4, "k")
    c.px(6, 6, "N")
    c.px(7, 6, "N")
    if hat:
        c.stamp(hat, 2, 0)
    # Body
    c.box(3, 8, 10, 15, shirt)
    c.rect(4, 14, 9, 14, shirt_dark)
    # Arms
    c.rect(2, 9, 2, 13, "k")
    c.rect(11, 9, 11, 13, "k")
    c.px(2, 14, skin)
    c.px(11, 14, skin)
    # Legs
    c.rect(4, 16, 5, 19, pants)
    c.rect(8, 16, 9, 19, pants)
    c.rect(3, 16, 3, 19, "k")
    c.rect(6, 16, 7, 19, "k")
    c.rect(10, 16, 10, 19, "k")
    # Shoes
    c.rect(3, 20, 6, 21, "k")
    c.rect(7, 20, 10, 21, "k")
    if extra:
        extra(c)
    return c.rows()


CAP = [
    "..kkkkkk....",
    ".kooooook...",
    ".kkkkkkkkkk.",
]


def regular_extra(c):
    # Name tag on the shirt
    c.rect(5, 10, 7, 11, "W")


def bargain_extra(c):
    # Holding a coupon
    c.box(10, 11, 13, 15, "y")
    c.px(11, 13, "r")
    c.px(12, 13, "r")


def browser_extra(c):
    # Looking around: question mark bubble
    c.stamp(["kk.", "..k", ".k.", "...", ".k."], 11, 0)


def office_extra(c):
    # Tie and a stack of lunch boxes
    c.rect(6, 9, 7, 12, "r")
    c.box(9, 10, 13, 13, "c")
    c.box(9, 13, 13, 16, "C")


def crowd():
    """Walk-up buyers: three small figures in a queue, 26 wide by 16 tall."""
    c = Canvas(26, 16)
    for i, (shirt, hair) in enumerate([("b", "h"), ("p", "H"), ("s", "Y")]):
        x = i * 9
        c.box(x + 2, 1, x + 6, 5, "n")
        c.rect(x + 2, 0, x + 6, 1, "k")
        c.rect(x + 3, 1, x + 5, 1, hair)
        c.px(x + 3, 3, "k")
        c.px(x + 5, 3, "k")
        c.box(x + 1, 6, x + 7, 12, shirt)
        c.rect(x + 2, 13, x + 3, 15, "k")
        c.rect(x + 5, 13, x + 6, 15, "k")
    return c.rows()


def taco_plate():
    c = Canvas(24, 12)
    # Plate
    c.rect(1, 9, 22, 10, "W")
    c.px(0, 9, "k")
    c.px(23, 9, "k")
    c.rect(1, 11, 22, 11, "k")
    c.rect(1, 8, 22, 8, "C")
    # Three tacos, side view: a yellow shell with filling on top
    for i in range(3):
        c.stamp(
            [
                ".lrllrl.",
                "kmlmrmlk",
                "kyyyyyyk",
                ".kyyyyk.",
                "..kkkk..",
            ],
            i * 8,
            4,
        )
    return c.rows()


def burrito():
    c = Canvas(16, 12)
    c.stamp(
        [
            "....kkkkkkkk....",
            "..kkeeeeeeyykk..",
            ".keeeeeeeyyyyyk.",
            "keEeeeeeeyylyyyk",
            "keEeeeeeeyymyyyk",
            "keEeeeeeeyyyyyyk",
            ".keEEeeeeyyyyyk.",
            "..kkEEEEEEyykk..",
            "....kkkkkkkk....",
        ],
        0,
        1,
    )
    return c.rows()


def agua_fresca():
    c = Canvas(12, 16)
    c.stamp(
        [
            ".......kk...",
            "......kr....",
            ".....kr.....",
            "kkkkkkrkkkk.",
            "kwwwwkrwwwk.",
            "kpppppppppk.",
            "kpppWpppppk.",
            ".kppppppWk..",
            ".kpppppppk..",
            ".kppWppppk..",
            ".kpppppppk..",
            "..kppppWk...",
            "..kpppppk...",
            "..kkkkkkk...",
        ],
        0,
        1,
    )
    return c.rows()


SPRITES = {
    "truckYou": truck("o", "O", "c", ("r", "c"), TACO_LOGO, COOK),
    "truckDiscounter": truck("s", "S", "y", ("y", "c"), PRICE_LOGO, BUDGET_COOK),
    "truckPremium": truck("P", "Q", "Y", ("P", "c"), STAR_LOGO, FANCY_COOK, roof_sign=GILDED_SIGN, long=True),
    "regular": person("n", "h", "o", "O", "b", extra=regular_extra, hat=CAP, hair_style="none"),
    "bargain": person("N", "H", "s", "S", "B", extra=bargain_extra),
    "browser": person("n", "Y", "p", "P", "S", extra=browser_extra, hair_style="long"),
    "office": person("n", "H", "e", "E", "E", extra=office_extra),
    "crowd": crowd(),
    "taco": taco_plate(),
    "burrito": burrito(),
    "drink": agua_fresca(),
}


def write_ts(path):
    used = sorted({ch for rows in SPRITES.values() for row in rows for ch in row if ch != "."})
    lines = [
        "// Generated by scripts/sprites.py: pixel sprites as character grids.",
        "// Each character is one pixel; '.' is transparent. Drawn fresh for this app.",
        "",
        "export const PALETTE: Record<string, string> = {",
    ]
    for ch in used:
        lines.append(f"  {json.dumps(ch)}: {json.dumps(PALETTE[ch][0])},")
    lines.append("};")
    lines.append("")
    lines.append("export const SPRITES = {")
    for name, rows in SPRITES.items():
        lines.append(f"  {name}: [")
        for r in rows:
            lines.append(f"    {json.dumps(r)},")
        lines.append("  ],")
    lines.append("} as const;")
    lines.append("")
    lines.append("export type SpriteName = keyof typeof SPRITES;")
    lines.append("")
    open(path, "w").write("\n".join(lines))


def write_png(path, scale=6, bg="#3a332e"):
    items = list(SPRITES.items())
    pad = 4
    cols = 4
    cell_w = max(len(r[0]) for _, r in items) + pad
    cell_h = max(len(r) for _, r in items) + pad
    rows_n = (len(items) + cols - 1) // cols
    W, H = cols * cell_w * scale, rows_n * cell_h * scale

    def hexrgb(h):
        h = h.lstrip("#")
        return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))

    bgc = hexrgb(bg)
    img = [[bgc] * W for _ in range(H)]
    for i, (_, rows) in enumerate(items):
        ox = (i % cols) * cell_w * scale + pad * scale // 2
        oy = (i // cols) * cell_h * scale + pad * scale // 2
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == ".":
                    continue
                col = hexrgb(PALETTE[ch][1])
                for dy in range(scale):
                    line = img[oy + y * scale + dy]
                    for dx in range(scale):
                        line[ox + x * scale + dx] = col
    raw = b"".join(b"\x00" + bytes(v for px in line for v in px) for line in img)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    open(path, "wb").write(png)


if __name__ == "__main__":
    for name, rows in SPRITES.items():
        widths = {len(r) for r in rows}
        assert len(widths) == 1, f"{name}: uneven rows {widths}"
    write_ts("components/sprite-data.ts")
    if "--png" in sys.argv:
        write_png(sys.argv[sys.argv.index("--png") + 1])
    print("wrote components/sprite-data.ts")
