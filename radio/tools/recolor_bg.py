# 把图标/启动图里"连到边缘的近黑背景"换成指定颜色，保留机身内部暗色
import sys, os, glob
sys.path.insert(0, '/home/sprite/work')
from recolor import recolor
from PIL import Image

BG = (58, 40, 28)   # #3A281C 深胡桃木
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
plan = ['icons/icon-192.png','icons/icon-512.png','icons/icon-512-maskable.png',
        'icons/apple-touch-icon-180.png','icons/favicon-32.png','icons/favicon-180.png','icons/favicon-192.png']
plan += sorted(glob.glob('icons/splash/*.png'))
for rel in plan:
    p = os.path.join(root, rel)
    tmp = p + '.tmp.png'
    n, sz = recolor(p, tmp, BG)
    os.replace(tmp, p)
    print(rel, sz, n)
