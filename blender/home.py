"""Builds the rooms of his home, six metres wide, and his new one, which is eight. Each has its origin in the middle of its floor.

Run: blender --background --python blender/home.py -- <room> [preview | surroundings]
where <room> is tv-room, sitting-room, work-room, bedroom or new-room. With only a room it bakes and exports it.
"""
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import ROOT, at, block, finish, furnish, ghost, poster, reset, rod, surface  # noqa: E402

DEMOS = ROOT / "demos"
WIDTH, DEPTH, HEIGHT = 6.0, 5.0, 2.7
WALL = 0.14
HALF = WIDTH / 2
BACK, FRONT = -DEPTH / 2, DEPTH / 2
# The doorways match the ones the boy walks through in beats.js.
DOOR = (0.55, 1.55)
DOOR_HEIGHT = 2.05
WINDOW_BOTTOM, WINDOW_TOP, WINDOW_WIDTH = 0.95, 2.2, 1.5
# His new room is wider. Matches NEW_ROOM in blender/outside.py.
NEW_HALF = 4.0
# How far back a laptop's lid leans.
LID_LEAN = math.radians(20)
PLASTER = (0.62, 0.56, 0.47)


def trim():
    return bpy.data.materials.get("trim") or surface("trim", colour=(0.8, 0.78, 0.73), roughness=0.45)


def plaster():
    return bpy.data.materials.get("plaster") or surface("plaster", colour=PLASTER, roughness=0.92)


def side_wall(side, half=HALF):
    """A wall across the house with a doorway in it. side is -1 for the left one, 1 for the right."""
    name, x = ("west" if side < 0 else "east"), side * half
    a, b = x - WALL / 2, x + WALL / 2
    wall, white = plaster(), trim()
    return [
        block(f"{name}-wall", (a, 0, BACK), (b, HEIGHT, DOOR[0]), wall),
        block(f"{name}-over", (a, DOOR_HEIGHT, DOOR[0]), (b, HEIGHT, DOOR[1]), wall),
        block(f"{name}-near", (a, 0, DOOR[1]), (b, HEIGHT, DOOR[1] + 0.25), wall),
        block(f"{name}-coping", (a - 0.02, HEIGHT, BACK), (b + 0.02, HEIGHT + 0.05, DOOR[1] + 0.27), white, bevel=0.008),
        block(f"{name}-post-far", (a - 0.02, 0, DOOR[0] - 0.02), (b + 0.02, DOOR_HEIGHT, DOOR[0] + 0.05), white, bevel=0.008),
        block(f"{name}-post-near", (a - 0.02, 0, DOOR[1] - 0.05), (b + 0.02, DOOR_HEIGHT, DOOR[1] + 0.02), white, bevel=0.008),
        block(f"{name}-lintel", (a - 0.02, DOOR_HEIGHT - 0.05, DOOR[0]), (b + 0.02, DOOR_HEIGHT + 0.03, DOOR[1]), white,
              bevel=0.008),
    ]


def shell(colour, floor, window, half=HALF):
    """The floor and the back wall, with a window centred at x = window."""
    accent, white = surface("accent", colour=colour, roughness=0.9), trim()
    block("floor", (-half, -0.12, BACK), (half, 0, FRONT), floor)
    left, right = window - WINDOW_WIDTH / 2, window + WINDOW_WIDTH / 2
    low, high = WINDOW_BOTTOM, WINDOW_TOP
    outer = BACK - WALL
    block("wall-left", (-half, 0, outer), (left, HEIGHT, BACK), accent)
    block("wall-right", (right, 0, outer), (half, HEIGHT, BACK), accent)
    block("wall-below", (left, 0, outer), (right, low, BACK), accent)
    block("wall-above", (left, high, outer), (right, HEIGHT, BACK), accent)
    for name, a, b in (
        ("sill", (left - 0.08, low - 0.05, outer - 0.02), (right + 0.08, low, BACK + 0.12)),
        ("head", (left - 0.08, high, BACK - 0.02), (right + 0.08, high + 0.08, BACK + 0.03)),
        ("jamb-l", (left - 0.08, low, BACK - 0.02), (left, high, BACK + 0.03)),
        ("jamb-r", (right, low, BACK - 0.02), (right + 0.08, high, BACK + 0.03)),
        ("mullion", (window - 0.025, low, outer + 0.03), (window + 0.025, high, outer + 0.08)),
        ("transom", (left, high - 0.42, outer + 0.03), (right, high - 0.38, outer + 0.08)),
        ("skirting", (-half, 0, BACK), (half, 0.11, BACK + 0.02)),
        ("coping", (-half, HEIGHT, outer - 0.02), (half, HEIGHT + 0.05, BACK + 0.02)),
    ):
        block(name, a, b, white, bevel=0.008)


