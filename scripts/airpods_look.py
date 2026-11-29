"""Studio materials and lighting for the AirPods USD asset."""
import bpy
from mathutils import Vector


def material_shader(name):
    return next(node for node in bpy.data.materials[name].node_tree.nodes
                if node.type == "BSDF_PRINCIPLED")


def place_panel(name, location, target, power, color, width, height):
    panel = bpy.data.objects.get(name)
    if panel is None:
        light = bpy.data.lights.new(name, "AREA")
        panel = bpy.data.objects.new(name, light)
        bpy.context.scene.collection.objects.link(panel)
    panel.location = location
    panel.rotation_euler = (Vector(target) - panel.location).to_track_quat("-Z", "Y").to_euler()
    light = panel.data
    light.shape = "RECTANGLE"
    light.energy = power
    light.color = color
    light.size = width
    light.size_y = height


def apply_studio_look(scene):
    # The official USD uses these opaque IDs for the molded outer shell and silicone.
    for name in ("WwrjthXqFCMqrXz", "WwrjthXqFCMqrXz.001"):
        shell = material_shader(name)
        shell.inputs["Roughness"].default_value = .24
        shell.inputs["Coat Weight"].default_value = .60
        shell.inputs["Coat Roughness"].default_value = .14
    silicone = material_shader("HsvhXbFCGvnKLqR")
    silicone.inputs["Roughness"].default_value = .69
    silicone.inputs["Coat Weight"].default_value = .16
    silicone.inputs["Coat Roughness"].default_value = .42
    silicone.inputs["Subsurface Weight"].default_value = .08
    silicone.inputs["Subsurface Radius"].default_value = (.0014,.001,.0007)

    grille = bpy.data.materials["vdKonUzpqPTDVLw"].node_tree
    for node in grille.nodes:
        if node.type == "NORMAL_MAP":
            node.inputs["Strength"].default_value = 1.28

    scene.world.node_tree.nodes.get("Background").inputs["Strength"].default_value = .07
    scene.view_settings.exposure = -.5
    place_panel("Neutral overhead softbox", (-.079,-.067,.11), (0,0,.02), 1.08, (1,.97,.93), .068,.048)
    place_panel("Cool vertical fill", (.084,-.041,.049), (0,0,.015), .30, (.84,.91,1), .018,.091)
    place_panel("Warm rear rim", (.038,.064,.071), (0,0,.02), .75, (1,.91,.79), .069,.020)
    place_panel("Left strip reflection", (-.078,.001,.022), (-.012,0,.02), .23, (.92,.96,1), .013,.075)
