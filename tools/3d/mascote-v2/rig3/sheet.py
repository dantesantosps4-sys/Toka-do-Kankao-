import sys
from PIL import Image,ImageDraw
out=sys.argv[1];names=sys.argv[2].split(',');d=sys.argv[3] if len(sys.argv)>3 else 'sh'
w,h=200,260;o=Image.new('RGB',(8*w,len(names)*h));dr=ImageDraw.Draw(o)
for r,n in enumerate(names):
    dr.text((4,r*h+4),n,fill=(255,255,0))
    for i in range(8):o.paste(Image.open(f'{d}/{n}_{i}.png').convert('RGB'),(i*w,r*h))
o.save(out,quality=85)
