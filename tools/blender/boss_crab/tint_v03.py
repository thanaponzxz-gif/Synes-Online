"""DES-010 section 11.3: paint only real UV-owned claw undersides.

Reads the immutable v02 runtime. Does not export or re-author any animation.
All textures, UV masks, production master and measurements stay in the inbox.
"""
import bpy
import json,math,struct,zlib,hashlib,sys
import numpy as np
from pathlib import Path
OUT=Path(__file__).resolve().parents[3]/'assets'/'_inbox'
SOURCE=OUT/'mon_boss_crab_v02.glb'
EXPECTED='2e34363d5d11e4759c47fe24b1d2d26779d3c0f8ce172503e4f39c1d5774c385'
assert hashlib.sha256(SOURCE.read_bytes()).hexdigest()==EXPECTED
MIX=float(sys.argv[sys.argv.index('--mix')+1]) if '--mix' in sys.argv else .60
assert .60<=MIX<=1
def decode_png(b):
 chunks=[];off=8;w=h=channels=0
 while off<len(b):
  length=struct.unpack_from('>I',b,off)[0];typ=b[off+4:off+8];d=b[off+8:off+8+length];off+=length+12
  if typ==b'IHDR':
   w,h,depth,ct,_,_,interlace=struct.unpack('>IIBBBBB',d);assert depth==8 and ct in (2,6) and interlace==0;channels=3 if ct==2 else 4
  if typ==b'IDAT':chunks.append(d)
 raw=zlib.decompress(b''.join(chunks));row=w*channels;out=np.zeros((h,row),np.uint8);cursor=0
 for y in range(h):
  f=raw[cursor];cursor+=1;r=np.frombuffer(raw[cursor:cursor+row],np.uint8).copy();cursor+=row
  if f==2:r=(r.astype(np.uint16)+(out[y-1] if y else 0)).astype(np.uint8)
  elif f:
   for x in range(row):
    a=int(r[x-channels]) if x>=channels else 0;up=int(out[y-1,x]) if y else 0;c=int(out[y-1,x-channels]) if y and x>=channels else 0
    if f==1:p=a
    elif f==3:p=(a+up)//2
    elif f==4:
     v=a+up-c;aa=abs(v-a);bb=abs(v-up);cc=abs(v-c);p=a if aa<=bb and aa<=cc else up if bb<=cc else c
    else:raise ValueError(f)
    r[x]=(int(r[x])+p)&255
  out[y]=r
 return out.reshape(h,w,channels)[::-1].copy()
def write_png(path,a):
 a=a[::-1];h,w,channels=a.shape;prev=np.zeros(w*channels,np.int16);rows=[]
 for pixels in a:
  row=pixels.reshape(-1).astype(np.int16);left=np.r_[np.zeros(channels,np.int16),row[:-channels]];ul=np.r_[np.zeros(channels,np.int16),prev[:-channels]]
  p=left+prev-ul;aa=np.abs(p-left);bb=np.abs(p-prev);cc=np.abs(p-ul);paeth=np.where((aa<=bb)&(aa<=cc),left,np.where(bb<=cc,prev,ul))
  candidates=[row,(row-left)%256,(row-prev)%256,(row-(left+prev)//2)%256,(row-paeth)%256]
  scores=[np.minimum(x,256-x).sum()for x in candidates];k=int(np.argmin(scores));rows.append(bytes([k])+candidates[k].astype(np.uint8).tobytes());prev=row
 def chunk(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2 if channels==3 else 6,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows),9))+chunk(b'IEND',b''))
blob=SOURCE.read_bytes();jl=struct.unpack_from('<I',blob,12)[0];j=json.loads(blob[20:20+jl]);binary=blob[28+jl:]
def tex(info):
 image=j['images'][j['textures'][info['index']]['source']];v=j['bufferViews'][image['bufferView']];return decode_png(binary[v['byteOffset']:v['byteOffset']+v['byteLength']])
base=tex(j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']);orm=tex(j['materials'][0]['pbrMetallicRoughness']['metallicRoughnessTexture'])
assert base.shape==(1024,1024,3) and orm.shape==(512,512,3)
bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.render.fps=30
bpy.ops.import_scene.gltf(filepath=str(SOURCE));body=next(o for o in scene.objects if o.type=='MESH');arm=next(o for o in scene.objects if o.type=='ARMATURE')
for tr in arm.animation_data.nla_tracks:tr.mute=True
arm.animation_data.action=None
for b in arm.pose.bones:b.matrix_basis.identity()
bpy.context.view_layer.update();body.data.update()
selected=set();face_uv={};uv=body.data.uv_layers.active
for p in body.data.polygons:
 center=body.matrix_world@p.center;n=(body.matrix_world.to_3x3()@p.normal).normalized();weights={}
 for vi in p.vertices:
  for g in body.data.vertices[vi].groups:
   name=body.vertex_groups[g.group].name;weights[name]=weights.get(name,0)+g.weight/len(p.vertices)
 claw=sum(w for name,w in weights.items()if name.startswith(('arm_','claw_','pincer_')))
 inner=n.x*(1 if center.x>0 else -1)<-.25
 if claw>.55 and weights.get('head',0)<.12 and weights.get('shell',0)<.25 and center.y<-.50 and abs(center.x)>.27 and center.z<1.70 and (n.z<.20 or inner):
  selected.add(p.index)

 face_uv[p.index]=np.array([tuple(uv.data[li].uv)for li in p.loop_indices])
def raster(ids,size):
 mask=np.zeros((size,size),bool)
 for idx in ids:
  coords=face_uv[idx]*size
  for k in range(1,len(coords)-1):
   a,b,c=coords[[0,k,k+1]];den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
   if abs(den)<1e-8:continue
   lo=np.maximum(0,np.floor(np.min([a,b,c],axis=0)).astype(int));hi=np.minimum(size-1,np.ceil(np.max([a,b,c],axis=0)).astype(int))
   if np.any(hi<lo):continue
   xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1)+.5,np.arange(lo[1],hi[1]+1)+.5)
   u=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den;v=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den
   mask[lo[1]:hi[1]+1,lo[0]:hi[0]+1]|=(u>=-1e-7)&(v>=-1e-7)&(u+v<=1+1e-7)
 return mask
