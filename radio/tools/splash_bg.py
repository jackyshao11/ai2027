# 启动图专用：只替换"与边框同色且相连"的底色，绝不侵入机身
import os, glob
from collections import deque, Counter
from PIL import Image

INNER=(126,88,55); MID=(64,42,26); OUTER=(19,12,8)
def lerp(a,b,t): return tuple(int(round(a[i]+(b[i]-a[i])*t)) for i in range(3))
def grad(t):
    return lerp(INNER,MID,t/0.55) if t<0.55 else lerp(MID,OUTER,(t-0.55)/0.45)

def process(path):
    im = Image.open(path).convert('RGBA'); w,h = im.size
    px = im.load()
    edge = []
    for x in range(w): edge += [px[x,0][:3], px[x,h-1][:3]]
    for y in range(h): edge += [px[0,y][:3], px[w-1,y][:3]]
    bg = Counter(edge).most_common(1)[0][0]
    def near(c, tol=14):
        return sum(abs(c[i]-bg[i]) for i in range(3)) <= tol*3
    seen = [[False]*w for _ in range(h)]; q = deque()
    for x in range(w):
        for y in (0,h-1):
            if near(px[x,y][:3]) and not seen[y][x]: seen[y][x]=True; q.append((x,y))
    for y in range(h):
        for x in (0,w-1):
            if near(px[x,y][:3]) and not seen[y][x]: seen[y][x]=True; q.append((x,y))
    while q:
        x,y = q.popleft()
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx,ny = x+dx,y+dy
            if 0<=nx<w and 0<=ny<h and not seen[ny][nx] and near(px[nx,ny][:3]):
                seen[ny][nx]=True; q.append((nx,ny))
    cx,cy = w*0.46, h*0.30; rad = max(w,h)*0.85
    n=0
    for y in range(h):
        for x in range(w):
            if seen[y][x]:
                d = min(1.0, (((x-cx)**2 + (y-cy)**2)**0.5)/rad)**1.15
                px[x,y] = (*grad(d), 255); n+=1
    im.save(path, optimize=True)
    return bg, n

if __name__=='__main__':
    for f in sorted(glob.glob('icons/splash/*.png')):
        print(os.path.basename(f), process(f))
