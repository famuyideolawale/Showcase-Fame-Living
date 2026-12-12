import pymupdf, io, json
from PIL import Image
OUT='/home/claude/cromarty-house-homes/cromarty-house/plans/'
S=0.01764
def crop(pdf,name,r,zoom=2.2,maxw=2000):
    p=pymupdf.open(pdf)[0]
    pix=p.get_pixmap(clip=pymupdf.Rect(*r),matrix=pymupdf.Matrix(zoom,zoom),alpha=False)
    im=Image.open(io.BytesIO(pix.tobytes('png'))).convert('RGB')
    if im.width>maxw: im=im.resize((maxw,round(im.height*maxw/im.width)),Image.LANCZOS)
    im.save(OUT+name+'.jpg',quality=84,optimize=True);print(name,im.size)
crop('f1.pdf','first-floor',(100,70,1995,1490))
crop('f4.pdf','fourth-floor',(117,118,2012,1538))
crop('elev2.pdf','front-elevation',(67,50,1608,883))
crop('elev2.pdf','rear-elevation',(92,933,1600,1783))
crop('elev1.pdf','west-elevation',(83,50,1575,908))
crop('elev1.pdf','east-elevation',(125,958,1575,1817))
crop('gf.pdf','garden-plan',(200,33,2067,1575))
M=json.loads(open('/home/claude/cromarty-house-homes/cromarty-house/model.js').read().split('=',1)[1].rstrip().rstrip(';'))
for pdf,key,(X0,Y0),pref in (('f1.pdf','flats',(106.34,71.8),''),('f4.pdf','flats4',(123.35,119.99),'4')):
    for f in M[key]:
        if pref and f['letter']!='A':continue
        b=f['bbox'];pad=.6
        r=(X0+(b[0]-pad)/S,Y0+(b[1]-pad)/S,X0+(b[2]+pad)/S,Y0+(b[3]+pad)/S)
        crop(pdf,'flat-'+pref+f['letter'].lower(),r,3.2,1500)
