"""Keep gameplay animation clips and compact each GLB without changing its bone bindings."""
import json,struct,pathlib
base=pathlib.Path(__file__).resolve().parents[1]/'public/models'
for path in base.glob('*.glb'):
    data=path.read_bytes();size=struct.unpack_from('<I',data,12)[0];g=json.loads(data[20:20+size]);raw=data[28+size:]
    g['animations']=[a for a in g['animations'] if not a['name'].startswith(('Sit','Interact','PickUp','Lie_','Unarmed_Melee','Use_Item','T-Pose','Throw','CheerX','1H_Ranged','Walking_Backwards'))]
    # Only retain accessors used by geometry, skin or selected motion clips.
    refs=[]
    def ref(d,k):
        if k in d:refs.append((d,k))
    for mesh in g['meshes']:
        for p in mesh['primitives']:
            ref(p,'indices');refs.extend((p['attributes'],k) for k in p['attributes'])
    for a in g['animations']:
        for s in a['samplers']:ref(s,'input');ref(s,'output')
    for s in g['skins']:ref(s,'inverseBindMatrices')
    ids=sorted(set(d[k] for d,k in refs));remap={x:i for i,x in enumerate(ids)};g['accessors']=[g['accessors'][i] for i in ids]
    for d,k in refs:d[k]=remap[d[k]]
    refs=[x for x in g['accessors']+g['images'] if 'bufferView' in x];ids=sorted(set(x['bufferView'] for x in refs));remap={x:i for i,x in enumerate(ids)};views=[g['bufferViews'][i] for i in ids];out=bytearray()
    for v in views:
        start=v.get('byteOffset',0);span=raw[start:start+v['byteLength']];v['byteOffset']=len(out);out.extend(span);out.extend(bytes((-len(out))%4))
    for d in refs:d['bufferView']=remap[d['bufferView']]
    g['bufferViews']=views;g['buffers'][0]['byteLength']=len(out);js=json.dumps(g,separators=(',',':')).encode();js+=b' '*((-len(js))%4);path.write_bytes(struct.pack('<4sIIII',b'glTF',2,28+len(js)+len(out),len(js),0x4e4f534a)+js+struct.pack('<II',len(out),0x004e4942)+out)
