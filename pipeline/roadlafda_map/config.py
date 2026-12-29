"""Region configuration and the projection from latitude/longitude to game metres."""

from dataclasses import dataclass
from functools import cached_property
from pathlib import Path

import numpy as np
import yaml
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[2]
PIPELINE = ROOT / "pipeline"


@dataclass(frozen=True)
class Region:
    id: str
    name: str
    crs: str
    origin_name: str
    origin_node: int
    lat: float
    lon: float
    half_size: float
    margin: float
    snapshot: Path
    overrides: Path

    @cached_property
    def _forward(self) -> Transformer:
        return Transformer.from_crs("EPSG:4326", self.crs, always_xy=True)

    @cached_property
    def _inverse(self) -> Transformer:
        return Transformer.from_crs(self.crs, "EPSG:4326", always_xy=True)

    @cached_property
    def origin_projected(self) -> tuple[float, float]:
        return self._forward.transform(self.lon, self.lat)

    @property
    def outer(self) -> float:
        return self.half_size + self.margin

    def project(self, lats, lons) -> list[tuple[float, float]]:
        """Return game (x, z): +x is grid east and -z is grid north."""
        east, north = self._forward.transform(list(lons), list(lats))
        e0, n0 = self.origin_projected
        return [(e - e0, -(n - n0)) for e, n in zip(east, north)]

    def unproject(self, xs, zs) -> tuple[np.ndarray, np.ndarray]:
        e0, n0 = self.origin_projected
        lon, lat = self._inverse.transform(np.asarray(xs) + e0, n0 - np.asarray(zs))
        return np.asarray(lat), np.asarray(lon)

    def bbox(self, pad: float = 50.0) -> tuple[float, float, float, float]:
        """South, west, north, east covering the outer square."""
        h = self.outer + pad
        lat, lon = self.unproject([-h, h, h, -h], [-h, -h, h, h])
        return float(lat.min()), float(lon.min()), float(lat.max()), float(lon.max())

    def inverse_fit(self) -> dict:
        """Quadratic x,z -> lat,lon so the browser needs no projection library."""
        grid = np.linspace(-self.outer, self.outer, 21)
        x, z = (a.ravel() for a in np.meshgrid(grid, grid))
        lat, lon = self.unproject(x, z)
        # Work in kilometres to keep the fit well conditioned.
        terms = np.stack([np.ones_like(x), x, z, x * x, x * z, z * z], axis=1)
        scale = np.array([1, 1e-3, 1e-3, 1e-6, 1e-6, 1e-6])
        fit_lat = np.linalg.lstsq(terms * scale, lat - self.lat, rcond=None)[0] * scale
        fit_lon = np.linalg.lstsq(terms * scale, lon - self.lon, rcond=None)[0] * scale
        back = np.array(self.project(terms @ fit_lat + self.lat, terms @ fit_lon + self.lon))
        error = float(np.hypot(back[:, 0] - x, back[:, 1] - z).max())
        return {
            "lat": [float(f"{v:.10e}") for v in fit_lat],
            "lon": [float(f"{v:.10e}") for v in fit_lon],
            "maxErrorM": round(error, 4),
        }


def load_region(region_id: str) -> Region:
    raw = yaml.safe_load((PIPELINE / "regions" / f"{region_id}.yaml").read_text("utf-8"))
    o = raw["origin"]
    return Region(
        id=raw["id"], name=raw["name"], crs=raw["crs"],
        origin_name=o["name"], origin_node=o["osm_node"], lat=o["lat"], lon=o["lon"],
        half_size=float(raw["half_size_m"]), margin=float(raw["margin_m"]),
        snapshot=PIPELINE / "snapshots" / raw["snapshot"],
        overrides=PIPELINE / "overrides" / f"{region_id}.yaml",
    )
