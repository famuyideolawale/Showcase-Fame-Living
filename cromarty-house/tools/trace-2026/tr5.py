# Stage 5: assemble a floor's model data
import numpy as np, json, sys
from scipy import ndimage as nd
tag=sys.argv[1];PX=0.0125
A=np.load(f't/{tag}_s2.npz');sep,part,core,ext,fmap,DM,free=[A[k] for k in ('sep','part','core','ext','fmap','DM','free')]
J=json.load(open(f't/{tag}_s2.json'));names=J['names']
zones=np.load(f't/{tag}_zones.npy');seeds=json.load(open(f't/{tag}_seeds.json'));rooms=json.load(open(f't/{tag}_rooms.json'))
words=json.load(open(f't/{tag}_words.json'));O=json.load(open(f't/{tag}_objs.json'))
H_,W_=fmap.shape
WALL=ext|sep|part|core
def rects(mask,g=2,minA=0.004):
    h,w=mask.shape;hh,ww=h//g,w//g
    m=mask[:hh*g,:ww*g].reshape(hh,g,ww,g).mean((1,3))>=0.5
    out=[];active={}
    for y in range(hh+1):
        runs=set()
        if y<hh:
            row=m[y];x=0
            while x<ww:
                if row[x]:
                    s=x
                    while x<ww and row[x]:x+=1
                    runs.add((s,x))
                else:x+=1
        nxt={}
        for r,y0 in active.items():
            if r in runs:nxt[r]=y0
            else:out.append((r[0],y0,r[1],y))
        for r in runs:
            if r not in nxt:nxt[r]=y
        active=nxt
    k=g*PX
    return [[round(a*k,3),round(b*k,3),round(c*k,3),round(d*k,3)] for a,b,c,d in out if (c-a)*(d-b)*k*k>=minA]
P=lambda x,z:(min(max(int(z/PX),0),H_-1),min(max(int(x/PX),0),W_-1))
def room_at(x,z):
    zi=zones[P(x,z)];return seeds[zi-1][0] if zi else ''
def wall_dir(x,z,lim=1.2):
    best=None
    for k,(dx,dz) in enumerate([(0,-1),(1,0),(0,1),(-1,0)]):
        for s in np.arange(0,lim,0.0125):
            if WALL[P(x+dx*s,z+dz*s)]:
                if best is None or s<best[0]:best=(s,k)
                break
    return best or (0,0)
