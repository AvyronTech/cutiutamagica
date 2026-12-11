"""Rectify observed catalog panels for private 3D review. No generative imagery."""
from pathlib import Path
import json, hashlib
import numpy as np
from PIL import Image
root=Path(__file__).resolve().parents[2]
refs=json.loads((root/'scripts/product-models/references.json').read_text())
out=root/'.local-artifacts/product-models';out.mkdir(parents=True,exist_ok=True)
manifest={}
for slug,item in refs.items():
 folder=out/slug;folder.mkdir(exist_ok=True)
 textures={}
 for side,surface in item['surfaces'].items():
  if surface.get('unverified'):continue
  path=root/'public/produse'/slug/(surface['file']+'@2x.avif')
  base=Image.open(root/'public/produse'/slug/(surface['file']+'.webp'))
  image=Image.open(path).convert('RGB')
  sx,sy=image.width/base.width,image.height/base.height
  quad=[(x*sx,y*sy) for x,y in surface['quad']]
  # Physical aspect is independent of perspective. Do not invent 4K detail.
  ratio=item['width']/item['depth'] if side in ['inside','outside'] else (item['depth'] if side in ['right','left'] else item['width'])/(item['height']-3)
  width=768;height=round(width/ratio)
  dest=[(0,0),(width,0),(width,height),(0,height)]
  a=[];b=[]
  for (x,y),(u,v) in zip(dest,quad):
   a.extend([[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]]);b.extend([u,v])
  coeff=np.linalg.solve(np.array(a),np.array(b))
  target=folder/(side+'.jpg')
  image.transform((width,height),Image.Transform.PERSPECTIVE,coeff,Image.Resampling.BICUBIC).save(target,quality=95,subsampling=0)
  textures[side]=slug+'/'+side+'.jpg'
 manifest[slug]={**{k:v for k,v in item.items() if k!='surfaces'},'textures':textures,'revision':'2026-12-11-r1','unverifiedSurfaces':[s for s in ['front','right','left','back','inside','outside','bottom'] if s not in textures]}
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print('Rectified',sum(len(p['textures']) for p in manifest.values()),'observed surfaces; unknown faces explicitly listed.')
