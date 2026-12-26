"""Infer candidate covered agricultural structures, never legal land use."""
from pathlib import Path
from math import hypot, atan2, dist
from json import loads,dumps
import sys
sys.path.insert(0,'.local-tools/geo')
from shapely.geometry import Polygon

folder=Path(__file__).resolve().parents[1]/'assets/map'
homes=loads((folder/'homes.json').read_text())
plots=[]
for index,p in enumerate(homes):
    poly=Polygon(p)
    rect=poly.minimum_rotated_rectangle
    x,z=rect.centroid.coords[0]
    if -225<x<219 and -192<z<344 or 208<x<525 and -380<z<2:continue
    q=rect.exterior.coords
    order=sorted(range(2),key=lambda i:dist(q[i],q[i+1]))
    w,length=[dist(q[i],q[i+1]) for i in order]
    if length<33 or length/w<1.56 or w<5.4 or poly.area/rect.area<.88:continue
    j=order[1]
    bearing=atan2(q[j+1][1]-q[j][1],q[j+1][0]-q[j][0])
    plots.append(dict(index=index,x=round(x,2),z=round(z,2),angle=round(bearing,5),length=round(length,2),width=round(w,2)))
(folder/'plots.json').write_text(dumps(plots,separators=(',',':')))
print(len(plots),'candidate agricultural structures')
