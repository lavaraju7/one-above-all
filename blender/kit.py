"""Shared by the realistic scenes: materials, building blocks, daylight, and baking a scene for the page.

A scene script builds its objects, then calls finish(name), which obeys the words after `--`:
  (nothing)      bakes the light and writes models/<name>.glb and models/<name>-light.webp
  preview        renders a still to .assets/<name>.png
  export         writes the .glb again, keeping the light baked before (for changes to materials only)
  surroundings   renders models/<name>-around.hdr, the page's reflections

Scenes are in metres with their origin on the ground; stage.js places them. Positions are written as the page
sees them: x to the right, y up, z towards the viewer.
"""
import math
import sys
import time
from contextlib import contextmanager
from pathlib import Path

import bmesh
import bpy
import numpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / ".assets" / "polyhaven"
MADE = ROOT / ".assets" / "made"
MODELS = ROOT / "models"
SKY = ASSETS / "kloofendal_48d_partly_cloudy_puresky.hdr"

LIGHT_SIZE = 2048
# The brightest light the sheet can hold. Matches LIGHT_RANGE in rooms.js.
LIGHT_RANGE = 2.5
# Relief and shine need less detail than colour does.
FINE_MAP_SIZE = 512
# Too fine or see-through for the sheet: the page lights these as it draws.
LIT_BY_PAGE = ("leaves", "glass", "wheel")
# Materials named far... are only seen from a distance, and get this share of the sheet's usual detail.
FAR_DETAIL = 0.22


def at(x, y, z):
    """From the page's axes to Blender's."""
    return Vector((x, -z, y))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def surface(name, folder=None, colour=None, tile=1.0, roughness=None, tint=None):
    """A material from a downloaded texture set, repeated every `tile` metres, or from a plain colour."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes["Principled BSDF"]
    mat["tile"] = tile
    if colour:
        shader.inputs["Base Color"].default_value = (*colour, 1)
    if roughness is not None:
        shader.inputs["Roughness"].default_value = roughness
    if folder is None:
        return mat

    def image(kind, is_colour):
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(ASSETS / folder / f"{kind}.jpg"), check_existing=True)
        if not is_colour:
            node.image.colorspace_settings.name = "Non-Color"
        return node

    links.new(image("Diffuse", True).outputs["Color"], shader.inputs["Base Color"])
    channels = nodes.new("ShaderNodeSeparateColor")
    links.new(image("arm", False).outputs["Color"], channels.inputs["Color"])
    links.new(channels.outputs["Green"], shader.inputs["Roughness"])
    links.new(channels.outputs["Blue"], shader.inputs["Metallic"])
    bump = nodes.new("ShaderNodeNormalMap")
    links.new(image("nor_gl", False).outputs["Color"], bump.inputs["Color"])
    links.new(bump.outputs["Normal"], shader.inputs["Normal"])
    return mat


def finished(name, shape, mat, smooth_below=None):
    """Turns a bmesh into an object. Direct, because Blender's operators refresh the whole scene every time."""
    mesh = bpy.data.meshes.new(name)
    shape.to_mesh(mesh)
    shape.free()
    if smooth_below is not None:
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(smooth_below))
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def block(name, low, high, mat, bevel=0.0):
    """A box between two corners, with texture coordinates in metres so textures keep their real size."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    shape = bmesh.new()
    bmesh.ops.create_cube(shape, size=1)
    place = Matrix.Translation(at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, z1 - z0, y1 - y0, 1))
    bmesh.ops.transform(shape, matrix=place, verts=shape.verts)
    if bevel:
        bmesh.ops.bevel(shape, geom=shape.edges[:], offset=bevel, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    shape.normal_update()
    layer = shape.loops.layers.uv.new("surface")
    tile = mat.get("tile", 1.0)
    for face in shape.faces:
        axis = max(range(3), key=lambda i: abs(face.normal[i]))
        for loop in face.loops:
            u, v = [loop.vert.co[i] for i in range(3) if i != axis]
            loop[layer].uv = (u / tile, v / tile)
    return finished(name, shape, mat, smooth_below=35 if bevel else None)


def remove_paint(obj):
    """Drops a downloaded model's vertex colours, which would tint it, and uses its picture alone."""
    for layer in list(obj.data.color_attributes):
        obj.data.color_attributes.remove(layer)
    for slot in obj.material_slots:
        tree = slot.material.node_tree
        colour = tree.nodes["Principled BSDF"].inputs["Base Color"]
        pictures = [node for node in tree.nodes if node.type == "TEX_IMAGE" and node.image.colorspace_settings.name == "sRGB"]
        if pictures:
            tree.links.new(pictures[0].outputs["Color"], colour)


