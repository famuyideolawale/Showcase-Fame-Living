import pymupdf, json, io
from PIL import Image
d=pymupdf.open('pdf/plan.pdf');p=d[0]
OUT='/home/claude/cromarty-house-homes/oldham/plans/'
S=56.693; X0={0:130,1:130+751.4,2:130+1509.1}; Y0=480
def crop(name,r,zoom=3,maxw=1800):
    pix=p.get_pixmap(clip=pymupdf.Rect(*r),matrix=pymupdf.Matrix(zoom,zoom),alpha=False)
    im=Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
    if im.width>maxw: im=im.resize((maxw,round(im.height*maxw/im.width)),Image.LANCZOS)
    im.save(OUT+name+'.jpg',quality=86,optimize=True);print(name,im.size)
crop('ground-floor',(125,445,835,1285),2.6)
crop('first-floor',(876,445,1590,1285),2.6)
crop('second-floor',(1630,400,2345,1285),2.6)
crop('front-elevation',(425,50,800,445),3.2)
crop('side-elevation',(880,50,1270,445),3.2)
crop('rear-elevation',(1385,50,1770,430),3.2)
M=json.load(open('build/model.json'))
for f in M['flats']:
    L=f['level'];lv=M['levels'][str(L)];b=[1e9,1e9,-1e9,-1e9]
    for s in lv['unitFloor'][str(f['n'])]:
        for x,z in s['o']: b=[min(b[0],x),min(b[1],z),max(b[2],x),max(b[3],z)]
    pad=.45
    r=(X0[L]+(b[0]-pad)*S,Y0+(b[1]-pad)*S,X0[L]+(b[2]+pad)*S,Y0+(b[3]+pad)*S)
    crop('room-%d'%f['n'],r,4,1400)
