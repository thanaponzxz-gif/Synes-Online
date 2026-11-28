"""Fixed v02/v03 Blender comparison, whole-crab difference mask + painted UV mask.

Whole-crab mask and weighted mean match Team B's arithmetic (sum RGB difference
from no-crab frame >24); the lighting/renderer are Blender, not the game's.
"""
import bpy,math,json,hashlib,struct,zlib
import numpy as np
from pathlib import Path
from mathutils import Vector
OUT=Path(__file__).resolve().parents[3]/'assets'/'_inbox';DIR=OUT/'qa_boss_crab_texture_v03';DIR.mkdir(exist_ok=True)
SHOTS=[('idle',0),('slam',17),('sweep',17),('roar',15)]
def pixels(file):
 im=bpy.data.images.load(str(file),check_existing=False);im.colorspace_settings.name='Non-Color';w,h=im.size[:];a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);a=np.clip(np.round(a.reshape(h,w,4)[::-1,:,:3]*255),0,255).astype(np.uint8);bpy.data.images.remove(im);return a
def png(file,a):
 h,w,_=a.shape
 def c(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 file.write_bytes(b'\x89PNG\r\n\x1a\n'+c(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+c(b'IDAT',zlib.compress(b''.join(b'\0'+r.tobytes()for r in a),9))+c(b'IEND',b''))
report={'scope':'Blender CPU renders at game-like camera; not in-game, GPU or mobile QA','viewport':[844,390],'verticalFovDeg':48,'pitchDeg':22.5,'sha256':{},'rows':[],'formula':'whole crab pixels: sum(abs(without-with)) RGB >24, meanY=.2126meanR+.7152meanG+.0722meanB; underside uses common visible UV paint mask >245'}
camera=Vector(json.loads((OUT/'qa_boss_crab_pose_v02'/'comparison.json').read_text())['cameraBlenderM'])
all_masks={};beauties={}
for version in ['v02','v03']:
 bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.render.fps=30;scene.render.fps_base=1
 file=OUT/('mon_boss_crab_'+version+'.glb');bpy.ops.import_scene.gltf(filepath=str(file));report['sha256'][version]=hashlib.sha256(file.read_bytes()).hexdigest()
 arm=next(o for o in scene.objects if o.type=='ARMATURE');body=next(o for o in scene.objects if o.type=='MESH');actions={a.name:a for a in bpy.data.actions}
 for tr in arm.animation_data.nla_tracks:tr.mute=True
 scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=16;scene.cycles.use_denoising=True;scene.cycles.use_adaptive_sampling=False;scene.cycles.seed=11;scene.cycles.diffuse_bounces=1;scene.cycles.glossy_bounces=1
 scene.render.resolution_x=844;scene.render.resolution_y=390;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.image_settings.color_mode='RGB'
 scene.view_settings.view_transform='Standard';scene.view_settings.look='None'
 world=bpy.data.worlds.new('fixed_review_world');world.use_nodes=True;scene.world=world;bg=next(n for n in world.node_tree.nodes if n.type=='BACKGROUND');bg.inputs['Color'].default_value=(.12,.14,.17,1);bg.inputs['Strength'].default_value=.75
 sun=bpy.data.lights.new('fixed_review_sun','SUN');sun.energy=1.6;o=bpy.data.objects.new('fixed_review_sun',sun);scene.collection.objects.link(o);o.rotation_euler=(math.radians(25),math.radians(-20),math.radians(-25))
 data=bpy.data.cameras.new('fixed_game_angle');cam=bpy.data.objects.new('fixed_game_angle',data);scene.collection.objects.link(cam);scene.camera=cam;data.type='PERSP';data.sensor_fit='VERTICAL';data.sensor_height=32;data.lens=32/(2*math.tan(math.radians(24)));cam.location=camera;cam.rotation_euler=(Vector((0,-1,.15))-cam.location).to_track_quat('-Z','Y').to_euler()
 original=body.data.materials[0]
 maskmat=bpy.data.materials.new('private_uv_mask');maskmat.use_nodes=True;nodes=maskmat.node_tree.nodes;nodes.clear();output=nodes.new('ShaderNodeOutputMaterial');em=nodes.new('ShaderNodeEmission');texture=nodes.new('ShaderNodeTexImage');texture.image=bpy.data.images.load(str(OUT/'tex_boss_crab_underclaw_mask_v03.png'),check_existing=False);texture.image.colorspace_settings.name='Non-Color';maskmat.node_tree.links.new(texture.outputs['Color'],em.inputs['Color']);maskmat.node_tree.links.new(em.outputs[0],output.inputs['Surface'])
 def render(path):scene.render.filepath=str(path);bpy.ops.render.render(write_still=True);return pixels(path)
 body.hide_render=True;background=render(DIR/(version+'_no_crab.png'));body.hide_render=False
 for name,k in SHOTS:
  arm.animation_data.action=actions[name];arm.animation_data.action_slot=actions[name].slots[0];scene.frame_set(k);bpy.context.view_layer.update();label=name+'_'+str(k)
  a=render(DIR/(version+'_'+label+'.png'));on=np.abs(a.astype(int)-background.astype(int)).sum(axis=2)>24
  rgb=a[on].mean(axis=0);wholeY=float(rgb@np.array([.2126,.7152,.0722]))
  body.data.materials[0]=maskmat;oldcolor=bg.inputs['Color'].default_value[:];bg.inputs['Color'].default_value=(0,0,0,1);mask=render(DIR/(version+'_'+label+'_paintmask.png'))[:,:,0]>245;bg.inputs['Color'].default_value=oldcolor;body.data.materials[0]=original
  all_masks[(version,label)]=mask;beauties[(version,label)]=a
  report['rows'].append({'version':version,'clip':name,'tick':k,'crabPixels':int(on.sum()),'rgb':[float(v)for v in rgb],'wholeCrabLuma':wholeY,'visiblePaintPixels':int(mask.sum()),'paintLuma':float((a[mask]@np.array([.2126,.7152,.0722])).mean())if mask.any()else None})
  print('CRAB_V03_MEASURE '+json.dumps(report['rows'][-1]),flush=True)
report['comparisons']=[]
for name,k in SHOTS:
 label=name+'_'+str(k);a=beauties[('v02',label)];b=beauties[('v03',label)];ma=all_masks[('v02',label)];mb=all_masks[('v03',label)];common=ma&mb
 old=float((a[common]@np.array([.2126,.7152,.0722])).mean())if common.any()else None;new=float((b[common]@np.array([.2126,.7152,.0722])).mean())if common.any()else None
 row={'clip':name,'tick':k,'commonPaintPixels':int(common.sum()),'maskDisagreementPixels':int(np.count_nonzero(ma!=mb)),'beforePaintLuma':old,'afterPaintLuma':new,'paintDelta':new-old if new is not None else None,'targetPass':bool(new is not None and new>=70 and new-old>=15)if name in ('slam','roar')else None}
 report['comparisons'].append(row);png(DIR/('compare_'+label+'.png'),np.concatenate([a,b],axis=1));png(DIR/('compare_'+label+'_zoom.png'),np.concatenate([np.repeat(np.repeat(a[20:260,302:542],3,0),3,1),np.repeat(np.repeat(b[20:260,302:542],3,0),3,1)],axis=1))
report['targetAccepted']=all(r['targetPass']for r in report['comparisons']if r['targetPass'] is not None)
(DIR/'comparison.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print('CRAB_V03_COMPARISON '+json.dumps(report['comparisons']),flush=True)
