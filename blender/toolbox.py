"""Builds models/toolbox.glb. Run: blender --background --python blender/toolbox.py"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import OPEN_FRAMES, animate, box, cylinder, empty, export, material, reset, torus  # noqa: E402


def build():
    reset()
    red = material("red", "d7372f", metallic=0.3, roughness=0.35)
    dark = material("dark", "25272e", metallic=0.5, roughness=0.45)
    metal = material("metal", "cfd4dc", metallic=0.9, roughness=0.25)
    yellow = material("yellow", "f5b82e", roughness=0.4)
    paper = material("paper", "f7f4ec", roughness=0.8)
    ink = material("ink", "2f6fd6", roughness=0.5)

    box("floor", (2.6, 1.3, 0.12), (0, 0, -1.2), red)
    for side in (-1, 1):
        box(f"wall-front-{side}", (2.6, 0.12, 1.0), (0, side * 0.59, -0.7), red)
        box(f"wall-end-{side}", (0.12, 1.1, 1.0), (side * 1.24, 0, -0.7), red)
    box("latch", (0.34, 0.08, 0.26), (0, -0.68, -0.32), metal, bevel=0.03)
    box("trim", (2.64, 1.34, 0.08), (0, 0, -0.95), dark, bevel=0.02)

    hinge = empty("lid", (0, 0.65, -0.2))
    box("lid-shell", (2.6, 1.3, 0.42), (0, -0.65, 0.21), red, hinge, bevel=0.14)
    for side in (-1, 1):
        box(f"handle-post-{side}", (0.14, 0.18, 0.3), (side * 0.5, -0.65, 0.54), dark, hinge)
    box("handle", (1.14, 0.2, 0.16), (0, -0.65, 0.72), dark, hinge)
    animate(hinge, 1, 24, rotation_euler=((0, 0, 0), (math.radians(-105), 0, 0)))

    # One tool per kind of utility: a spanner, a cog and a document.
    spanner = empty("spanner")
    box("shaft", (0.18, 0.12, 1.0), (0, 0, 0), metal, spanner)
    torus("jaw", 0.2, 0.08, (0, 0, 0.66), metal, spanner, rotation=(math.pi / 2, 0, 0))
    cylinder("grip", 0.14, 0.4, (0, 0, -0.48), yellow, spanner)

    cog = empty("cog")
    cylinder("hub", 0.34, 0.16, (0, 0, 0), yellow, cog, rotation=(math.pi / 2, 0, 0))
    cylinder("bore", 0.12, 0.18, (0, 0, 0), dark, cog, rotation=(math.pi / 2, 0, 0))
    for index in range(8):
        angle = index * math.pi / 4
        box(f"tooth-{index}", (0.16, 0.16, 0.16), (0.39 * math.cos(angle), 0, 0.39 * math.sin(angle)),
            yellow, cog, bevel=0.03, rotation=(0, -angle, 0))

    page = empty("page")
    box("sheet", (0.66, 0.05, 0.88), (0, 0, 0), paper, page, bevel=0.02)
    for index in range(4):
        box(f"line-{index}", (0.44, 0.02, 0.055), (0, -0.035, 0.24 - index * 0.16), ink, page, bevel=0)

    for tool, x, height, spin in ((spanner, -0.85, 0.75, -0.35), (cog, 0.05, 1.2, 0), (page, 0.9, 0.65, 0.25)):
        animate(tool, 8, OPEN_FRAMES, location=((x * 0.6, 0, -0.75), (x, 0, height)),
                rotation_euler=((0, 0, 0), (0, spin, 0)), scale=((0.6,) * 3, (1,) * 3))
    animate(cog, 8, OPEN_FRAMES, rotation_euler=((0, 0, 0), (0, math.pi * 1.5, 0)))
    export("toolbox.glb")


build()
