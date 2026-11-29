"""Render the AirPods Pro 3 studio proof using the original Apple AR asset."""
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data" / "airpods-studio"
OUTPUT.mkdir(parents=True, exist_ok=True)


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def panel(name, position, target, power, color, width, height):
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.color = color
    light.shape = "RECTANGLE"
    light.size = width
    light.size_y = height
    obj = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = position
    aim(obj, target)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.usd_import(filepath=str(ROOT / "data" / "airpods-pro-3.usdz"))
scene = bpy.context.scene
scene.world = bpy.data.worlds.new("Low studio ambient")
scene.world.use_nodes = True
ambient = scene.world.node_tree.nodes.get("Background")
ambient.inputs["Color"].default_value = (0.32, 0.37, 0.48, 1)
ambient.inputs["Strength"].default_value = 0.10

bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, -0.038))
ground = bpy.context.object
ground.name = "Black studio sweep"
material = bpy.data.materials.new("Satin black")
material.use_nodes = True
surface = material.node_tree.nodes.get("Principled BSDF")
surface.inputs["Base Color"].default_value = (0.004, 0.0035, 0.003, 1)
surface.inputs["Roughness"].default_value = 0.37
ground.data.materials.append(material)

panel("Neutral overhead softbox", (-0.064, -0.073, 0.105), (0, 0, 0.006), 1.25, (1, 0.96, 0.9), 0.105, 0.064)
panel("Cool vertical fill", (0.076, -0.047, 0.040), (0, 0, 0.005), 0.45, (0.81, 0.88, 1), 0.037, 0.1)
panel("Warm rear rim", (0.036, 0.073, 0.073), (0, 0, 0.006), 1.05, (1, 0.86, 0.67), 0.078, 0.028)

camera = bpy.data.objects.new("Product camera", bpy.data.cameras.new("Product camera"))
scene.collection.objects.link(camera)
camera.location = (0.085, -0.225, 0.082)
camera.data.lens = 73
camera.data.clip_start = 0.005
scene.camera = camera
aim(camera, (0, 0, 0.004))

scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 48
scene.cycles.use_denoising = True
scene.render.resolution_x = 1200
scene.render.resolution_y = 1000
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
scene.view_settings.exposure = -0.2
scene.render.filepath = str(OUTPUT / "airpods-pro-3.png")

bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT / "airpods-pro-3.blend"))
bpy.ops.render.render(write_still=True)
