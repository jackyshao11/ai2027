# 把图标/启动图的背景换成"立体感"径向渐变（中心暖木光 → 边缘深胡桃）
import os, sys
from collections import deque
from PIL import Image

def mask_bg(im):
    w,h = im.size
    px = im.convert('RGBA').load()
    seen = [[False]*w for _ in range(h)]
    q = deque()
    def dark(x,y):
        r,g,b,a = px[x,y]
        return a > 20 and max(r,g,b) < 46
    for x in range(w):
        for y in (0,h-1):
            if dark(x,y) and not seen[y][x]:
                seen[y][x]=True; q.append((x,y))
    for y in range(h):
        for x in (0,w-1):
            if dark(x,y) and not seen[y][x]:
                seen[y][x]=True; q.append((x,y))
    while q:
        x,y = q.popleft()
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny = x+dx, y+dy
            if 0<=nx<w and 0<=ny<h and not seen[ny][nx] and dark(nx,ny):
                seen[ny][nx]=True; q.append((nx,ny))
    return seen

def lerp(c1,c2,t):
    return tuple(int(round(c1[i]+(c2[i]-c1[i])*t)) for i in range(3))

INNER = (126, 88, 55)   # 中心暖木（打光处）
MID   = (64, 42, 26)
OUTER = (19, 12, 8)     # 边缘深（阴影）

def grad(t):
    if t < 0.55:
        return lerp(INNER, MID, t/0.55)
    return lerp(MID, OUTER, (t-0.55)/0.45)

def process(path):
    im = Image.open(path).convert('RGBA')
    w,h = im.size
    m = mask_bg(im)
    px = im.load()
    cx, cy = w*0.46, h*0.30
    rad = max(w,h)*0.85
    for y in range(h):
        for x in range(w):
            if m[y][x]:
                d = ((x-cx)**2*0.92 + (y-cy)**2)**0.5 / rad
                d = min(1.0, d)
                # 轻微伽马，让中心光更集中
                d = d**1.15
                px[x,y] = (*grad(d), 255)
    im.save(path, optimize=True)

def run(files):
    n = 0
    for f in files:
        process(f); n += 1
    print('processed', n)

if __name__ == '__main__':
    import glob
    run(sorted(glob.glob('icons/*.png')))
    run(sorted(glob.glob('icons/splash/*.png')))
