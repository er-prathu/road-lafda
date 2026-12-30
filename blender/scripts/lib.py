"""Shared helpers for the asset scripts. Blender axes: Z up, vehicle nose +Y, metres.

Few materials, many colours: a part's colour is stored per vertex and multiplied over its material,
together with baked ambient occlusion and ground dirt."""
import math
import pathlib
import random

import bmesh
import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

import textures

TEXTURE_DIR = pathlib.Path(__file__).resolve().parent.parent / "textures"


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def linear(colour):
    """sRGB hex to linear RGB."""
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
                 for c in (((colour >> s) & 255) / 255 for s in (16, 8, 0)))


# name: (roughness, metallic, extras)
MATERIALS = {
    "Paint": (0.32, 0.25, {"coat": 1.0}),
    "Glass": (0.04, 0.0, {"alpha": 0.62, "colour": 0x16232F}),
    "Matte": (0.72, 0.0, {}),
    "Chrome": (0.22, 1.0, {}),
    "LampFront": (0.15, 0.0, {"emission": (0xFFF1CF, 0.22)}),
    "LampRear": (0.2, 0.0, {"emission": (0x5A0606, 0.45)}),
    "Plaster": (0.9, 0.0, {"texture": "plaster", "tile": 3.0}),
    "PaintedMetal": (0.55, 0.3, {"texture": "metal", "tile": 1.2}),
    "Fabric": (0.92, 0.0, {"texture": "fabric", "tile": 0.6}),
    "Asphalt": (0.95, 0.0, {"texture": "asphalt", "tile": 4.2}),
    "Paver": (0.9, 0.0, {"texture": "paver", "tile": 1.35}),
    "Signs": (0.65, 0.0, {"image": "signs.png"}),
    "Plate": (0.45, 0.0, {"image": "plates.png"}),
    "Collision": (1.0, 0.0, {}),
}


def material(name):
    full = f"MAT_{name}"
    found = bpy.data.materials.get(full)
    if found:
        return found
    roughness, metallic, extra = MATERIALS[name]
    mat = bpy.data.materials.new(full)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")

    def image_node(image, data=False):
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        if data:
            image.colorspace_settings.name = "Non-Color"
        return node

    colour = linear(extra["colour"]) if "colour" in extra else (1, 1, 1)
    bsdf.inputs["Base Color"].default_value = (*colour, 1)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "coat" in extra:
        bsdf.inputs["Coat Weight"].default_value = extra["coat"]
        bsdf.inputs["Coat Roughness"].default_value = 0.06
    if "alpha" in extra:
        bsdf.inputs["Alpha"].default_value = extra["alpha"]
        mat.surface_render_method = "BLENDED"
    if "emission" in extra:
        bsdf.inputs["Emission Color"].default_value = (*linear(extra["emission"][0]), 1)
        bsdf.inputs["Emission Strength"].default_value = extra["emission"][1]
    if "image" in extra:
        picture = bpy.data.images.load(str(TEXTURE_DIR / extra["image"]))
        tree.links.new(image_node(picture).outputs["Color"], bsdf.inputs["Base Color"])
    if "texture" in extra:
        base, normal, orm = textures.make(extra["texture"], roughness, metallic)
        tree.links.new(image_node(base).outputs["Color"], bsdf.inputs["Base Color"])
        split = tree.nodes.new("ShaderNodeSeparateColor")
        tree.links.new(image_node(orm, True).outputs["Color"], split.inputs["Color"])
        tree.links.new(split.outputs["Green"], bsdf.inputs["Roughness"])
        tree.links.new(split.outputs["Blue"], bsdf.inputs["Metallic"])
        bump = tree.nodes.new("ShaderNodeNormalMap")
        tree.links.new(image_node(normal, True).outputs["Color"], bump.inputs["Color"])
        tree.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