candidate=raster(selected,1024);protected=raster(set(face_uv)-selected,1024)
mask=candidate&~protected
# Leave one pixel within the ownership boundary; no brush dilation into another island.
mask&=np.roll(mask,1,0)&np.roll(mask,-1,0)&np.roll(mask,1,1)&np.roll(mask,-1,1);mask[[0,-1],:]=False;mask[:,[0,-1]]=False
rgb=base.astype(np.float64);moss=(rgb[:,:,1]>rgb[:,:,0]*1.10)&(rgb[:,:,1]>rgb[:,:,2]*1.15);mask&=~moss
assert int(mask.sum())>1000,'insufficient exclusive underside UV area'
luma=rgb@np.array([.2126,.7152,.0722]);color=np.array([111,125,138],np.float64)
paint=rgb*(1-MIX)+color*MIX
# Reinforce existing painted facets, not every decimation triangle.
ridge=(luma>np.median(luma[mask])+18)&mask;paint[ridge]=paint[ridge]*.65+np.array([146,164,170])*.35
recess=(luma<22)&mask;paint[recess]=rgb[recess]*(1-MIX)+np.array([69,71,84])*MIX
# Refine the exposed underside and inner planes after the initial 0.60 review was too dark.
# Use the specified facet palette as a floor, retaining brighter source detail.
facet_mask=mask&~recess
paint[facet_mask]=np.maximum(paint[facet_mask],np.array([146,164,170])*1.08)
paint[mask]=np.maximum(paint[mask],rgb[mask])
result=base.copy();result[mask]=np.round(np.round(np.clip(paint[mask],0,255)*63/255)*255/63).astype(np.uint8)
assert np.array_equal(result[~mask],base[~mask])
mask512=mask.reshape(512,2,512,2).all(axis=(1,3));rough=orm.copy();rough[mask512,1]=204;rough[mask512,2]=0
assert np.array_equal(rough[~mask512],orm[~mask512])
write_png(OUT/'tex_boss_crab_basecolor_v03.png',result);write_png(OUT/'tex_boss_crab_orm_v03.png',rough)
write_png(OUT/'tex_boss_crab_underclaw_mask_v03.png',np.repeat((mask*255).astype(np.uint8)[:,:,None],3,axis=2))
for mat in body.data.materials:
 for node in mat.node_tree.nodes:
  if node.type=='TEX_IMAGE' and node.image:
   path=OUT/('tex_boss_crab_basecolor_v03.png' if node.image.size[0]==1024 else 'tex_boss_crab_orm_v03.png')
   im=bpy.data.images.load(str(path),check_existing=True);im.colorspace_settings.name='sRGB' if im.size[0]==1024 else 'Non-Color';im.pack();node.image=im
actions={a for a in bpy.data.actions if a.name in {'idle','walk','sweep','slam','charge_windup','charge','shard_cast','stunned','roar','down'}}
assert len(actions)==10
for action in actions:action.use_fake_user=True
# The glTF importer creates a hidden Icosphere as a bone display shape.
# It is a Blender helper, not part of the source GLB or the production mesh.
for bone in arm.pose.bones:bone.custom_shape=None
for ob in list(scene.objects):
 if ob.type=='MESH' and ob!=body:bpy.data.objects.remove(ob,do_unlink=True)
bpy.context.preferences.filepaths.file_preview_type='NONE'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mon_boss_crab_work_v03.blend'),check_existing=False,compress=True,copy=True)
stats={'sourceSha256':EXPECTED,'blender':bpy.app.version_string,'mixSRGB':MIX,'selectedFaces':len(selected),'candidatePixels':int(candidate.sum()),'protectedOverlapPixels':int((candidate&protected).sum()),'paintPixels':int(mask.sum()),'ormPixels':int(mask512.sum()),'changedBasePixels':int(np.any(result!=base,axis=2).sum()),'outsideMaskBaseUnchanged':bool(np.array_equal(result[~mask],base[~mask])),'outsideMaskOrmUnchanged':bool(np.array_equal(rough[~mask512],orm[~mask512])),'oldAtlasMaskMeanLuma':float(luma[mask].mean()),'newAtlasMaskMeanLuma':float((result.astype(float)@np.array([.2126,.7152,.0722]))[mask].mean()),'roughness':204/255,'metallicMax':float(rough[mask512,2].max()/255),'master':'mon_boss_crab_work_v03.blend','scope':'UV-owned underside texture changes only; source runtime mesh and animations patched separately byte-for-byte'}
(OUT/'mon_boss_crab_v03.paint.json').write_text(json.dumps(stats,indent=2),encoding='utf-8');assert hashlib.sha256(SOURCE.read_bytes()).hexdigest()==EXPECTED
print('CRAB_V03_PAINT '+json.dumps(stats),flush=True)
