# 족장의 길 · 아브라함에서 요셉까지

아브라함·이삭·야곱·요셉의 길을 실제 지형 3D 위에서 따라가는 지도 앱입니다.
‘예수님의 길’(jangyu-church/jesus)의 엔진을 그대로 쓰고, 자료와 지도를 새로 만들었습니다.

## 파일
- `data.js` — 장소·여정·해설·근거 꼬리표·족장 시대의 삶 (글을 고칠 때는 이 파일만)
- `engine.js` — 3D 지형 엔진 (jesus 앱과 같음)
- `decor.js` — 장막·성읍·우르 지구라트 장식
- `app.js` — 화면 · ‘족장 시대의 삶’ 쪽 · 앱 설치 안내
- `data/wide/` — 우르에서 가나안까지 넓은 지형 (ETOPO1 그림에서 높이를 어림한 저해상도)
- `data/land/` — 가나안과 애굽 지형 (jesus 앱의 고해상도 지형 재사용)
- `data/routes.json` — 지형을 따라 계산한 길

## 길 다시 계산
data.js의 장소나 경유 좌표(via)를 고친 뒤:

    python3 tools/route.py

## 넓은 지형 다시 굽기
    pip download basemap-data   # 압축을 풀어 basemap_data 폴더 경로를 넘김
    python3 tools/rivers.py; python3 tools/gshhs.py   (경로 B 수정)
    python3 tools/bake_wide.py <basemap_data 경로>

## 올리기
GitHub Pages 같은 정적 호스팅에 폴더째 올리면 됩니다. 앱 설치(홈 화면 추가)는 https 주소에서 동작합니다.
