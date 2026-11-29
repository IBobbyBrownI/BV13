"""Pose the studio proof for scroll-driven playback on the storefront."""
import math
import sys
from argparse import ArgumentParser
from pathlib import Path
import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from airpods_look import apply_studio_look

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "airpods-studio"
FRAMES = OUTPUT / "frames"
FRAMES.mkdir(exist_ok=True)
FRAME_COUNT = 60
bpy.ops.wm.open_mainfile(filepath=str(OUTPUT / "airpods-pro-3.blend"))
scene = bpy.context.scene


def pivot(name, position, meshes):
    obj = bpy.data.objects.new(name, None)
    scene.collection.objects.link(obj)
    obj.location = position
    bpy.context.view_layer.update()
    for mesh in meshes:
        transform = mesh.matrix_world.copy()
        mesh.parent = obj
        mesh.matrix_world = transform
    return obj


meshes = [obj for obj in scene.objects if obj.type == "MESH"]
lid_parts = [obj for obj in meshes if obj.matrix_world.translation.y > .01]
bud_parts = [obj for obj in meshes if obj.matrix_world.translation.y < -.01]
# The lid's open rim runs 8.21 mm in depth and 17.61 mm in height.
# Rotate that rim onto the case's horizontal seam and center it in depth.
hinge = Vector((0, .01025, .00064))
lid = pivot("Charging case hinge", hinge, lid_parts)
left = pivot("Left earbud", (-.0142, -.0149, .034), [obj for obj in bud_parts if obj.matrix_world.translation.x < 0])
right = pivot("Right earbud", (.0142, -.0149, .034), [obj for obj in bud_parts if obj.matrix_world.translation.x > 0])
assert len(lid.children) == 5 and len(left.children) == len(right.children) >= 10


def ease(value):
    t = max(0, min(1, value))
    return t * t * (3 - 2 * t)


def pose(t):
    opening = ease((t - .04) / .41)
    display = ease((t - .54) / .46)
    lid.rotation_euler.x = math.radians(115) * (1 - opening)
    lid.location.z = hinge.z - .065 * display
    for bud, delay, direction in ((left, .23, -1), (right, .28, 1)):
        lift = ease((t - delay) / (.74 - delay))
        bud.location = (
            direction * (.012 + .0022 * lift + .006 * display),
            -.0149 + .013 * (1 - lift) - (.005 if direction > 0 else 0) * display,
            .034 - .039 * (1 - lift) + (.012 if direction < 0 else -.003) * display,
        )
        tilt = math.radians(direction * 16 * (1 - lift) - (25 if direction < 0 else 11) * display)
        turn = math.radians((24 if direction < 0 else 29) * display)
        pitch = math.radians((4 if direction < 0 else 0) * display)
        bud.rotation_mode = "QUATERNION"
        bud.rotation_quaternion = (
            Quaternion((0, 1, 0), tilt) @ Quaternion((1, 0, 0), pitch) @ Quaternion((0, 0, 1), turn)
        )
        for mesh in bud.children:
            mesh.hide_render = t < delay
    case.location.z = -.065 * display
    camera = scene.camera
    camera.location = (.085 + .014 * (1 - t) - .055 * display, -.225, .082 - .014 * display)
    camera.data.lens = 73 + 11 * (1 - t) + 20 * display
    target = Vector((0, 0, .004 - .016 * (1 - ease(t)) + .030 * display))
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()


case_parts = [obj for obj in meshes if obj not in lid_parts + bud_parts and obj.name != "Black studio sweep"]
case = pivot("Charging case", (0, 0, 0), case_parts)
bpy.data.objects["Black studio sweep"].hide_render = True
apply_studio_look(scene)
scene.render.film_transparent = True
scene.cycles.samples = 44
scene.cycles.adaptive_threshold = .017
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.color_mode = "RGBA"
parser = ArgumentParser()
parser.add_argument("--preview", action="store_true")
parser.add_argument("--start-frame", type=int, choices=range(FRAME_COUNT), default=0)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
preview = args.preview
if not preview:
    pose(1)
    scene.render.filepath = str(FRAMES / f"frame-{FRAME_COUNT - 1:02}.png")
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / "airpods-motion.blend"))
indices = [0, 27, 43, FRAME_COUNT - 1] if preview else range(args.start_frame, FRAME_COUNT)
for index in indices:
    pose(index / (FRAME_COUNT - 1))
    target = OUTPUT / f"look-{index:02}.png" if preview else FRAMES / f"frame-{index:02}.png"
    scene.render.filepath = str(target)
    bpy.ops.render.render(write_still=True)

