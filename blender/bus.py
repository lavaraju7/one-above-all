"""Builds the bus he takes: an open-windowed country bus facing +x, with its baked light.

Run: blender --background --python blender/bus.py [-- preview]
Its origin is on the road under its middle. The door and seat he uses match BUS in stage.js.
"""
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import at, block, finish, ghost, reset, rod, surface, words  # noqa: E402

TAIL, NOSE = -4.0, 4.0
SIDE = 1.15
SKIRT, FLOOR, SILL, HEAD, ROOF = 0.42, 0.85, 1.6, 2.5, 2.85
# Wide enough for him with a suitcase at his side.
DOOR = (2.7, 3.6)
AXLES = (-2.4, 1.75)
WHEEL = 0.47
PILLARS = (-3.94, -2.95, -1.95, -0.95, 0.05, 1.05, 2.05, 2.64)


def paint(name, colour, roughness=0.32, metallic=0.0):
    mat = surface(name, colour=colour, roughness=roughness)
    mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = metallic
    return mat


def cut(obj, x, y, radius):
    """A round wheel arch through a side panel."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=radius, depth=6, location=at(x, y, 0), rotation=(math.radians(90), 0, 0))
    cutter = bpy.context.object
    cutter.data.materials.append(obj.data.materials[0])
    bpy.context.view_layer.objects.active = obj
    modifier = obj.modifiers.new("arch", "BOOLEAN")
    modifier.object, modifier.operation = cutter, "DIFFERENCE"
    bpy.ops.object.modifier_apply(modifier="arch")
    bpy.data.objects.remove(cutter)


def body(red, cream, dark, steel):
    for z in (-1, 1):
        a, b = sorted((z * SIDE, z * (SIDE - 0.05)))
        doorway = z > 0
        lengths = [(TAIL, DOOR[0]), (DOOR[1], NOSE - 0.04)] if doorway else [(TAIL, NOSE - 0.04)]
        for index, (x0, x1) in enumerate(lengths):
            lower = block(f"lower{z}{index}", (x0, SKIRT, a), (x1, SILL - 0.34, b), red)
            for axle in AXLES:
                if x0 < axle < x1:
                    cut(lower, axle, WHEEL, 0.6)
            block(f"upper{z}{index}", (x0, SILL - 0.34, a), (x1, SILL, b), cream)
            o = z * (SIDE + 0.008)
            for height in (SILL - 0.36, SILL - 0.02, SKIRT + 0.05):
                p, q = sorted((o, z * (SIDE - 0.01)))
                block(f"strip{z}{index}{height}", (x0, height, p), (x1, height + 0.035, q), steel, bevel=0.004)
        block(f"cant{z}", (TAIL, HEAD, a), (NOSE - 0.12, HEAD + 0.2, b), red)
        for x in PILLARS + (() if doorway else (3.3,)):
            block(f"pillar{z}{x}", (x - 0.035, SILL, a), (x + 0.035, HEAD, b), cream)
        for bar in (0.24, 0.42):
            rod(f"bar{z}{bar}", (TAIL + 0.05, SILL + bar, z * (SIDE - 0.02)), (DOOR[0] - 0.05, SILL + bar, z * (SIDE - 0.02)), 0.009,
                steel, sides=8)
        for axle in AXLES:
            block(f"well{z}{axle}", (axle - 0.6, WHEEL, z * 0.72 - 0.02), (axle + 0.6, FLOOR + 0.2, z * 0.72 + 0.02), dark)
    # The doorway: posts, a step and a grab rail.
    for x in DOOR:
        block(f"door-post{x}", (x - 0.03, SKIRT, SIDE - 0.06), (x + 0.03, HEAD, SIDE + 0.004), cream, bevel=0.006)
    block("door-step", (DOOR[0], 0.4, SIDE - 0.47), (DOOR[1], 0.46, SIDE), dark)
    rod("grab", (DOOR[0] - 0.07, 1.0, SIDE + 0.03), (DOOR[0] - 0.07, 2.0, SIDE + 0.03), 0.014, steel, sides=12)

    block("floor", (TAIL + 0.05, FLOOR - 0.06, -SIDE + 0.05), (NOSE - 0.1, FLOOR, SIDE - 0.47), dark)
    block("floor-side", (TAIL + 0.05, FLOOR - 0.06, SIDE - 0.47), (DOOR[0], FLOOR, SIDE - 0.05), dark)
    block("underside", (TAIL + 0.3, 0.38, -0.7), (NOSE - 0.4, 0.6, 0.7), dark)
    block("roof", (TAIL - 0.02, HEAD + 0.17, -SIDE - 0.02), (NOSE - 0.08, ROOF, SIDE + 0.02), cream, bevel=0.09)
    for side in (-0.75, 0.75):
        rod(f"rack{side}", (TAIL + 0.4, ROOF + 0.13, side), (1.6, ROOF + 0.13, side), 0.014, steel, sides=8)
        for x in (-3.4, -2.2, -1.0, 0.2, 1.4):
            rod(f"rack-leg{side}{x}", (x, ROOF - 0.02, side), (x, ROOF + 0.13, side), 0.011, steel, sides=8)
    for x in (-3.4, -2.2, -1.0, 0.2, 1.4):
        rod(f"rack-bar{x}", (x, ROOF + 0.13, -0.75), (x, ROOF + 0.13, 0.75), 0.011, steel, sides=8)


def ends(red, cream, dark, steel, glass):
    block("front", (NOSE - 0.1, SKIRT, -SIDE), (NOSE + 0.02, SILL - 0.1, SIDE), red, bevel=0.03)
    block("front-band", (NOSE - 0.09, SILL - 0.12, -SIDE), (NOSE + 0.025, SILL + 0.02, SIDE), cream, bevel=0.015)
    block("windscreen-glass", (NOSE - 0.06, SILL, -SIDE + 0.06), (NOSE - 0.045, HEAD - 0.02, SIDE - 0.06), glass)
    for z in (-SIDE + 0.04, 0, SIDE - 0.04):
        block(f"screen-post{z}", (NOSE - 0.09, SILL, z - 0.03), (NOSE - 0.01, HEAD, z + 0.03), cream, bevel=0.008)
    block("brow", (NOSE - 0.12, HEAD - 0.02, -SIDE), (NOSE + 0.03, HEAD + 0.28, SIDE), red, bevel=0.03)
    block("bumper", (NOSE, 0.36, -SIDE + 0.02), (NOSE + 0.12, 0.56, SIDE - 0.02), steel, bevel=0.03)
    block("grille", (NOSE + 0.015, 0.72, -0.5), (NOSE + 0.03, 1.1, 0.5), dark)
    for level in range(5):
        block(f"slat{level}", (NOSE + 0.02, 0.76 + level * 0.075, -0.48), (NOSE + 0.045, 0.785 + level * 0.075, 0.48), steel)
    lens = paint("lens", (0.85, 0.85, 0.8), roughness=0.12)
    amber = paint("amber", (0.8, 0.25, 0.02), roughness=0.2)
    for z in (-0.82, 0.82):
        rod(f"lamp-rim{z}", (NOSE, 0.86, z), (NOSE + 0.045, 0.86, z), 0.14, steel, sides=32)
        rod(f"lamp{z}", (NOSE, 0.86, z), (NOSE + 0.052, 0.86, z), 0.115, lens, sides=32)
        rod(f"signal{z}", (NOSE, 1.15, z), (NOSE + 0.04, 1.15, z), 0.05, amber, sides=20)
    block("back", (TAIL - 0.04, SKIRT, -SIDE), (TAIL + 0.05, SILL, SIDE), red, bevel=0.03)
    block("back-top", (TAIL - 0.04, HEAD - 0.05, -SIDE), (TAIL + 0.05, HEAD + 0.24, SIDE), red, bevel=0.03)
    for z in (-SIDE + 0.12, SIDE - 0.12):
        block(f"back-post{z}", (TAIL - 0.03, SILL, z - 0.12), (TAIL + 0.04, HEAD, z + 0.12), red)
    block("back-glass", (TAIL, SILL, -SIDE + 0.2), (TAIL + 0.012, HEAD, SIDE - 0.2), glass)


def seats(steel):
    vinyl = paint("vinyl", (0.03, 0.07, 0.13), roughness=0.5)
    # He sits by the near window, on the front seat, whose cushion is centred at x = 1.5.
    for x in (-3.35, -2.35, -1.35, -0.4, 0.55, 1.5):
        for z in (-0.66, 0.66):
            block(f"cushion{x}{z}", (x - 0.24, FLOOR + 0.36, z - 0.42), (x + 0.22, FLOOR + 0.48, z + 0.42), vinyl, bevel=0.035)
            block(f"rest{x}{z}", (x - 0.34, FLOOR + 0.4, z - 0.42), (x - 0.24, FLOOR + 1.0, z + 0.42), vinyl, bevel=0.035)
            rod(f"handle{x}{z}", (x - 0.29, FLOOR + 1.04, z - 0.36), (x - 0.29, FLOOR + 1.04, z + 0.36), 0.013, steel, sides=8)
            for dz in (-0.34, 0.34):
                rod(f"seat-leg{x}{z}{dz}", (x, FLOOR, z + dz), (x, FLOOR + 0.38, z + dz), 0.014, steel, sides=8)
    block("driver-seat", (2.55, FLOOR + 0.36, -0.9), (3.0, FLOOR + 0.48, -0.4), vinyl, bevel=0.035)
    block("driver-rest", (2.47, FLOOR + 0.4, -0.9), (2.56, FLOOR + 1.15, -0.4), vinyl, bevel=0.035)


def wheels(dark):
    """Kept as separate objects with their centres as origins, so the page can roll them."""
    rubber = paint("rubber", (0.018, 0.018, 0.02), roughness=0.85)
    rim = paint("rim", (0.42, 0.42, 0.43), roughness=0.45)
    for axle in AXLES:
        for z in (-1, 1):
            centre = at(axle, WHEEL, z * (SIDE - 0.17))
            bpy.ops.mesh.primitive_torus_add(major_radius=WHEEL - 0.12, minor_radius=0.12, major_segments=40, minor_segments=14,
                                             location=centre, rotation=(math.radians(90), 0, 0))
            tyre = bpy.context.object
            tyre.data.materials.append(rubber)
            parts = [tyre]
            for radius, depth, mat in ((0.3, 0.17, rim), (0.2, 0.2, rim), (0.08, 0.26, dark)):
                bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=radius, depth=depth, location=centre, rotation=(math.radians(90), 0, 0))
                bpy.context.object.data.materials.append(mat)
                parts.append(bpy.context.object)
            for bolt in range(8):
                angle = bolt * math.pi / 4
                spot = centre + at(math.cos(angle) * 0.145, math.sin(angle) * 0.145, 0)
                bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.018, depth=0.23, location=spot, rotation=(math.radians(90), 0, 0))
                bpy.context.object.data.materials.append(dark)
                parts.append(bpy.context.object)
            bpy.ops.object.select_all(action="DESELECT")
            for part in parts:
                part.select_set(True)
            bpy.context.view_layer.objects.active = tyre
            bpy.ops.object.join()
            tyre.name = f"wheel{axle}{z}"
            bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))


def main():
    reset()
    red, cream = paint("red", (0.36, 0.025, 0.02)), paint("cream", (0.68, 0.6, 0.42))
    dark = paint("dark", (0.03, 0.03, 0.033), roughness=0.7)
    steel = paint("steel", (0.55, 0.55, 0.56), roughness=0.3, metallic=0.9)
    glass = paint("glass", (0.02, 0.03, 0.035), roughness=0.05)
    body(red, cream, dark, steel)
    ends(red, cream, dark, steel, glass)
    seats(steel)
    wheels(dark)
    words("route", "CITY EXPRESS", -0.9, HEAD + 0.1, SIDE + 0.006, 0.17, cream)
    ghost([block("road", (-12, -0.1, -8), (12, 0, 8), surface("road", colour=(0.12, 0.12, 0.12), roughness=0.9))])
    finish("bus", eye=(2.5, 2.2, 13), target=(0.1, 1.45, 0), angle=40, samples=32)


main()