def oak():
    return surface("oak", "laminate_floor_02", tile=2.0)


def rug(low, high, tile=1.3):
    block("rug", (low[0], 0, low[1]), (high[0], 0.018, high[1]), surface("rug", "dirty_carpet", tile=tile), bevel=0.006)


def end_wall(side, half=HALF):
    """The wall where a home ends: no doorway."""
    x = side * half
    a, b = x - WALL / 2, x + WALL / 2
    block("end-wall", (a, 0, BACK), (b, HEIGHT, DOOR[1] + 0.25), plaster())
    block("end-coping", (a - 0.02, HEIGHT, BACK), (b + 0.02, HEIGHT + 0.05, DOOR[1] + 0.27), trim(), bevel=0.008)


def tv_room():
    shell((0.42, 0.2, 0.1), oak(), window=1.2)
    end_wall(-1)
    ghost(side_wall(1))
    rug((-1.6, -1.2), (1.5, 1.0))
    furnish("modern_wooden_cabinet", -1.2, 0, -2.18, detail=0.6)
    furnish("Television_01", -1.2, 0.68, -2.1, turn=8, scale=1.3)
    furnish("potted_plant_04", -2.15, 0.68, -2.15, scale=1.3)
    furnish("book_encyclopedia_set_01", -0.6, 0.68, -2.2, scale=0.9, detail=0.1)
    furnish("modern_arm_chair_01", 1.75, 0, -0.5, turn=-70)
    furnish("side_table_01", 2.45, 0, -1.6)
    furnish("desk_lamp_arm_01", 2.45, 0.63, -1.6, turn=-60, detail=0.35)
    furnish("potted_plant_01", 0.25, 0, -2.05, detail=0.3)
    poster("cartoons", DEMOS / "kids-tv-rewind" / "shows.webp", -1.2, 1.92, BACK, 0.9, 0.56)


def sitting_room():
    shell((0.10, 0.17, 0.16), oak(), window=-1.55)
    side_wall(-1)
    side_wall(1)
    rug((-1.45, -1.0), (1.75, 1.1))
    furnish("sofa_03", 0.27, 0, -1.78, scale=0.92)
    furnish("modern_coffee_table_01", 0.45, 0.018, -0.35, turn=90)
    furnish("wooden_bookshelf_worn", 2.22, 0, -2.18)
    furnish("side_table_01", -1.42, 0, -1.95)
    furnish("potted_plant_04", -1.42, 0.55, -1.98, scale=1.35)
    furnish("potted_plant_01", -2.4, 0, -1.9, scale=1.1, detail=0.3)
    furnish("modern_arm_chair_01", 2.05, 0, -0.35, turn=-62)
    # The IPL Timecapsule front page: a hint at what the book opens.
    poster("poster", DEMOS / "ipl-timecapsule" / "home.webp", 0.37, 1.75, BACK, 0.88, 0.54)
    for level, (height, dx) in enumerate(((0.52, -0.42), (0.93, -0.1), (1.34, -0.45))):
        furnish("book_encyclopedia_set_01", 2.2 + dx, height, -2.13, scale=0.95 - 0.08 * level, detail=0.1)


