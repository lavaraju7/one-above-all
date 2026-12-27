"""Exports the things he uses, which the page moves and lights itself: models/toolbox.glb and models/suitcase.glb.
Run: blender --background --python blender/things.py
"""
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import export, furnish, reset, shrink_fine_maps  # noqa: E402


def toolbox():
    """Its lid keeps the hinge as its origin, so the page can swing it. The handle and latches move with it."""
    reset()
    parts = {obj.name.removeprefix("metal_toolbox").strip("_") or "box": obj for obj in furnish("metal_toolbox", 0, 0, 0)}
    lid = parts["lid"]
    lid.name = "lid"
    bpy.context.view_layer.update()
    for name in ("handle", "handle_latch_l", "handle_latch_r"):
        world = parts[name].matrix_world.copy()
        parts[name].parent = lid
        parts[name].matrix_world = world
    shrink_fine_maps()
    export("toolbox")


def suitcase():
    reset()
    parts = furnish("vintage_suitcase", 0, 0, 0)
    keep = [obj for obj in parts if "_01_" in obj.name]
    for obj in parts:
        if obj not in keep:
            bpy.data.objects.remove(obj)
    corners = [obj.matrix_world @ v.co for obj in keep for v in obj.data.vertices]
    middle = (min(c.x for c in corners) + max(c.x for c in corners)) / 2
    for obj in keep:
        obj.location.x -= middle
    shrink_fine_maps()
    export("suitcase")


toolbox()
suitcase()
