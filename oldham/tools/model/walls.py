import json,sys
from PIL import Image,ImageDraw
S=56.693
segs=json.load(open('segs.json'))
OFF={'G':130,'F':130+751.4,'S':130+1509.1}
def floor(n):
    X0=OFF[n];Y0=480
    H=[];V=[]
    for x1,y1,x2,y2 in segs:
        a=((x1-X0)/S,(y1-Y0)/S,(x2-X0)/S,(y2-Y0)/S)
        if not (-.3<a[0]<12.6 and -.3<a[2]<12.6 and -.3<a[1]<12.8 and -.3<a[3]<12.8): continue
        if abs(a[1]-a[3])<.005 and abs(a[0]-a[2])>.12: H.append((min(a[0],a[2]),max(a[0],a[2]),a[1]))
        elif abs(a[0]-a[2])<.005 and abs(a[1]-a[3])>.12: V.append((min(a[1],a[3]),max(a[1],a[3]),a[0]))
    return H,V
def pairs(L,tmin=.07,tmax=.36):
    R=[]
    for i,(a0,a1,c) in enumerate(L):
        best=None
        for j,(b0,b1,d) in enumerate(L):
            if d<=c+tmin-1e-6 or d>c+tmax: continue
            o0,o1=max(a0,b0),min(a1,b1)
            if o1-o0<.08: continue
            # nearest partner wins
            if best is None or d<best[2]: best=(o0,o1,d)
        if best:
            # any line strictly between over overlap? (ok, window sills) keep anyway
            R.append((best[0],best[1],c,best[2]))
    return R
if __name__=='__main__':
    for n in 'GFS':
        H,V=floor(n)
        RH=pairs(H);RV=pairs(V)
        im=Image.new('RGB',(1300,1340),'white');d=ImageDraw.Draw(im);k=100
        for a0,a1,c in H: d.line([(a0*k,c*k),(a1*k,c*k)],fill=(180,180,180))
        for a0,a1,c in V: d.line([(c*k,a0*k),(c*k,a1*k)],fill=(180,180,180))
        for a0,a1,c,e in RH: d.rectangle([a0*k,c*k,a1*k,e*k],fill=(200,40,40))
        for a0,a1,c,e in RV: d.rectangle([c*k,a0*k,e*k,a1*k],fill=(40,40,200))
        for m in range(13): d.text((m*k+2,2),str(m),fill='black');d.text((2,m*k+2),str(m),fill='black')
        im.save(f'w_{n}.png');print(n,len(H),len(V),len(RH),len(RV))

def overlay(n,rects,out):
    from PIL import Image,ImageDraw
    im=Image.open(f'g_{n}.png').convert('RGB')
    z=3*56.693/100*100  # px per m in g_ image
    pxm=3*56.693
    ox=(130+{'G':0,'F':751.4,'S':1509.1}[n]);
    # g_ image origin at X0=OFF-? we used clip X0=130+off, Y0=480 -> metre 0 at pixel 0
    ov=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(ov)
    for i,(x0,z0,x1,z1,c) in enumerate(rects):
        d.rectangle([x0*pxm,z0*pxm,x1*pxm,z1*pxm],fill=c+(110,),outline=c+(255,))
        d.text((x0*pxm+2,z0*pxm+2),str(i),fill=(0,0,0,255))
    im=Image.alpha_composite(im.convert('RGBA'),ov).convert('RGB')
    im.resize((im.width*2//3,im.height*2//3)).save(out)
