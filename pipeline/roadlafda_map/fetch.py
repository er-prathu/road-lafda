"""Stage 1: download a raw OpenStreetMap snapshot. Run by hand, never during a build."""

import hashlib
import json
import urllib.parse
import urllib.request
from datetime import datetime, timezone

from .config import Region

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

QUERY = """[out:json][timeout:90][bbox:{bbox}];
(
  way[highway];
  way[railway];
  way[waterway];
  way[building];
  way[natural=water];
  way[landuse~"^(reservoir|basin)$"];
  relation[building];
  relation[natural=water];
  relation[type=restriction];
  node[railway~"^(station|halt)$"];
  node[highway=traffic_signals];
  node[place][name];
  nwr[amenity~"^(place_of_worship|school|college|hospital|bus_station|townhall|police|post_office|marketplace|library)$"][name];
);
out body geom;
"""


def meta_path(region: Region):
    return region.snapshot.with_suffix(".meta.json")


def fetch(region: Region) -> None:
    query = QUERY.format(bbox=",".join(f"{v:.6f}" for v in region.bbox()))
    body = urllib.parse.urlencode({"data": query}).encode()
    errors = []
    for url in ENDPOINTS:
        request = urllib.request.Request(url, body, {"User-Agent": "game-map-pipeline/0.1"})
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                raw = response.read()
            data = json.loads(raw)
            # Overpass reports timeouts as HTTP 200 with a remark and partial data.
            if data.get("remark"):
                raise RuntimeError(data["remark"])
            if not data["elements"]:
                raise RuntimeError("no elements returned")
        except Exception as error:  # try the next mirror, then report every failure
            errors.append(f"{url}: {error}")
            continue
        region.snapshot.parent.mkdir(parents=True, exist_ok=True)
        region.snapshot.write_bytes(raw)
        meta = {
            "source": "OpenStreetMap via Overpass API",
            "licence": "Open Database License (ODbL) 1.0",
            "attribution": "© OpenStreetMap contributors",
            "endpoint": url,
            "fetchedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "osmDataTimestamp": data["osm3s"]["timestamp_osm_base"],
            "elements": len(data["elements"]),
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
            "query": query,
        }
        meta_path(region).write_text(
            json.dumps(meta, indent=2, ensure_ascii=False) + "\n", "utf-8", newline="\n"
        )
        print(f"Saved {len(data['elements'])} elements, {len(raw) / 1e6:.2f} MB, "
              f"OSM data from {meta['osmDataTimestamp']}")
        return
    raise SystemExit("Download failed; nothing was changed.\n" + "\n".join(errors))


def load_snapshot(region: Region) -> tuple[list[dict], dict]:
    raw = region.snapshot.read_bytes()
    meta = json.loads(meta_path(region).read_text("utf-8"))
    if hashlib.sha256(raw).hexdigest() != meta["sha256"]:
        raise SystemExit(f"{region.snapshot.name} does not match its checksum. Fetch it again.")
    return json.loads(raw)["elements"], meta
