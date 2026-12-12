# Stage 1: masks, text, door arcs from a new LAS floor plan, in the old model frame
import pymupdf as fitz, numpy as np, json, sys, math
from PIL import Image, ImageDraw
from scipy import ndimage as nd
pdf,tag=sys.argv[1],sys.argv[2]
S=0.01764;X0,Y0={'f4.pdf':(123.35,119.99)}.get(sys.argv[1],(106.34,71.8));PX=0.0125
W_,H_=int(34/PX),int(26/PX)
p=fitz.open(pdf)[0];RM=p.rotation_matrix;dr=p.get_drawings()
def T(q):q=q*RM;return ((q.x-X0)*S,(q.y-Y0)*S)          # metres
def TP(q):x,z=T(q);return (x/PX,z/PX)                      # pixels
def key(c):return None if c is None else tuple(round(v,2) for v in c)
OLD=json.loads(open('/home/claude/cromarty-house-homes/cromarty-house/model.js').read().split('=',1)[1].rstrip().rstrip(';'))
# footprint from old slab
fpI=Image.new('L',(W_,H_),0);g=ImageDraw.Draw(fpI)
for r in OLD['slab']['typ']:g.rectangle([r[0]/PX,r[1]/PX,r[2]/PX,r[3]/PX],fill=255)
fp=np.array(fpI)>0
extI=Image.new('L',(W_,H_),0);g=ImageDraw.Draw(extI)
for r in OLD['typ']['ext']+OLD['typ']['win']:g.rectangle([r[0]/PX,r[1]/PX,r[2]/PX-1,r[3]/PX-1],fill=255)
ext=np.array(extI)>0
def raster(pred,width=2,fill=False):
    im=Image.new('L',(W_,H_),0);g=ImageDraw.Draw(im)
    for d in dr:
        if not pred(d):continue
        for it in d['items']:
            if it[0]=='l':g.line([TP(it[1]),TP(it[2])],fill=255,width=width)
            elif it[0]=='re':
                r=it[1];pts=[TP(r.tl),TP(r.tr),TP(r.br),TP(r.bl)]
                (g.polygon(pts,fill=255) if fill else g.line(pts+[pts[0]],fill=255,width=width))
            elif it[0]=='qu':
                q=it[1];pts=[TP(q.ul),TP(q.ur),TP(q.lr),TP(q.ll)]
                (g.polygon(pts,fill=255) if fill else g.line(pts+[pts[0]],fill=255,width=width))
            elif it[0]=='c':g.line([TP(it[1]),TP(it[4])],fill=255,width=width)
        if fill:
            pts=[TP(it[1]) for it in d['items'] if it[0]=='l']
            if len(pts)>=3:g.polygon(pts,fill=255)
    return np.array(im)>0
hatch=raster(lambda d:key(d.get('color'))==(0.74,0.87,1.0),3)
hatch=nd.binary_closing(hatch,structure=np.ones((3,3)),iterations=2)&fp
pinkf=raster(lambda d:key(d.get('fill')) in((1.0,0.68,0.68),) ,1,True)&fp
grey=raster(lambda d:key(d.get('color'))==(0.46,0.46,0.46),2)
# wall outlines (black 0.24) close to hatch help define edges
walls=hatch.copy()
# drop small specks
lab,n=nd.label(walls);sz=nd.sum(walls,lab,range(1,n+1))
walls=np.isin(lab,[i+1 for i,s in enumerate(sz) if s*PX*PX>0.03])
pinkd=nd.binary_dilation(pinkf,iterations=3)
lab,n=nd.label(walls)
sepids=set(np.unique(lab[pinkd&walls]))-{0}
# separating walls: hatch pieces touching pink fill
sep=np.isin(lab,list(sepids))
corr=nd.binary_closing(grey,structure=np.ones((5,5)),iterations=3)&fp
corr=nd.binary_opening(corr,iterations=4)
# text
words=[]
for w in p.get_text('words'):
    r=fitz.Rect(w[:4]);x,z=T(fitz.Point((r.x0+r.x1)/2,(r.y0+r.y1)/2))
    if -1<x<34 and -1<z<26: words.append([w[4],round(x,3),round(z,3)])
np.savez_compressed(f't/{tag}_masks.npz',walls=walls,sep=sep,pink=pinkf,corr=corr,fp=fp,ext=ext)
json.dump(words,open(f't/{tag}_words.json','w'))
vis=np.full((H_,W_,3),255,np.uint8);vis[fp]=(238,242,246);vis[corr]=(220,220,200);vis[ext]=(30,30,30);vis[walls]=(80,140,220);vis[sep]=(220,80,80)
im=Image.fromarray(vis).resize((W_//2,H_//2));g=ImageDraw.Draw(im)
for t,x,z in words:
    if t[:1].isalpha() and len(t)>2:g.text((x/PX/2,z/PX/2),t,fill=(0,0,0))
im.save(f't/{tag}_masks.png');print('ok',walls.sum()*PX*PX,sep.sum()*PX*PX,corr.sum()*PX*PX,len(words))