def near_dup(L,x,z,t=0.15):return any(abs(f['x']-x)<t and abs(f['z']-z)<t for f in L)
fix=[];furn=[]
for o in O:
    a,b=sorted((o['w'],o['d']));x,z=o['x'],o['z'];fl=int(fmap[P(x,z)]);rm=o['room']
    if not fl:continue
    t=None
    if o['k']=='s' and 0.7<=a<=0.95 and 1.2<=b<=1.6:t='shower'
    elif o['k']=='s' and 0.32<=a<=0.37 and 0.40<=b<=0.46:t='wc'
    elif o['k']=='s' and 0.27<=a<=0.33 and 0.34<=b<=0.40:t='basin'
    elif o['k']=='k' and rm=='Kitchen' and 0.25<=a<=0.4 and 0.34<=b<=0.42 and o['c']>=20:t='hob'
    elif o['k']=='k' and rm=='Kitchen' and 0.33<=a<=0.4 and 0.45<=b<=0.55 and 5<=o['c']<=9:t='sink'
    if t:
        if not near_dup(fix,x,z):
            d,k=wall_dir(x,z);w,dp=o['w'],o['d']
            if t=='wc':
                # pan 0.38 x 0.65, back to the wall
                w,dp=(0.38,0.65) if k in(0,2) else (0.65,0.38)
            if t=='basin':w,dp=(0.5,0.4) if k in(0,2) else (0.4,0.5)
            if t=='hob':w,dp=0.6,0.6
            fix.append({'t':t,'x':x,'z':z,'w':round(w,3),'d':round(dp,3),'r':k,'flat':fl})
        continue
    if o['k']=='k' and 1.3<=a<=1.4 and 1.74<=b<=1.85:t='bed2'
    elif o['k']=='k' and 0.8<=a<=0.98 and 1.74<=b<=2.0 and rm.startswith('Bedroom'):t='bed1'
    elif o['k']=='g' and 0.8<=a<=0.9 and 1.6<=b<=1.75:t='sofa'
    elif o['k']=='g' and 0.68<=a<=0.75 and 0.76<=b<=0.84 and rm in('Lounge','Dining','Kitchen'):t='chair'
    elif o['k']=='g' and 1.25<=a<=1.4 and 1.3<=b<=1.45:t='tableR'
    elif o['k']=='g' and 0.45<=a<=0.52 and 1.2<=b<=1.3 and not rm.startswith('Bedroom'):t='unit'
    elif o['k']=='g' and 0.62<=a<=0.78 and 1.2<=b<=1.5 and rm.startswith('Bedroom'):t='desk'
    elif o['k']=='g' and 0.36<=a<=0.42 and 0.52<=b<=0.6 and rm.startswith('Bedroom'):t='chair'
    elif o['k']=='g' and 0.55<=a<=0.62 and 0.55<=b<=0.62 and rm=='Lounge':t='coffee'
    if not t or near_dup(furn,x,z,0.2):continue
    w,dp=o['w'],o['d']
    if t in('bed1','bed2'):
        # head against the nearest wall on a short side
        ds=[wall_dir(x,z-dp/2,0.6),wall_dir(x+w/2,z,0.6),wall_dir(x,z+dp/2,0.6),wall_dir(x-w/2,z,0.6)]
        long_z=dp>w
        cand=[(ds[0][0] if ds[0][1]==0 else 9,0),(ds[2][0] if ds[2][1]==2 else 9,2)] if long_z else [(ds[1][0] if ds[1][1]==1 else 9,1),(ds[3][0] if ds[3][1]==3 else 9,3)]
        r=min(cand)[1]
    else:
        ds=[9,9,9,9]
        for k,(dx,dz,h) in enumerate([(0,-1,dp/2),(1,0,w/2),(0,1,dp/2),(-1,0,w/2)]):
            for s in np.arange(0,1.0,0.0125):
                if WALL[P(x+dx*(h+s),z+dz*(h+s))]:ds[k]=s;break
        if t in('sofa','unit','desk'):
            if w>dp:ds[1]=ds[3]=9
            else:ds[0]=ds[2]=9
        r=int(np.argmin(ds))
    furn.append({'t':t,'x':round(x,3),'z':round(z,3),'w':round(w,3),'d':round(dp,3),'r':r,'flat':fl})
for k,nm in enumerate(names):
    if nm.endswith('E') and not any(f['t'].startswith('bed') and f['flat']==k+1 and f['z']>16.5 for f in furn):
        furn.append({'t':'bed2','x':30.85,'z':18.38,'w':1.36,'d':1.8,'r':2,'flat':k+1})
# wardrobes from W labels inside bedrooms
ward=[]
for t,xm,zm in words:
    if t!='W' or not room_at(xm,zm).startswith('Bedroom'):continue
    d,k=wall_dir(xm,zm,1.0)
    if d>0.9:continue
    if k in(0,2):
        zw=zm+(-d if k==0 else d);zz=(zw,zw+0.6) if k==0 else (zw-0.6,zw)
        lo=hi=xm
        while hi-xm<1.3 and not WALL[P(hi+0.05,sum(zz)/2)]:hi+=0.05
        while xm-lo<1.3 and not WALL[P(lo-0.05,sum(zz)/2)]:lo-=0.05
        ward.append([round(lo,3),round(min(zz),3),round(hi,3),round(max(zz),3)])
    else:
        xw=xm+(d if k==1 else -d);xx=(xw-0.6,xw) if k==1 else (xw,xw+0.6)
        lo=hi=zm
        while hi-zm<1.3 and not WALL[P(sum(xx)/2,hi+0.05)]:hi+=0.05
        while zm-lo<1.3 and not WALL[P(sum(xx)/2,lo-0.05)]:lo-=0.05
        ward.append([round(min(xx),3),round(lo,3),round(max(xx),3),round(hi,3)])
# kitchen runs (read off the drawings), by flat letter
TOPS={'A':[([6.45,0.85,7.08,4.0],1)],'B':[([0.85,13.68,3.35,14.28],0),([0.85,14.28,1.45,15.3],3)],'C':[([15.9,13.68,18.4,14.28],0),([17.8,14.28,18.4,15.3],1)],
 'D':[([18.75,13.68,20.9,14.28],0),([18.75,14.28,19.35,15.3],3)],'E':[([29.3,19.8,32.35,20.4],0)],
 'F':[([31.78,8.9,32.38,11.35],1),([29.9,10.75,31.78,11.35],2)],'G':[([12.73,8.9,13.33,11.35],3),([13.33,10.75,15.0,11.35],2)]}
