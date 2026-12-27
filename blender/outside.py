"""Builds the road out of town and the city street. Both use the page's own x and z, so stage.js places them at 0.

Run: blender --background --python blender/outside.py -- <country | city> [preview | surroundings]
Run foliage.py first: it draws the leaves and grass.

Across the picture, from the viewer: the verge or pavement he walks on, the road (its middle at ROAD_Z), and the far side.
"""
import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import MADE, at, block, finish, furnish, picture_material, reset, rod, surface, tint, words  # noqa: E402

HOME_END = 24.0
CITY_START = 62.0
WORLD_END = 118.0
# Matches ROAD_Z in stage.js.
ROAD_Z = -5.2
ROAD_NEAR, ROAD_FAR = -3.4, -7.0
FACADE = -9.6
HOUSE_X = 90.0
# Where his room stands, open to the street like his old home: x from and to, and how far back. Matches new_room() in
# blender/home.py and its place in stage.js.
NEW_ROOM = (93.7, 101.7, 5.0)


def paint(name, colour, roughness=0.6, metallic=0.0):
    known = bpy.data.materials.get(name)
    if known:
        return known
    mat = surface(name, colour=colour, roughness=roughness)
    mat.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = metallic
    return mat


def steel():
    return paint("steel", (0.45, 0.45, 0.46), roughness=0.4, metallic=0.8)


def grass_material(name, tile):
    mat, _ = picture_material(name, MADE / "grass-tile.png", roughness=0.95)
    mat["tile"] = tile
    return mat


def patchy(point):
    """Lawns are never one green: some patches are dry, some dark."""
    broad = noise.noise(point * 0.22) * 0.5 + noise.noise(point * 0.9) * 0.25
    dry = max(0.0, min(1.0, 0.5 + broad))
    return (0.72 + 0.28 * dry, 0.78 + 0.1 * dry, 0.62 - 0.05 * dry)


