import numpy as np, json
import sys; B=sys.argv[1] if len(sys.argv)>1 else '/tmp/bm/mpl_toolkits/basemap_data/'
data=open(B+'rivers_i.dat','rb').read()
out=[]
for line in open(B+'riversmeta_i.dat'):
    s=line.split(); n=int(s[2]); south=float(s[3]); north=float(s[4]); off=int(s[5]); nb=int(s[6])
    if north<28 or south>39: continue
    a=np.frombuffer(data[off:off+nb],dtype='<f4').reshape(n,2)
    lon,lat=a[:,0],a[:,1]
    if lon.max()<29 or lon.min()>49: continue
    if ((lon>29)&(lon<49)&(lat>28)&(lat<39)).sum()<3: continue
    out.append(a.tolist())
print(len(out), sum(len(x) for x in out))
json.dump(out,open(__import__('os').path.join(__import__('os').path.dirname(__file__),'rivers.json'),'w'))
