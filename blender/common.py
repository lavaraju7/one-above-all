"""Helpers shared by the model scripts.

Contract with stage.js: a model is about 3 units tall, centred on the origin, faces -Y,
and its animations, played together, open it.
"""
import math
from pathlib import Path

import bpy
from mathutils import Matrix

MODELS = Path(__file__).resolve().parent.parent / "models"
SEGMENTS = 64
OPEN_FRAMES = 36


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, hex_colour, metallic=0.0, roughness=0.5):
    def linear(channel):
        value = int(hex_colour[channel:channel + 2], 16) / 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (linear(0), linear(2), linear(4), 1)
    shader.inputs["Metallic"].default_value = metallic
    shader.inputs["Roughness"].default_value = roughness
    return mat


def lathe(name, profile, mat, parent=None):
    """Spins a list of (radius, height) points around the vertical axis."""
    vertices = [
        (r * math.cos(2 * math.pi * s / SEGMENTS), r * math.sin(2 * math.pi * s / SEGMENTS), z)
        for r, z in profile
        for s in range(SEGMENTS)
    ]
    faces = [
        (
            ring * SEGMENTS + s,
            ring * SEGMENTS + (s + 1) % SEGMENTS,
            (ring + 1) * SEGMENTS + (s + 1) % SEGMENTS,
            (ring + 1) * SEGMENTS + s,
        )
        for ring in range(len(profile) - 1)
        for s in range(SEGMENTS)
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.set_sharp_from_angle(angle=math.radians(40))
    obj = bpy.data.objects.new(name, mesh)
    obj.parent = parent
    bpy.context.collection.objects.link(obj)
    return obj


def animate(obj, start, end, **channels):
    for path, (from_value, to_value) in channels.items():
        for frame, value in ((start, from_value), (end, to_value)):
            setattr(obj, path, value)
            obj.keyframe_insert(path, frame=frame)


def empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    obj.parent = parent
    bpy.context.scene.collection.objects.link(obj)
    return obj


def _finish(obj, name, mat, parent, smooth):
    obj.name = name
    obj.data.materials.append(mat)
    obj.parent = parent
    if smooth:
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
        obj.data.set_sharp_from_angle(angle=math.radians(40))
    return obj


def box(name, size, location, mat, parent=None, bevel=0.06, rotation=(0, 0, 0)):
    """Rounded box. location is relative to the parent."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=location, rotation=rotation)
    obj = bpy.context.object
    obj.data.transform(Matrix.Diagonal((*size, 1)))
    if bevel:
        modifier = obj.modifiers.new("bevel", "BEVEL")
        modifier.width, modifier.segments = bevel, 3
    return _finish(obj, name, mat, parent, smooth=bool(bevel))


def cylinder(name, radius, depth, location, mat, parent=None, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth, location=location, rotation=rotation)
    return _finish(bpy.context.object, name, mat, parent, smooth=True)


def sphere(name, radius, location, mat, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=radius, location=location)
    return _finish(bpy.context.object, name, mat, parent, smooth=True)


def torus(name, major, minor, location, mat, parent=None, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=64,
                                     location=location, rotation=rotation)
    return _finish(bpy.context.object, name, mat, parent, smooth=True)


def export(file_name):
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = 1, OPEN_FRAMES
    scene.frame_set(1)
    MODELS.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(MODELS / file_name), export_format="GLB",
                              export_animation_mode="SCENE", export_apply=True)
