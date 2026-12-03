"""Small Workbench review strips from delivered v03/v04 GLBs."""
import bpy,sys,pathlib,math,time,struct,zlib
import numpy as np
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:];out=pathlib.Path(args[args.index('--inbox')+1]).resolve();dest=out/'qa_boss_crab_gait_v04';dest.mkdir(exist_ok=True)
started=time.monotonic()
def png(file,a):
 h,w,_=a.shape
 def chunk(t,d):return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
 file.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(b'\0'+r.tobytes() for r in a),6))+chunk(b'IEND',b''))
W,H=240,200
def row(version,name,ticks,angle):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(out/('mon_boss_crab_'+version+'.glb')))
 scene=bpy.context.scene;arm=next(o for o in scene.objects if o.type=='ARMATURE')
 arm.animation_data.action=next(a for a in bpy.data.actions if a.name==name)
 if arm.animation_data.nla_tracks:
  for tr in arm.animation_data.nla_tracks:tr.mute=True
 scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=W;scene.render.resolution_y=H;scene.render.resolution_percentage=100
 scene.world=bpy.data.worlds.new('ReviewWorld');scene.world.color=(.045,.055,.07)
 scene.display.shading.light='STUDIO';scene.display.shading.color_type='TEXTURE';scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=True;scene.display.shading.background_type='WORLD'
 bpy.ops.object.camera_add(location=(5,-.2,2.1) if angle=='side' else (4,-5,3.2));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,1.2))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=4.25;scene.camera=cam
 cells=[]
 for tick in ticks:
  scene.frame_set(tick);scene.render.filepath=str(dest/'frame.png');bpy.ops.render.render(write_still=True)
  im=bpy.data.images.load(str(dest/'frame.png'),check_existing=False);im.colorspace_settings.name='Non-Color';data=np.empty(W*H*4,np.float32);im.pixels.foreach_get(data);cells.append(np.clip(np.round(data.reshape(H,W,4)[::-1,:,:3]*255),0,255).astype(np.uint8));bpy.data.images.remove(im)
 return np.concatenate(cells,axis=1)
for angle,file in [('side','strip_walk.png'),('quarter','strip_walk_3q.png')]:
 png(dest/file,np.concatenate([row(v,'walk',range(0,24,3),angle) for v in ('v03','v04')],axis=0))
png(dest/'strip_idle.png',np.concatenate([row(v,'idle',[0,12,24,36],'quarter') for v in ('v03','v04')],axis=0))
elapsed=time.monotonic()-started;(dest/'README.txt').write_text('Top row v03; bottom row v04. Walk ticks 0,3,6,9,12,15,18,21 left to right. Idle 0,12,24,36. Local Workbench, delivered GLBs; no game/mobile QA. Render seconds '+str(elapsed))
print('RENDER SECONDS',elapsed,flush=True)
