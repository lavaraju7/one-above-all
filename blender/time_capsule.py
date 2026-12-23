"""Builds models/time-capsule.glb. Run: blender --background --python blender/time_capsule.py

Contract with viewer.js: the file's animations, played together, open the model.
"""
import math
from pathlib import Path

import bpy

OUTPUT = Path(__file__).resolve().parent.parent / "models" / "time-capsule.glb"
RADIUS = 0.8
HALF_BODY = 0.7  # length of the straight part of each half
SEGMENTS = 64
OPEN_FRAMES = 36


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


def half_shell(direction):
    """Profile of one capsule half, from the pole to the seam. direction: 1 top, -1 bottom."""
    steps = 16
    dome = [
        (RADIUS * math.sin(a), direction * (HALF_BODY + RADIUS * math.cos(a)))
        for a in (math.pi / 2 * i / steps for i in range(steps + 1))
    ]
    profile = dome + [(RADIUS, 0.0), (RADIUS - 0.08, 0.0), (RADIUS - 0.08, direction * HALF_BODY)]
    # Ascending height keeps face normals pointing outwards.
    return profile if direction < 0 else profile[::-1]


def band(name, height, thickness, mat, parent=None):
    outer = RADIUS + 0.025
    low, high = height - thickness / 2, height + thickness / 2
    return lathe(name, [(RADIUS, low), (outer, low), (outer, high), (RADIUS, high)], mat, parent)


def animate(obj, start, end, **channels):
    for path, (from_value, to_value) in channels.items():
        for frame, value in ((start, from_value), (end, to_value)):
            setattr(obj, path, value)
            obj.keyframe_insert(path, frame=frame)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    silver = material("silver", "c9ced6", metallic=0.9, roughness=0.28)
    dark = material("dark", "23252b", metallic=0.6, roughness=0.45)
    bands = [material(f"band-{c}", c, roughness=0.35) for c in ("fccb06", "0a4da2", "c8102e", "3b215d")]
    leather = material("leather", "a3121c", roughness=0.4)
    thread = material("thread", "f2ead8", roughness=0.7)

    lathe("body", half_shell(-1), silver)
    for index, mat in enumerate(bands):
        band(f"stripe-{index}", -0.17 - index * 0.16, 0.16, mat)
    band("seam-bottom", -0.04, 0.08, dark)

    lid = bpy.data.objects.new("lid", None)
    scene.collection.objects.link(lid)
    lathe("lid-shell", half_shell(1), silver, lid)
    band("seam-top", 0.04, 0.08, dark, lid)
    band("lid-ring", HALF_BODY, 0.1, dark, lid)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.42)
    ball = bpy.context.object
    ball.name = "ball"
    ball.data.materials.append(leather)
    bpy.ops.object.shade_smooth()
    for offset in (-0.035, 0.035):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.012, location=(0, offset, 0),
                                         rotation=(math.pi / 2, 0, 0))
        seam = bpy.context.object
        seam.data.materials.append(thread)
        seam.parent = ball

    animate(lid, 1, OPEN_FRAMES,
            location=((0, 0, 0), (0, 0.25, 1.15)),
            rotation_euler=((0, 0, 0), (math.radians(-28), 0, 0)))
    animate(ball, 6, OPEN_FRAMES,
            location=((0, 0, -0.2), (0, 0, 0.45)),
            rotation_euler=((0, 0, 0), (math.radians(35), math.radians(25), math.radians(200))))

    scene.frame_start, scene.frame_end = 1, OPEN_FRAMES
    scene.frame_set(1)
    OUTPUT.parent.mkdir(exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format="GLB", export_animation_mode="SCENE")


build()
