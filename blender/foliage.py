"""Renders the pictures that trees and grass are made of into .assets/made/.
Run: blender --background --python blender/foliage.py
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import MADE, at, cycles, furnish, reset, surface  # noqa: E402

BLADES = 14000
TILE = 1.6


def camera(location, target, size, width, height, file_name, see_through):
    scene = cycles(48)
    scene.cycles.use_denoising = True
    eye = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    bpy.context.collection.objects.link(eye)
    eye.data.type, eye.data.ortho_scale = "ORTHO", size
    eye.location = location
    eye.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = eye
    scene.render.resolution_x, scene.render.resolution_y = width, height
    scene.render.film_transparent = see_through
    scene.render.image_settings.color_mode = "RGBA" if see_through else "RGB"
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = str(MADE / file_name)
    bpy.ops.render.render(write_still=True)


def even_light(strength=1.0):
    world = bpy.data.worlds.new("even")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (1, 1, 1, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = strength
    bpy.context.scene.world = world


def leaf_card():
    """A dense clump of the scanned plant's leaves, seen from the side."""
    reset()
    parts = furnish("potted_plant_01", 0, 0, 0)
    leaves = next(obj for obj in parts if "leaves" in obj.name)
    for obj in parts:
        if obj is not leaves:
            bpy.data.objects.remove(obj)
    corners = [leaves.matrix_world @ Vector(c) for c in leaves.bound_box]
    middle = sum(corners, Vector()) / 8
    base = Matrix.Translation(-middle) @ leaves.matrix_world
    random.seed(3)
    for index in range(7):
        copy = leaves if index == 0 else bpy.data.objects.new(f"clump{index}", leaves.data)
        if index:
            bpy.context.collection.objects.link(copy)
        spin = Euler((random.uniform(-0.7, 0.7), random.uniform(-0.7, 0.7), random.uniform(0, 6.3))).to_matrix().to_4x4()
        shift = Matrix.Translation([random.uniform(-0.17, 0.17) for _ in range(3)])
        copy.matrix_world = shift @ spin @ base
    even_light(1.1)
    camera((0, -4, 0), (0, 0, 0), 1.15, 512, 512, "leaf-card.png", True)


def blades(count, spread_x, spread_y, height, seed, wrap):
    """One mesh of bent blades of grass, in a few greens."""
    random.seed(seed)
    greens = [surface(f"grass{i}", colour=c, roughness=0.8) for i, c in enumerate(
        ((0.07, 0.15, 0.025), (0.11, 0.2, 0.035), (0.16, 0.23, 0.05), (0.24, 0.23, 0.09)))]
    vertices, faces, kinds = [], [], []
    for _ in range(count):
        x, y = random.uniform(-spread_x, spread_x), random.uniform(-spread_y, spread_y)
        tall = height * random.uniform(0.5, 1.1)
        turn, bend, wide = random.uniform(0, 6.3), random.uniform(0.2, 0.9) * tall, random.uniform(0.003, 0.006)
        kind = random.choices(range(4), (4, 5, 3, 1))[0]
        shifts = [(0, 0)]
        if wrap:
            shifts = [(i * 2 * spread_x, j * 2 * spread_y) for i in (-1, 0, 1) for j in (-1, 0, 1)
                      if abs(x + i * 2 * spread_x) < spread_x + 0.12 and abs(y + j * 2 * spread_y) < spread_y + 0.12]
        for dx, dy in shifts:
            start = len(vertices)
            for part, thin in ((0, 1), (0.5, 0.8), (1, 0.05)):
                cx = x + dx + math.cos(turn) * bend * part * part
                cy = y + dy + math.sin(turn) * bend * part * part
                for side in (-1, 1):
                    vertices.append((cx - math.sin(turn) * wide * thin * side, cy + math.cos(turn) * wide * thin * side,
                                     tall * part))
            faces += [(start, start + 1, start + 3, start + 2), (start + 2, start + 3, start + 5, start + 4)]
            kinds += [kind, kind]
    mesh = bpy.data.meshes.new("grass")
    mesh.from_pydata(vertices, [], faces)
    for green in greens:
        mesh.materials.append(green)
    mesh.polygons.foreach_set("material_index", kinds)
    bpy.context.collection.objects.link(bpy.data.objects.new("grass", mesh))


def grass_tile():
    """Lawn from straight above. Blades that cross an edge come back on the other side, so it repeats."""
    reset()
    half = TILE / 2
    blades(BLADES, half, half, 0.07, 5, wrap=True)
    bpy.ops.mesh.primitive_plane_add(size=TILE * 2)
    bpy.context.object.data.materials.append(surface("soil", colour=(0.05, 0.05, 0.02), roughness=1))
    even_light(1.4)
    camera((0, 0, 3), (0, 0.00001, 0), TILE, 1024, 1024, "grass-tile.png", False)


def grass_card():
    reset()
    blades(420, 0.3, 0.05, 0.24, 8, wrap=False)
    even_light(1.4)
    camera((0, -3, 0.14), (0, 0, 0.14), 0.7, 512, 256, "grass-card.png", True)


leaf_card()
grass_tile()
grass_card()