def furnish(name, x, y, z, turn=0.0, scale=1.0, detail=1.0):
    """Places a downloaded model. turn is in degrees; detail below 1 drops some triangles."""
    known = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ASSETS / name / f"{name}.gltf"))
    added = [obj for obj in bpy.data.objects if obj not in known]
    place = Matrix.Translation(at(x, y, z)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Scale(scale, 4)
    for obj in added:
        obj.animation_data_clear()  # Some models open and close by themselves, which would undo the placing.
    for obj in [o for o in added if o.parent is None]:
        obj.matrix_world = place @ obj.matrix_world
    bpy.context.view_layer.update()
    kept = []
    for obj in added:
        if obj.type == "MESH":
            world = obj.matrix_world.copy()
            obj.parent = None
            if obj.data.color_attributes:
                remove_paint(obj)
            obj.matrix_world = world
            kept.append(obj)
    for obj in added:
        if obj not in kept:
            bpy.data.objects.remove(obj)
    if detail < 1:
        for obj in kept:
            bpy.context.view_layer.objects.active = obj
            modifier = obj.modifiers.new("simplify", "DECIMATE")
            modifier.ratio = detail
            bpy.ops.object.modifier_apply(modifier="simplify")
    return kept


def tint(obj, shade):
    """Darkens or lightens a mesh point by point: shade gets a Blender position and returns 0 to 1 or a colour."""
    layer = obj.data.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    for vertex, item in zip(obj.data.vertices, layer.data):
        value = shade(obj.matrix_world @ vertex.co)
        item.color = (*value, 1) if isinstance(value, tuple) else (value, value, value, 1)
    obj.data.color_attributes.active_color = layer


def words(name, text, x, y, z, size, mat, turn=0.0):
    """Raised lettering, centred on a point and facing the viewer."""
    bpy.ops.object.text_add(location=at(x, y, z), rotation=(math.radians(90), 0, math.radians(turn)))
    obj = bpy.context.object
    obj.data.body, obj.data.size, obj.data.resolution_u = text, size, 3
    obj.data.align_x, obj.data.align_y = "CENTER", "CENTER"
    obj.data.offset = 0.012 * size
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.object
    obj.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="surface")
    return obj


def ghost(objects):
    """Marks things that shade the scene but belong to another model."""
    for obj in objects:
        obj["ghost"] = True
    return objects


def meshes(ghosts=False):
    return [obj for obj in bpy.data.objects if obj.type == "MESH" and bool(obj.get("ghost")) == ghosts]