class Builder:
    """Collects parts into one object. Each part is wound outward on its own, so open panels work too."""

    def __init__(self, lean=False):
        self.lean = lean
        self.verts, self.faces, self.mats, self.tints, self.uvs, self.materials = [], [], [], [], [], []

    def _slot(self, name):
        if name not in self.materials:
            self.materials.append(name)
        return self.materials.index(name)

    def solid(self, points, faces, mat, tint=0xFFFFFF, outward=None, uvs=None):
        """`mat` and `tint` may be one value or one per face. Closed parts are turned outward by their
        volume; an open panel needs `outward`, a direction its front should face."""
        points = [Vector(p) for p in points]
        if outward is None:
            volume = 0.0
            for face in faces:
                for i in range(1, len(face) - 1):
                    volume += points[face[0]].dot(points[face[i]].cross(points[face[i + 1]]))
            flip = volume < 0
        else:
            a, b, c = (points[i] for i in faces[0][:3])
            flip = (b - a).cross(c - a).dot(Vector(outward)) < 0
        start = len(self.verts)
        self.verts.extend(points)
        for i, face in enumerate(faces):
            order = face[::-1] if flip else face
            self.faces.append([start + v for v in order])
            self.mats.append(self._slot(mat[i] if isinstance(mat, list) else mat))
            self.tints.append(tint[i] if isinstance(tint, list) else tint)
            own = uvs[i] if uvs else None
            self.uvs.append(own[::-1] if own and flip else own)

    def box(self, centre, size, mat, tint=0xFFFFFF, turn=(0, 0, 0), bevel=0.0, cuts=0, segments=2):
        if self.lean:
            segments = 1
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        if cuts:
            bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cuts, use_grid_fill=True)
        if bevel:
            bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.5], offset=min(bevel, min(size) * 0.45), offset_type="OFFSET",
                            segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)
        from mathutils import Euler
        rot = Euler(turn).to_matrix()
        bm.verts.index_update()
        points = [Vector(centre) + rot @ v.co for v in bm.verts]
        faces = [[v.index for v in f.verts] for f in bm.faces]
        bm.free()
        self.solid(points, faces, mat, tint)

    def loft(self, rings, mat, tint=0xFFFFFF, caps=True, pick=None):
        """Join equal-length closed rings. `pick(i, j)` may return (material, tint) for a strip."""
        n = len(rings[0])
        points = [p for ring in rings for p in ring]
        faces, mats, tints = [], [], []
        for i in range(len(rings) - 1):
            for j in range(n):
                k = (j + 1) % n
                a, b, c, d = i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j
                faces += [(a, b, c), (a, c, d)]
                chosen = pick(i, j) if pick else (mat, tint)
                mats += [chosen[0]] * 2
                tints += [chosen[1]] * 2
        if caps:
            faces += [tuple(range(n - 1, -1, -1)), tuple(range((len(rings) - 1) * n, len(rings) * n))]
            mats += [mat] * 2
            tints += [tint] * 2
        self.solid(points, faces, mats, tints)

    def panel(self, rows, mat, outward, tint=0xFFFFFF):
        """A single-sided sheet through a grid of points."""
        width = len(rows[0])
        faces = []
        for i in range(len(rows) - 1):
            for j in range(width - 1):
                a = i * width + j
                faces.append((a, a + 1, a + width + 1, a + width))
        self.solid([p for row in rows for p in row], faces, mat, tint, outward=outward)

    def quad(self, points, mat, outward, row=None, rows=16, tint=0xFFFFFF, span=(0.0, 1.0)):
        """`points` run bottom-left, bottom-right, top-right, top-left as seen from the front.
        `row` picks a strip of a sign atlas."""
        uvs = None
        if row is not None:
            low, high = 1 - (row + 1) / rows, 1 - row / rows
            uvs = [[(span[0], low), (span[1], low), (span[1], high), (span[0], high)]]
        self.solid(points, [(0, 1, 2, 3)], mat, tint, outward=outward, uvs=uvs)

    def cylinder(self, centre, radius, depth, mat, tint=0xFFFFFF, axis="z", segments=20, bevel=0.0):
        h = depth / 2
        b = min(bevel, radius * 0.4, h * 0.8)
        profile = [(-h, radius - b), (-h + b, radius), (h - b, radius), (h, radius - b)] if b else \
            [(-h, radius), (h, radius)]
        self.lathe(centre, [(-h, 0.0005)] + profile + [(h, 0.0005)], mat, tint, axis, segments)

    def lathe(self, centre, profile, mat, tint=0xFFFFFF, axis="z", segments=24, closed=False):
        """Spin (offset along the axis, radius) pairs. `closed` joins the last pair to the first (a tyre)."""
        if self.lean:
            segments = min(segments, 14)
        def point(a, offset, r):
            u, v = math.cos(a) * r, math.sin(a) * r
            local = {"x": (offset, u, v), "y": (v, offset, u), "z": (u, v, offset)}[axis]
            return Vector(centre) + Vector(local)
        pts = [point(i / segments * math.tau, o, r) for o, r in profile for i in range(segments)]
        rows, n = len(profile), segments
        faces = []
        for k in range(rows if closed else rows - 1):
            next_row = (k + 1) % rows
            for i in range(n):
                j = (i + 1) % n
                faces.append((k * n + i, k * n + j, next_row * n + j, next_row * n + i))
        if not closed:
            faces += [tuple(range(n - 1, -1, -1)), tuple(range((rows - 1) * n, rows * n))]
        self.solid(pts, faces, mat, tint)

    def tube(self, path, radius, mat, tint=0xFFFFFF, segments=6, loop=False):
        """A round rod along a path of points."""
        if self.lean:
            segments = min(segments, 4)
        path = [Vector(p) for p in path]
        rings, side = [], None
        for i, p in enumerate(path):
            before = path[i - 1] if i or loop else p
            after = path[(i + 1) % len(path)] if i < len(path) - 1 or loop else p
            along = (after - before).normalized()
            if side is None:
                side = along.orthogonal().normalized()
            side = (side - along * side.dot(along)).normalized()
            up = along.cross(side)
            rings.append([p + (side * math.cos(a) + up * math.sin(a)) * radius
                          for a in (k / segments * math.tau for k in range(segments))])
        if loop:
            rings.append(rings[0])
        self.loft(rings, mat, tint, caps=not loop)

    def object(self, name, location=(0, 0, 0), smooth=38):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([v - Vector(location) for v in self.verts], [], self.faces)
        for mat in self.materials:
            mesh.materials.append(material(mat))
        for polygon, index in zip(mesh.polygons, self.mats):
            polygon.material_index = index
            polygon.use_smooth = True
        mesh.update()
        uv_layer = mesh.uv_layers.new(name="UVMap")
        colours = mesh.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        for f, polygon in enumerate(mesh.polygons):
            name_of = self.materials[self.mats[f]]
            tile = MATERIALS[name_of][2].get("tile", 1.0)
            normal = polygon.normal
            axis = max(range(3), key=lambda k: abs(normal[k]))
            u, v = [(1, 2), (0, 2), (0, 1)][axis]
            rgb = linear(self.tints[f])
            for k, loop in enumerate(polygon.loop_indices):
                co = self.verts[mesh.loops[loop].vertex_index]
                uv_layer.data[loop].uv = self.uvs[f][k] if self.uvs[f] else (co[u] / tile, co[v] / tile)
                colours.data[loop].color = (*rgb, 1)
        mesh.color_attributes.active_color = colours
        mesh.set_sharp_from_angle(angle=math.radians(smooth))
        obj = bpy.data.objects.new(name, mesh)
        obj.location = location
        bpy.context.scene.collection.objects.link(obj)
        return obj


