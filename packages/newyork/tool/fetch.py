"""The map of a city out of the open Overture Maps release: python fetch.py <folder> [type ...]. New York, or `CITY=paris` of ../../cities/places."""
import sys,os,pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc
from concurrent.futures import ThreadPoolExecutor
from place import CITY,REACH,box
OUT=sys.argv[1]
REL="2026-12-16.0";B=(-74.23,40.52,-73.71,40.94)
# Houses and streets only where one can come near them; land and water as far as one sees.
if CITY: B,NEAR=box(20600),box(REACH+300)
else: NEAR=B
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=os.environ["HTTPS_PROXY"],tls_ca_file_path="/root/.ccr/ca-bundle.crt")
def get(theme,typ,cols,name=None):
    B=box(75000) if name else globals()["NEAR" if theme in ("buildings","transportation") or typ=="infrastructure" else "B"]
    base=f"overturemaps-us-west-2/release/{REL}/theme={theme}/type={typ}"
    files=[f.path for f in s3.get_file_info(fs.FileSelector(base)) if f.path.endswith("parquet")]
    def one(p):
        f=pq.ParquetFile(s3.open_input_file(p));md=f.metadata;names={md.row_group(0).column(i).path_in_schema:i for i in range(md.num_columns)}
        out=[]
        for g in range(md.num_row_groups):
            r=md.row_group(g);s=lambda k:r.column(names["bbox."+k]).statistics
            if s("xmin").min>B[2] or s("xmax").max<B[0] or s("ymin").min>B[3] or s("ymax").max<B[1]:continue
            have=[c for c in cols if c in f.schema_arrow.names]
            t=f.read_row_group(g,columns=have)
            b=t["bbox"].combine_chunks();x=lambda k:pc.struct_field(b,k)
            m=pc.and_(pc.and_(pc.less(x("xmin"),B[2]),pc.greater(x("xmax"),B[0])),pc.and_(pc.less(x("ymin"),B[3]),pc.greater(x("ymax"),B[1])))
            t=t.filter(m)
            if t.num_rows: out.append(t)
        return out
    with ThreadPoolExecutor(12) as ex: r=[t for l in ex.map(one,files) for t in l]
    t=pa.concat_tables(r,promote_options="permissive");pq.write_table(t,f"{OUT}/{name or typ}.parquet",compression="zstd")
    print(theme,typ,len(files),"files",t.num_rows,os.path.getsize(f"{OUT}/{name or typ}.parquet")>>20,"MB",flush=True)
A=["id","geometry","bbox","subtype","class","names"]
J={"building":("buildings",A+["height","min_height","num_floors","has_parts","roof_shape","roof_height","facade_material","facade_color","roof_color","roof_direction","is_underground","sources"]),
"building_part":("buildings",A+["building_id","height","min_height","num_floors","roof_shape","roof_height","is_underground","facade_material","facade_color","roof_color","roof_direction"]),
"water":("base",A+["is_salt","is_intermittent"]),"land_use":("base",A+["source_tags"]),"land":("base",A),"land_cover":("base",A+["cartography"]),"infrastructure":("base",A+["height","level"]),
"segment":("transportation",A+["subclass","road_flags","width_rules","level_rules","road_surface","access_restrictions"])}
# What covers the land beyond the map, for far.py; only when asked for. The water only for a place by the sea.
FAR={"far_cover":("base","land_cover",["geometry","bbox","subtype","cartography"]),"far_water":("base","water",["geometry","bbox","subtype","class"])}
for k in sys.argv[2:] or J:
    if k in FAR: get(*FAR[k],k)
    else: get(J[k][0],k,J[k][1])
