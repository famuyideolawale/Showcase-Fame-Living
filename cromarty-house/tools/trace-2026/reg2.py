import pymupdf as fitz, numpy as np, sys
from PIL import Image, ImageDraw
from scipy import ndimage as nd
R=0.05;W,H=int(36/R),int(28/R);S=0.01764
def mask(pdf,X0,Y0,col=(0.74,0.87,1.0)):
    p=fitz.open(pdf)[0];RM=p.rotation_matrix
    im=Image.new('L',(W,H),0);g=ImageDraw.Draw(im)
    for d in p.get_drawings():
        c=d.get('color')
        if not c or tuple(round(v,2) for v in c)!=col:continue
        for it in d['items']:
            if it[0]=='l':
                a=it[1]*RM;b=it[2]*RM;g.line([((a.x-X0)*S/R,(a.y-Y0)*S/R),((b.x-X0)*S/R,(b.y-Y0)*S/R)],fill=255,width=1)
    return np.array(im)>0
A=nd.binary_dilation(mask('f1.pdf',106.34,71.8),iterations=1)
B=mask(sys.argv[1],106.34,71.8)
best=None
for dy in range(-40,41):
    for dx in range(-40,41):
        s=(np.roll(np.roll(B,dy,0),dx,1)&A).sum()
        if best is None or s>best[0]:best=(s,dx,dy)
print(best,B.sum(),'X0',106.34-best[1]*R/S,'Y0',71.8-best[2]*R/S)