def bake(objects, occluders, reach=0.45, strength=0.7, ground=True, dirt=0.0, grime=0.08, rays=18):
    """Multiply ambient occlusion, dirt near the ground and a little unevenness into the vertex colours.
    Deterministic: the same script gives the same file."""
    verts, faces = [], []
    for obj in occluders:
        offset = len(verts)
        verts += [obj.matrix_world @ v.co for v in obj.data.vertices]
        faces += [[offset + i for i in p.vertices] for p in obj.data.polygons
                  if obj.data.materials[p.material_index].name != "MAT_Glass"]
    if ground:
        start = len(verts)
        verts += [Vector(c) for c in ((-30, -30, -0.002), (30, -30, -0.002), (30, 30, -0.002), (-30, 30, -0.002))]
        faces.append([start, start + 1, start + 2, start + 3])
    tree = BVHTree.FromPolygons(verts, faces)
    rng = random.Random(7)
    hemisphere = []
    while len(hemisphere) < rays:
        v = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
        if 0.1 < v.length <= 1:
            hemisphere.append(v.normalized())
    bpy.context.view_layer.update()
    for obj in objects:
        mesh = obj.data
        colours = mesh.color_attributes["Col"]
        cache = {}
        normals = [n.vector.copy() for n in mesh.corner_normals]
        for loop in mesh.loops:
            normal = normals[loop.index]
            at = obj.matrix_world @ mesh.vertices[loop.vertex_index].co
            key = (round(at.x, 3), round(at.y, 3), round(at.z, 3), round(normal.x, 1), round(normal.y, 1),
                   round(normal.z, 1))
            shade = cache.get(key)
            if shade is None:
                hits = 0.0
                origin = at + normal * 0.012
                for direction in hemisphere:
                    if direction.dot(normal) < 0:
                        direction = -direction
                    found = tree.ray_cast(origin, direction, reach)
                    if found[0] is not None:
                        hits += 1 - 0.5 * found[3] / reach
                shade = 1 - strength * hits / rays
                shade *= 1 + noise.noise(at * 1.7) * grime
                if dirt and at.z < 1.0:
                    low = max(0.0, 1 - at.z / (0.55 + 0.45 * noise.noise(Vector((at.x * 2.3, at.y * 2.3, 0)))))
                    shade *= 1 - dirt * low
                cache[key] = shade = min(1.0, max(0.12, shade))
            colour = colours.data[loop.index].color
            colours.data[loop.index].color = (colour[0] * shade, colour[1] * shade, colour[2] * shade, 1)


def empty(name, location):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    obj.empty_display_size = 0.1
    bpy.context.scene.collection.objects.link(obj)
    return obj


def collision_box(name, centre, size):
    builder = Builder()
    builder.box(centre, size, "Collision")
    return builder.object(name)


def export(path):
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True, export_apply=True,
                              export_cameras=False, export_lights=False, export_vertex_color="ACTIVE",
                              export_image_format="WEBP", export_image_quality=85)
