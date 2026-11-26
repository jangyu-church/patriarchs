import { MAPS, PLACES, JOURNEYS, LABELS, ERAS, ERA_MARKS, AGES, SHEKEL_G, SILVER, LIFE, PINS } from './data.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const JMAP = Object.fromEntries(JOURNEYS.map((j) => [j.id, j]));
const TAG = { text: '본문', arch: '고고학', trad: '전승', model: '학설', debate: '논쟁' };
const PINCAT = { economy: '💰 경제', politics: '👑 정치', life: '🏠 생활' };

/* =========================================================
   상태 — 지도마다 따로
   ========================================================= */
const mkS = () => ({ jid: null, stop: 0, playing: false, speed: 1, exag: 2, view3d: true, modern: false, regions: true, pins: false, politics: false, era: 'bc4' });
const ST = { wide: mkS(), land: mkS() };
let mode = 'wide';                  // wide | land | life
let lastMap = 'wide';
const S = () => ST[mode === 'life' ? lastMap : mode];
const curMap = () => (mode === 'life' ? lastMap : mode);
let ROUTES = null;
const ENG = {};                     // 지도별 엔진
const engine = () => ENG[curMap()];

const fmtDist = (km) => km >= 2 ? '약 ' + (km >= 50 ? Math.round(km / 10) * 10 : Math.round(km)).toLocaleString('ko-KR') + 'km' : '약 ' + (Math.round(km * 1000 / 10) * 10).toLocaleString('ko-KR') + 'm';
const legKm = (j, si) => ROUTES ? ROUTES[j.id].filter((l) => l.stop === si && l.mode !== 'alt').reduce((a, l) => a + l.km, 0) : 0;
const totalKm = (j) => ROUTES ? ROUTES[j.id].filter((l) => l.mode !== 'alt').reduce((a, l) => a + l.km, 0) : 0;
const journeysOf = (m) => JOURNEYS.filter((j) => j.map === m);
const BOOK = { 창: 'gen', 출: 'exo', 수: 'jos', 삼상: '1sa', 삼하: '2sa', 대하: '2ch', 렘: 'jer', 시: 'psa', 히: 'heb', 행: 'act', 요: 'jhn' };
function bibleLink(ref) {
  const m = String(ref).match(/(삼상|삼하|대하|창|출|수|렘|시|히|행|요)\s*(\d+)/);
  return m ? `https://www.bskorea.or.kr/bible/korbibReadpage.php?version=GAE&book=${BOOK[m[1]]}&chap=${m[2]}&sec=1` : null;
}

/* =========================================================
   화면 그리기
   ========================================================= */
