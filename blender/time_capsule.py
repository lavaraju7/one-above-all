"""Builds models/time-capsule.glb. Run: blender --background --python blender/time_capsule.py"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from common import OPEN_FRAMES, animate, empty, export, lathe, material, reset  # noqa: E402

RADIUS = 0.8
HALF_BODY = 0.7  # length of the straight part of each half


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


def build():
    reset()

    silver = material("silver", "c9ced6", metallic=0.9, roughness=0.28)
    dark = material("dark", "23252b", metallic=0.6, roughness=0.45)
    bands = [material(f"band-{c}", c, roughness=0.35) for c in ("fccb06", "0a4da2", "c8102e", "3b215d")]
    leather = material("leather", "a3121c", roughness=0.4)
    thread = material("thread", "f2ead8", roughness=0.7)

    lathe("body", half_shell(-1), silver)
    for index, mat in enumerate(bands):
        band(f"stripe-{index}", -0.17 - index * 0.16, 0.16, mat)
    band("seam-bottom", -0.04, 0.08, dark)

    lid = empty("lid")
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

    export("time-capsule.glb")


build()
