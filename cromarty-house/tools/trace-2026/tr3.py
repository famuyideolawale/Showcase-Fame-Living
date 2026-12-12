# Stage 3: rooms, finishes
import numpy as np, json, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.segmentation import watershed
tag=sys.argv[1];PX=0.0125
A=np.load(f't/{tag}_s2.npz');sep,part,core,ext,fmap,DM,free=[A[k] for k in ('sep','part','core','ext','fmap','DM','free')]
J=json.load(open(f't/{tag}_s2.json'));names=J['names']
words=json.load(open(f't/{tag}_words.json'))
H_,W_=fmap.shape
seeds=[]
i=0
while i<len(words):
    t,x,z=words[i]
    nxt=words[i+1] if i+1<len(words) else ['',0,0]
    nm=None
    if t=='Lounge':nm='Lounge'
    elif t=='Kitchen' and not nxt[0].startswith('Manoeuv'):nm='Kitchen'
    elif t=='Dining':nm='Dining'
    elif t=='Hallway' or t=='Hallway.':nm='Hall'
    elif t=='Bedroom':
        nm='Bedroom'
        if nxt[0] in('01','02') and abs(nxt[2]-z)<0.3:nm='Bedroom '+str(int(nxt[0]));x=(x+nxt[1])/2
    elif t=='Shower' and nxt[0].startswith('Rm'):nm='Shower room';x=(x+nxt[1])/2
    elif t=='Cupb.':nm='Cupboard'
    if nm:
        r,c=int(z/PX),int(x/PX)
        if 0<=r<H_ and 0<=c<W_ and fmap[r,c]>0:seeds.append([nm,round(x,3),round(z,3),int(fmap[r,c])])
    i+=1
# flat E bedroom labels are not text in the drawing
for n,nm in enumerate(names):
    if nm.endswith('E') and not any(s[3]==n+1 and s[0].startswith('Bedroom') for s in seeds):
        seeds+= [['Bedroom 1',30.8,13.1,n+1],['Bedroom 2',31.0,18.0,n+1]]

mk=np.zeros(fmap.shape,np.int32)
for k,s in enumerate(seeds):
    r,c=int(s[2]/PX),int(s[1]/PX)
    if not free[r,c]:
        yy,xx=np.nonzero(free[r-12:r+13,c-12:c+13])
        if len(yy):r,c=r-12+yy[0],c-12+xx[0]
    mk[r-2:r+3,c-2:c+3]=k+1
elev=DM.astype(np.float32)*1.0
zones=watershed(elev,mk,mask=(fmap>0))
rooms=[]
for k,s in enumerate(seeds):
    m=zones==k+1
    if not m.any():continue
    rooms.append({'flat':s[3],'name':s[0],'x':s[1],'z':s[2],'area':round(m.sum()*PX*PX,1)})
for n in range(1,len(names)+1):print(names[n-1],[(r['name'],r['area']) for r in rooms if r['flat']==n])
np.save(f't/{tag}_zones.npy',zones);json.dump(seeds,open(f't/{tag}_seeds.json','w'));json.dump(rooms,open(f't/{tag}_rooms.json','w'))
vis=np.full((H_,W_,3),255,np.uint8)
rng=np.random.RandomState(3);cols=rng.randint(120,250,(len(seeds)+1,3));cols[0]=255
vis=cols[zones].astype(np.uint8);vis[ext|core]=(30,30,30);vis[sep]=(200,60,60);vis[part]=(60,110,220)
im=Image.fromarray(vis).resize((W_//2,H_//2));g=ImageDraw.Draw(im)
for s in seeds:g.text((s[1]/PX/2-20,s[2]/PX/2),s[0],fill=(0,0,0))
im.save(f't/{tag}_rooms.png')
