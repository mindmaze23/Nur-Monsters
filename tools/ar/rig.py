"""Give an AR monster a simple spine rig and six baked moves, so it can act out its monologue.

Run headless with Blender 4.5 (downloaded to ../blender, outside the repo), from the repository root:
  blender -b -P tools/ar/rig.py -- media/ar/NN.glb rigged-NN.glb [previews-dir]
Then compress without simplifying again and put it back in place:
  npx -y @gltf-transform/cli@4 optimize rigged-NN.glb media/ar/NN.glb --compress draco --texture-compress webp --texture-size 1024 --simplify false

What it does:
- Turns the model to face the viewer. Tripo builds every model facing glTF +X (sideways); after this it faces
  glTF +Z, which three.js, MindAR and model-viewer all treat as "towards the viewer".
- Stands it on the origin and adds a rig: root at the base, three spine bones and a head, each at the centre of
  the body's cross-section at its height, so curved bodies get a spine that runs inside them.
- Weights by height with a soft blend around each joint. Unlike automatic weights, this never fails on messy scans.
- Bakes six moves with fixed names that kids/act.js plays: idle, talk, bow, hop, spin, shake.
- Optionally renders three previews (rest, deepest bow, highest hop) to check the rig did not distort the monster.
A model that already has the rig is refused, because a second run would turn it a second time.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

args = sys.argv[sys.argv.index("--") + 1:]
src, out = args[0], args[1]
prev = args[2] if len(args) > 2 else None
name = os.path.splitext(os.path.basename(out))[0]
FPS = 30
JOINTS = [0.0, 0.3, 0.55, 0.75, 1.0]   # heights (share of the total) where the bones meet
BONES = ["spine1", "spine2", "spine3", "head"]
BLEND = 0.08                            # half-width of the soft zone around each joint
YAW = -90                               # degrees about the up axis that turn the face from +X to -Y (glTF +Z)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = FPS
bpy.ops.import_scene.gltf(filepath=src)
if any(o.type == "ARMATURE" for o in bpy.context.scene.objects):
    sys.exit(f"{src} is already rigged; rig the model from before (a second run would turn it again).")

# One mesh with its transforms applied, nothing else in the scene.
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
if len(meshes) > 1:
    bpy.ops.object.join()
obj = bpy.context.view_layer.objects.active
for o in list(bpy.context.scene.objects):
    if o is not obj:
        bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

# Feet at z=0, centred, facing the viewer.
vs = [v.co.copy() for v in obj.data.vertices]
lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
shift = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
turn = Matrix.Rotation(math.radians(YAW), 3, "Z")
for v in obj.data.vertices:
    v.co = turn @ (v.co - shift)
H = hi.z - lo.z
vs = [v.co.copy() for v in obj.data.vertices]


def centre_at(t):
    """Centre of the body's cross-section at height share t."""
    band = [v for v in vs if abs(v.z / H - t) < 0.05] or vs
    return Vector((sum(v.x for v in band) / len(band), sum(v.y for v in band) / len(band), t * H))


# Optional mouth: MOUTH="x,z,w,h" is the centre and size of the painted mouth, as shares of the height, read off a
# front view (feet at 0, the face looking at the camera). It adds two small bones under the head, "jaw" for the lower
# lip and "lip" for the upper one, weighted to the front of the face around the mouth. kids/act.js moves them with the
# loudness of the voice: the jaw drops by its "drop" (stored on the bone, in model units), the lip lifts a third of
# that, and the painted mouth between them stretches open. Bones cost almost nothing in the file, unlike a shape key.
mouth = None
if os.environ.get("MOUTH"):
    mx, mz, mw, mh = (float(v) * H for v in os.environ["MOUTH"].split(","))
    mouth = {"x": mx, "z": mz, "w": mw, "h": mh, "front": centre_at(mz / H).y, "drop": max(0.45 * mh, min(0.035 * H, 1.2 * mh))}   # a tiny mouth opens only a little more than its own height


