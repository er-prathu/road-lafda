"""Rebuilds every asset. Run through `npm run assets:build`, or:
blender --background --factory-startup --python blender/scripts/build.py -- [names...]"""
import importlib
import json
import pathlib
import sys

import bpy

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path[:0] = [str(HERE), str(HERE / "assets")]
import lib  # noqa: E402

ASSETS = {  # module: GLB name
    "hatchback": "veh-hatchback",
    "rickshaw": "veh-rickshaw",
    "tempo": "veh-tempo",
    "vadapav": "env-vadapav",
    "building_kit": "bld-kit",
    "props": "env-props",
    "person": "env-person",
    "traffic": "veh-traffic",
}


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    wanted = [a for a in args if not a.startswith("-")] or list(ASSETS)
    out = ROOT / "blender" / "exports"
    sources = ROOT / "blender" / "sources"
    for folder in (out, sources):
        folder.mkdir(parents=True, exist_ok=True)
    spec = json.loads((ROOT / "content" / "vehicles" / "hatchback.json").read_text())
    for module in wanted:
        if not (HERE / "assets" / f"{module}.py").exists():
            continue
        lib.reset()
        importlib.import_module(module).build(spec)
        stem = ASSETS[module]
        lib.export(out / f"{stem}.glb")
        bpy.ops.wm.save_as_mainfile(filepath=str(sources / f"{stem}.blend"), compress=True)
        print(f"BUILT {stem}")


main()
