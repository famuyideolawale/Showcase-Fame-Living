import pymupdf as fitz, sys
from PIL import Image, ImageDraw
pdf,x0,z0,x1,z1,out=sys.argv[1],*map(float,sys.argv[2:6]),sys.argv[6]
S=0.01764;X0,Y0={'f4.pdf':(123.35,119.99)}.get(sys.argv[1],(106.34,71.8));ppm=float(sys.argv[7]) if len(sys.argv)>7 else 60
p=fitz.open(pdf)[0]
r=fitz.Rect(X0+x0/S,Y0+z0/S,X0+x1/S,Y0+z1/S)
pix=p.get_pixmap(matrix=fitz.Matrix(ppm*S,ppm*S),clip=r)
im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples);g=ImageDraw.Draw(im)
import math
for x in range(math.ceil(x0),int(x1)+1):
    X=(x-x0)*ppm;g.line([(X,0),(X,im.height)],fill=(0,200,0) if x%5 else (255,0,0),width=1);g.text((X+2,2),str(x),fill=(255,0,0))
for z in range(math.ceil(z0),int(z1)+1):
    Z=(z-z0)*ppm;g.line([(0,Z),(im.width,Z)],fill=(0,200,0) if z%5 else (255,0,0),width=1);g.text((2,Z+2),str(z),fill=(255,0,0))
im.save(out);print(im.size)
