"""Builds models/boy.glb: a young man on a skeleton. Needs the MPFB add-on and the MakeHuman system assets
unpacked in .assets/human/pack.

Run: blender --background --python blender/boy.py             # export
     blender --background --python blender/boy.py -- preview  # also render .assets/boy.png

He faces -Y, stands on the ground at the origin with his arms at his sides, and has no animation:
boy.js turns his bones.
"""
import math
import sys
from pathlib import Path

import bpy
import numpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
PACK = ROOT / ".assets" / "human" / "pack"
TEXTURE_SIZE = 1024
# How far the arms swing down from the pose the generator makes, in degrees.
ARM_DROP, FOREARM_DROP = 37, 8
# How far the legs come together, in degrees.
LEG_CLOSE = 5
# Turns the pack's light skin into a warm brown one.
SKIN_TONE = (0.70, 0.56, 0.47)

BUILD = {
    "gender": 1.0, "age": 0.48, "muscle": 0.55, "weight": 0.46, "proportions": 0.75, "height": 0.52,
    "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.3, "caucasian": 0.6, "african": 0.1},
}
# (asset folder, asset, kind, texture, has see-through parts, roughness, tint)
WORN = (
    ("clothes", "male_casualsuit01", "Clothes", "male_casualsuit01_diffuse.png", False, 0.88, (1.25, 1.2, 1.1)),
    ("clothes", "shoes05", "Clothes", None, False, 0.6, None),
    ("hair", "short02", "Hair", None, True, 0.62, (0.12, 0.09, 0.08)),
    ("eyebrows", "eyebrow001", "Eyebrows", None, True, 0.8, (0.25, 0.2, 0.18)),
    ("eyelashes", "eyelashes01", "Eyelashes", None, True, 0.8, None),
    ("eyes", "low-poly", "Eyes", "../materials/brown_eye.png", True, 0.12, None),
)


def load_texture(path, tint=None):
    image = bpy.data.images.load(str(path))
    if max(image.size) > TEXTURE_SIZE:
        ratio = TEXTURE_SIZE / max(image.size)
        image.scale(int(image.size[0] * ratio), int(image.size[1] * ratio))
    if tint:
        pixels = numpy.empty(len(image.pixels), dtype=numpy.float32)
        image.pixels.foreach_get(pixels)
        for channel, amount in enumerate(tint):
            pixels[channel::4] *= amount
        image.pixels.foreach_set(pixels)
    image.pack()
    return image


def dress(obj, name, colour, normal=None, roughness=0.6, see_through=False):
    """A plain material that survives export, in place of the generator's own shader."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    shader.inputs["Roughness"].default_value = roughness
    picture = nodes.new("ShaderNodeTexImage")
    picture.image = colour
    links.new(picture.outputs["Color"], shader.inputs["Base Color"])
    if see_through:
        links.new(picture.outputs["Alpha"], shader.inputs["Alpha"])
    if normal:
        relief = nodes.new("ShaderNodeTexImage")
        relief.image = normal
        relief.image.colorspace_settings.name = "Non-Color"
        bump = nodes.new("ShaderNodeNormalMap")
        links.new(relief.outputs["Color"], bump.inputs["Color"])
        links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    for polygon in obj.data.polygons:
        polygon.material_index = 0


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.hide_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def settle(obj):
    """Applies everything but the skeleton, so only what is seen gets exported."""
    activate(obj)
    if obj.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for modifier in list(obj.modifiers):
        if modifier.type == "ARMATURE":
            continue
        if modifier.type == "MASK":
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        else:
            obj.modifiers.remove(modifier)


def turn_bone(rig, name, degrees):
    """Turns a bone about the front-to-back axis through its own joint."""
    bone = rig.pose.bones[name]
    joint = bone.matrix.translation.copy()
    turn = Matrix.Translation(joint) @ Matrix.Rotation(math.radians(degrees), 4, "Y") @ Matrix.Translation(-joint)
    bone.matrix = turn @ bone.matrix
    bpy.context.view_layer.update()


def relax(rig, meshes):
    """Makes standing with arms at the sides the skeleton's resting pose."""
    for side, sign in (("l", 1), ("r", -1)):
        turn_bone(rig, f"upperarm_{side}", sign * ARM_DROP)
        turn_bone(rig, f"lowerarm_{side}", sign * FOREARM_DROP)
        turn_bone(rig, f"thigh_{side}", sign * LEG_CLOSE)
        turn_bone(rig, f"foot_{side}", -sign * LEG_CLOSE)
    for mesh in meshes:
        activate(mesh)
        for modifier in [m for m in mesh.modifiers if m.type == "ARMATURE"]:
            bpy.ops.object.modifier_apply(modifier=modifier.name)
    activate(rig)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    for mesh in meshes:
        modifier = mesh.modifiers.new("skeleton", "ARMATURE")
        modifier.object = rig


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="bl_ext.user_default.mpfb")
    from bl_ext.user_default.mpfb.services.humanservice import HumanService  # only there once enabled

    body = HumanService.create_human(macro_detail_dict=BUILD)
    rig = HumanService.add_builtin_rig(body, "game_engine")
    meshes = [body]
    for folder, name, kind, texture, see_through, roughness, tint in WORN:
        home = PACK / folder / name
        worn = HumanService.add_mhclo_asset(str(home / f"{name}.mhclo"), body, asset_type=kind, subdiv_levels=0)
        colour = home / texture if texture else next(
            p for p in sorted(home.glob("*.png")) if "normal" not in p.name and "_ao" not in p.name)
        normal = next(iter(home.glob("*normal*.png")), None)
        dress(worn, name, load_texture(colour, tint), normal and load_texture(normal), roughness, see_through)
        worn.name = name
        meshes.append(worn)
    skin = PACK / "skins" / "young_caucasian_male" / "young_lightskinned_male_diffuse.png"
    dress(body, "skin", load_texture(skin, SKIN_TONE), roughness=0.55)
    body.name = "body"

    for mesh in meshes:
        settle(mesh)
    relax(rig, meshes)
    rig.name = "boy"
    corners = [mesh.matrix_world @ Vector(c) for mesh in meshes for c in mesh.bound_box]
    print("height", round(max(c.z for c in corners), 3), "lowest", round(min(c.z for c in corners), 3),
          "triangles", sum(len(p.vertices) - 2 for m in meshes for p in m.data.polygons))
    print("bones", [bone.name for bone in rig.data.bones])
    return rig


def preview():
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = 32, True
    scene.world = bpy.data.worlds.new("grey")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.5, 0.55, 0.6, 1)
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 2.5, (0.8, 0, -0.6)
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    for obj in (sun, camera):
        bpy.context.collection.objects.link(obj)
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = 500, 800
    for name, distance, height, lens in (("boy", 4.6, 0.92, 70), ("boy-face", 1.5, 1.55, 85)):
        camera.data.lens = lens
        camera.location = (distance * 0.45, -distance * 0.9, height + 0.1)
        camera.rotation_euler = (Vector((0, 0, height)) - camera.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(ROOT / ".assets" / f"{name}.png")
        bpy.ops.render.render(write_still=True)


def main():
    build()
    bpy.ops.export_scene.gltf(filepath=str(ROOT / "models" / "boy.glb"), export_format="GLB", export_animations=False,
                              export_image_format="WEBP", export_image_quality=82, export_skins=True,
                              export_morph=False, export_draco_mesh_compression_enable=True)
    if "preview" in sys.argv:
        preview()


main()
