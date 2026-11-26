# 넓은 지도(메소포타미아~가나안~애굽) 지형 굽기 — basemap etopo1 색 → 높이 추정 + GSHHS 해안선
import os, math, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from sklearn.neighbors import KNeighborsRegressor
Image.MAX_IMAGE_PIXELS=None
# 준비: pip download basemap-data 후 압축을 풀어 B 경로 지정, python3 rivers.py · gshhs.py 먼저 실행
import sys
B=sys.argv[1] if len(sys.argv)>1 else '/tmp/bm/mpl_toolkits/basemap_data/'
HERE=os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
J='../data/land/'
OUT='../data/wide/'; os.makedirs(OUT,exist_ok=True)
LON0,LON1,LAT0,LAT1=29.0,48.8,28.6,38.2
LATC=(LAT0+LAT1)/2; W=4096; H=int(round(W*(LAT1-LAT0)/((LON1-LON0)*math.cos(math.radians(LATC)))))
cell=(LAT1-LAT0)/H*111000
lon=LON0+(np.arange(W)+.5)/W*(LON1-LON0); lat=LAT1-(np.arange(H)+.5)/H*(LAT1-LAT0)
LON,LAT=np.meshgrid(lon,lat)

# ---- 1. etopo1 색 (5400x2700, 1/15도) ----
E=np.asarray(Image.open(B+'etopo1.jpg').convert('RGB')).astype(np.float32)
EW,EH=5400,2700
def feat(rgb):
    s=rgb.sum(-1,keepdims=True)+1
    return np.concatenate([rgb/s*3, s/765],-1)
def epx(lo,la): return (lo+180)/360*EW-.5,(90-la)/180*EH-.5
# 학습: 기존 고해상 land 지형 (900x584) → etopo 화소 크기로 평균
meta=json.load(open(J+'meta.json')); _p=np.asarray(Image.open(J+'height.png').convert('RGB')).astype(np.int32); Hl=(_p[...,0]*256+_p[...,1]-32768).astype(np.float32)
xs,ys,hs=[],[],[]
for la in np.arange(meta['lat0']+.04,meta['lat1']-.04,1/15):
    for lo in np.arange(meta['lon0']+.04,meta['lon1']-.04,1/15):
        gi=int((meta['lat1']-la)/(meta['lat1']-meta['lat0'])*meta['gh']); gj=int((lo-meta['lon0'])/(meta['lon1']-meta['lon0'])*meta['gw'])
        hv=Hl[max(gi-4,0):gi+5,max(gj-4,0):gj+5].mean()
        ex,ey=epx(lo,la); xs.append(E[int(round(ey)),int(round(ex))]); hs.append(hv)
X=feat(np.array(xs)); hs=np.array(hs)
land_tr=hs>25   # land pack 해수면은 -20 아래로 눌려 있음
knn=KNeighborsRegressor(12,weights='distance').fit(X[land_tr],hs[land_tr]-25)
print('train',land_tr.sum())
# 넓은 범위 etopo 잘라 예측
x0,y0=[int(v) for v in epx(LON0-.5,LAT1+.5)]; x1,y1=[int(v)+2 for v in epx(LON1+.5,LAT0-.5)]
C=E[y0:y1,x0:x1]; F=feat(C.reshape(-1,3))
pred=knn.predict(F).reshape(C.shape[:2])
# 학습 범위(최대 ~1700m)를 넘는 짙은 갈색·흰색 고산: 밝기 낮고 붉은 정도로 외삽
r,g,b=C[...,0],C[...,1],C[...,2]; br=C.sum(-1)/765
brown=np.clip((r-b)/255-0.25,0,1)*np.clip((0.55-br)/0.3,0,1)
pred=pred+brown*2600
pred=ndimage.gaussian_filter(pred,0.8)
# 고해상 격자로 (bicubic)
ex,ey=epx(LON,LAT)
h=ndimage.map_coordinates(pred,[ey-y0,ex-x0],order=3,mode='nearest').astype(np.float32)

# ---- 2. 해안선·호수 (GSHHS intermediate) ----
G=json.load(open('gshhs.json'))
S=2  # 2배 해상도로 그려 부드럽게
mk=Image.new('L',(W*S,H*S),0); d=ImageDraw.Draw(mk)
def P(pts,off): return [((p[0]+off-LON0)/(LON1-LON0)*W*S,(LAT1-p[1])/(LAT1-LAT0)*H*S) for p in pts]
for lev in (1,2,3,4):
    for g in G:
        if g['lev']!=lev: continue
        for off in (0,-360,360): d.polygon(P(g['pts'],off),fill=255 if lev%2 else 0)
