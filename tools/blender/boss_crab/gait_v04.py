"""Local headless authoring. Pass --inbox DIR; never touches the live Blender."""
import bpy, math, json, sys, pathlib, ast, time, hashlib
from mathutils import Vector, Quaternion, Matrix
args=sys.argv[sys.argv.index('--')+1:]
OUT=pathlib.Path(args[args.index('--inbox')+1]).resolve()
started=time.monotonic()
bpy.ops.wm.open_mainfile(filepath=str(OUT/'mon_boss_crab_work_v03.blend'),load_ui=False)
scene=bpy.context.scene
arm=next(o for o in scene.objects if o.type=='ARMATURE')
body=next(o for o in scene.objects if o.type=='MESH')
rest={b.name:(b.head_local.copy(),b.tail_local.copy(),b.parent.name if b.parent else None) for b in arm.data.bones}
print('RIG',arm.matrix_world,'REST',[(n,tuple(rest[n][0]),tuple(rest[n][1])) for n in ('body','leg_fl_lower','leg_fl_foot')],flush=True)
rest_q={n:arm.data.bones[n].matrix_local.to_quaternion() for n in rest}
# Reuse the production solver verbatim without executing the production builder.
tree=ast.parse(pathlib.Path(__file__).with_name('build_crab.py').read_text(encoding='utf-8'))
for item in tree.body:
 if isinstance(item,ast.FunctionDef) and item.name in ('delta','move','leg_pose'):
  exec(compile(ast.Module(body=[item],type_ignores=[]),'<production IK>','exec'))
scene.render.fps=30;scene.render.fps_base=1
def export(name):
 arm.animation_data.action=None
 for pb in arm.pose.bones:pb.matrix_basis.identity()
 bpy.ops.object.select_all(action='DESELECT')
 for o in scene.objects:
  if o.type in ('ARMATURE','MESH'):o.select_set(True)
 bpy.context.view_layer.objects.active=arm
 bpy.ops.export_scene.gltf(filepath=str(OUT/name),export_format='GLB',use_selection=True,export_yup=True,
  export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,
  export_force_sampling=True,export_frame_step=1,export_anim_slide_to_zero=True,
  export_def_bones=False,export_skins=True,export_materials='NONE',export_extras=False,
  export_morph=False,export_leaf_bone=False,export_lights=False,export_cameras=False)
export('mon_boss_crab_v04.baseline.glb')
lands={'fl':0,'br':3,'fr':12,'bl':15}
stride={'fl':.110,'br':.100,'fr':.121,'bl':.105}
lift={'fl':.100,'br':.090,'fr':.110,'bl':.095}
for name,ticks in [('walk',24),('idle',48)]:
 old=bpy.data.actions.get(name)
 if old:bpy.data.actions.remove(old)
 action=bpy.data.actions.new(name);action.use_fake_user=True;arm.animation_data.action=action
 for k in range(ticks+1):
  scene.frame_set(k)
  for pb in arm.pose.bones:
   pb.rotation_mode='QUATERNION';pb.rotation_quaternion=(1,0,0,0);pb.location=(0,0,0);pb.scale=(1,1,1)
  ph=2*math.pi*k/ticks
  if name=='walk':
   air={label:math.sin(math.pi*((k-land)%24-16)/8) if (k-land)%24>16 else 0 for label,land in lands.items()}
   dips=sum(math.exp(-(((k-land-1+12)%24-12)/1.3)**2) for land in lands.values())
   move('body',(0,0,-.008-.006*dips))
   delta('body',ry=.7*(air['fl']+air['bl']-air['fr']-air['br']),rx=.5*(air['fl']+air['fr']-air['bl']-air['br']))
  else:
   move('body',(.008*math.sin(ph),0,-.012+.005*math.sin(2*ph)));delta('body',ry=.5*math.sin(ph))
  for side,sign in [('l',1),('r',-1)]:
   counter=3*math.sin(2*math.pi*(k-1.5)/24+(0 if side=='l' else math.pi)) if name=='walk' else math.sin(ph)*1.2
   delta('arm_'+side,rx=-12+counter,rz=3*sign)
   delta('claw_'+side,rx=-8-counter*.25)
   delta('pincer_'+side,rz=sign*.8*math.sin(ph*2+sign*.4))
  for label,land in lands.items():
   target=rest['leg_'+label+'_lower'][1].copy()
   if name=='walk':
    t=(k-land)%24;s=stride[label]
    if t<=16:target.y+=-s+2*s*t/16
    else:
     u=(t-16)/8;target.y+=s-2*s*(u*u*(3-2*u));target.z+=lift[label]*math.sin(math.pi*u)**2
    target.z+=.008
   leg_pose('leg_'+label,target)
  for pb in arm.pose.bones:
   pb.keyframe_insert(data_path='location',frame=k,group=pb.name)
   pb.keyframe_insert(data_path='rotation_quaternion',frame=k,group=pb.name)
 for layer in action.layers:
  for strip in layer.strips:
   for bag in strip.channelbags:
    for fc in bag.fcurves:
     for point in fc.keyframe_points:point.interpolation='LINEAR'
 arm.animation_data.action=None
 print('AUTHORED',name,ticks,flush=True)
for pb in arm.pose.bones:pb.matrix_basis.identity()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'mon_boss_crab_work_v04.blend'),compress=True)
export('mon_boss_crab_v04.animation.glb')
record={'blender':bpy.app.version_string,'seconds':time.monotonic()-started,'landingTicks':lands,'liftOffTicks':{k:(v-8)%24 for k,v in lands.items()},'swingTicks':8,'weightsChangedVertices':0}
(OUT/'mon_boss_crab_v04.authoring.json').write_text(json.dumps(record,indent=2))
print('AUTHORING DONE',round(record['seconds'],2),flush=True)