def ground(name, low, high, mat, step=0.8, height=None):
    """A sheet of land from (x, z) to (x, z), split finely enough to be tinted and to roll."""
    (x0, z0), (x1, z1) = low, high
    across, deep = max(1, round((x1 - x0) / step)), max(1, round((z1 - z0) / step))
    vertices, faces = [], []
    for j in range(deep + 1):
        for i in range(across + 1):
            x, z = x0 + (x1 - x0) * i / across, z0 + (z1 - z0) * j / deep
            vertices.append(at(x, height(x, z) if height else 0, z))
    for j in range(deep):
        for i in range(across):
            a = j * (across + 1) + i
            faces.append((a, a + across + 1, a + across + 2, a + 1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    layer = mesh.uv_layers.new(name="surface")
    for loop, item in zip(mesh.loops, layer.data):
        point = vertices[loop.vertex_index]
        item.uv = (point.x / mat["tile"], point.y / mat["tile"])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    tint(obj, patchy)
    return obj


class Cards:
    """Pictures of leaves or grass standing in the scene, gathered into one mesh."""

    def __init__(self, name, picture):
        self.name, self.picture = name, picture
        self.vertices, self.faces, self.normals, self.tints = [], [], [], []

    def add(self, corners, normals, tints):
        start = len(self.vertices)
        self.vertices += corners
        self.normals += normals
        self.tints += tints
        self.faces.append(tuple(range(start, start + 4)))

    def build(self):
        mat, _ = picture_material(self.name, MADE / self.picture, roughness=0.9, see_through=True)
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices, [], self.faces)
        layer = mesh.uv_layers.new(name="surface")
        for index, item in enumerate(layer.data):
            item.uv = ((0, 0), (1, 0), (1, 1), (0, 1))[index % 4]
        mesh.materials.append(mat)
        colours = mesh.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
        for item, colour in zip(colours.data, self.tints):
            item.color = (*colour, 1)
        for polygon in mesh.polygons:
            polygon.use_smooth = True
        mesh.normals_split_custom_set_from_vertices(self.normals)
        bpy.context.collection.objects.link(bpy.data.objects.new(self.name, mesh))


def tree(name, x, z, height, leaves, seed, cards=70, base=0.0, spread=0.3, leaf=(0.13, 0.2)):
    """A trunk that forks into boughs, under a crown of leaf pictures shaded as one rounded mass."""
    random.seed(seed)
    bark = paint("bark", (0.13, 0.095, 0.065), roughness=0.95)
    fork = base + height * 0.42
    lean = random.uniform(-0.25, 0.25)
    points = [(x, base - 0.05, z), (x + lean * 0.4, (base + fork) / 2, z), (x + lean, fork, z)]
    girth = height * 0.026
    for index in range(2):
        rod(f"{name}-trunk{index}", points[index], points[index + 1], girth * (1 - index * 0.2), bark, sides=12,
            end_radius=girth * (0.8 - index * 0.2))
    radius = height * spread
    middle = Vector((x + lean, base + height - radius * 0.95, z))
    for bough in range(6):
        angle = bough * math.pi / 3 + random.uniform(-0.3, 0.3)
        reach = radius * random.uniform(0.45, 0.8)
        rod(f"{name}-bough{bough}", points[2],
            (x + lean + math.cos(angle) * reach, middle.y + random.uniform(-0.25, 0.4) * radius, z + math.sin(angle) * reach),
            girth * 0.45, bark, sides=7, end_radius=girth * 0.12)
    lumps = [Vector((random.uniform(-0.5, 0.5), random.uniform(-0.35, 0.45), random.uniform(-0.5, 0.5))) * radius for _ in range(6)]
    for _ in range(cards):
        direction = Vector([random.gauss(0, 1) for _ in range(3)]).normalized()
        spot = middle + random.choice(lumps) + Vector((direction.x, direction.y * 0.8, direction.z)) * radius * random.uniform(0.35, 0.68)
        size = height * random.uniform(*leaf)
        spin = Euler((random.uniform(-0.6, 0.6), random.uniform(0, 6.3), random.uniform(0, 6.3))).to_matrix()
        # Its front faces out of the crown, so light falls on it the way the crown is lit.
        if (spin @ Vector((0, 0, 1))).dot(spot - middle) < 0:
            spin = spin @ Euler((0, math.pi, 0)).to_matrix()
        corners = [spot + spin @ Vector((a * size, b * size, 0)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        depth = max(0.0, min(1.0, 0.5 + (spot.y - middle.y) / (radius * 2.4)))
        shade = (0.5 + 0.5 * depth) * random.uniform(0.85, 1.0)
        warm = random.uniform(0.86, 1.0)
        leaves.add([at(*c) for c in corners], [at(*(c - middle)).normalized() for c in corners], [(shade, shade * warm, shade * 0.8)] * 4)


def grass_along(tufts, x0, x1, z0, z1, count, seed, size=(0.22, 0.4)):
    random.seed(seed)
    for _ in range(count):
        x, z, wide = random.uniform(x0, x1), random.uniform(z0, z1), random.uniform(*size)
        turn = random.uniform(-0.9, 0.9)
        dx, dz = math.cos(turn) * wide, math.sin(turn) * wide
        corners = [(x - dx, -wide * 0.52, z - dz), (x + dx, -wide * 0.52, z + dz), (x + dx, wide * 0.48, z + dz), (x - dx, wide * 0.48, z - dz)]
        shade = random.uniform(0.75, 1.0)
        tufts.add([at(*c) for c in corners], [at(0, 1, 0.2).normalized()] * 4, [(shade, shade * 0.96, shade * 0.75)] * 4)


def asphalt(x0, x1):
    block("road", (x0, -0.3, ROAD_FAR), (x1, 0, ROAD_NEAR), surface("road", "asphalt_02", tile=3.0))
    white = paint("road-paint", (0.62, 0.6, 0.54), roughness=0.8)
    for index in range(int((x1 - x0) // 3.2)):
        x = x0 + 0.8 + index * 3.2
        block(f"dash{index}", (x, -0.01, ROAD_Z - 0.055), (x + 1.4, 0.006, ROAD_Z + 0.055), white)


def pole_line(xs, z):
    """Wooden power poles with sagging wires."""
    wood, black = paint("pole", (0.17, 0.13, 0.1), roughness=0.95), paint("wire", (0.02, 0.02, 0.02))
    for x in xs:
        rod(f"pole{x}", (x, -0.1, z), (x, 6.4, z), 0.085, wood, sides=12)
        block(f"arm{x}", (x - 0.05, 5.9, z - 0.8), (x + 0.05, 6.0, z + 0.8), wood)
    for start, end in zip(xs, xs[1:]):
        for dz in (-0.7, 0, 0.7):
            spots = [(start + (end - start) * i / 6, 6.03 - 0.45 * 4 * (i / 6) * (1 - i / 6), z + dz) for i in range(7)]
            for index in range(6):
                rod(f"wire{start}{dz}{index}", spots[index], spots[index + 1], 0.009, black, sides=5)


def hills(x, z):
    away = max(0.0, min(1.0, (-z - 26) / 45))
    roll = noise.noise(Vector((x * 0.035, z * 0.045, 4.0))) * 0.5 + 0.5 + noise.noise(Vector((x * 0.1, z * 0.1, 9.0))) * 0.12
    return away * away * (3 - 2 * away) * (3.0 + 13.0 * roll)


def countryside():
    near, tended = grass_material("meadow", 1.9), grass_material("far-meadow", 3.0)
    ground("verge", (HOME_END, ROAD_NEAR), (CITY_START, 7), near)
    ground("field", (-6, -20), (CITY_START + 6, ROAD_FAR), near)
    ground("far-hills", (-50, -80), (150, -20), tended, step=2.5, height=hills)
    asphalt(-6, CITY_START)
    gravel = paint("gravel", (0.24, 0.2, 0.15), roughness=1)
    for name, z in (("shoulder-near", ROAD_NEAR), ("shoulder-far", ROAD_FAR - 0.35)):
        block(name, (-6, -0.2, z), (CITY_START, 0.008, z + 0.35), gravel)
    slabs = surface("path", "concrete_pavement", tile=1.6)
    block("path", (HOME_END, -0.1, 0.45), (28.6, 0.015, 1.6), slabs)
    block("path-to-road", (27.4, -0.1, -3.1), (28.6, 0.014, 0.45), slabs)
    block("stop-floor", (28.6, -0.1, -3.1), (34.4, 0.03, -1.3), slabs)

    # The bus stop: a tin roof on posts, a bench and a sign.
    blue, wood = paint("stop-blue", (0.03, 0.12, 0.25), roughness=0.45), paint("bench-wood", (0.3, 0.17, 0.08), roughness=0.7)
    for x in (29.1, 31.3):
        for z in (-1.45, -2.7):
            rod(f"stop-post{x}{z}", (x, 0, z), (x, 2.45, z), 0.035, blue)
    block("stop-roof", (28.8, 2.42, -2.95), (31.6, 2.48, -1.2), steel())
    for ridge in range(19):
        rod(f"ridge{ridge}", (28.85 + ridge * 0.15, 2.49, -2.95), (28.85 + ridge * 0.15, 2.49, -1.2), 0.022, steel(), sides=8)
    for slat in range(4):
        block(f"seat{slat}", (29.4, 0.44, -1.95 + slat * 0.11), (31.0, 0.47, -1.86 + slat * 0.11), wood, bevel=0.006)
    for x in (29.6, 30.8):
        block(f"seat-leg{x}", (x - 0.03, 0, -1.93), (x + 0.03, 0.44, -1.55), blue)
    white = paint("sign-white", (0.8, 0.8, 0.76), roughness=0.5)
    rod("stop-pole", (33.9, 0, -2.6), (33.9, 2.5, -2.6), 0.03, steel())
    block("stop-board", (33.45, 1.95, -2.59), (34.35, 2.55, -2.56), blue, bevel=0.01)
    words("stop-words", "BUS\nSTOP", 33.9, 2.25, -2.545, 0.23, white)

    # His garden wall.
    brick = surface("brick", "brick_wall_006", tile=1.8)
    block("garden-wall", (HOME_END + 0.08, 0, -2.75), (27.2, 0.85, -2.55), brick)
    block("garden-cap", (HOME_END + 0.08, 0.85, -2.79), (27.2, 0.91, -2.51), slabs)

    green = paint("sign-green", (0.02, 0.16, 0.07), roughness=0.45)
    for x in (55.3, 57.5):
        rod(f"city-post{x}", (x, 0, -8.2), (x, 3.3, -8.2), 0.05, steel())
    block("city-board", (54.9, 2.1, -8.15), (57.9, 3.4, -8.1), green, bevel=0.01)
    words("city-words", "CITY  1 km", 56.4, 2.75, -8.09, 0.46, white)

    # A farmhouse out in the fields.
    lime = paint("lime", (0.6, 0.55, 0.45), roughness=0.95)
    roof = surface("roof", "clay_roof_tiles", tile=2.0)
    for x, z in ((43.5, -17.0), (17.0, -18.0)):
        block(f"farm{x}", (x - 2.6, 0, z - 1.8), (x + 2.6, 2.5, z + 1.8), lime)
        for side in (-1, 1):
            slope = block(f"farm-roof{x}{side}", (-2.9, -0.05, -1.25), (2.9, 0.05, 1.25), roof)
            slope.rotation_euler = (side * 0.52, 0, 0)
            slope.location = at(x, 3.05, z + side * 1.05)
        block(f"farm-door{x}", (x - 0.45, 0, z + 1.8), (x + 0.45, 2.0, z + 1.84), wood)
        for dx in (-1.5, 1.5):
            block(f"farm-window{x}{dx}", (x + dx - 0.4, 1.0, z + 1.8), (x + dx + 0.4, 1.8, z + 1.83), paint("dark", (0.03, 0.03, 0.035)))
    pole_line((-4, 9, 22, 35, 48, 61), -8.6)

    leaves, tufts = Cards("leaves-trees", "leaf-card.png"), Cards("leaves-grass", "grass-card.png")
    random.seed(21)
    for index in range(15):
        x = 1 + index * 4.4 + random.uniform(-1.3, 1.3)
        tree(f"tree{index}", x, -10.5 - (index * 7 % 5) * 1.5, random.uniform(4.6, 6.8), leaves, seed=100 + index)
    for index in range(46):
        x, z = random.uniform(-25, 110), random.uniform(-48, -22)
        tree(f"distant{index}", x, z, random.uniform(5.5, 8), leaves, seed=300 + index, cards=26, base=hills(x, z))
    tree("shade-tree", 36.3, -1.4, 5.6, leaves, seed=77, cards=95)
    grass_along(tufts, -6, CITY_START, ROAD_FAR - 1.5, ROAD_FAR - 0.3, 420, seed=5)
    grass_along(tufts, 34.6, CITY_START, ROAD_NEAR + 0.35, ROAD_NEAR + 0.7, 230, seed=6, size=(0.12, 0.22))
    grass_along(tufts, HOME_END + 0.2, 27.2, -2.45, -2.2, 26, seed=8)
    leaves.build()
    tufts.build()


WALLS = {
    "ochre": (0.52, 0.31, 0.11), "rose": (0.5, 0.25, 0.2), "lime": (0.62, 0.57, 0.46), "sky": (0.25, 0.36, 0.42),
    "sage": (0.33, 0.38, 0.27), "stone": (0.42, 0.38, 0.33),
}


def window(name, x, y, z, width, height, has_grille):
    frame, glass = paint("window-frame", (0.5, 0.48, 0.44), roughness=0.5), paint("pane", (0.025, 0.035, 0.045), roughness=0.08)
    block(f"{name}-pane", (x - width / 2, y, z), (x + width / 2, y + height, z + 0.015), glass)
    for low, high in (((x - width / 2 - 0.07, y - 0.07), (x - width / 2, y + height + 0.07)),
                      ((x + width / 2, y - 0.07), (x + width / 2 + 0.07, y + height + 0.07)),
                      ((x - width / 2, y + height), (x + width / 2, y + height + 0.07)),
                      ((x - 0.02, y), (x + 0.02, y + height))):
        block(f"{name}-rim{low}", (*low, z), (*high, z + 0.07), frame)
    block(f"{name}-sill", (x - width / 2 - 0.12, y - 0.09, z), (x + width / 2 + 0.12, y, z + 0.16), frame)
    # A slab that keeps the rain and sun off, as on most houses here.
    block(f"{name}-shade", (x - width / 2 - 0.2, y + height + 0.16, z), (x + width / 2 + 0.2, y + height + 0.23, z + 0.42), frame)
    if has_grille:
        for bar in range(1, 6):
            by = y + height * bar / 6
            rod(f"{name}-bar{bar}", (x - width / 2, by, z + 0.05), (x + width / 2, by, z + 0.05), 0.009, steel(), sides=6)


def balcony(name, x, y, z, width):
    slab, rail = paint("window-frame", (0.5, 0.48, 0.44)), paint("rail", (0.05, 0.05, 0.055), roughness=0.5)
    block(f"{name}-slab", (x - width / 2, y - 0.13, z), (x + width / 2, y, z + 0.95), slab)
    for height in (0.12, 0.95):
        rod(f"{name}-rail{height}", (x - width / 2 + 0.04, y + height, z + 0.9), (x + width / 2 - 0.04, y + height, z + 0.9), 0.018, rail, sides=8)
    for index in range(int(width / 0.16)):
        bx = x - width / 2 + 0.06 + index * 0.16
        rod(f"{name}-post{index}", (bx, y, z + 0.9), (bx, y + 0.95, z + 0.9), 0.009, rail, sides=6)


def board(name, text, x, y, z, width, height, back, ink, size):
    block(name, (x - width / 2, y - height / 2, z), (x + width / 2, y + height / 2, z + 0.07), back, bevel=0.012)
    words(f"{name}-words", text, x, y, z + 0.08, size, ink)


def cooler(name, x, y, z):
    shell, dark = paint("ac", (0.6, 0.6, 0.57), roughness=0.5), paint("dark", (0.03, 0.03, 0.035))
    block(name, (x - 0.42, y, z + 0.05), (x + 0.42, y + 0.58, z + 0.36), shell, bevel=0.02)
    rod(f"{name}-fan", (x - 0.1, y + 0.29, z + 0.35), (x - 0.1, y + 0.29, z + 0.365), 0.23, dark, sides=28)


def tank(name, x, y, z):
    black = paint("tank", (0.02, 0.02, 0.022), roughness=0.5)
    for index, (radius, low, high) in enumerate(((0.55, 0.3, 1.35), (0.42, 1.35, 1.5), (0.2, 1.5, 1.6))):
        rod(f"{name}{index}", (x, y + low, z), (x, y + high, z), radius, black, sides=28)
    block(f"{name}-stand", (x - 0.6, y, z - 0.6), (x + 0.6, y + 0.3, z + 0.6), paint("window-frame", (0.5, 0.48, 0.44)))


def shutter(name, x, z, width, colour):
    mat = paint(f"shutter-{name}", colour, roughness=0.5, metallic=0.3)
    for index in range(20):
        block(f"{name}-slat{index}", (x - width / 2, 0.15 + index * 0.115, z), (x + width / 2, 0.235 + index * 0.115, z + 0.035), mat, bevel=0.008)
    block(f"{name}-back", (x - width / 2, 0.1, z), (x + width / 2, 2.46, z + 0.012), mat)


def door(name, x, z, colour):
    wood, frame = paint(f"door-{name}", colour, roughness=0.45), paint("window-frame", (0.5, 0.48, 0.44))
    block(f"{name}-frame", (x - 0.62, 0.15, z), (x + 0.62, 2.45, z + 0.06), frame)
    block(f"{name}-leaf", (x - 0.52, 0.15, z + 0.04), (x + 0.52, 2.33, z + 0.075), wood)
    for low, high in ((0.35, 1.05), (1.2, 2.15)):
        for side in (-1, 1):
            a, b = sorted((x + side * 0.07, x + side * 0.43))
            block(f"{name}-panel{low}{side}", (a, low, z + 0.07), (b, high, z + 0.09), wood, bevel=0.012)
    block(f"{name}-step", (x - 0.8, 0, z), (x + 0.8, 0.15, z + 0.5), frame, bevel=0.01)


def building(name, x, width, floors, wall, bays, balcony_on=(), brick=False, storey=3.0):
    """A block of flats with its front at FACADE. The ground floor is dressed separately."""
    mat = surface(f"brick-{name}", "brick_wall_006", tile=2.2) if brick else paint(f"wall-{wall}", WALLS[wall], roughness=0.95)
    trim = paint("window-frame", (0.5, 0.48, 0.44))
    top = floors * storey
    left, right = x - width / 2, x + width / 2
    block(name, (left, 0, FACADE - 6), (right, top, FACADE), mat)
    for level in range(1, floors + 1):
        block(f"{name}-band{level}", (left - 0.02, level * storey - 0.14, FACADE), (right + 0.02, level * storey, FACADE + 0.09), trim)
    block(f"{name}-parapet", (left, top, FACADE - 0.15), (right, top + 0.85, FACADE), mat)
    block(f"{name}-coping", (left - 0.03, top + 0.85, FACADE - 0.2), (right + 0.03, top + 0.92, FACADE + 0.05), trim)
    block(f"{name}-plinth", (left - 0.01, 0, FACADE), (right + 0.01, 0.35, FACADE + 0.05), paint("plinth", (0.16, 0.14, 0.13), roughness=0.95))
    for level in range(1, floors):
        for bay in range(bays):
            bx = left + width * (bay + 0.5) / bays
            wide = min(1.35, width / bays * 0.55)
            window(f"{name}-w{level}{bay}", bx, level * storey + 0.85, FACADE, wide, 1.3, has_grille=(level + bay) % 2 == 0)
            if (level * 3 + bay) % 4 == 1 and level not in balcony_on:
                cooler(f"{name}-ac{level}{bay}", bx, level * storey + 0.1, FACADE)
        if level in balcony_on:
            balcony(f"{name}-balcony{level}", x, level * storey, FACADE, width * 0.62)
    pipe = left + 0.16
    rod(f"{name}-pipe", (pipe, 0, FACADE + 0.1), (pipe, top, FACADE + 0.1), 0.045, trim, sides=10)
    tank(f"{name}-tank", x + width * 0.2, top, FACADE - 2.5)


def skyline():
    """Taller blocks behind the street. Only their fronts and a grid of windows are ever seen."""
    random.seed(12)
    pane = paint("far-pane", (0.06, 0.075, 0.09), roughness=0.2)
    x = 63.0  # Any nearer to home and the blocks would show behind the fields.
    index = 0
    while x < 142:
        width, floors, z = random.uniform(6, 10), random.randint(5, 9), random.uniform(-34, -21)
        colour = random.choice(list(WALLS.values()))
        mat = paint(f"far-wall{index}", tuple(c * 0.85 for c in colour), roughness=0.95)
        block(f"far-block{index}", (x, 0, z - 5), (x + width, floors * 3, z), mat)
        for level in range(1, floors):
            for bay in range(int(width // 1.7)):
                wx = x + 0.55 + bay * 1.7
                block(f"far-w{index}{level}{bay}", (wx, level * 3 + 0.9, z), (wx + 0.95, level * 3 + 2.2, z + 0.03), pane)
        x += width + random.uniform(0.3, 2.5)
        index += 1


def nestspace():
    """The house with a free room: brick below, a lit open door, a sign over it."""
    brick = surface("house-brick", "brick_wall_006", tile=2.0)
    cream, trim = paint("house-cream", (0.7, 0.64, 0.52), roughness=0.9), paint("house-trim", (0.75, 0.72, 0.65), roughness=0.5)
    wood = paint("house-door", (0.2, 0.075, 0.035), roughness=0.4)
    left, right, front = HOUSE_X - 3.6, HOUSE_X + 3.6, FACADE
    hall = (HOUSE_X - 0.6, HOUSE_X + 0.6)
    block("house-left", (left, 0, front - 0.3), (hall[0], 3.1, front), brick)
    block("house-right", (hall[1], 0, front - 0.3), (right, 3.1, front), brick)
    block("house-over", (hall[0], 2.35, front - 0.3), (hall[1], 3.1, front), brick)
    block("house-upper", (left, 3.1, front - 6), (right, 6.2, front), cream)
    block("house-band", (left - 0.04, 3.0, front), (right + 0.04, 3.16, front + 0.1), trim)
    # The hall behind the open door, with a lamp on.
    warm = paint("hall", (0.72, 0.55, 0.36), roughness=0.9)
    # It turns right, to the doorway of his room in the side of the house.
    side = NEW_ROOM[0] - 0.07
    block("hall-back", (hall[0] - 0.6, 0, front - 2.6), (side, 3.1, front - 2.5), warm)
    block("hall-l", (hall[0] - 0.6, 0, front - 2.5), (hall[0] - 0.5, 3.1, front - 0.3), warm)
    block("hall-floor", (hall[0] - 0.6, 0, front - 2.5), (side, 0.15, front), surface("hall-oak", "laminate_floor_02", tile=2.0))
    room_door = (front - NEW_ROOM[2] / 2 + 0.55, front - NEW_ROOM[2] / 2 + 1.55)
    block("house-side-near", (right - 0.15, 0, room_door[1]), (side, 3.1, front - 0.3), cream)
    block("house-side-far", (right - 0.15, 0, front - 6), (side, 3.1, room_door[0]), cream)
    block("house-side-over", (right - 0.15, 2.2, room_door[0]), (side, 3.1, room_door[1]), cream)
    # What his room stands on.
    block("room-base", (NEW_ROOM[0] - 0.07, 0, front - NEW_ROOM[2]), (NEW_ROOM[1] + 0.07, 0.03, front), trim)
    lamp = bpy.data.objects.new("hall-lamp", bpy.data.lights.new("hall-lamp", "POINT"))
    lamp.data.energy, lamp.data.color, lamp.data.shadow_soft_size = 70, (1, 0.72, 0.42), 0.15
    lamp.location = at(HOUSE_X, 2.5, front - 1.3)
    bpy.context.collection.objects.link(lamp)
    leaf = block("house-door-leaf", (0, 0.17, -0.03), (1.05, 2.33, 0.03), wood, bevel=0.008)
    leaf.rotation_euler = (0, 0, math.radians(82))
    leaf.location += at(hall[0] + 0.06, 0, front - 0.18)
    for x in hall:
        block(f"door-post{x}", (x - 0.07, 0.15, front - 0.1), (x + 0.07, 2.42, front + 0.06), trim, bevel=0.008)
    block("door-head", (hall[0] - 0.07, 2.35, front - 0.1), (hall[1] + 0.07, 2.49, front + 0.06), trim, bevel=0.008)
    for index in range(2):
        block(f"house-step{index}", (HOUSE_X - 1.1, 0, front), (HOUSE_X + 1.1, 0.15 - index * 0.075, front + 0.35 + index * 0.3), trim, bevel=0.008)
    for index, dx in enumerate((-2.2, 2.2)):
        window(f"house-low{index}", HOUSE_X + dx, 0.95, front, 1.3, 1.35, has_grille=False)
        window(f"house-high{index}", HOUSE_X + dx, 4.0, front, 1.3, 1.35, has_grille=False)
    balcony("house-balcony", HOUSE_X, 3.16, front, 2.6)
    window("house-balcony-door", HOUSE_X, 3.3, front, 1.1, 2.1, has_grille=False)
    roof = surface("roof", "clay_roof_tiles", tile=2.0)
    slope = block("house-roof", (-3.7, -0.06, -2.2), (3.7, 0.06, 2.2), roof)
    slope.rotation_euler = (math.radians(27), 0, 0)
    slope.location = at(HOUSE_X, 7.0, front - 1.45)
    board("nest-sign", "NestSpace", HOUSE_X, 2.76, front + 0.02, 2.5, 0.46, wood, paint("sign-white", (0.8, 0.8, 0.76)), 0.36)
    for side in (-1, 1):
        furnish("potted_plant_01", HOUSE_X + side * 1.5, 0, front + 0.45, scale=0.85, detail=0.2)


def city():
    paving = surface("paving", "concrete_pavement", tile=2.2)
    kerb = paint("kerb", (0.38, 0.37, 0.35), roughness=0.9)
    # The road is level with the country one; the pavements stand a step above it, sunk so he can walk on at height 0.
    block("near-pavement", (CITY_START, -0.12, ROAD_NEAR + 0.16), (WORLD_END, 0, 7), paving)
    block("far-pavement", (CITY_START, -0.12, FACADE), (WORLD_END, 0, ROAD_FAR - 0.16), paving)
    asphalt(CITY_START, WORLD_END)
    for name, z in (("kerb-near", ROAD_NEAR), ("kerb-far", ROAD_FAR - 0.16)):
        for index in range(int((WORLD_END - CITY_START) / 1.0)):
            x = CITY_START + index
            block(f"{name}{index}", (x + 0.01, -0.12, z), (x + 0.99, 0.045, z + 0.16), kerb, bevel=0.012)
    white = paint("road-paint", (0.62, 0.6, 0.54), roughness=0.8)
    for stripe in range(6):
        block(f"zebra{stripe}", (85.2, -0.01, ROAD_FAR + 0.25 + stripe * 0.58), (87.2, 0.007, ROAD_FAR + 0.55 + stripe * 0.58), white)

    building("a", 58.5, 7, 3, "stone", 3)
    building("b", 65.4, 6.4, 4, "ochre", 3, balcony_on=(2,))
    building("c", 71.6, 5.6, 3, "sky", 2, balcony_on=(2,))
    building("d", 77.4, 5.8, 4, "rose", 3)
    building("e", 83.2, 5.6, 3, "sage", 2, balcony_on=(2,), brick=True)
    building("g", 105.2, 6.6, 3, "ochre", 3)
    building("h", 111.8, 6.4, 4, "sky", 3)
    red, ink = paint("sign-red", (0.42, 0.02, 0.018), roughness=0.45), paint("sign-white", (0.8, 0.8, 0.76))
    blue, green = paint("sign-blue", (0.02, 0.08, 0.25), roughness=0.45), paint("sign-green", (0.02, 0.16, 0.07), roughness=0.45)
    yellow, black = paint("sign-yellow", (0.75, 0.42, 0.02), roughness=0.45), paint("ink", (0.02, 0.02, 0.02))
    front = FACADE + 0.05
    for name, x, colour in (("c-door", 70.6, (0.1, 0.05, 0.03)), ("d-door", 77.4, (0.05, 0.1, 0.12)), ("e-door", 82.2, (0.12, 0.05, 0.03))):
        door(name, x, front, colour)
    for name, x, width, colour in (("a-shop", 58.5, 3.0, (0.12, 0.2, 0.3)), ("b-shop1", 63.9, 2.4, (0.3, 0.3, 0.3)), ("b-shop2", 67.0, 2.4, (0.1, 0.25, 0.2)),
                                   ("d-shop", 75.6, 1.6, (0.3, 0.3, 0.3)), ("g-shop", 105.2, 3.0, (0.3, 0.12, 0.08))):
        shutter(name, x, front, width, colour)
    board("tea", "TEA STALL", 63.9, 2.72, front, 2.6, 0.42, yellow, black, 0.32)
    board("medical", "MEDICALS", 67.0, 2.72, front, 2.6, 0.42, green, ink, 0.32)
    board("general", "GENERAL STORE", 105.2, 2.72, front, 4.2, 0.42, blue, ink, 0.32)
    board("pg-c", "SAI PG FOR MEN", 71.9, 2.8, front + 0.03, 4.2, 0.5, blue, ink, 0.36)
    board("pg-d", "CITY PG", 77.4, 2.8, front + 0.03, 2.8, 0.5, blue, ink, 0.38)
    board("pg-e", "HOSTEL", 82.8, 2.8, front + 0.03, 2.8, 0.5, blue, ink, 0.38)
    board("full-c", "PG FULL", 72.7, 1.65, front + 0.03, 2.2, 0.75, red, ink, 0.48)
    board("full-d", "NO ROOMS", 79.15, 1.65, front + 0.03, 2.05, 0.7, red, ink, 0.36)
    board("full-e", "FULL", 84.3, 1.65, front + 0.03, 1.7, 0.75, red, ink, 0.52)
    nestspace()
    skyline()

    for x in (66.5, 81.4, 107.5):
        furnish("street_lamp_01", x, 0, ROAD_FAR - 0.55, detail=0.25)
    pole_line((60, 74.7, 104.6), ROAD_FAR - 0.7)
    wood, iron = paint("bench-wood", (0.3, 0.17, 0.08), roughness=0.7), paint("rail", (0.05, 0.05, 0.055), roughness=0.5)
    for x in (68.4, 92.4):
        for slat in range(4):
            block(f"bench{x}{slat}", (x - 0.8, 0.44, FACADE + 0.75 + slat * 0.11), (x + 0.8, 0.47, FACADE + 0.84 + slat * 0.11), wood, bevel=0.006)
        for dx in (-0.6, 0.6):
            block(f"bench-leg{x}{dx}", (x + dx - 0.03, 0, FACADE + 0.77), (x + dx + 0.03, 0.44, FACADE + 1.15), iron)
    leaves = Cards("leaves-trees", "leaf-card.png")
    soil = paint("soil", (0.07, 0.05, 0.035), roughness=1)
    for index, x in enumerate((62.6, 69.2, 76.15, 103.2, 109.5)):
        block(f"bed{index}", (x - 0.5, 0, ROAD_FAR - 1.25), (x + 0.5, 0.02, ROAD_FAR - 0.35), soil)
        # Slim, so the leaves clear the house fronts on one side and the bus on the other.
        tree(f"street-tree{index}", x, ROAD_FAR - 0.95, 4.6 + (index % 3) * 0.3, leaves, seed=500 + index, cards=110, spread=0.19, leaf=(0.07, 0.11))
    leaves.build()
    # The city goes on past the last model: land for the skyline to stand on.
    ground("far-land", (62, -60), (150, FACADE), paint_tiled("far-dust", (0.2, 0.18, 0.15)), step=6)


def paint_tiled(name, colour):
    mat = paint(name, colour, roughness=1)
    mat["tile"] = 4.0
    return mat


VIEWS = {
    "country": {"eye": (34, 2.1, 9.5), "target": (31.5, 1.7, -4), "middle": (33, 1.5, -1.5), "angle": 58},
    "city": {"eye": (78.5, 2.2, 7.5), "target": (76.5, 2.2, -6), "middle": (78, 1.6, -2.4), "angle": 62},
}


def main():
    name = next((word for word in sys.argv if word in VIEWS), None)
    if name is None:
        sys.exit(f"Say which scene to build: {', '.join(VIEWS)}")
    reset()
    {"country": countryside, "city": city}[name]()
    view = dict(VIEWS[name])
    if "house" in sys.argv:
        view.update(eye=(91.5, 2.0, 1.5), target=(90, 2.2, -9))
    if "room" in sys.argv:
        view.update(eye=(97, 2.4, 1), target=(96, 1.8, -10))
    if "road" in sys.argv:
        view.update(eye=(48, 2.4, 8), target=(46, 2.0, -5))
    # Sunlit scenes need fewer samples than rooms do.
    finish(name, samples=32, **view)


main()