function renderModes() {
  document.querySelectorAll('#modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  ['wide', 'land'].forEach((m) => { $('#host-' + m).hidden = curMap() !== m; });
  $('#life').hidden = mode !== 'life';
  document.body.dataset.mode = mode; document.body.dataset.map = curMap();
}
function renderTabs() {
  const m = curMap(), s = S();
  const all = { id: '', short: '전체', color: '#e5b96f' };
  $('#tabs').innerHTML = [all, ...journeysOf(m)].map((j) =>
    `<button class="tab${(s.jid || '') === j.id && mode !== 'life' ? ' active' : ''}" data-j="${j.id}" style="--c:${j.color}"><i></i>${esc(j.short)}</button>`).join('');
  $('#tabs').querySelectorAll('.tab').forEach((b) => b.onclick = () => { if (mode === 'life') setMode(curMap()); selectJourney(b.dataset.j || null); });
  $('#tabs .active')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
}
function renderLegend() {
  const s = S(), j = s.jid && JMAP[s.jid];
  const line = (dash, c) => `<svg width="34" height="8"><line x1="2" y1="4" x2="32" y2="4" stroke="${c}" stroke-width="3.2" stroke-linecap="round" ${dash ? 'stroke-dasharray="5 5"' : ''}/></svg>`;
  const hasAlt = j && ROUTES && ROUTES[j.id].some((l) => l.mode === 'alt');
  $('#legend').innerHTML = `<div>${line(false, j ? j.color : '#e8e2d2')}걸어간 길</div>` + (hasAlt ? `<div>${line(true, '#d8d2c4')}다른 가능 경로</div>` : '') +
    (!j ? journeysOf(curMap()).map((x) => `<div><svg width="34" height="8"><line x1="2" y1="4" x2="32" y2="4" stroke="${x.color}" stroke-width="4" stroke-linecap="round"/></svg>${esc(x.name)}</div>`).join('') : '');
}
function renderHead() {
  renderLegend();
  const m = curMap(), s = S(), j = s.jid && JMAP[s.jid];
  document.documentElement.style.setProperty('--j', j ? j.color : '#e5b96f');
  if (!j) {
    const isWide = m === 'wide';
    $('#mapTitle').innerHTML = isWide
      ? `<span class="eyebrow">GENESIS 11–31</span><h1>우르에서 가나안까지</h1><p>메소포타미아 · 유브라데 강 · 하란 · 다메섹 · 실제 지형 위의 여정</p>`
      : `<span class="eyebrow">GENESIS 12–50</span><h1>가나안과 애굽</h1><p>세겜에서 브엘세바까지, 그리고 고센 땅 · 실제 지형 위의 여정</p>`;
    $('#journeyHead').innerHTML = isWide
      ? `<div class="jNo">THE WAY OF THE PATRIARCHS</div><h2>“내가 네게 보여 줄 땅으로 가라”</h2>
         <p class="jSum">달 신의 도시 우르에서 시작해 유브라데 강을 거슬러 하란에 이르고, 다시 가나안으로 내려오는 큰 길입니다. 아브라함의 종이 리브가를 데려온 길, 야곱이 도망하여 20년을 보낸 길도 이 지도에서 따라갑니다. 여정을 고르거나 <b>▶ 따라가기</b>를 누르세요.</p>`
      : `<div class="jNo">CANAAN · EGYPT</div><h2>장막과 제단, 우물과 무덤</h2>
         <p class="jSum">족장들은 세겜–벧엘–헤브론–브엘세바로 이어지는 산등성이 길과 네게브를 오가며 장막을 치고 제단을 쌓았습니다. 기근 때는 애굽으로 내려갔고, 마지막에는 온 가족이 고센 땅에 이릅니다. 여정을 고르거나 <b>▶ 따라가기</b>를 누르세요. <b>사회상 핀</b>을 켜면 그 시대의 삶이 함께 보입니다.</p>`;
    $('#stopDetail').innerHTML = '';
    $('#stopList').innerHTML = `<div class="jCards">${journeysOf(m).map((x) => `
      <button class="jCard" data-j="${x.id}" style="--c:${x.color}"><div class="h"><b>${esc(x.name)}</b><small>${esc(x.ref)}</small></div>
      <p>${esc(x.summary)}</p><div class="k"><span>${esc(x.years)}</span>${ROUTES && totalKm(x) ? `<span>${fmtDist(totalKm(x))}</span>` : ''}<span>${x.stops.length}곳</span></div></button>`).join('')}</div>`;
    $('#stopList').querySelectorAll('.jCard').forEach((b) => b.onclick = () => selectJourney(b.dataset.j));
    updateTrack(); return;
  }
  $('#mapTitle').innerHTML = `<span class="eyebrow">${esc('JOURNEY ' + j.no)}</span><h1>${esc(j.name)}</h1><p>${esc(j.ref)}</p>`;
  $('#journeyHead').innerHTML = `
    <div class="jNo">JOURNEY ${j.no}</div>
    <h2>${esc(j.name)}</h2>
    <div class="jMeta"><span>본문 <b>${esc(j.ref)}</b></span><span>때 <b>${esc(j.years)}</b></span></div>
    <p class="jSum">${esc(j.summary)}</p>
    <div class="stats"><div><b>${ROUTES && totalKm(j) ? fmtDist(totalKm(j)).replace('약 ', '') : '—'}</b><small>지도상 거리(약)</small></div><div><b>${j.stops.length}곳</b><small>장소</small></div><div><b>${j.stops.reduce((a, s) => a + (s.tags || []).filter((t) => t[0] === 'arch').length, 0)}건</b><small>고고학 자료</small></div></div>
    <div class="word"><span class="cap">원어 한 단어 · ${esc(j.word.ref)}</span><span class="gr">${esc(j.word.gr)}</span><span class="rd">${esc(j.word.read)}</span><br><span class="mn">${esc(j.word.mean)}</span><p>${esc(j.word.body)}</p></div>`;
  $('#stopList').innerHTML = `<div class="lh"><span>장소와 사건</span><span>${j.stops.length}곳</span></div>` + j.stops.map((s, i) =>
    `<button class="st${s.pass ? ' pass' : ''}" data-i="${i}"><span class="n">${i + 1}</span><span class="t"><b>${esc(PLACES[s.to].ko)}</b><small>${esc(s.title)} · ${esc(s.ref)}</small></span></button>`).join('');
  $('#stopList').querySelectorAll('.st').forEach((b) => b.onclick = () => { stopPlay(); goStop(+b.dataset.i, true); });
  renderStop();
}
function renderStop() {
  const s = S(); if (!s.jid) return;
  const j = JMAP[s.jid], st = j.stops[s.stop], p = PLACES[st.to];
  const km = s.stop > 0 ? legKm(j, s.stop) : 0;
  const move = s.stop === 0 ? '출발' : `${esc(PLACES[j.stops[s.stop - 1].to].ko)}에서 ${km ? fmtDist(km) : ''} · 🚶 걸어서`;
  const link = bibleLink(st.ref);
  $('#stopDetail').innerHTML = `
    <div class="sTop"><div class="sNo">${s.stop + 1}</div>
      <div class="sName"><h3>${esc(p.ko)}${p.orig ? `<span class="gr">${esc(p.orig)}</span>` : ''}</h3><div class="md">오늘날 · ${esc(p.modern)}</div></div></div>
    <div class="sMove">${move}</div>
    <div class="sTitle">${esc(st.title)}</div>
    <p class="body">${esc(st.body)}</p>
    ${st.note ? `<div class="note">${esc(st.note)}</div>` : ''}
    ${st.alt ? `<div class="altNote"><svg width="30" height="8"><line x1="2" y1="4" x2="28" y2="4" stroke="#d8d2c4" stroke-width="3" stroke-dasharray="5 5"/></svg>회색 점선: ${esc(st.alt.label)}</div>` : ''}
    ${st.tags ? `<div class="tags">${st.tags.map(([k, t]) => `<span class="tag ${k}">${TAG[k]} · ${esc(t)}</span>`).join('')}</div>` : ''}
    ${link ? `<a class="refLink" href="${link}" target="_blank" rel="noopener">📖 ${esc(st.ref)} 읽기 (개역개정) ↗</a>` : ''}`;
  document.querySelectorAll('#stopList .st').forEach((b, i) => { b.classList.toggle('cur', i === s.stop); b.classList.toggle('done', i < s.stop); });
  if (matchMedia('(min-width:821px)').matches) $('#panel').scrollTo({ top: $('#stopDetail').offsetTop - 8, behavior: 'smooth' });
  updateTrack();
}
function showPin(pin) {
  $('#stopDetail').innerHTML = `<div class="pinCard"><span class="cat ${pin.cat}">${PINCAT[pin.cat]}</span><div class="sTitle" style="margin-top:4px">${esc(pin.title)}</div><p class="body">${esc(pin.body)}</p></div>`;
  $('#panel').scrollTo({ top: $('#stopDetail').offsetTop - 8, behavior: 'smooth' });
}
function updateTrack() {
  const s = S(), ticks = $('#ticks'), fill = $('#trackFill');
  if (!s.jid) { ticks.innerHTML = ''; fill.style.width = '0'; return; }
  const j = JMAP[s.jid], n = j.stops.length, pos = (i) => (n === 1 ? 0 : i / (n - 1) * 100);
  if (ticks.dataset.j !== j.id) { ticks.dataset.j = j.id; ticks.innerHTML = j.stops.map((x, i) => `<i class="${x.pass ? 'pass' : ''}" style="left:${pos(i)}%" title="${esc(PLACES[x.to].ko)}"></i>`).join(''); }
  fill.style.width = pos(s.stop + (engine()?.progress() || 0)) + '%';
  [...ticks.children].forEach((t, i) => { t.classList.toggle('done', i <= s.stop); t.classList.toggle('cur', i === s.stop); });
}

/* ---------- 그때의 삶 ---------- */
function renderLife() {
  const y0 = -2200, y1 = -1450, pct = (y) => (y - y0) / (y1 - y0) * 100;
  const ticks = [-2200, -2100, -2000, -1900, -1800, -1700, -1600, -1500].map((y) => `<span style="left:${pct(y)}%">주전 ${-y}</span>`).join('');
  const marks = ERA_MARKS.map(([y, t]) => `<div class="mark" style="left:${pct(y)}%"><b>${esc(t)}</b></div>`).join('');
  const rows = ERAS.map((r) => {
    const L0 = pct(r.from), W0 = Math.max(pct(Math.min(r.to, y1)) - pct(r.from), 1.5), txt = `${esc(r.who)} · ${esc(r.role)}`;
    const inside = W0 > 40;
    const lab = inside ? '' : (L0 + W0 > 62 ? `<span class="lab" style="right:${100 - L0 + 0.8}%">${txt}</span>` : `<span class="lab" style="left:${L0 + W0 + 0.8}%">${txt}</span>`);
    return `<div class="row"><div class="bar" style="--c:${r.color};left:${L0}%;width:${W0}%" title="주전 ${-r.from}–${-r.to}">${inside ? txt : ''}</div>${lab}</div>`;
  }).join('');
  const ageMax = 180;
  const ages = AGES.map((a) => `<div class="row"><div class="bar" style="--c:#c9a35a;left:0;width:${a.life / ageMax * 100}%">${esc(a.who)} ${a.life}세 <small style="opacity:.75">(${esc(a.ref)})</small></div>${a.marks.map(([y]) => `<i style="position:absolute;top:4px;height:22px;width:2px;background:#17120c99;left:${y / ageMax * 100}%"></i>`).join('')}<span class="lab" style="left:${a.marks[0][0] / ageMax * 100}%">${a.marks.map(([y, t]) => `${y}세 ${esc(t)}`).join(' · ')}</span></div>`).join('');
  const maxLog = Math.log10(1000 * SHEKEL_G), minLog = Math.log10(0.5 * SHEKEL_G);
  const g = (sh) => { const v = sh * SHEKEL_G; return v >= 1000 ? (v / 1000).toLocaleString('ko-KR', { maximumFractionDigits: 1 }) + 'kg' : Math.round(v).toLocaleString('ko-KR') + 'g'; };
  $('#life').innerHTML = `<div class="sec">
    <span class="eyebrow">LIFE IN THE AGE OF THE PATRIARCHS</span>
    <h2>족장 시대의 삶 — 제국 사이의 나그네</h2>
    <p class="lead">아브라함부터 요셉까지의 이야기는 메소포타미아의 오랜 도시 문명과 애굽 왕국 사이, 그 둘을 잇는 길 위에서 펼쳐집니다. 주변 세계의 연표, 족장들의 생애, 은을 달아 셈하던 거래, 그리고 장막에서의 하루를 정리했습니다. 지도 위의 💰👑🏠 핀과 함께 보세요.</p>
    <h3>🏛 주변 세계 — 고대 근동 연표</h3>
    <div class="timeline">${marks}<div class="axis">${ticks}</div>${rows}</div>
    <p class="lead" style="font-size:13.5px;color:var(--muted)">연대는 학계에서 많이 쓰는 ‘중연대’ 기준의 근사값입니다. 족장 시대를 언제로 볼지는 견해가 갈립니다. 열왕기상 6:1과 출애굽기 12:40을 그대로 계산하는 전통 연대는 아브람이 하란을 떠난 때를 주전 2091년 무렵으로 보고, 많은 학자는 족장 이야기의 생활상을 중기 청동기 시대(주전 2000–1550 무렵)와 견주어 봅니다.</p>
    <h3>⏳ 족장들의 생애 — 창세기의 나이</h3>
    <div class="timeline ages" style="padding-bottom:14px">${ages}</div>
    <h3>⚖️ 은을 달아 주던 시대</h3>
    <p class="lead" style="font-size:14px">동전은 주전 7세기에야 생겼습니다. 족장들은 은 조각이나 고리를 저울에 달아 값을 치렀고, ‘세겔’은 본래 무게 단위입니다. 아래는 1세겔을 약 ${SHEKEL_G}g으로 놓고 어림한 무게입니다 (시대·지역마다 기준이 조금씩 달랐습니다).</p>
    <table class="prices"><tbody>${[...SILVER].sort((p, q) => p.sh - q.sh).map((p) => `<tr><td><b>${esc(p.item)}</b><small>${esc(p.ref)} · ${esc(p.note)}</small><div class="bar" style="width:${Math.max(1, (Math.log10(p.sh * SHEKEL_G) - minLog) / (maxLog - minLog) * 100)}%"></div></td><td class="d">${p.sh.toLocaleString('ko-KR')} 세겔</td><td class="w">약 ${g(p.sh)}</td></tr>`).join('')}</tbody></table>
    <h3>⛺ 장막에서의 삶</h3>
    <div class="cards">${LIFE.map((c) => `<div class="lcard"><h4>${c.icon} ${esc(c.title)}</h4><p>${esc(c.body)}</p>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>`).join('')}</div>
    <h3>📍 지도에서 보기</h3>
    <div class="pinList">${PINS.map((p, i) => `<button data-pin="${i}">${PINCAT[p.cat].split(' ')[0]} ${esc(p.title)}</button>`).join('')}</div>
  </div>`;
  $('#life').querySelectorAll('[data-pin]').forEach((b) => b.onclick = async () => {
    const pin = PINS[+b.dataset.pin];
    await setMode(pin.map); ST[pin.map].pins = true; syncToggles(); ENG[pin.map]?.setLayer();
    ENG[pin.map]?.focus(pin.lat, pin.lon, pin.map === 'wide' ? 60 : 24); showPin(pin);
  });
}

/* =========================================================
   동작
   ========================================================= */
async function setMode(m) {
  stopPlay();
  if (m !== 'life') lastMap = m;
  mode = m; renderModes(); renderTabs(); renderHead(); syncToggles();
  if (m === 'life') { renderLife(); $('#life').scrollTop = 0; return; }
  Object.entries(ENG).forEach(([k, e]) => (k === m ? e.start() : e.stop()));
  if (!ENG[m]) await initEngine(m);
}
function selectJourney(id, stopIdx = 0) {
  stopPlay();
  const s = S(); s.jid = id || null; s.stop = id ? Math.max(0, Math.min(stopIdx, JMAP[id].stops.length - 1)) : 0;
  renderTabs(); renderHead(); $('#panel').scrollTop = 0;
  engine()?.setJourney(s.jid, s.stop, stopIdx > 0);
  updateTrack();
  history.replaceState(null, '', '#' + (id || curMap()));
}
function goStop(i, fly) {
  const s = S(); if (!s.jid) return;
  s.stop = Math.max(0, Math.min(i, JMAP[s.jid].stops.length - 1));
  engine()?.arriveAt(s.stop, fly); renderStop();
}
function stopPlay() { const s = S(); if (!s.playing) return; s.playing = false; engine()?.pause(); renderPlay(); }
function renderPlay() { const s = S(); $('#playBtn span').textContent = s.playing ? '❚❚' : '▶'; $('#playBtn em').textContent = s.playing ? '멈춤' : '따라가기'; }
function syncToggles() {
  const s = S();
  $('#pinBtn').setAttribute('aria-pressed', s.pins);
  document.querySelectorAll('[data-exag]').forEach((b) => b.classList.toggle('on', +b.dataset.exag === s.exag));
  $('#modernBtn').setAttribute('aria-pressed', s.modern); $('#viewBtn').textContent = s.view3d ? '2D' : '3D';
  ['wide', 'land'].forEach((m) => $(`#host-${m} .labels`).classList.toggle('showModern', ST[m].modern));
  renderPlay();
}
document.querySelectorAll('#modes button').forEach((b) => b.onclick = () => { setMode(b.dataset.mode); history.replaceState(null, '', '#' + b.dataset.mode); });
$('#playBtn').onclick = () => {
  if (mode === 'life') return;
  const s = S();
  if (!s.jid) selectJourney(journeysOf(curMap())[0].id);
  const j = JMAP[s.jid];
  if (!s.playing && s.stop >= j.stops.length - 1) goStop(0, true);
  s.playing = !s.playing; renderPlay();
  if (s.playing) engine()?.play(); else engine()?.pause();
};
$('#prevBtn').onclick = () => { stopPlay(); goStop(S().stop - 1, true); };
$('#nextBtn').onclick = () => { stopPlay(); const s = S(); if (!s.jid) selectJourney(journeysOf(curMap())[0].id); else goStop(s.stop + 1, true); };
$('#speedBtn').onclick = () => { const s = S(); s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 0.5 : 1; $('#speedBtn').textContent = s.speed + '×'; };
$('#track').addEventListener('click', (e) => { const s = S(); if (!s.jid) return; const r = e.currentTarget.getBoundingClientRect(), n = JMAP[s.jid].stops.length; stopPlay(); goStop(Math.round((e.clientX - r.left) / r.width * (n - 1)), true); });
$('#modernBtn').onclick = () => { const s = S(); s.modern = !s.modern; syncToggles(); };
$('#pinBtn').onclick = () => { const s = S(); s.pins = !s.pins; syncToggles(); engine()?.setLayer(); };
document.querySelectorAll('[data-exag]').forEach((b) => b.onclick = () => { S().exag = +b.dataset.exag; syncToggles(); engine()?.setExag(S().exag); });
$('#viewBtn').onclick = () => { const s = S(); s.view3d = !s.view3d; syncToggles(); engine()?.setView3d(s.view3d); };
$('#fitBtn').onclick = () => engine()?.fit();
$('#moreBtn').onclick = () => { const t = $('.tools'); t.classList.toggle('open'); $('#moreBtn').setAttribute('aria-expanded', t.classList.contains('open')); };
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || mode === 'life') return;
  if (e.code === 'Space') { e.preventDefault(); $('#playBtn').click(); }
  if (e.code === 'ArrowRight') $('#nextBtn').click();
  if (e.code === 'ArrowLeft') $('#prevBtn').click();
});