def mouth_pull(v):
    """How much a vertex follows the jaw or the lip (0..1), and which of the two."""
    if not mouth or v.y > mouth["front"]:
        return 0.0, None
    dx = (v.x - mouth["x"]) / (0.75 * mouth["w"])
    dz = (v.z - mouth["z"]) / (1.8 * mouth["h"] + 0.04 * H)
    f = max(0.0, 1 - dx * dx - dz * dz) ** 2
    return min(f, 0.9), ("jaw" if v.z < mouth["z"] else "lip")


# Armature: root -> spine1 -> spine2 -> spine3 -> head (-> jaw, lip).
arm_data = bpy.data.armatures.new("rig")
arm = bpy.data.objects.new("rig", arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones
root = eb.new("root")
c0 = centre_at(0.02)
root.head, root.tail = Vector((c0.x, c0.y, 0)), Vector((c0.x, c0.y, 0.06 * H))
parent = root
for i, b in enumerate(BONES):
    bone = eb.new(b)
    bone.head = centre_at(JOINTS[i]) if i else Vector((c0.x, c0.y, 0))
    bone.tail = centre_at(JOINTS[i + 1] if i + 1 < len(JOINTS) - 1 else 0.999)
    bone.parent = parent
    bone.use_connect = i > 0
    parent = bone
if mouth:
    for bone_name in ("jaw", "lip"):
        bone = eb.new(bone_name)
        bone.head = Vector((mouth["x"], mouth["front"], mouth["z"]))
        bone.tail = bone.head + Vector((0, 0, 0.05 * H))
        bone.parent = parent
bpy.ops.object.mode_set(mode="OBJECT")
if mouth:
    arm_data.bones["jaw"]["drop"] = mouth["drop"]

for b in BONES + (["jaw", "lip"] if mouth else []):
    obj.vertex_groups.new(name=b)
for v in obj.data.vertices:
    t = v.co.z / H
    ws = []
    for i in range(len(BONES)):
        a = -1e9 if i == 0 else JOINTS[i]
        z = 1e9 if i == len(BONES) - 1 else JOINTS[i + 1]
        ws.append(max(0.0, min(t + BLEND, z) - max(t - BLEND, a)) / (2 * BLEND))
    pull, lip_bone = mouth_pull(v.co)
    s = (sum(ws) or 1) / (1 - pull)
    for i, w in enumerate(ws):
        if w > 0:
            obj.vertex_groups[BONES[i]].add([v.index], w / s, "REPLACE")
    if pull:
        obj.vertex_groups[lip_bone].add([v.index], pull, "REPLACE")
obj.parent = arm
obj.modifiers.new("rig", "ARMATURE").object = arm

# Moves. Bones point up and the face looks down -Y, so turning a bone about its own X tips it forward.
pb = arm.pose.bones
for p in pb:
    p.rotation_mode = "XYZ"
arm.animation_data_create()


def action(act_name, length, keys):
    """keys: {frame: {bone: {"rot": (x, y, z) degrees, "loc": (x, y, z) share of the height, "scl": (x, y, z)}}}"""
    act = bpy.data.actions.new(act_name)
    arm.animation_data.action = act
    for f, bones in sorted(keys.items()):
        for p in pb:
            if p.name in ("jaw", "lip"):
                continue   # the mouth is moved by kids/act.js, with the voice
            k = bones.get(p.name, {})
            p.rotation_euler = [math.radians(a) for a in k.get("rot", (0, 0, 0))]
            p.location = [a * H for a in k.get("loc", (0, 0, 0))]
            p.scale = k.get("scl", (1, 1, 1))
            for prop in ("rotation_euler", "location", "scale"):
                p.keyframe_insert(prop, frame=f)
    act.frame_range = (0, length)
    track = arm.animation_data.nla_tracks.new()
    track.name = act_name
    track.strips.new(act_name, 0, act)
    track.mute = True
    arm.animation_data.action = None


sq = lambda s: (1 / math.sqrt(s), s, 1 / math.sqrt(s))   # squash or stretch along the bone, keeping the volume
action("idle", 60, {
    0: {},
    15: {"spine2": {"rot": (-2, 0, 3), "scl": sq(1.03)}, "head": {"rot": (0, 0, 4)}},
    30: {},
    45: {"spine2": {"rot": (1, 0, -3), "scl": sq(1.03)}, "head": {"rot": (0, 0, -4)}},
    60: {},
})
action("talk", 16, {
    0: {},
    4: {"spine1": {"scl": sq(0.93)}, "head": {"rot": (7, 0, 0)}},
    8: {"spine1": {"scl": sq(1.05)}, "head": {"rot": (-4, 0, 0)}},
    12: {"spine1": {"scl": sq(0.97)}, "head": {"rot": (4, 0, 0)}},
    16: {},
})
deep = {"spine2": {"rot": (22, 0, 0)}, "spine3": {"rot": (25, 0, 0)}, "head": {"rot": (20, 0, 0)}}
action("bow", 48, {0: {}, 16: deep, 30: deep, 48: {}})
action("hop", 24, {
    0: {},
    4: {"spine1": {"scl": sq(0.82)}},
    12: {"root": {"loc": (0, 0.35, 0)}, "spine1": {"scl": sq(1.1)}},
    20: {"spine1": {"scl": sq(0.85)}},
    24: {},
})
action("spin", 36, {0: {}, 18: {"root": {"rot": (0, 180, 0)}}, 36: {"root": {"rot": (0, 360, 0)}}})
action("shake", 24, {
    0: {}, 3: {"root": {"rot": (0, 12, 0)}}, 9: {"root": {"rot": (0, -12, 0)}},
    15: {"root": {"rot": (0, 12, 0)}}, 21: {"root": {"rot": (0, -12, 0)}}, 24: {},
})

bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_animations=True,
                          export_animation_mode="ACTIONS", export_skins=True, export_apply=False,
                          export_extras=True)

