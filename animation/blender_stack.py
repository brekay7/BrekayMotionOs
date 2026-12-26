"""blender -b -t 4 -P animation/blender_stack.py -- 72"""

import sys
from math import pi, sin
from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[1]
folder = root / ".qa/blender"
folder.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = "CYCLES"
s.cycles.samples = 3
s.cycles.max_bounces = 3
s.cycles.use_denoising = False
s.render.resolution_percentage = 100
s.render.resolution_x = s.render.resolution_y = 600
s.render.film_transparent = True
s.render.image_settings.file_format = "PNG"
s.world = bpy.data.worlds.new("Studio")
s.world.color = (0.48, 0.46, 0.57)
s.view_settings.view_transform = "AgX"
s.view_settings.look = "AgX - Medium High Contrast"


def aim(obj):
    obj.rotation_euler = (-obj.location).to_track_quat("-Z", "Y").to_euler()


bpy.ops.object.camera_add(location=(5, -9, 5.5))
s.camera = bpy.context.object
s.camera.data.type = "ORTHO"
s.camera.data.ortho_scale = 6.15
aim(s.camera)
for pos, col, power, size in [
    ((-4, -5, 6), (1, 0.88, 0.7), 670, 4),
    ((3, 3, 4), (0.68, 0.89, 1), 820, 3),
    ((4, -3, 0), (1, 0.59, 0.48), 140, 4),
]:
    bpy.ops.object.light_add(type="AREA", location=pos)
    lamp = bpy.context.object
    lamp.data.energy = power
    lamp.data.size = size
    lamp.data.color = col
    aim(lamp)
tiles = []
for j, c in enumerate(
    [
        (0.10, 0.17, 0.48),
        (0.14, 0.32, 0.78),
        (0.1, 0.58, 0.9),
        (0.17, 0.85, 0.74),
        (0.63, 1, 0.65),
        (1, 0.8, 0.22),
        (1, 0.42, 0.07),
        (0.96, 0.16, 0.09),
        (0.95, 0.15, 0.32),
    ]
):
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, (j - 4) * 0.415))
    o = bpy.context.object
    o.scale = (1.51, 1.51, 0.17)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bevel = o.modifiers.new("Soft edges", "BEVEL")
    bevel.width = 0.135
    bevel.segments = 6
    o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    m = bpy.data.materials.new(str(j))
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*c, 1)
    p.inputs["Metallic"].default_value = 0.18
    p.inputs["Roughness"].default_value = 0.24
    o.data.materials.append(m)
    tiles.append(o)
for frame in range(int(sys.argv[-1])):
    s.render.filepath = str(folder / f"{frame:03}.png")
    if Path(s.render.filepath).exists():
        continue
    t = frame * 2 * pi / 72
    for j, o in enumerate(tiles):
        o.rotation_euler.z = 0.27 * j + t / 4 + 0.36 * sin(t - j * 0.6)
        o.location.z = (j - 4) * (0.415 + 0.028 * sin(t))
    bpy.ops.render.render(write_still=True)
