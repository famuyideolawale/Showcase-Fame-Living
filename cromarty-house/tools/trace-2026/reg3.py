import pymupdf as fitz, numpy as np, json
from PIL import Image, ImageDraw
from scipy import ndimage as nd
M=json.loads(open('/home/claude/cromarty-house-homes/cromarty-house/model.js').read().split('=',1)[1].rstrip().rstrip(';'))
R=0.05;W,H=int(36/R),int(30/R);S=0.01764
old=Image.new('L',(W,H),0);g=ImageDraw.Draw(old)
for r in M['ground']['ext']: g.rectangle([r[0]/R,r[1]/R,r[2]/R,r[3]/R],fill=255)
old=nd.binary_dilation(np.array(old)>0,iterations=1)
p=fitz.open('gf.pdf')[0];RM=p.rotation_matrix
import collections
best=None
for wsel in (0.84,0.6):
  X0,Y0=106.34,71.8
  im=Image.new('L',(W,H),0);g=ImageDraw.Draw(im)
  for d in p.get_drawings():
    c=d.get('color')
    if not c or tuple(round(v,2) for v in c)!=(0,0,0) or round(d.get('width') or 0,2)!=wsel:continue
    for it in d['items']:
        if it[0]=='l':
            a=it[1]*RM;b=it[2]*RM;g.line([((a.x-X0)*S/R,(a.y-Y0)*S/R),((b.x-X0)*S/R,(b.y-Y0)*S/R)],fill=255,width=1)
  nm=np.array(im)>0
  print(wsel,nm.sum())
  for dy in range(-34,-25):
    for dx in range(-38,-29):
        s=(np.roll(np.roll(nm,dy,0),dx,1)&old).sum()
        if best is None or s>best[0]:best=(s,dx,dy,wsel)
print(best)
s,dx,dy,w=best
print('X0',106.34-dx*R/S,'Y0',71.8-dy*R/S)