def work_room():
    shell((0.13, 0.18, 0.25), surface("slabs", "concrete_pavement", tile=2.4), window=-1.6)
    ghost(side_wall(-1))
    side_wall(1)
    furnish("WoodenTable_01", 0.64, 0, -1.95, scale=1.35)
    bench = 0.55 * 1.35
    # The page draws the real toolbox, so its lid can open. This one only leaves its shadow.
    ghost(furnish("metal_toolbox", 0.45, bench, -1.85, scale=1.15))
    furnish("desk_lamp_arm_01", 1.35, bench + 0.09, -2.05, turn=130, detail=0.35)
    furnish("binder_notebook", -0.2, bench, -1.85, turn=12, detail=0.3)
    furnish("adjustable_wrench", 0.95, bench + 0.02, -1.75, detail=0.5)
    furnish("metal_tool_chest", 2.35, 0, -2.05, turn=-12)
    furnish("dining_chair_02", 1.2, 0, -1.05, turn=155, detail=0.5)
    furnish("modern_wooden_cabinet", -1.74, 0, -2.18, scale=0.95, detail=0.6)
    furnish("potted_plant_04", -2.3, 0.65, -2.15, scale=1.4)

    # A pegboard with tools hanging on it.
    board = surface("pegboard", colour=(0.36, 0.22, 0.11), roughness=0.75)
    steel = surface("steel", colour=(0.5, 0.5, 0.52), roughness=0.35)
    steel.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.9
    red = surface("handle", colour=(0.4, 0.03, 0.02), roughness=0.4)
    wood = surface("shaft", colour=(0.42, 0.25, 0.12), roughness=0.6)
    block("pegboard", (0.75, 1.35, BACK), (2.45, 2.15, BACK + 0.03), board, bevel=0.004)
    z = BACK + 0.06
    for index, x in enumerate((0.95, 1.08, 1.21)):
        rod(f"driver{index}", (x, 1.92, z), (x, 2.04, z), 0.016, red)
        rod(f"driver-steel{index}", (x, 1.72 + index * 0.04, z), (x, 1.92, z), 0.005, steel, sides=10)
    rod("hammer", (1.5, 1.6, z), (1.5, 1.98, z), 0.014, wood)
    rod("hammer-head", (1.42, 2.0, z), (1.59, 2.0, z), 0.021, steel)
    block("saw", (1.72, 1.6, z - 0.004), (2.25, 1.72, z), steel)
    block("saw-handle", (2.2, 1.57, z - 0.014), (2.33, 1.76, z + 0.012), wood, bevel=0.012)
    furnish("adjustable_wrench", 1.85, 1.92, z, scale=1.2, detail=0.5)
    furnish("adjustable_wrench", 2.1, 1.92, z, scale=1.0, detail=0.5)
    poster("tools-page", DEMOS / "utility-belt" / "json.webp", -0.2, 1.75, BACK, 0.88, 0.54)


def microphone(x, z, height):
    black = surface("mic-black", colour=(0.012, 0.012, 0.013), roughness=0.38)
    steel = surface("mic-steel", colour=(0.55, 0.55, 0.57), roughness=0.3)
    steel.node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 0.95
    rod("mic-base", (x, 0, z), (x, 0.022, z), 0.15, black, sides=48)
    rod("mic-pole", (x, 0.02, z), (x, height - 0.32, z), 0.0085, steel)
    rod("mic-sleeve", (x, 0.02, z), (x, (height - 0.3) * 0.55, z), 0.013, black)
    rod("mic-nut", (x, (height - 0.3) * 0.53, z), (x, (height - 0.3) * 0.57, z), 0.02, black)
    # It leans towards where he stands.
    foot, head = (x, height - 0.32, z), (x - 0.13, height - 0.02, z - 0.07)
    along = [b - a for a, b in zip(foot, head)]
    point = lambda t: tuple(a + d * t for a, d in zip(foot, along))  # noqa: E731
    rod("mic-clip", point(0), point(0.35), 0.022, black)
    rod("mic-body", point(0.1), point(0.78), 0.017, black)
    rod("mic-collar", point(0.76), point(0.84), 0.026, steel)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.031)
    grille = bpy.context.object
    grille.name = "mic-grille"
    tip = point(0.93)
    grille.location = (tip[0], -tip[2], tip[1])
    bpy.ops.object.transform_apply(location=True)
    grille.data.materials.append(steel)
    bpy.ops.object.shade_smooth()


def bedroom():
    shell((0.24, 0.27, 0.2), oak(), window=0.55)
    ghost(side_wall(-1))
    side_wall(1)
    rug((-0.6, -1.1), (2.0, 0.9))
    furnish("vintage_day_bed", -1.75, 0, -1.98, scale=1.08)
    furnish("side_table_01", -0.35, 0, -2.15)
    furnish("desk_lamp_arm_01", -0.35, 0.63, -2.15, turn=70, scale=0.8, detail=0.35)
    furnish("side_table_01", 2.3, 0, -2.0, scale=1.1)
    furnish("binder_notebook", 2.1, 0.61, -1.95, detail=0.3)
    furnish("potted_plant_01", 1.65, 0, -2.0, scale=0.95, detail=0.3)
    furnish("dining_chair_02", 2.35, 0, -0.9, turn=-75, detail=0.5)
    microphone(0.72, -0.28, 1.5)
    poster("interview", DEMOS / "vaagmi" / "practice.webp", 2.1, 1.75, BACK, 0.88, 0.55)


