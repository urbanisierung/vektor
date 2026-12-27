"""The map around a circuit out of the open Overture Maps release, for country.py.

    /tmp/fv/bin/pip install pyarrow scipy shapely
    /tmp/fv/bin/python crates/formula/tool/fetch.py spielberg /tmp/map      # half a minute, 25 MB
    ... fetch.py saopaulo /tmp/map tower lake   # only where a json has "city" or "lakes": high buildings up to 14 km away, all water

`RELEASE`: Overture keeps only the newest two.
"""

import json
import os
import pathlib
import sys
from concurrent.futures import ThreadPoolExecutor

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as fs
import pyarrow.parquet as pq

RELEASE = "2026-12-16.0"
NEAR, FAR = 3400, 41000  # metres to each side
KINDS = {
    "building": ("buildings", ["height", "num_floors"], NEAR),
    "water": ("base", [], NEAR),
    "land_use": ("base", [], NEAR),
    "land": ("base", [], NEAR),
    "infrastructure": ("base", [], NEAR),
    "segment": ("transportation", ["subclass"], NEAR),
    "land_cover": ("base", ["cartography"], FAR),
}
# Not fetched unless asked for.
EXTRA = {"tower": ("buildings", ["height", "num_floors"], 14000), "lake": ("base", [], FAR)}
TYPES = {"tower": "building", "lake": "water"}
HIGH = 27  # metres of a tower


def main():
    name, out = sys.argv[1], pathlib.Path(sys.argv[2]) / sys.argv[1]
    out.mkdir(parents=True, exist_ok=True)
    tracks = pathlib.Path(__file__).resolve().parent.parent / "tracks"
    where = json.loads((tracks / f"{name}.place.json").read_text())
    s3 = fs.S3FileSystem(
        anonymous=True,
        region="us-west-2",
        proxy_options=os.environ.get("HTTPS_PROXY"),
        tls_ca_file_path=os.environ.get("SSL_CERT_FILE"),
    )

    def get(kind):
        theme, more, reach = {**KINDS, **EXTRA}[kind]
        east, north = reach / where["metresEast"], reach / where["metresNorth"]
        box = {
            "xmin": where["lon"] - east,
            "xmax": where["lon"] + east,
            "ymin": where["lat"] - north,
            "ymax": where["lat"] + north,
        }
        base = f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={TYPES.get(kind, kind)}"
        files = [f.path for f in s3.get_file_info(fs.FileSelector(base)) if f.path.endswith("parquet")]

        def one(path):
            file = pq.ParquetFile(s3.open_input_file(path))
            meta = file.metadata
            index = {meta.row_group(0).column(i).path_in_schema: i for i in range(meta.num_columns)}
            for g in range(meta.num_row_groups):
                s = lambda k: meta.row_group(g).column(index["bbox." + k]).statistics
                if s("xmin").min > box["xmax"] or s("xmax").max < box["xmin"]:
                    continue
                if s("ymin").min > box["ymax"] or s("ymax").max < box["ymin"]:
                    continue
                wanted = [c for c in ["geometry", "bbox", "subtype", "class", *more] if c in file.schema_arrow.names]
                t = file.read_row_group(g, columns=wanted)
                b = lambda k: pc.struct_field(t["bbox"].combine_chunks(), k)
                x = pc.and_(pc.less(b("xmin"), box["xmax"]), pc.greater(b("xmax"), box["xmin"]))
                y = pc.and_(pc.less(b("ymin"), box["ymax"]), pc.greater(b("ymax"), box["ymin"]))
                t = t.filter(pc.and_(x, y))
                yield t.filter(pc.greater(t["height"], HIGH)) if kind == "tower" else t

        with ThreadPoolExecutor(12) as pool:
            found = [t for ts in pool.map(lambda p: list(one(p)), files) for t in ts]
        table = pa.concat_tables(found, promote_options="permissive")
        pq.write_table(table, out / f"{kind}.parquet", compression="zstd")
        print(kind, table.num_rows, flush=True)

    for kind in sys.argv[3:] or KINDS:
        get(kind)


if __name__ == "__main__":
    main()
