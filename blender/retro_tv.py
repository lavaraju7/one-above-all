"""Builds models/retro-tv.glb. Run: blender --background --python blender/retro_tv.py"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OPEN_FRAMES, animate, box, cylinder, empty, export, material, reset, sphere, torus  # noqa: E402


def build():
    reset()
    shell = material("shell", "f2673a", roughness=0.4)
    cream = material("cream", "f4e9d0", roughness=0.6)
    dark = material("dark", "1d1f27", metallic=0.3, roughness=0.3)
    metal = material("metal", "c9ced6", metallic=0.9, roughness=0.3)

    box("cabinet", (2.6, 1.2, 1.9), (0, 0, -0.35), shell, bevel=0.28)
    box("bezel", (1.9, 0.1, 1.5), (-0.24, -0.6, -0.35), cream, bevel=0.2)
    box("screen", (1.66, 0.08, 1.26), (-0.24, -0.65, -0.35), dark, bevel=0.16)
    for index, height in enumerate((0.1, -0.25)):
        cylinder(f"knob-{index}", 0.14, 0.14, (0.99, -0.64, height), cream, rotation=(math.pi / 2, 0, 0))
    for index in range(4):
        box(f"slot-{index}", (0.32, 0.04, 0.045), (0.99, -0.61, -0.6 - index * 0.12), dark, bevel=0.015)
    for side in (-1, 1):
        box(f"foot-{side}", (0.3, 0.6, 0.22), (side * 0.85, 0, -1.4), dark)
        aerial = empty(f"aerial-{side}", (side * 0.18, 0, 0.6))
        cylinder(f"rod-{side}", 0.025, 1.0, (0, 0, 0.5), metal, aerial)
        sphere(f"tip-{side}", 0.075, (0, 0, 1.0), metal, aerial)
        animate(aerial, 1, 20, rotation_euler=((0, side * 0.25, 0), (0, side * 0.75, 0)),
                scale=((1, 1, 0.45), (1, 1, 1)))

    # Colour bars switch on, then cartoon shapes jump out of the screen.
    bars = empty("bars", (-0.24, -0.63, -0.35))
    for index, colour in enumerate(("f4f4f4", "f7d51d", "24c3d6", "3fbf4a", "d9429b", "e0393e", "2d5bd7")):
        box(f"bar-{index}", (0.214, 0.04, 1.1), (-0.642 + index * 0.214, 0, 0),
            material(f"bar-{colour}", colour, roughness=0.8), bars, bevel=0)
    animate(bars, 4, 16, scale=((1, 1, 0.001), (1, 1, 1)), location=((-0.24, -0.63, -0.35), (-0.24, -0.71, -0.35)))

    yellow = material("yellow", "ffc928", roughness=0.35)
    blue = material("blue", "2f7de1", roughness=0.35)
    green = material("green", "3fbf6a", roughness=0.35)
    pops = [
        (sphere("pop-ball", 0.24, (0, 0, 0), yellow), (-1.15, -1.0, 0.75)),
        (box("pop-cube", (0.36, 0.36, 0.36), (0, 0, 0), blue), (0.55, -1.1, 0.95)),
        (torus("pop-ring", 0.2, 0.085, (0, 0, 0), green, rotation=(math.pi / 2, 0, 0)), (0.05, -1.2, -0.95)),
    ]
    for shape, target in pops:
        animate(shape, 12, OPEN_FRAMES, location=((-0.24, -0.2, -0.35), target), scale=((0.01,) * 3, (1,) * 3))
    export("retro-tv.glb")


build()