land=np.asarray(mk.resize((W,H),Image.BILINEAR))>127
# 사해·갈릴리 등 작은 호수(GSHHS에 있는 것만) / 해수면 아래 사해는 land 쪽 높이로 처리
sea_all=~land
lab,_=ndimage.label(sea_all); big=np.bincount(lab.ravel()); 
edge=set(np.unique(np.concatenate([lab[0],lab[-1],lab[:,0],lab[:,-1]])))-{0}
sea=np.isin(lab,[i for i in range(1,len(big)) if big[i]>40000 or i in edge])
lakes=sea_all&~sea
# 현대 댐 호수 지우기 (아사드·아타튀르크·타르타르·하바니야·라자자·도칸·모술·함린·카라운 등)
MOD=[(38.2,36.0),(38.6,37.5),(39.2,37.0),(43.3,34.0),(43.4,33.3),(43.9,32.7),(44.95,35.95),(42.8,36.65),(45.0,34.2),(35.9,33.55),(38.35,37.0),(39.6,37.5),(42.5,34.4),(36.5,34.6),(44.0,35.4),(45.6,35.1)]
ll,nl=ndimage.label(lakes); cen=ndimage.center_of_mass(lakes,ll,range(1,nl+1))
for k,(ci,cj) in enumerate(cen):
    clo=LON0+cj/W*(LON1-LON0); cla=LAT1-ci/H*(LAT1-LAT0)
    if any(abs(clo-a)<0.45 and abs(cla-b)<0.35 for a,b in MOD): lakes[ll==k+1]=False; land[ll==k+1]=True
print('H',H,'sea',sea.mean(),'lakes',lakes.sum())

