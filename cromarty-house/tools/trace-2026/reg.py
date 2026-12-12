import pymupdf as fitz, json, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
M=json.loads(open('/home/claude/cromarty-house-homes/cromarty-house/model.js').read().split('=',1)[1].rstrip().rstrip(';'))
R=0.05;W,H=int(36/R),int(28/R)
old=Image.new('L',(W,H),0);g=ImageDraw.Draw(old)
for r in M['typ']['ext']: g.rectangle([r[0]/R,r[1]/R,r[2]/R,r[3]/R],fill=255)
old=np.array(old)>0
p=fitz.open('f1.pdf')[0];RM=p.rotation_matrix;S=0.01764
def newmask(X0,Y0):
    im=Image.new('L',(W,H),0);g=ImageDraw.Draw(im)
    for d in p.get_drawings():
        c=d.get('color')
        if not c or tuple(round(v,2) for v in c)!=(0,0,0) or round(d.get('width') or 0,2)!=0.84:continue
        for it in d['items']:
            if it[0]=='l':
                a=it[1]*RM;b=it[2]*RM;g.line([((a.x-X0)*S/R,(a.y-Y0)*S/R),((b.x-X0)*S/R,(b.y-Y0)*S/R)],fill=255,width=1)
    return np.array(im)>0
nm=newmask(95,120)
oldd=nd.binary_dilation(old,iterations=1)
best=None
for dy in range(-40,41):
    for dx in range(-40,41):
        sh=np.roll(np.roll(nm,dy,0),dx,1)
        s=(sh&oldd).sum()
        if best is None or s>best[0]:best=(s,dx,dy)
print(best,nm.sum(),'shift m',best[1]*R,best[2]*R)
