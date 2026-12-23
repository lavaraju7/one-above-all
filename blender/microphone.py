"""Builds models/microphone.glb. Run: blender --background --python blender/microphone.py"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OPEN_FRAMES, animate, box, cylinder, empty, export, material, reset, sphere, torus  # noqa: E402


def build():
    reset()
    violet = material("violet", "6d4ad9", metallic=0.5, roughness=0.3)
    metal = material("metal", "d5d9e2", metallic=0.95, roughness=0.3)
    dark = material("dark", "23252e", metallic=0.6, roughness=0.4)
    coral = material("coral", "ff7a59", roughness=0.4)

    cylinder("base", 0.75, 0.16, (0, 0, -1.45), dark)
    cylinder("stem", 0.07, 0.6, (0, 0, -1.1), metal)
    torus("cradle", 0.56, 0.06, (0, 0, -0.55), dark)
    cylinder("body", 0.4, 1.0, (0, 0, -0.3), violet)
    torus("collar", 0.46, 0.07, (0, 0, 0.22), dark)
    cylinder("head", 0.48, 0.5, (0, 0, 0.5), metal)
    sphere("crown", 0.48, (0, 0, 0.75), metal)
    for index in range(4):
        torus(f"grille-{index}", 0.487, 0.018, (0, 0, 0.34 + index * 0.14), dark)
    sphere("light", 0.06, (0, -0.4, -0.05), coral)

    # Speech: rings spread from the head, then words arrive as bars of sound.
    for index in range(3):
        ring = empty(f"wave-{index}", (0, 0, 0.6))
        torus(f"wave-ring-{index}", 0.5, 0.03, (0, 0, 0), coral if index % 2 == 0 else violet, ring,
              rotation=(math.pi / 2, 0, 0))
        size = 1.6 + index * 0.55
        animate(ring, 1 + index * 6, 20 + index * 8, scale=((0.3,) * 3, (size, 1, size)))
    for side in (-1, 1):
        for index, height in enumerate((0.5, 0.95, 0.65)):
            bar = empty(f"level-{side}-{index}", (side * (0.95 + index * 0.24), 0, -0.6))
            box(f"level-bar-{side}-{index}", (0.13, 0.13, height), (0, 0, 0), coral, bar)
            animate(bar, 8 + index * 3, OPEN_FRAMES, scale=((0.01, 0.01, 0.01), (1, 1, 1)))
    export("microphone.glb")


build()