# ---- 3. 높이 다듬기 ----
fill=ndimage.gaussian_filter(np.where(land&~(sea_all),h,0),12)/np.maximum(ndimage.gaussian_filter((land&~sea_all).astype(np.float32),12),1e-3)
h=np.where(land&sea_all,fill,h)
h=np.where(land,np.maximum(h,1),h)
# 해안 근처 육지는 낮게 이어지도록
dl=ndimage.distance_transform_edt(land)*cell/1000
h=np.where(land,h*np.clip(dl/6,0.25,1)+2,h)
rng=np.random.default_rng(7)
def fbm(o=7,base=512):
    acc=np.zeros((H,W),np.float32); amp=1
    for k in range(o):
        s=2**k; gg=rng.standard_normal((H//max(1,base//s)+2,W//max(1,base//s)+2)).astype(np.float32)
        acc+=amp*np.asarray(Image.fromarray(gg).resize((W,H),Image.BICUBIC)); amp*=.55
    return acc/2.2
nz=fbm()
ridge=1-np.abs(fbm(6,256)); ridge=ridge**2
loc=ndimage.gaussian_filter(h,20); relief=np.sqrt(ndimage.gaussian_filter((h-loc)**2,20))
amp=np.clip(relief*0.9+0.08*np.maximum(h,0),0,700)
h=np.where(land,h+amp*(0.55*nz+0.6*(ridge-0.35)),h)
h=np.where(land,np.maximum(h,1),h)
# 나일 삼각주·메소포타미아 충적평야는 평탄하게
flat=np.zeros((H,W),np.float32)
def disk(la,lo,rk): return np.exp(-(((LAT-la)*111)**2+((LON-lo)*111*math.cos(math.radians(la)))**2)/(rk**2))
for la,lo,rk in [(30.8,31.1,90),(31.0,46.4,160),(32.3,45.0,140),(33.2,44.2,90),(30.3,47.5,90),(29.9,31.2,25)]: flat=np.maximum(flat,disk(la,lo,rk))
flat*=np.clip((250-h)/200,0,1)
h=h*(1-flat)+np.minimum(h,ndimage.gaussian_filter(h,30))*flat
# 바다 깊이: 해안 거리 기반
ds=ndimage.distance_transform_edt(sea)*cell/1000
depth=np.minimum(ds*35,2800)
h=np.where(sea,-depth,h); h=np.where(lakes,np.minimum(h,ndimage.gaussian_filter(h,3))-8,h)
# 사해(해면 아래)
dead=disk(31.5,35.5,40)*(h<300); h=h-dead*600
np.savez_compressed('wide-grid.npz',h=h.astype(np.float16),sea=sea|lakes)

# ---- 4. 그림 ----
def shade(hh,az,alt,zf):
    gy,gx=np.gradient(hh*zf,cell); sl=np.arctan(np.hypot(gx,gy)); asp=np.arctan2(-gx,gy)
    az=math.radians(az); alt=math.radians(alt)
    return np.clip(np.sin(alt)*np.cos(sl)+np.cos(alt)*np.sin(sl)*np.cos(az-asp+math.pi),0,1)
def ramp(v,stops):
    xs_=np.array([s[0] for s in stops],np.float32); cs=np.array([[int(s[1][i:i+2],16) for i in (1,3,5)] for s in stops],np.float32)
    return np.stack([np.interp(v,xs_,cs[:,k]) for k in range(3)],-1)
sm=np.clip
hl=np.where(land,h,h*0.1)
hs_=0.55*shade(hl,315,38,4)+0.25*shade(hl,270,45,4)+0.2*shade(hl,0,55,4)
humid=[(-450,'#7f8f55'),(0,'#8a9a5a'),(150,'#98a060'),(400,'#a9a468'),(800,'#b2a070'),(1300,'#a88a62'),(2000,'#9a7e60'),(3000,'#a09488'),(4200,'#d8d4cc')]
arid=[(-450,'#c9ad80'),(0,'#dcc493'),(300,'#d8bd89'),(700,'#cba878'),(1200,'#b98f62'),(1800,'#a27a58'),(2600,'#8f7a68'),(3600,'#b8ada0')]
# 건조도: 남쪽·내륙 사막, 북쪽 산지(타우루스·자그로스)는 덜 건조
ar=sm((35.2-LAT)/2.0,0,1)*0.9+sm((LON-36.3)/1.2,0,1)*sm((36.6-LAT)/1.5,0,1)*0.6
ar=ar-sm((h-900)/900,0,1)*sm((LAT-35.5)/1.5,0,1)*0.8   # 북쪽 고지
ar=ar-sm((35.9-LON)/0.4,0,1)*sm((LAT-31.4)/1.0,0,1)*0.6   # 지중해 연안 (레반트)
ar=sm(ar+0.12*nz,0,1)
col=ramp(np.maximum(h,-450),humid)*(1-ar[...,None])+ramp(np.maximum(h,-450),arid)*ar[...,None]
# 강 (rivers_i) 과 강가 경작지
R=json.load(open('rivers.json'))
rv=Image.new('L',(W,H),0); dr=ImageDraw.Draw(rv)
major=Image.new('L',(W,H),0); dm=ImageDraw.Draw(major)
def Q(pts): return [((p[0]-LON0)/(LON1-LON0)*W,(LAT1-p[1])/(LAT1-LAT0)*H) for p in pts]
def isMajor(pts):
    a=np.array(pts); n=len(a)
    # 유프라테스·티그리스·나일·요단 대략 통로
    lo,la=a[:,0].mean(),a[:,1].mean()
    return n>40 or (30<la<37.5 and 38<lo<48) or (lo<32.6 and la<31.7) or (35.3<lo<35.8 and 31.6<la<33.3) or (36.0<lo<36.8 and 34.2<la<36.3)
for r in R:
    q=Q(r); 
    if len(q)<2: continue
    if isMajor(r): dm.line(q,fill=255,width=3); dr.line(q,fill=255,width=3)
    else: dr.line(q,fill=110,width=1)
rvv=np.asarray(rv).astype(np.float32)/255; rv=rvv>0; mj=np.asarray(major)>0
farm=ndimage.gaussian_filter((ndimage.binary_dilation(mj,iterations=9)&land&(h<500)).astype(np.float32),6)
farm=np.maximum(farm,flat*0.85*(h<120))
farm*=0.85+0.15*sm(nz+.5,0,1)
farmc=np.array([112,134,72],np.float32)
col=col*(1-farm[...,None]*0.8)+farmc*farm[...,None]*0.8
col*=(1+0.06*nz)[...,None]
gy,gx=np.gradient(np.maximum(h,0),cell); slope=np.degrees(np.arctan(np.hypot(gx,gy)))
rk=sm((slope-10)/14,0,0.45)[...,None]; col=col*(1-rk)+np.array([125,108,92],np.float32)*rk
blur=ndimage.gaussian_filter(np.maximum(h,0),10); ao=np.clip(1+(np.maximum(h,0)-blur)/900,0.7,1.15)
col=col*((0.42+0.78*hs_)*ao)[...,None]
seac=ramp(np.maximum(-h,0),[(0,'#86c9c9'),(25,'#5fb0bd'),(150,'#3f92ae'),(700,'#2f7499'),(1600,'#2a6890'),(2800,'#1d4a70')])
coast=ds; seac+=np.array([40,40,30])*sm((4-coast)/4,0,1)[...,None]
out=np.where(sea[...,None],seac,col)
out[lakes]=[72,140,166]
a_=(rvv*0.7*(land&~lakes))[...,None]; out=out*(1-a_)+np.array([64,128,160])*a_
img=Image.fromarray(np.clip(out,0,255).astype(np.uint8))
img.save(OUT+'relief.jpg',quality=86,optimize=True,progressive=True)
img.resize((2048,H//2),Image.LANCZOS).save(OUT+'relief-2k.jpg',quality=85,optimize=True,progressive=True)
GW=900; GH=int(round(GW*H/W))
hm=np.where(sea,np.maximum(h,-3000)*0.05-20,np.where(lakes,h-15,h+25)); hm=ndimage.gaussian_filter(hm,1.4)
small=np.asarray(Image.fromarray(hm.astype(np.float32)).resize((GW,GH),Image.BILINEAR))
_u=(np.clip(np.round(small),-32000,32000).astype(np.int32)+32768); Image.fromarray(np.stack([(_u>>8),(_u&255),0*_u],-1).astype(np.uint8),'RGB').save(OUT+'height.png',optimize=True)
Image.fromarray(((sea|lakes)*255).astype(np.uint8)).resize((1024,int(round(1024*H/W))),Image.BILINEAR).save(OUT+'seamask.png',optimize=True)
m=dict(lon0=LON0,lon1=LON1,lat0=LAT0,lat1=LAT1,latc=LATC,gw=GW,gh=GH,tw=W,th=H,hmin=float(h.min()),hmax=float(h.max()))
json.dump(m,open(OUT+'meta.json','w')); print(m)