def monitor(x, y, z):
    """A screen on a stand, showing nothing: the page paints its picture. Matches MONITOR in stage.js."""
    black = surface("monitor-black", colour=(0.015, 0.015, 0.017), roughness=0.4)
    block("monitor", (x - 0.36, y + 0.13, z - 0.03), (x + 0.36, y + 0.55, z), black, bevel=0.006)
    rod("monitor-neck", (x, y, z - 0.05), (x, y + 0.3, z - 0.05), 0.018, black)
    block("monitor-foot", (x - 0.13, y, z - 0.14), (x + 0.13, y + 0.012, z + 0.06), black, bevel=0.004)


def laptop(name, x, y, z, turn):
    """An open laptop whose hinge is at x, z. Turned like the page turns things, in radians. Matches LAPTOP in stage.js."""
    grey = surface(f"{name}-shell", colour=(0.32, 0.33, 0.35), roughness=0.4)
    keys = surface(f"{name}-keys", colour=(0.02, 0.02, 0.022), roughness=0.6)
    parts = [
        block(f"{name}-base", (-0.17, 0, 0), (0.17, 0.016, 0.235), grey, bevel=0.004),
        block(f"{name}-board", (-0.145, 0.016, 0.03), (0.145, 0.018, 0.14), keys),
        block(f"{name}-pad", (-0.05, 0.016, 0.155), (0.05, 0.0172, 0.222), surface(f"{name}-pad", colour=(0.25, 0.26, 0.28), roughness=0.3)),
    ]
    lid = block(f"{name}-lid", (-0.17, 0, -0.008), (0.17, 0.225, 0), grey, bevel=0.003)
    lid.data.transform(Matrix.Translation(at(0, 0.014, 0)) @ Matrix.Rotation(-LID_LEAN, 4, "X"))
    for obj in [*parts, lid]:
        obj.data.transform(Matrix.Translation(at(x, y, z)) @ Matrix.Rotation(turn, 4, "Z"))


def new_room():
    """The room he finds in the city: a bed, a desk to work at, a chair to read in and a board to plan trips on."""
    half = NEW_HALF
    shell((0.31, 0.24, 0.11), oak(), window=1.35, half=half)
    side_wall(-1, half)
    end_wall(1, half)
    rug((0.35, -1.55), (2.75, 0.75))
    furnish("vintage_day_bed", -2.82, 0, -1.98, scale=1.08)
    furnish("WoodenTable_01", -0.75, 0, -1.95, scale=1.35)
    desk = 0.55 * 1.35
    monitor(-0.42, desk, -2.05)
    laptop("desk-laptop", -1.1, desk, -1.93, 0)
    furnish("binder_notebook", 0.02, desk, -1.8, turn=-15, detail=0.3)
    furnish("dining_chair_02", -1.1, 0, -0.86, turn=180, detail=0.5)
    furnish("modern_arm_chair_01", 0.95, 0.018, -0.84, turn=103, scale=0.9)
    furnish("side_table_01", 2.25, 0.018, -1.3)
    laptop("table-laptop", 2.33, 0.567, -1.4, -0.75)
    furnish("potted_plant_01", 2.25, 0, -2.1, scale=0.9, detail=0.3)
    # The board on the wall. The page paints the trip on it.
    walnut = surface("board-frame", colour=(0.09, 0.045, 0.025), roughness=0.4)
    block("board", (2.62, 1.0, BACK), (3.82, 1.92, BACK + 0.03), walnut, bevel=0.006)


ROOMS = {"tv-room": tv_room, "sitting-room": sitting_room, "work-room": work_room, "bedroom": bedroom, "new-room": new_room}


def main():
    name = next((word for word in sys.argv if word in ROOMS), None)
    if name is None:
        sys.exit(f"Say which room to build: {', '.join(ROOMS)}")
    reset()
    ROOMS[name]()
    finish(name)


main()
