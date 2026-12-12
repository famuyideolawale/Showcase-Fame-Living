import json
from shapely.geometry import box
from shapely.ops import unary_union
src='/home/claude/cromarty-house-homes/cromarty-house/model.js'
M=json.loads(open(src).read().split('=',1)[1].rstrip().rstrip(';'))
f1=json.load(open('t/f1_model.json'));f4=json.load(open('t/f4_model.json'))
KEYS=['sep','part','door','leaves','fix','furn','tops','ward','fin','rooms','flatFloor']
typ=dict(M['typ']);t4={k:M['typ'][k] for k in ('ext','win','core')}
for k in KEYS:typ[k]=f1[k];t4[k]=f4[k]
AREA={'A':62.18,'B':49.88,'C':46.58,'D':47.18,'E':52.73,'F':60.20,'G':48.62}
def flats(fm,fourth):
    out=[]
    for f in fm['flats']:
        L=f['name'][-1];a=AREA[L]
        if fourth and L=='A':a=53.16
        out.append({'n':f['n'],'letter':L,'beds':f['beds'],'area':a,'bbox':f['bbox'],'entrance':f['entrance']})
    return out
M['typ']=typ;M['t4']=t4;M['flats']=flats(f1,False);M['flats4']=flats(f4,True)
# building outline for the mansard roof (rectilinear, metres)
U=unary_union([box(*r) for r in M['typ']['ext']+M['typ']['win']+M['slab']['typ']]).buffer(0.05,join_style=2).buffer(-0.05,join_style=2)
poly=max(U.geoms,key=lambda g:g.area) if U.geom_type=='MultiPolygon' else U
pts=list(poly.exterior.coords)[:-1]
# snap to rectilinear and drop short jogs
def simp(P,tol=0.35):
    changed=True
    while changed:
        changed=False;n=len(P)
        for i in range(n):
            a,b=P[i],P[(i+1)%n]
            if abs(a[0]-b[0])+abs(a[1]-b[1])<tol:
                # merge b into a's neighbours: snap
                c=P[(i+2)%n];p=P[i-1]
                # keep the corner that preserves axis alignment
                P=[q for j,q in enumerate(P) if j not in(i,(i+1)%n)]
                ins=(a[0],c[1]) if abs(p[1]-a[1])<1e-6 or abs(p[0]-a[0])>1e-6 else (c[0],a[1])
                P.insert(min(i,len(P)),ins);changed=True;break
        # remove collinear
        Q=[]
        for i in range(len(P)):
            p,q,r=P[i-1],P[i],P[(i+1)%len(P)]
            if (abs(p[0]-q[0])<1e-6 and abs(q[0]-r[0])<1e-6) or (abs(p[1]-q[1])<1e-6 and abs(q[1]-r[1])<1e-6):changed=changed or False;continue
            Q.append(q)
        if len(Q)!=len(P):changed=True
        P=Q
    return P
pts=[(round(x,2),round(z,2)) for x,z in pts]
print(len(pts),pts)
M['outline']=pts
open('model_new.json','w').write(json.dumps(M))
print({k:len(v) for k,v in M['typ'].items() if isinstance(v,list)})
