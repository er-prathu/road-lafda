"""Small tileable PBR textures, generated so they are original and reproducible: base colour, normal, ORM."""
import bpy
import numpy as np

SIZE = 512


def noise(rng, cells, size=SIZE):
    """Smooth noise that wraps at the edges."""
    grid = rng.random((cells, cells)).astype(np.float32)
    at = np.arange(size) * cells / size
    low = at.astype(int)
    t = (at - low).astype(np.float32)
    t = t * t * (3 - 2 * t)
    high = (low + 1) % cells
    rows = grid[low] * (1 - t)[:, None] + grid[high] * t[:, None]
    return rows[:, low] * (1 - t) + rows[:, high] * t


def fractal(rng, cells, octaves=4):
    total, weight = 0, 0
    for k in range(octaves):
        total = total + noise(rng, cells * 2 ** k) * 0.5 ** k
        weight += 0.5 ** k
    return total / weight


def image(name, rgb):
    out = bpy.data.images.new(name, SIZE, SIZE, alpha=False)
    rgba = np.ones((SIZE, SIZE, 4), dtype=np.float32)
    rgba[..., :3] = np.clip(rgb, 0, 1)
    out.pixels.foreach_set(rgba.ravel())
    out.pack()
    return out


def normal_from(height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.dstack((-dx, -dy, np.ones_like(height)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def make(kind, roughness, metallic):
    rng = np.random.default_rng(sum(map(ord, kind)))
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE  # y runs upward in Blender's pixel order
    fine = noise(rng, 180)
    broad = fractal(rng, 4)
    rough = np.full((SIZE, SIZE), roughness, np.float32)
    metal = np.full((SIZE, SIZE), metallic, np.float32)
    if kind == "plaster":
        value = 0.9 + (broad - 0.5) * 0.28 + (fine - 0.5) * 0.08
        streaks = np.clip(noise(rng, 36)[0][None, :] * 1.5 - 0.7, 0, 1) * fractal(rng, 3)
        value = value - streaks * 0.22
        peel = np.clip((fractal(rng, 6, 5) - 0.715) * 30, 0, 1)
        concrete = 0.6 + (noise(rng, 128) - 0.5) * 0.25
        base = np.dstack((value, value * 0.99, value * 0.965))
        base = base * (1 - peel[..., None]) + np.dstack((concrete, concrete * 0.96, concrete * 0.9)) * peel[..., None]
        height = fine * 0.35 - peel * 1.6 + broad * 0.6
        rough += (broad - 0.5) * 0.15
        strength = 1.6
    elif kind == "metal":
        value = 0.88 + (broad - 0.5) * 0.22 + (fine - 0.5) * 0.05
        rust = np.clip((fractal(rng, 9, 5) - 0.68) * 14, 0, 1)
        scratch = np.clip(noise(rng, 160)[0][None, :] * 4 - 3.2, 0, 1) * (noise(rng, 7) > 0.55)
        base = np.dstack((value, value, value)) + scratch[..., None] * 0.18
        base = base * (1 - rust[..., None]) + np.dstack((0.46 + fine * 0.2, 0.24 + fine * 0.1, 0.11 + fine * 0.05)) * rust[..., None]
        height = broad * 0.8 - rust * 0.7 + fine * 0.15
        rough = rough + rust * 0.4 + (broad - 0.5) * 0.25
        metal = metal * (1 - rust)
        strength = 1.0
    elif kind == "fabric":
        weave = (np.sin(x * SIZE * 0.8) * np.sin(y * SIZE * 0.8)) * 0.5 + 0.5
        folds = fractal(rng, 5)
        value = 0.9 + (folds - 0.5) * 0.3 + (weave - 0.5) * 0.08
        base = np.dstack((value, value, value))
        height = folds * 9 + weave * 0.4
        strength = 0.8
    elif kind == "asphalt":
        stones = noise(rng, 256)
        value = 0.27 + (stones - 0.5) * 0.2 + (broad - 0.5) * 0.12
        patch = np.clip((fractal(rng, 3) - 0.6) * 25, 0, 1)
        value = value - patch * 0.07
        cracks = np.clip(1 - np.abs(fractal(rng, 5) - 0.5) * 90, 0, 1) * (fractal(rng, 3) > 0.52)
        value = value - cracks * 0.12
        base = np.dstack((value, value * 0.99, value * 0.97))
        height = stones * 1.4 - cracks * 2 + broad
        rough += (broad - 0.5) * 0.12 - patch * 0.1
        strength = 1.3
    else:  # paver: interlocking footpath blocks
        cx, cy = x * 6, y * 6
        offset = (np.floor(cy) % 2) * 0.5
        gap = np.minimum(np.abs((cx + offset) % 1 - 0.5), np.abs(cy % 1 - 0.5))
        joint = np.clip((gap * -1 + 0.5 - 0.46) * 60 + 0, 0, 1)
        edge = np.maximum(np.abs((cx + offset) % 1 - 0.5), np.abs(cy % 1 - 0.5))
        joint = np.clip((edge - 0.45) * 40, 0, 1)
        tone = noise(rng, 6)[(np.floor(cy).astype(int) * 37) % SIZE, (np.floor(cx + offset).astype(int) * 53) % SIZE]
        value = 0.66 + (tone - 0.5) * 0.32 + (fine - 0.5) * 0.16 + (broad - 0.5) * 0.2 - joint * 0.3
        base = np.dstack((value, value * 0.96, value * 0.91))
        height = (1 - joint) * 2.5 + fine * 0.3
        strength = 1.4
    orm = np.dstack((np.ones_like(rough), rough, metal))
    return (image(f"TEX_{kind}_BC", base), image(f"TEX_{kind}_N", normal_from(height, strength)),
            image(f"TEX_{kind}_ORM", orm))
