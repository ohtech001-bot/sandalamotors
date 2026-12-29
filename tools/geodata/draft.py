"""Run via background Blender. Export a review copy only, never change edits.json."""
from pathlib import Path
from hashlib import sha256
import json
import math
import re
import sys
import bpy

ROOT=Path(__file__).resolve().parents[2]
HERE=ROOT/'tools/geodata'
WORLD=ROOT/'assets/geodata/world.json'
EDITS=HERE/'edits.json'

def export(scene):
    for key,path in [('world_sha256',WORLD),('edits_sha256',EDITS)]:
        if scene.get(key)!=sha256(path.read_bytes()).hexdigest():
            raise ValueError('Source changed since the scene was built. Rebase changes on a fresh inspection scene.')
    world=json.loads(WORLD.read_text(encoding='utf-8'))
    draft=json.loads(EDITS.read_text(encoding='utf-8'))
    index={layer:{q['id']:q for q in world[layer]} for layer in ('roads','buildings','landmarks')}
    fields={'roads':{'width':'width','surface':'surface'},
            'buildings':{'height_estimate':'height','model':'model'},
            'landmarks':{'scale':'scale','rotation':'rotation','model':'model'}}
    seen=set()
    for obj in scene.objects:
        layer=obj.get('overlay')
        if not layer:continue
        id=obj.get('id','')
        if (layer,id) in seen:raise ValueError('Duplicate editable object '+obj.name)
        seen.add((layer,id))
        if layer=='spawn':
            candidate=[round(obj.location.x,2),round(-obj.location.y,2),round(obj.rotation_euler.z,6)]
            if any(abs(a-b)>.00001 for a,b in zip(candidate,world['spawn'])):
                draft['spawn']=candidate
            continue
        current=index[layer][id]
        for attr,key in fields[layer].items():
            val=obj[attr]
            old=current.get(key,'')
            if isinstance(old,(float,int)):
                if not math.isfinite(val):raise ValueError(key)
                if math.isclose(old,val,abs_tol=1e-5):continue
                if key!='rotation' and val<=0:raise ValueError(key+' must be positive')
                if key=='width' and not 1<=val<=21:raise ValueError('Invalid width')
                val=round(val,6)
            elif val==old:continue
            if key=='surface' and val not in ('dirt','gravel','asphalt','path'):
                raise ValueError('Unknown road surface')
            if key=='model' and val and not re.fullmatch(r'assets/landmarks/[A-Za-z0-9_-]+\.gl(?:b|tf)',val):
                raise ValueError('Use a self-contained local exterior')
            if layer=='roads' and (':' in id or id+':1' in index[layer]):
                raise ValueError('Review the full split way directly in edits.json')
            draft[layer].setdefault(id,{})[key]=val
    for layer,items in index.items():
        if any((layer,id) not in seen for id in items):raise ValueError('Missing editable object in '+layer)
    if ('spawn','') not in seen:raise ValueError('Ride start marker missing')
    return draft

def main():
    scene=bpy.context.scene
    draft=export(scene)
    original=json.loads(EDITS.read_text(encoding='utf-8'))
    if '--test' in sys.argv:
        assert original==draft
        tower=next(o for o in scene.objects if o.get('overlay')=='buildings')
        tower['height_estimate']=11.25
        start=scene.objects['Ride start']
        start.location.y+=8
        candidate=export(scene)
        assert candidate['buildings'][tower['id']]['height']==11.25
        assert candidate['spawn'][1]==round(-start.location.y,2)
        scene['world_sha256']='stale'
        try:export(scene)
        except ValueError:pass
        else:raise AssertionError('Stale scene was accepted')
        print('Verified unmodified round trip, building edit, move and stale source refusal.')
        return
    if draft==original:
        print('No property changes.')
        return
    target=HERE/'references'
    target.mkdir(exist_ok=True)
    content=json.dumps(draft,indent=2,ensure_ascii=False,allow_nan=False)+'\n'
    out=target/('draft-'+sha256(content.encode()).hexdigest()[:12]+'.json')
    if out.exists() and out.read_text(encoding='utf-8')!=content:raise FileExistsError(out)
    if not out.exists():out.write_text(content,encoding='utf-8')
    print('Review against edits.json before accepting:',out)

if __name__=='__main__':main()
