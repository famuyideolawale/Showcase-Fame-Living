# Stage 2: door arcs, thick walls, flats, rooms
import pymupdf as fitz, numpy as np, json, sys, math
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.segmentation import watershed
pdf,tag=sys.argv[1],sys.argv[2]
S=0.01764;X0,Y0={'f4.pdf':(123.35,119.99)}.get(sys.argv[1],(106.34,71.8));PX=0.0125
p=fitz.open(pdf)[0];RM=p.rotation_matrix;dr=p.get_drawings()
def T(q):q=q*RM;return np.array([(q.x-X0)*S,(q.y-Y0)*S])
def key(c):return None if c is None else tuple(round(v,2) for v in c)
Mk=np.load(f't/{tag}_masks.npz');walls0,sep0,fp,ext=Mk['walls'],Mk['sep'],Mk['fp'],Mk['ext']
H_,W_=fp.shape
words=json.load(open(f't/{tag}_words.json'))
OLD=json.loads(open('/home/claude/cromarty-house-homes/cromarty-house/model.js').read().split('=',1)[1].rstrip().rstrip(';'))
coreI=Image.new('L',(W_,H_),0);g=ImageDraw.Draw(coreI)
for r in OLD['typ']['core']:g.rectangle([r[0]/PX,r[1]/PX,r[2]/PX-1,r[3]/PX-1],fill=255)
core=np.array(coreI)>0
# thicken: partitions ~100mm, separating ~200mm
sep=nd.binary_dilation(sep0,iterations=7)&fp&~ext
part=nd.binary_dilation(walls0&~sep0,iterations=3)&fp&~ext&~sep
WALL=ext|sep|part|core
# ---- door arcs: quarter circles in black strokes
arcs=[]
for d in dr:
    if key(d.get('color'))!=(0.0,0.0,0.0):continue
    cs=[it for it in d['items'] if it[0]=='c']
    if not cs:continue
    chains=[];cur=[]
    for it in cs:
        if cur and np.linalg.norm(T(cur[-1][4])-T(it[1]))>0.02: chains.append(cur);cur=[]
        cur.append(it)
    if cur:chains.append(cur)
    for ch in chains+[[c] for c in cs]:
        p0=T(ch[0][1]);p1=T(ch[0][2]);p3=T(ch[-1][4])
        c=np.linalg.norm(p3-p0);r=c/math.sqrt(2)
        if not(0.55<r<1.15):continue
        for C in (np.array([p0[0],p3[1]]),np.array([p3[0],p0[1]])):
            if abs(np.linalg.norm(C-p0)-r)<0.04 and abs(np.linalg.norm(C-p3)-r)<0.04:
                # mid point of arc should be ~r from C
                pm=T(ch[len(ch)//2][4]) if len(ch)>1 else (p0+p3)/2
                arcs.append((C,p0,p3,r))
# dedupe
U=[]
for a in arcs:
    if not any(np.linalg.norm(a[0]-b[0])<0.05 and abs(a[3]-b[3])<0.05 and min(np.linalg.norm(a[1]-b[1]),np.linalg.norm(a[1]-b[2]))<0.05 for b in U):U.append(a)
arcs=U
def wall_at(pt,m=WALL):
    x,y=int(pt[0]/PX),int(pt[1]/PX);return 0<=x<W_ and 0<=y<H_ and m[y,x]
WD=nd.binary_dilation(WALL,iterations=4)
doors=[];leaves=[]
for C,a,b,r in arcs:
    ua=(a-C)/r;ub=(b-C)/r
    # the closed leaf lies along the wall: endpoint whose direction from C runs along the wall line
    sa=sum(wall_at(C+ua*t*r,WD) for t in np.linspace(0.15,0.95,9));sb=sum(wall_at(C+ub*t*r,WD) for t in np.linspace(0.15,0.95,9))
    if sa>=sb: u,v=ua,ub   # u: along the opening (closed position), v: open leaf
    else: u,v=ub,ua
    # opening spans C..C+u*r across the wall; wall direction is u, wall normal is v
    lo=hi=0
    for s_ in np.arange(0.0125,0.6,0.0125):
        if wall_at(C-v*s_+u*r/2):hi=s_
        elif s_>0.05:break
    for s_ in np.arange(0.0125,0.6,0.0125):
        if wall_at(C+v*s_+u*r/2):lo=s_
        elif s_>0.05:break
    if lo+hi<0.05: lo=hi=0.08
    q=[C-v*(hi+0.01),C+v*(lo+0.01),C+u*r-v*(hi+0.01),C+u*r+v*(lo+0.01)]
    xs=[t[0] for t in q];zs=[t[1] for t in q]
    doors.append([round(min(xs),3),round(min(zs),3),round(max(xs),3),round(max(zs),3)])
    e=C+v*r
    leaves.append([round(C[0],3),round(C[1],3),round(e[0],3),round(e[1],3),round((C+u*r)[0],3),round((C+u*r)[1],3)])
print('arcs',len(arcs))
def lin(L,ax):return np.ones((1,L),bool) if ax==0 else np.ones((L,1),bool)
def gaps(Wm,L,minrun=26):
    out=np.zeros_like(Wm)
    for ax in (0,1):
        o=nd.binary_opening(Wm,structure=lin(minrun,ax))
        c=nd.binary_closing(o,structure=lin(int(L/PX),ax))
        out|=c&~Wm
    return out
G=gaps(sep|part|ext|core,1.25)&fp
lab,n=nd.label(G)
hinges=[(int(l[1]/PX),int(l[0]/PX)) for l in leaves]
keep=set()
for (r,c) in hinges:
    w=lab[max(r-16,0):r+17,max(c-16,0):c+17];ids=set(np.unique(w))-{0}
    keep|=ids
DM=np.isin(lab,list(keep))
doors=[]
for i,sl in enumerate(nd.find_objects(lab)):
    if i+1 in keep:doors.append([round(sl[1].start*PX,3),round(sl[0].start*PX,3),round(sl[1].stop*PX,3),round(sl[0].stop*PX,3)])
# unique leaves by hinge
U=[]
for l in leaves:
    if not any(abs(l[0]-m[0])<0.12 and abs(l[1]-m[1])<0.12 for m in U):U.append(l)
leaves=U
print('doors',len(doors),'leaves',len(leaves))
WALL=ext|sep|part|core
free=fp&~WALL
# flats: seal separating-wall gaps (entrances) and label
seal=gaps(sep|ext|core,1.4)&fp
lab,n=nd.label(free&~seal)
fl={}
for i,w in enumerate(words):
    if w[0]=='FLAT':
        nxt=[v for v in words if len(v[0])==2 and v[0][0].isdigit() and v[0][1].isalpha() and abs(v[2]-w[2])<0.25 and 0<v[1]-w[1]<1.5]
        if nxt:fl[nxt[0][0]]=(w[1],w[2])
print('flat labels',sorted(fl))
fmap=np.zeros(fp.shape,np.int16);names=sorted(fl)
for k,nm in enumerate(names):
    x,z=fl[nm];r0,c0=int(z/PX),int(x/PX)
    win=lab[r0-80:r0+81,c0-80:c0+81];v,cnt=np.unique(win[win>0],return_counts=True)
    L=v[np.argmax(cnt)];fmap[lab==L]=k+1
if tag=='f4':
    A1=np.load('t/f1_s2.npz')['fmap']==1
    fmap[(fmap==1)&~nd.binary_dilation(A1,iterations=24)]=0
# attach enclosed rooms (shower rooms etc.) to the flat they open into
DMd=nd.binary_dilation(DM,iterations=3)
for it in range(4):
    for i,sl in enumerate(nd.find_objects(lab)):
        comp=lab==i+1
        if fmap[comp].any() or comp.sum()*PX*PX>25:continue
        touch=nd.binary_dilation(comp,iterations=22)&~comp
        cand=fmap[touch&(fmap>0)]
        if cand.size and (nd.binary_dilation(comp,iterations=12)&DMd).any():
            fmap[comp]=np.bincount(cand).argmax()
for k,nm in enumerate(names):print(nm,round((fmap==k+1).sum()*PX*PX,2))
np.savez_compressed(f't/{tag}_s2.npz',sep=sep,part=part,core=core,ext=ext,fmap=fmap,DM=DM,free=free)
json.dump({'doors':doors,'leaves':leaves,'names':names},open(f't/{tag}_s2.json','w'))
vis=np.full((H_,W_,3),255,np.uint8)
pal=[(255,220,220),(220,255,220),(220,220,255),(255,255,200),(255,220,255),(200,255,255),(240,230,210)]
for k in range(len(names)):vis[fmap==k+1]=pal[k%7]
vis[seal]=(255,200,0);vis[ext]=(30,30,30);vis[core]=(120,120,120);vis[part]=(60,120,220);vis[sep]=(220,60,60);vis[DM]=(255,0,255)
im=Image.fromarray(vis).resize((W_//2,H_//2));g=ImageDraw.Draw(im)
for l in leaves:g.line([(l[0]/PX/2,l[1]/PX/2),(l[2]/PX/2,l[3]/PX/2)],fill=(0,150,0),width=2)
for nm,(x,z) in fl.items():g.text((x/PX/2,z/PX/2),nm,fill=(0,0,0))
im.save(f't/{tag}_s2.png')
