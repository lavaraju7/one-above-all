"""Turns the downloaded sky into models/sky.webp, the picture behind everything.
Run: blender --background --python blender/sky.py
"""
from pathlib import Path

import bpy
import numpy

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / ".assets" / "polyhaven" / "kloofendal_48d_partly_cloudy_puresky.hdr"
EXPOSURE = 0.9

sky = bpy.data.images.load(str(SOURCE))
width, height = sky.size
pixels = numpy.empty(width * height * 4, dtype=numpy.float32)
sky.pixels.foreach_get(pixels)
light = pixels.reshape(-1, 4)
# Rolls bright cloud off gently instead of clipping it, then encodes for the screen.
light[:, :3] = numpy.clip((1 - numpy.exp(-light[:, :3] * EXPOSURE)) ** (1 / 2.2), 0, 1)
light[:, 3] = 1
picture = bpy.data.images.new("sky", width, height)
picture.pixels.foreach_set(pixels)
picture.filepath_raw = str(ROOT / "models" / "sky.webp")
picture.file_format = "WEBP"
picture.save(quality=85)
