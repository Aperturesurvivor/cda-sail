from pyproj import Transformer
ll2utm=Transformer.from_crs(4326,26911,always_xy=True); merc2utm=Transformer.from_crs(3857,26911,always_xy=True); utm2merc=Transformer.from_crs(26911,3857,always_xy=True)
E0,N0=[round(v) for v in ll2utm.transform(-116.772,47.655)]   # world origin
HALF={0:4096,1:16384,2:50000}
