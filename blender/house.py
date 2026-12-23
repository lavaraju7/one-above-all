"""Builds models/house.glb. Run: blender --background --python blender/house.py"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OPEN_FRAMES, animate, box, cylinder, empty, export, material, reset  # noqa: E402


def build():
    reset()
    wall = material("wall", "f3e7d3", roughness=0.8)
    roof = material("roof", "d8573c", roughness=0.55)
    wood = material("wood", "8a5a3b", roughness=0.6)
    glass = material("glass", "7fc4e8", metallic=0.4, roughness=0.15)
    teal = material("teal", "1f8a80", roughness=0.7)
    white = material("white", "ffffff", roughness=0.7)
    grass = material("grass", "3f9b5b", roughness=0.9)

    cylinder("ground", 1.7, 0.14, (0, 0, -1.33), grass)
    box("floor", (2.0, 1.5, 0.12), (0, 0, -1.2), wood, bevel=0.02)
    box("back", (2.0, 0.12, 1.4), (0, 0.69, -0.45), wall, bevel=0.02)
    for side in (-1, 1):
        box(f"side-{side}", (0.12, 1.38, 1.4), (side * 0.94, -0.03, -0.45), wall, bevel=0.02)
        box(f"window-{side}", (0.06, 0.5, 0.45), (side * 1.02, 0, -0.35), glass, bevel=0.02)

    # The front folds down like a doll's house, showing the room.
    front = empty("front", (0, -0.69, -1.15))
    box("front-wall", (2.0, 0.12, 1.4), (0, 0, 0.7), wall, front, bevel=0.02)
    box("door", (0.46, 0.05, 0.8), (-0.45, -0.08, 0.42), wood, front, bevel=0.03)
    box("pane", (0.55, 0.05, 0.45), (0.45, -0.08, 0.8), glass, front, bevel=0.02)
    animate(front, 1, 24, rotation_euler=((0, 0, 0), (math.radians(96), 0, 0)))

    box("bed", (0.75, 1.0, 0.24), (-0.4, 0.1, -1.0), wood)
    box("mattress", (0.7, 0.95, 0.14), (-0.4, 0.1, -0.83), white)
    box("blanket", (0.72, 0.62, 0.08), (-0.4, -0.08, -0.76), teal, bevel=0.03)
    box("pillow", (0.5, 0.24, 0.12), (-0.4, 0.4, -0.72), white, bevel=0.05)
    box("desk", (0.55, 0.4, 0.07), (0.55, 0.4, -0.62), wood, bevel=0.02)
    for side in (-1, 1):
        box(f"leg-{side}", (0.06, 0.34, 0.5), (0.55 + side * 0.23, 0.4, -0.9), wood, bevel=0.01)
    box("lamp", (0.18, 0.18, 0.24), (0.68, 0.42, -0.46), roof, bevel=0.07)

    top = empty("roof", (0, 0, 0.25))
    pitch = math.radians(36)
    for side in (-1, 1):
        box(f"slope-{side}", (1.42, 1.8, 0.14), (side * 0.55, 0, 0.38), roof, top, bevel=0.03,
            rotation=(0, side * pitch, 0))
        for index in range(4):
            box(f"gable-{side}-{index}", (1.6 - index * 0.42, 0.1, 0.19), (0, side * 0.69, 0.095 + index * 0.18),
                wall, top, bevel=0)
    box("chimney", (0.24, 0.24, 0.6), (0.55, 0.3, 0.6), wood, top, bevel=0.03)
    animate(top, 6, OPEN_FRAMES, location=((0, 0, 0.25), (0, 0.2, 1.35)))
    export("house.glb")


build()
