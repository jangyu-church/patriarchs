import numpy as np, json
import sys; B=sys.argv[1] if len(sys.argv)>1 else '/tmp/bm/mpl_toolkits/basemap_data/'
data=open(B+'gshhs_i.dat','rb').read(); out=[]
for line in open(B+'gshhsmeta_i.dat'):
    s=line.split(); lev=int(s[0]); n=int(s[2]); south=float(s[3]); north=float(s[4]); off=int(s[5]); nb=int(s[6])
    if north<27 or south>40: continue
    a=np.frombuffer(data[off:off+nb],dtype='<f4').reshape(n,2)
    lo=a[:,0].copy()
    if lo.max()<27 or lo.min()>51: 
        # big polygons (Eurasia/Africa) may have lon span crossing; keep if any pt inside
        pass
    m=((lo%360)>27)&((lo%360)<51)|(lo>27)&(lo<51)&(a[:,1]>27)&(a[:,1]<40)
    if m.sum()<2: continue
    out.append(dict(lev=lev,pts=np.stack([lo,a[:,1]],1).round(4).tolist()))
print(len(out),[ (o['lev'],len(o['pts'])) for o in out if len(o['pts'])>500])
json.dump(out,open(__import__('os').path.join(__import__('os').path.dirname(__file__),'gshhs.json'),'w'))
