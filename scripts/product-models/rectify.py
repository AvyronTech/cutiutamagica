"""Rectify observed catalog panels for private 3D review. No generative imagery."""
from pathlib import Path
import json, hashlib
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps
root=Path(__file__).resolve().parents[2]
refs=json.loads((root/'scripts/product-models/references.json').read_text())
out=root/'.local-artifacts/product-models';out.mkdir(parents=True,exist_ok=True)

# Remove the photographed crank from the flat panels where the mesh has a real crank.
# Each patch samples wood or repetitive engraving from the same photographed face.
crank_masks={
 ('kitten','right'): ([(.74,.22),(.84,.17),(.98,.24),(1,.19),(1,.49),(.86,.43),(.74,.37)], (0,.25)),
 ('sunshine','left'): ([(0,.64),(.11,.52),(.18,.30),(.24,.18),(.37,.13),(.36,.29),(.26,.39),(.19,.62),(0,.80)], (.46,0)),
 ('sunshine','right'): ([(.89,.34),(1,.38),(1,.73),(.90,.64),(.88,.52)], (-.43,0)),
 ('halloween','right'): ([(.68,.22),(.81,.23),(1,.39),(1,.56),(.83,.45),(.74,.34)], (0,.43)),
 ('hp-keeper','right'): ([(.57,.18),(.69,.20),(1,.37),(1,.52),(.84,.44),(.64,.30)], (0,.34)),
 ('got-winter','right'): ([(.69,.13),(.82,.11),(.95,.23),(1,.29),(1,.71),(.87,.64),(.84,.37),(.80,.30),(.67,.24)], (-.50,0)),
}

def prepare_panel(image, slug, side, front_texture):
 correction=crank_masks.get((slug,side))
 if correction:
  polygon,(dx,dy)=correction
  w,h=image.size
  mask=Image.new('L',image.size,0)
  ImageDraw.Draw(mask).polygon([(round(x*w),round(y*h)) for x,y in polygon],fill=255)
  donor=image.transform(image.size,Image.Transform.AFFINE,(1,0,dx*w,0,1,dy*h))
  image=Image.composite(donor,image,mask.filter(ImageFilter.GaussianBlur(6)))
 if slug=='hp-keeper' and side in ('left','right'):
  # The same repeated ornament is visible on the front and both sides.
  # Recover its readable detail from the frontal reference while retaining the side seams.
  front=Image.open(front_texture)
  fw,fh=front.size
  ornament=front.crop((round(fw*.18),round(fh*.09),round(fw*.82),round(fh*.89)))
  ornament=ImageEnhance.Brightness(ornament).enhance(.84)
  face=ImageOps.fit(ornament,image.size,method=Image.Resampling.LANCZOS)
  w,h=image.size
  mask=Image.new('L',image.size,0)
  ImageDraw.Draw(mask).rectangle((round(w*.022),round(h*.022),round(w*.978),round(h*.978)),fill=236)
  image=Image.composite(face,image,mask.filter(ImageFilter.GaussianBlur(8)))
 return image

manifest={}
for slug,item in refs.items():
 folder=out/slug;folder.mkdir(exist_ok=True)
 textures={}
 for side,surface in item['surfaces'].items():
  if surface.get('unverified'):continue
  base_path=root/'public/produse'/slug/(surface['file']+'.webp')
  path=base_path.with_name(surface['file']+'@2x.avif')
  base=Image.open(base_path)
  image=Image.open(path if path.is_file() else base_path).convert('RGB')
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
  texture=image.transform((width,height),Image.Transform.PERSPECTIVE,coeff,Image.Resampling.BICUBIC)
  prepare_panel(texture,slug,side,folder/'front.jpg').save(target,quality=95,subsampling=0)
  textures[side]=slug+'/'+side+'.jpg'
 manifest[slug]={**{k:v for k,v in item.items() if k!='surfaces'},'textures':textures,'revision':'2026-12-15-r2','unverifiedSurfaces':[s for s in ['front','right','left','back','inside','outside','bottom'] if s not in textures]}
 if slug=='hp-keeper':
  manifest[slug]['reconstructedSurfaces']=['left','right']
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print('Rectified',sum(len(p['textures']) for p in manifest.values()),'observed surfaces; unknown faces explicitly listed.')
