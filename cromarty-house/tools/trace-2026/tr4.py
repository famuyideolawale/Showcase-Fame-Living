# Stage 4: objects (fixtures + furniture) as vector path groups
import pymupdf as fitz, numpy as np, json, sys
from PIL import Image, ImageDraw
pdf,tag=sys.argv[1],sys.argv[2]
S=0.01764;X0,Y0={'f4.pdf':(123.35,119.99)}.get(sys.argv[1],(106.34,71.8));PX=0.0125
p=fitz.open(pdf)[0];RM=p.rotation_matrix
def T(q):q=q*RM;return ((q.x-X0)*S,(q.y-Y0)*S)
def key(c):return None if c is None else tuple(round(v,2) for v in c)
A=np.load(f't/{tag}_s2.npz');fmap=A['fmap'];zones=np.load(f't/{tag}_zones.npy')
seeds=json.load(open(f't/{tag}_seeds.json'))
H_,W_=fmap.shape
objs=[]
for d in p.get_drawings():
    c=key(d.get('color'));f=key(d.get('fill'));w=round(d.get('width') or 0,2)
    kind=None
    if c==(0.0,0.0,0.0) and w==0.12:kind='k'
    elif c==(0.46,0.46,0.46):kind='g'
    elif f==(0.92,0.98,1.0):kind='s'
    if not kind:continue
    pts=[]
    for it in d['items']:
        for q in it[1:]:
            if isinstance(q,fitz.Point):pts.append(T(q))
            elif isinstance(q,fitz.Rect):pts+= [T(q.tl),T(q.br)]
            elif isinstance(q,fitz.Quad):pts+=[T(q.ul),T(q.lr)]
    if not pts:continue
    xs=[a for a,b in pts];zs=[b for a,b in pts]
    b=[min(xs),min(zs),max(xs),max(zs)]
    if not(0<b[0]<34 and 0<b[1]<26):continue
    ncurve=sum(1 for it in d['items'] if it[0]=='c')
    objs.append({'k':kind,'b':b,'n':len(d['items']),'c':ncurve})
# merge overlapping objects of same kind into groups
def ov(a,b,t=0.02):return not(a[2]<b[0]-t or b[2]<a[0]-t or a[3]<b[1]-t or b[3]<a[1]-t)
groups=[]
for o in sorted(objs,key=lambda o:-(o['b'][2]-o['b'][0])*(o['b'][3]-o['b'][1])):
    w,h=o['b'][2]-o['b'][0],o['b'][3]-o['b'][1]
    if max(w,h)>3.2:continue
    for g_ in groups:
        if g_['k']==o['k'] and ov(g_['b'],o['b'],0.0):
            g_['b']=[min(g_['b'][0],o['b'][0]),min(g_['b'][1],o['b'][1]),max(g_['b'][2],o['b'][2]),max(g_['b'][3],o['b'][3])];g_['n']+=o['n'];g_['c']+=o['c'];break
    else:groups.append(dict(o))
out=[]
for g_ in groups:
    b=g_['b'];cx,cz=(b[0]+b[2])/2,(b[1]+b[3])/2;r,c=int(cz/PX),int(cx/PX)
    if not(0<=r<H_ and 0<=c<W_):continue
    fl=int(fmap[r,c]);zi=int(zones[r,c])
    if not fl:continue
    room=seeds[zi-1][0] if zi else ''
    g_.update({'flat':fl,'room':room,'w':round(b[2]-b[0],3),'d':round(b[3]-b[1],3),'x':round(cx,3),'z':round(cz,3)});out.append(g_)
json.dump(out,open(f't/{tag}_objs.json','w'))
from collections import Counter
print(len(out),Counter((o['k'],o['room']) for o in out).most_common(30))
# debug image
pix=p.get_pixmap(matrix=fitz.Matrix(40*S,40*S),clip=fitz.Rect(X0,Y0,X0+34/S,Y0+26/S))
im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples);im=Image.blend(im,Image.new('RGB',im.size,'white'),.5);g=ImageDraw.Draw(im)
C={'k':(220,0,0),'g':(0,150,0),'s':(0,0,255)}
for i,o in enumerate(out):
    b=o['b'];g.rectangle([b[0]*40,b[1]*40,b[2]*40,b[3]*40],outline=C[o['k']]);g.text((b[0]*40+1,b[1]*40+1),str(i),fill=C[o['k']])
im.save(f't/{tag}_objs.png')
