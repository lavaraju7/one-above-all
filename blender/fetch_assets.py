"""Downloads the free source assets (CC0) the scenes are built from into .assets/, which git ignores.
Run: python blender/fetch_assets.py
"""
import hashlib
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ASSETS = Path(__file__).resolve().parent.parent / ".assets"
API = "https://api.polyhaven.com/files/"
MODELS = """sofa_03 modern_arm_chair_01 Television_01 television_02 modern_wooden_cabinet modern_coffee_table_01
wooden_bookshelf_worn book_encyclopedia_set_01 binder_notebook potted_plant_01 potted_plant_04 desk_lamp_arm_01
modern_ceiling_lamp_01 metal_toolbox metal_tool_chest adjustable_wrench WoodenTable_01 dining_chair_02 side_table_01
ornate_mirror_01 vintage_day_bed vintage_suitcase street_lamp_01 modular_street_seating planter_box_01""".split()
TEXTURES = "laminate_floor_02 asphalt_02 concrete_pavement brick_wall_006 clay_roof_tiles dirty_carpet".split()
SKY = "kloofendal_48d_partly_cloudy_puresky"


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response:
        return response.read()


def save(entry, target):
    if target.exists() and hashlib.md5(target.read_bytes()).hexdigest() == entry["md5"]:
        return
    data = fetch(entry["url"])
    if hashlib.md5(data).hexdigest() != entry["md5"]:
        raise ValueError(f"{target.name} did not arrive intact")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def fetch_model(name):
    gltf = json.loads(fetch(API + name))["gltf"]["1k"]["gltf"]
    folder = ASSETS / "polyhaven" / name
    save(gltf, folder / f"{name}.gltf")
    for path, entry in gltf["include"].items():
        target = (folder / path).resolve()
        if folder.resolve() not in target.parents:
            raise ValueError(f"unexpected path {path}")
        save(entry, target)


def fetch_texture(name):
    maps = json.loads(fetch(API + name))
    for kind in ("Diffuse", "nor_gl", "arm"):
        save(maps[kind]["1k"]["jpg"], ASSETS / "polyhaven" / name / f"{kind}.jpg")


def fetch_sky(name):
    save(json.loads(fetch(API + name))["hdri"]["2k"]["hdr"], ASSETS / "polyhaven" / f"{name}.hdr")


def main():
    jobs = [(fetch_model, name) for name in MODELS] + [(fetch_texture, name) for name in TEXTURES] + [(fetch_sky, SKY)]
    failed = 0
    with ThreadPoolExecutor(6) as pool:
        for (_, name), future in [(job, pool.submit(*job)) for job in jobs]:
            try:
                future.result()
            except Exception as error:
                failed += 1
                print(f"{name}: {error}", file=sys.stderr)
    print(f"{len(jobs) - failed} of {len(jobs)} ready in {ASSETS}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