def picture_material(name, path, roughness=0.35, see_through=False):
    mat = surface(name, roughness=roughness)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    node = nodes.new("ShaderNodeTexImage")
    node.image = bpy.data.images.load(str(path), check_existing=True)
    links.new(node.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    if see_through:
        links.new(node.outputs["Alpha"], nodes["Principled BSDF"].inputs["Alpha"])
    return mat, node.image


def poster(name, path, x, y, z, width, height):
    """A framed picture on a wall behind z, cropped from the top to the frame's shape."""
    walnut = surface("walnut", colour=(0.09, 0.045, 0.025), roughness=0.4)
    rim = 0.06
    block(f"{name}-frame", (x - width / 2 - rim, y - height / 2 - rim, z), (x + width / 2 + rim, y + height / 2 + rim, z + 0.035),
          walnut, bevel=0.006)
    mat, image = picture_material(name, path)
    bpy.ops.mesh.primitive_plane_add(size=1, location=at(x, y, z + 0.037), rotation=(math.radians(90), 0, 0))
    obj = bpy.context.object
    obj.name = name
    obj.scale = (width, height, 1)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    shape = (image.size[0] / image.size[1]) / (width / height)
    for loop in obj.data.uv_layers.active.data:
        loop.uv = (loop.uv[0], 1 - (1 - loop.uv[1]) * min(shape, 1))


def rod(name, start, end, radius, mat, sides=20, end_radius=None):
    """A round bar between two points, which can narrow towards its end."""
    a, b = at(*start), at(*end)
    shape = bmesh.new()
    place = Matrix.Translation((a + b) / 2) @ (b - a).to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.create_cone(shape, cap_ends=True, segments=sides, radius1=radius, radius2=radius if end_radius is None else end_radius, depth=(b - a).length,
                          matrix=place, calc_uvs=False)
    shape.loops.layers.uv.new("surface")
    return finished(name, shape, mat, smooth_below=35)


def daylight():
    """The sky, with a warm low sun through the open roof."""
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    picture = nodes.new("ShaderNodeTexEnvironment")
    picture.image = bpy.data.images.load(str(SKY))
    links.new(picture.outputs["Color"], nodes["Background"].inputs["Color"])
    nodes["Background"].inputs["Strength"].default_value = 0.55
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.data.angle, sun.data.color = 3.2, math.radians(2.5), (1, 0.86, 0.68)
    # Matches SUN in stage.js, which casts the boy's shadow.
    sun.rotation_euler = (-at(-2.2, 4.2, 2.6)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(sun)


def surroundings(name, eye):
    """What the scene looks like in every direction from eye: the page's reflections."""
    scene = cycles(96)
    scene.cycles.use_denoising = True
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    bpy.context.collection.objects.link(camera)
    camera.data.type = "PANO"
    camera.data.panorama_type = "EQUIRECTANGULAR"
    camera.location = at(*eye)
    # The middle of the picture looks along the page's +x, as three.js expects.
    camera.rotation_euler = (math.radians(90), 0, math.radians(-90))
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = 512, 256
    scene.render.image_settings.file_format = "HDR"
    scene.render.filepath = str(MODELS / f"{name}-around.hdr")
    bpy.ops.render.render(write_still=True)


def cycles(samples):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.max_bounces = 5
    return scene


def light_map_uvs(objects):
    """Gives every object a second set of texture coordinates, sharing one sheet for the baked light."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.data = obj.data.copy() if obj.data.users > 1 else obj.data
        layer = obj.data.uv_layers.new(name="light")
        obj.data.uv_layers.active = layer
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, scale_to_bounds=False)
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.average_islands_scale()
    bpy.ops.object.mode_set(mode="OBJECT")
    for obj in objects:
        far = {i for i, slot in enumerate(obj.material_slots) if slot.material.name.startswith("far")}
        uvs = obj.data.uv_layers["light"].data
        for polygon in obj.data.polygons:
            if polygon.material_index in far:
                for loop in polygon.loop_indices:
                    uvs[loop].uv = uvs[loop].uv * FAR_DETAIL
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.select_all(action="SELECT")
    bpy.ops.uv.pack_islands(margin=2 / LIGHT_SIZE, rotate=False)
    bpy.ops.object.mode_set(mode="OBJECT")


def joined(objects):
    """One object to bake: Blender prepares the whole scene again for every object it bakes."""
    if any(obj.data.color_attributes for obj in objects):
        for obj in objects:
            if not obj.data.color_attributes:
                tint(obj, lambda point: 1.0)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    room = bpy.context.object
    room.name = "room"
    return room


@contextmanager
def as_paint(materials):
    """Metal scatters no light, so it would bake black. This makes everything non-metal for the while."""
    changed = []
    for mat in materials:
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                metallic = node.inputs["Metallic"]
                source = metallic.links[0].from_socket if metallic.is_linked else None
                changed.append((mat, metallic, metallic.default_value, source))
                for link in list(metallic.links):
                    mat.node_tree.links.remove(link)
                metallic.default_value = 0
    yield
    for mat, metallic, value, source in changed:
        metallic.default_value = value
        if source:
            mat.node_tree.links.new(source, metallic)


def bake_light(name, objects, samples):
    """Bakes sunlight and bounced light, without the surfaces' own colour, onto the shared sheet."""
    sheet = bpy.data.images.new("light", LIGHT_SIZE, LIGHT_SIZE, float_buffer=True)
    for mat in {slot.material for obj in objects for slot in obj.material_slots}:
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.name, node.image = "light", sheet
        mat.node_tree.nodes.active = node
    scene = cycles(samples)
    scene.render.bake.margin = 6
    with as_paint({slot.material for obj in objects for slot in obj.material_slots}):
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"})
    for mat in {slot.material for obj in objects for slot in obj.material_slots}:
        mat.node_tree.nodes.remove(mat.node_tree.nodes["light"])

    raw = ROOT / ".assets" / f"{name}-light.exr"
    sheet.filepath_raw, sheet.file_format = str(raw), "OPEN_EXR"
    sheet.save()
    save_light(name, raw)


def denoised(raw):
    """Runs a picture through Blender's denoiser, which only works on rendered pictures."""
    scene = bpy.data.scenes.new("denoise")
    camera = bpy.data.objects.new("denoise", bpy.data.cameras.new("denoise"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.render.resolution_x = scene.render.resolution_y = LIGHT_SIZE
    tree = bpy.data.node_groups.new("denoise", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    source, clean, out = (tree.nodes.new(kind) for kind in ("CompositorNodeImage", "CompositorNodeDenoise", "NodeGroupOutput"))
    source.image = bpy.data.images.load(str(raw))
    tree.links.new(source.outputs["Image"], clean.inputs["Image"])
    tree.links.new(clean.outputs["Image"], out.inputs["Image"])
    scene.compositing_node_group = tree
    target = raw.with_name(f"{raw.stem}-clean.exr")
    scene.render.image_settings.file_format = "OPEN_EXR"
    scene.render.filepath = str(target)
    bpy.ops.render.render(write_still=True, scene=scene.name)
    return bpy.data.images.load(str(target))


def save_light(name, raw):
    sheet = denoised(raw)
    # Squeezed into an ordinary picture: brightness is stored as its square root, up to LIGHT_RANGE.
    pixels = numpy.empty(LIGHT_SIZE * LIGHT_SIZE * 4, dtype=numpy.float32)
    sheet.pixels.foreach_get(pixels)
    light = pixels.reshape(-1, 4)
    print("light", [round(float(v), 2) for v in numpy.percentile(light[:, :3].max(axis=1), (5, 50, 95, 99.9))])
    light[:, :3] = numpy.sqrt(numpy.clip(light[:, :3] / LIGHT_RANGE, 0, 1))
    light[:, 3] = 1
    picture = bpy.data.images.new("light-out", LIGHT_SIZE, LIGHT_SIZE)
    picture.colorspace_settings.name = "Non-Color"
    picture.pixels.foreach_set(pixels)
    picture.filepath_raw = str(MODELS / f"{name}-light.webp")
    picture.file_format = "WEBP"
    picture.save(quality=88)


def export(name):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in meshes():
        obj.data.uv_layers.active_index = 0
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(MODELS / f"{name}.glb"), export_format="GLB", use_selection=True,
                              export_animations=False, export_image_format="WEBP", export_image_quality=80,
                              export_draco_mesh_compression_enable=True, export_vertex_color="ACTIVE")


def shrink_fine_maps():
    for image in bpy.data.images:
        if image.colorspace_settings.name == "Non-Color" and max(image.size) > FINE_MAP_SIZE:
            image.scale(FINE_MAP_SIZE, FINE_MAP_SIZE)
            image.pack()


def preview(name, eye, target, angle=50):
    scene = cycles(32)
    scene.cycles.use_denoising = True
    camera = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    bpy.context.collection.objects.link(camera)
    camera.data.angle = math.radians(angle)
    camera.location = at(*eye)
    camera.rotation_euler = (at(*target) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    scene.render.resolution_x, scene.render.resolution_y = 880, 500
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.5
    scene.render.filepath = str(ROOT / ".assets" / f"{name}.png")
    bpy.ops.render.render(write_still=True)


def finish(name, eye=(1.2, 2.3, 6.2), target=(0.1, 0.95, -1.0), middle=(0.2, 1.3, 0.4), angle=50, samples=64):
    daylight()
    print(name, "built in", round(time.process_time()), "s", flush=True)
    if "preview" in sys.argv:
        preview(name, eye, target, angle)
        return
    if "surroundings" in sys.argv:
        surroundings(name, middle)
        return
    shrink_fine_maps()
    print(name, "triangles", sum(len(p.vertices) - 2 for obj in meshes() for p in obj.data.polygons))
    baked = [obj for obj in meshes() if not any(word in obj.name for word in LIT_BY_PAGE)]
    for obj in baked:
        obj.data.uv_layers[0].name = "surface"
        for extra in list(obj.data.uv_layers)[1:]:
            obj.data.uv_layers.remove(extra)
    baked = [joined(baked)]
    steps = {"unwrap": lambda: light_map_uvs(baked), "bake": lambda: bake_light(name, baked, samples), "export": lambda: export(name)}
    if "export" in sys.argv:
        del steps["bake"]
    for step, run in steps.items():
        started = time.time()
        run()
        print(name, step, "took", round(time.time() - started), "s", flush=True)