/* ---------- 대화상자 · 앱 설치 ---------- */
$('#helpBtn').onclick = () => $('#help').showModal();
$('#sourceBtn').onclick = () => $('#sources').showModal();
document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = () => b.closest('dialog').close()));
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let deferredPrompt = null;
const store = { get(k) { try { return localStorage.getItem('patri-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('patri-' + k, v); } catch {} } };
function installHTML() {
  if (deferredPrompt) return `<p>아래 단추를 누르면 바로 설치됩니다. 설치 후에는 홈 화면의 <b>족장의 길</b> 아이콘으로 열 수 있습니다.</p><button class="gold" data-act="prompt">홈 화면에 설치하기</button>`;
  if (inApp) return `<p>지금은 ${/KAKAOTALK/i.test(ua) ? '카카오톡' : '앱'} 안의 화면이라 설치할 수 없습니다.</p><ol><li>오른쪽 아래(또는 위)의 <span class="key">⋮</span> 또는 <span class="key">공유</span>를 누릅니다.</li><li><b>${isIOS ? '“Safari로 열기”' : '“다른 브라우저로 열기”(크롬)'}</b>를 누릅니다.</li><li>열린 화면에서 다시 <b>앱으로 받기</b>를 누릅니다.</li></ol><button class="gold" data-act="copy">주소 복사하기</button><p class="hint2">${esc(location.href.split('#')[0])}</p>`;
  if (isIOS) return `<p>아이폰·아이패드는 <b>사파리</b>에서 설치합니다.</p><ol><li>화면 아래(또는 위)의 <span class="key">공유 ⬆︎</span> 단추를 누릅니다.</li><li>목록을 조금 내려 <b>“홈 화면에 추가”</b>를 누릅니다.</li><li>오른쪽 위 <b>“추가”</b>를 누르면 홈 화면에 아이콘이 생깁니다.</li></ol>`;
  if (isAndroid) return `<p>갤럭시 등 안드로이드 폰은 <b>크롬</b>에서 설치합니다.</p><ol><li>오른쪽 위 <span class="key">⋮</span> 메뉴를 누릅니다.</li><li><b>“홈 화면에 추가”</b> 또는 <b>“앱 설치”</b>를 누릅니다.</li><li><b>“설치”</b>를 누르면 홈 화면에 아이콘이 생깁니다.</li></ol><p class="hint2">삼성 인터넷에서는 아래쪽 <span class="key">≡</span> 메뉴 → <b>“현재 페이지 추가” → “홈 화면”</b>을 누르세요.</p>`;
  return `<p>컴퓨터에서는 <b>크롬</b>이나 <b>엣지</b>에서 설치할 수 있습니다.</p><ol><li>주소창 오른쪽 끝의 <span class="key">설치 ⊕</span> 아이콘을 누릅니다.</li><li>(보이지 않으면) 오른쪽 위 <span class="key">⋮</span> → <b>“저장 및 공유” → “페이지를 앱으로 설치”</b>를 누릅니다.</li></ol>`;
}
const openInstall = () => { $('#installBody').innerHTML = installHTML(); $('#install').showModal(); };
$('#installBody').addEventListener('click', async (e) => {
  const act = e.target.dataset.act;
  if (act === 'prompt' && deferredPrompt) { deferredPrompt.prompt(); const r = await deferredPrompt.userChoice.catch(() => null); deferredPrompt = null; if (r?.outcome === 'accepted') $('#install').close(); else $('#installBody').innerHTML = installHTML(); }
  if (act === 'copy') { try { await navigator.clipboard.writeText(location.href.split('#')[0]); e.target.textContent = '복사했습니다'; } catch { e.target.textContent = '아래 주소를 길게 눌러 복사하세요'; } }
});
function refreshInstallUI() {
  const show = !isStandalone() && window.top === window.self;
  $('#installBtn').hidden = !show;
  $('#installBar').hidden = !(show && (isIOS || isAndroid) && !store.get('barClosed'));
}
$('#installBtn').onclick = openInstall; $('#installBarBtn').onclick = openInstall;
$('#installBarClose').onclick = () => { store.set('barClosed', '1'); $('#installBar').hidden = true; };
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; refreshInstallUI(); });
addEventListener('appinstalled', () => { deferredPrompt = null; store.set('barClosed', '1'); refreshInstallUI(); });
refreshInstallUI();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});