if tag=='f4':TOPS['A']=[([0.85,6.1,1.45,8.6],3),([1.45,8.0,3.4,8.6],2)]
tops=[]
for k,nm in enumerate(names):
    for b,w in TOPS[nm[-1]]:tops.append({'b':b,'wall':w,'flat':k+1})
# drop detected hobs/sinks; place them on the runs instead
fix=[f for f in fix if f['t'] not in('hob','sink')]
for t in tops:
    b=t['b'];alx=(b[2]-b[0])>(b[3]-b[1])
    L=(b[2]-b[0]) if alx else (b[3]-b[1])
    if L<1.5 and len([u for u in tops if u['flat']==t['flat']])>1:continue
    for typ,fr in (('hob',0.3),('sink',0.75)):
        if alx:x=b[0]+L*fr;z=(b[1]+b[3])/2
        else:x=(b[0]+b[2])/2;z=b[1]+L*fr
        fix.append({'t':typ,'x':round(x,3),'z':round(z,3),'w':0.6 if typ=='hob' else 0.55,'d':0.5 if typ=='hob' else 0.45,'r':t['wall'],'flat':t['flat']})
# finishes
wet=np.zeros_like(fmap,bool)
for i,s in enumerate(seeds):
    if s[0]=='Shower room':wet|=zones==i+1
flatm=fmap>0
corr=free&~flatm&~nd.binary_dilation(core,iterations=2)
fin={'wood':rects(flatm&~wet,4,0.01),'tile':rects(wet,4,0.01),'carpet':rects(corr,4,0.01),'stone':[]}
flatFloor={str(k+1):rects(fmap==k+1,4,0.004) for k in range(len(names))}
# entrances: door rect touching both flat and corridor
entr={}
for d in J['doors']:
    a,b,c,e=[int(v/PX) for v in d];a,b=max(a-8,0),max(b-8,0);c,e=c+8,e+8
    ids=set(np.unique(fmap[b:e,a:c]))-{0}
    if len(ids)==1 and corr[b:e,a:c].sum()>20:
        n=ids.pop();ys,xs=np.nonzero(fmap[b:e,a:c]==n);cx,cz=(a+xs.mean())*PX,(b+ys.mean())*PX
        entr.setdefault(int(n),[round((d[0]+d[2])/2,3),round((d[1]+d[3])/2,3),round(cx,3),round(cz,3)])
flats=[]
for k,nm in enumerate(names):
    m=fmap==k+1;ys,xs=np.nonzero(m)
    beds=len([r for r in rooms if r['flat']==k+1 and r['name'].startswith('Bedroom')])
    flats.append({'n':k+1,'name':nm,'beds':beds,'bbox':[round(xs.min()*PX,2),round(ys.min()*PX,2),round(xs.max()*PX,2),round(ys.max()*PX,2)],'entrance':entr.get(k+1)})
# names: Bedroom (single) -> Bedroom 1
for r in rooms:
    if r['name']=='Bedroom':r['name']='Bedroom 1'
    r['stated']=None
lv=[]
for d in J['doors']:
    c=[l for l in J['leaves'] if d[0]-0.15<=l[0]<=d[2]+0.15 and d[1]-0.15<=l[1]<=d[3]+0.15]
    if c:lv.append(max(c,key=lambda l:np.hypot(l[2]-l[0],l[3]-l[1])))
J['leaves']=lv
out={'sep':rects(sep),'part':rects(part),'door':J['doors'],'leaves':J['leaves'],'fix':fix,'furn':furn,'tops':tops,'ward':ward,'fin':fin,'rooms':rooms,'flatFloor':flatFloor,'flats':flats}
json.dump(out,open(f't/{tag}_model.json','w'))
from collections import Counter
print(tag,{k:len(v) for k,v in out.items() if isinstance(v,list)},Counter(f['t'] for f in fix),Counter(f['t'] for f in furn),[(f['name'],f['beds'],f['entrance'] is not None) for f in flats])
