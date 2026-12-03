
from PIL import Image, ImageDraw, ImageFont
import os

S = 1024
FONT = "/home/sprite/work/fonts/Inter-Bold.ttf"
OUT = "/home/sprite/work/ai2027/assets"
C1 = (79, 70, 229)   # #4f46e5
C2 = (236, 72, 153)  # #ec4899

# gradient 135deg across square
def gradient(size):
    g = Image.new("RGB", (size, size))
    px = g.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2.0 * (size - 1))
            px[x, y] = tuple(round(C1[i] + (C2[i] - C1[i]) * t) for i in range(3))
    return g

grad = gradient(S)

# find font size so that "AI" width ~= 84% of canvas (标签页里要够大)
target_w = 0.84 * S
def measure(sz, tracking=0):
    f = ImageFont.truetype(FONT, sz)
    w = 0
    for ch in "AI":
        w += f.getbbox(ch)[2] - f.getbbox(ch)[0]
    return w + tracking * (len("AI") - 1), f

lo, hi = 10, 2000
best = lo
while lo <= hi:
    mid = (lo + hi) // 2
    w, _ = measure(mid)
    if w <= target_w:
        best = mid; lo = mid + 1
    else:
        hi = mid - 1
size = best
w, f = measure(size)
print("font size", size, "width", w, "of", S)

# render text mask
mask = Image.new("L", (S, S), 0)
d = ImageDraw.Draw(mask)
# draw letters manually with anchor on baseline-ish using getbbox
spacing = -0.02 * size  # slight optical tightening
widths = [f.getbbox(c)[2] - f.getbbox(c)[0] for c in "AI"]
total = sum(widths) + spacing
x = (S - total) / 2.0
ascent, descent = f.getmetrics()
for c, cw in zip("AI", widths):
    bb = f.getbbox(c)
    y = S / 2.0 - (ascent + descent) / 2.0
    d.text((x - bb[0], y), c, font=f, fill=255)
    x += cw + spacing

bbox = mask.getbbox()
print("bbox", bbox)
# recenter on glyph bbox
dx = round(S/2 - (bbox[0]+bbox[2])/2)
dy = round(S/2 - (bbox[1]+bbox[3])/2)
mask = mask.transform((S, S), Image.AFFINE, (1, 0, -dx, 0, 1, -dy))

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
img.paste(grad, (0, 0), mask)
img.save(os.path.join(OUT, "favicon-ai-1024.png"))

# downscales
def resize(n):
    return img.resize((n, n), Image.LANCZOS)

resize(192).save(os.path.join(OUT, "favicon-192.png"))
resize(32).save(os.path.join(OUT, "favicon-32.png"))

# ico 16/32/48
ico_sizes = [(16,16),(32,32),(48,48)]
resize(256).save(os.path.join(OUT, "favicon.ico"), format="ICO", sizes=ico_sizes)

# apple touch icon: white bg (no transparency)
a = Image.new("RGBA", (180, 180), (255, 255, 255, 255))
small = img.resize((180, 180), Image.LANCZOS)
a.paste(small, (0, 0), small)
a.convert("RGB").save(os.path.join(OUT, "apple-touch-icon.png"))

print("done")