/* =========================================================
   3D 엔진 준비
   ========================================================= */
let EngineMod = null, DecorMod = null;
async function initEngine(m) {
  $('#loading').hidden = false;
  try {
    EngineMod ||= await import('./engine.js');
    DecorMod ||= await import('./decor.js');
    const s = ST[m];
    const places = Object.fromEntries(Object.entries(PLACES).filter(([, p]) => p.map === m));
    const host = $('#host-' + m);
    ENG[m] = await EngineMod.createEngine({
      host: host.querySelector('.scene'), labelsEl: host.querySelector('.labels'), map: MAPS[m], places,
      journeys: journeysOf(m), routes: ROUTES, labels: LABELS[m], pins: PINS.filter((p) => p.map === m),
      polity: null, S: s,
      decor: DecorMod.decorPatri,
      onFrame: (ctx, dist) => { ctx.decor.visible = dist < (m === 'wide' ? 40 : 46); },
      onArrive: (i) => { s.stop = i; if (curMap() === m) renderStop(); },
      onEnd: () => { s.playing = false; if (curMap() === m) renderPlay(); },
      onProgress: () => { if (curMap() === m && mode !== 'life') updateTrack(); },
      onPlace: (pid) => {
        if (s.jid) { const i = JMAP[s.jid].stops.findIndex((x) => x.to === pid); if (i >= 0) { stopPlay(); goStop(i, true); return; } }
        const hit = journeysOf(m).find((j) => j.stops.some((x) => x.to === pid));
        if (hit) selectJourney(hit.id, hit.stops.findIndex((x) => x.to === pid)); else ENG[m].focusPlace(pid);
      },
      onPin: (pin) => showPin(pin),
      loadText: (t) => { $('#loadText').textContent = t; }
    });
    window.patriMap = ENG;
    if (curMap() !== m) ENG[m].stop();
    ENG[m].setJourney(s.jid, s.stop);
  } catch (err) {
    console.error(err); $('#error').hidden = false;
  }
  $('#loading').hidden = true;
}

/* ---------- 시작 ---------- */
(async () => {
  try { ROUTES = await fetch('data/routes.json').then((r) => r.json()); } catch { ROUTES = null; }
  const h = location.hash.slice(1);
  const target = JMAP[h] ? JMAP[h].map : (h === 'land' || h === 'life' ? h : 'wide');
  await setMode(target === 'life' ? 'wide' : target);
  if (h === 'life') setMode('life');
  if (JMAP[h]) selectJourney(h);
})();