if prev:
    os.makedirs(prev, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.93, 0.89, 0.8)
    scene.display.shading.background_type = "WORLD"
    scene.render.resolution_x = scene.render.resolution_y = 360
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 1.7 * H
    cam.location = (-1.3 * H, -3.0 * H, 0.9 * H)   # in front and a little to the side, so a bow shows
    cam.rotation_euler = (Vector((0, 0, 0.55 * H)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    for act_name, frame in (("idle", 0), ("bow", 20), ("hop", 12)):
        arm.animation_data.action = bpy.data.actions[act_name]
        scene.frame_set(frame)
        scene.render.filepath = os.path.join(prev, f"{name}-{act_name}.png")
        bpy.ops.render.render(write_still=True)
    if mouth:
        # Mouth wide open, straight from the front: the bones point up, so their own Y is up.
        arm.animation_data.action = None
        for p in pb:   # back to the rest pose: the hop preview left the monster in the air
            p.location, p.rotation_euler, p.scale = (0, 0, 0), (0, 0, 0), (1, 1, 1)
        cam.location = (0, -3.0 * H, mouth["z"])
        cam.rotation_euler = (math.radians(90), 0, 0)
        cam.data.ortho_scale = 0.6 * H
        for state, k in (("shut", 0), ("open", 1)):
            arm.pose.bones["jaw"].location = (0, -mouth["drop"] * k, 0)
            arm.pose.bones["lip"].location = (0, mouth["drop"] / 3 * k, 0)
            bpy.context.view_layer.update()
            scene.render.filepath = os.path.join(prev, f"{name}-mouth-{state}.png")
            bpy.ops.render.render(write_still=True)
print("RIGGED", name, "height", round(H, 3), "vertices", len(obj.data.vertices))
