import { soundtrack } from './audio.js';

'use strict';

const $ = id => document.getElementById(id);


const params = new URLSearchParams(location.search);
const API = (() => {
  const override = params.get('api');
  if (override) return override.replace(/\/$/, '');
  if (typeof window.SPOOKY_API === 'string' && window.SPOOKY_API) {
    return window.SPOOKY_API.replace(/\/$/, '');
  }
  const host = location.hostname;
  if (host === '127.0.0.1' || host === 'localhost') {
    // Same-origin uvicorn (served by FastAPI) vs Live Server → local API.
    if (location.port === '8000' || location.port === '8001') return '';
    return 'http://127.0.0.1:8000';
  }
  // Production: API and UI share one origin when FastAPI serves static files.
  return '';
})();

const mode = ['custom','live'].includes(params.get('mode')) ? params.get('mode') : 'historical';
const liveMode = mode === 'live';
const modeSelect = $('dataMode'), dateSelect = $('dataDate'), sectorSelect = $('dataSector');
const status = $('dataStatus'), load = $('loadData');
const apiGroups = {tech:'Mega Cap Tech',semiconductors:'Semiconductors',software:'Software',banks:'Banks',energy:'Energy'};
const todayET = new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
$('customDate').max = todayET;
let scenarios = {}, dates = [], localError = '';
async function json(url) {
  const res = await fetch(url, {signal: AbortSignal.timeout(60000)});
  if (!res.ok) {
    const body = await res.json().catch(()=>({}));
    throw new Error(typeof body.detail === 'string' ? body.detail : `HTTP ${res.status}`);
  }
  return res.json();
}
try {
  scenarios = await json('./data/scenarios.json');
  dates = Object.keys(scenarios).sort();
} catch(e) { localError = e.message; }
function fill(select, entries, preferred) {
  select.replaceChildren(...entries.map(([v,label])=>new Option(label,v)));
  if(entries.some(([v])=>v===preferred)) select.value=preferred;
}
function fillLocalGroups(preferred) {
  fill(sectorSelect,Object.keys(scenarios[dateSelect.value] || {}).map(s=>[s,s]),preferred);
}
function configure(m, preferredDate, preferredSector) {
  modeSelect.value=m;
  dateSelect.hidden=m!=='historical';
  $('customDate').hidden=m!=='custom';
  if(m!=='historical') {
    $('customDate').value=preferredDate || dates[0] || todayET;
    fill(sectorSelect,Object.entries(apiGroups),preferredSector);
  } else {
    fill(dateSelect,dates.map(d=>[d,d]),preferredDate);
    fillLocalGroups(preferredSector);
  }
}
configure(mode,params.get('date'),params.get('sector'));
modeSelect.onchange=()=>configure(modeSelect.value,modeSelect.value==='custom'?dateSelect.value:$('customDate').value,sectorSelect.value);
dateSelect.onchange=()=>fillLocalGroups(sectorSelect.value);
$('dataForm').addEventListener('submit',e=>{
  e.preventDefault();
  const m=modeSelect.value;
  const d=m==='live'?todayET:m==='custom'?$('customDate').value:dateSelect.value;
  if(!d || !sectorSelect.value) {status.textContent='Select a valid date and stock group.';return;}
  const url=new URL(location.href);
  url.searchParams.set('mode',m);url.searchParams.set('date',d);url.searchParams.set('sector',sectorSelect.value);
  location.href=url.href;
});
let date=liveMode?todayET:mode==='custom'?$('customDate').value:dateSelect.value;
const sector=sectorSelect.value;
const witchDays = new Set(['2026-03-20','2026-06-18','2026-09-18','2026-12-18']);
let witchDay=witchDays.has(date);
$('dayLabel').textContent=witchDay?'QUADRUPLE WITCHING DAY':'NORMAL TRADING DAY';
$('dayLabel').className=witchDay?'cursed':'';
let dataset;
load.disabled=true;
status.textContent=mode==='custom'?'Fetching Alpaca market data…':'Loading historical replay…';
try {
  dataset=liveMode?await json(`${API}/api/live?${new URLSearchParams({sector})}`):mode==='custom'?await json(`${API}/api/replay?${new URLSearchParams({trading_date:date,sector})}`):scenarios[date]?.[sector];
  if(!dataset?.meta?.tickers?.length || !dataset?.frames?.length) throw new Error(localError || 'No market data available');
  if(!dataset.frames.every(f=>dataset.meta.tickers.every(t=>Number.isFinite(f.quotes?.[t.ticker])))) throw new Error('Incomplete stock quotes');
  if(liveMode){date=dataset.meta.date;witchDay=witchDays.has(date);$('dayLabel').textContent=witchDay?'QUADRUPLE WITCHING DAY':'NORMAL TRADING DAY';$('dayLabel').className=witchDay?'cursed':'';}
  status.textContent=`${mode!=='historical'?'Alpaca API':'Bundled dataset'} · ${date} · ${dataset.frames.length} observations`;
  $('dataFooter').textContent=`${liveMode?'Live market':mode==='custom'?'Custom replay':'Historical replay'} · ${dataset.frames.length} observations · Change vs. previous close · Source: ${dataset.meta.source || 'Bundled historical dataset'}`;
} catch(e) {
  status.textContent=`Unable to load replay: ${e.message}. ${mode!=='historical'?'Check FastAPI on port 8000 or choose Historical Replay.':'Check data/scenarios.json.'}`;
  status.classList.add('load-error');
  for(const id of ['play','restart','timeline']) $(id).disabled=true;
  throw e;
} finally {load.disabled=false;}
const {meta,frames}=dataset;

const FRAME_SECONDS = 5;
const BITE_TIMING = {
    chase: 1.4,
    bite: 1.7,
    freeze: 2.6,
    transform: 4.2
};
const BITE_THRESHOLD = -3;
let DURATION = frames.length * FRAME_SECONDS;
const css = getComputedStyle(document.documentElement);

const colors = {
    human: css.getPropertyValue('--human').trim(),
    safe: css.getPropertyValue('--safe').trim(),
    neutral: css.getPropertyValue('--neutral').trim(),
    zombie: css.getPropertyValue('--zombie').trim(),
    boss: css.getPropertyValue('--boss').trim(),
    cursed: css.getPropertyValue('--curse').trim()
};

const characterImages = {};
const sequences = {};
const effectImages = {};
const loadImage = path => new Promise(resolve => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => { console.warn('Missing asset:', path); resolve(null); };
  img.src = `${path}?v=20261204`;
});
const characterFolders = {
  boss: ['boss 기본자세','boss 추격자세'],
  zombie: ['infected 기본자세','infected 추격자세'],
  neutral: ['neutral 기본자세','neutral 도주자세'],
  human: ['survivor 기본자세','neutral 도주자세'],
  safe: ['safe 기본 자세','safe 도주자세']
};
const baseNames = {boss:'boss',zombie:'infected',neutral:'neutral',human:'survivor',safe:'safe'};
const loadFrames = (folder, suffix = '') =>
    Promise.all(
        [1,2,3,4].map(i =>
            loadImage(`${folder}/f${i}${suffix}.png`)
        )
    );
await Promise.all([
  ...Object.entries(characterFolders).map(async ([state, folders]) => {
    const [base, special] = await Promise.all(
        folders.map((folder, index) =>
            loadFrames(
                `./assets/characters/${folder}`,
                state === 'human' && index === 1 ? '-1' : ''
            )
        )
    );
    sequences[state] = {base, special: special || base};
    characterImages[state] = await loadImage(`./assets/characters/${baseNames[state]}.png`);
  }),
  ...['마녀','헬리콥터'].map(async name => { effectImages[name] = await loadFrames(`./assets/effects/${name}`); }),
  (async () => { effectImages.vaccine = await loadImage('./assets/effects/백신.png'); })()
]);
sequences.cursed = sequences.zombie;
characterImages.cursed = characterImages.zombie;
function animationImage(frames, phase) {
  return frames?.[Math.floor(Math.max(0,phase)) % 4] || frames?.find(Boolean);
}
function drawAsset(ctx,img,x,y,maxW,maxH) {
  if (!img) return false;
  const scale = Math.min(maxW/img.naturalWidth,maxH/img.naturalHeight);
  const w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  ctx.drawImage(img,x-w/2,y-h/2,w,h);
  return true;
}

const nameGroups = {boss:'bs',zombie:'if',cursed:'if',neutral:'nt',safe:'sf',human:'sv'};
const nameTickers = ['AMAT','AMD','AVGO','INTC','MU','NVDA','QCOM','TXN'];
const nameImages = {};
await Promise.all(Object.entries(nameGroups).filter(([state])=>state!=='cursed').flatMap(([state,folder]) => nameTickers.filter(t=>!(state==='neutral'&&t==='NVDA')&&!(state==='safe'&&t==='AVGO')).map(async ticker => {
  const file=state==='neutral'&&ticker==='AMAT'?'AMT':ticker;
  nameImages[`${state}:${ticker}`]=await loadImage(`./assets/name/${folder}/${file}.png`);
})));

const percent = value => (value > 0 ? '+' : '') + value.toFixed(2) + '%';
const track = $('track');
const street = $('street');
const runners = meta.tickers.map(({ticker,name}, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'runner';
  const quote = document.createElement('span');
  quote.className = 'quote';
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 128;
  sprite.setAttribute('aria-hidden','true');
  const hint = document.createElement('span');
  hint.className = 'hint';
  button.append(quote,sprite,hint);
  button.addEventListener('click', () => {
    openInspect(ticker);
  });
  track.append(button);
  return {ticker,name,index,button,quote,sprite,hint};
});
let playing = false, selected = null, elapsed = 0, currentFrame = -1, previousTime;
let bite, history, fighters;
const INSPECT_SPEED = .15;
function openInspect(ticker) {
  selected = ticker;
  $('detail').hidden = false;
  track.classList.add('inspecting');
  updateWatchlist(); render(); renderDetail();
  $('close').focus({preventScroll:true});
}
function closeInspect() {
  const previous = fighters.find(f => f.ticker === selected);
  selected = null;
  $('detail').hidden = true;
  track.classList.remove('inspecting');
  updateWatchlist(); render();
  previous?.button.focus({preventScroll:true});
}
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const ease = value => {
  const t = clamp(value,0,1);
  return t * t * (3 - 2 * t);
};
function getBoss(quotes) {
  return Object.keys(quotes).reduce((boss,ticker) =>
    quotes[ticker] < (boss === null ? 0 : quotes[boss]) ? ticker : boss, null);
}
function runSpeed(f) {
    const strength = Math.abs(f.value);
    return 0.35 + 0.65 * (1 - Math.exp(-strength / 1.5));
}
function formation() {
    const survivors = fighters.filter(f => f.value >= 0)
        .sort((a,b) => b.value - a.value || a.index - b.index);
    const infected = fighters.filter(f => f.value < 0)
        .sort((a,b) => a.value - b.value || a.index - b.index);
    const ordered = [...survivors, ...infected];
    const spacing = .84 / Math.max(1, ordered.length - 1);
    ordered.forEach((f,i) => {
        f.targetX = .08 + i * spacing;
        f.targetY = i % 2 === 0 ? .85 : .95;
    });
}
function updateFrame(index) {
  const {quotes,t} = frames[index];
  const eventTime = liveMode ? elapsed : index * FRAME_SECONDS;
  const boss = getBoss(quotes);
  fighters.forEach(f => {
    const prior = history.get(f.ticker);
    prior.beforeState = f.state;
    f.value = quotes[f.ticker];
    const fell = index > 0 && f.value < 0 && prior.last >= 0;
    if (fell) prior.cursed = witchDay;
    f.canBeBitten = fell && prior.last < 1;
    if (f.value < 0) prior.hasFallen = true;
    if (index > 0 && f.value > 0 && prior.hasFallen && !prior.vaccinated) {
      prior.vaccinated = true;
      f.recoveredAt = eventTime;
      f.rescueX = f.x;
      f.rescueY = f.y;
      f.rescueFrom = ['boss','cursed','zombie'].includes(f.state) ? f.state : 'zombie';
      prior.cursed = false;
    }
    if (f.value < 0) prior.vaccinated = false;
    f.curseAt = index > 0 && f.value < 0 && prior.last >= 0 ? eventTime : -Infinity;
    prior.last = f.value;
    f.state =
      f.ticker === boss ? 'boss' :
      f.value < 0 ? (prior.cursed ? 'cursed' : 'zombie') :
      f.value === 0 ? 'neutral' :
      f.value >= 1 ? 'safe' :
      'human';

  });
  formation();
  const attacker = fighters.find(f => f.ticker === boss);
  const victim = fighters.find(f => f.canBeBitten && ['cursed','zombie'].includes(f.state));
  if ((!bite || eventTime - bite.start >= BITE_TIMING.transform) && attacker?.value <= BITE_THRESHOLD && victim) {
    bite = {attacker:attacker.ticker,victim:victim.ticker,start:eventTime,
      startX:victim.x,startY:victim.y,fromState:history.get(victim.ticker).beforeState || 'human'};
  }
  currentFrame = index;
  $('clock').value = t;
  $('timeline').value = index;
  $('frameCount').textContent = (index + 1) + ' / ' + frames.length;
  renderDetail();
  updateMarketStats();
}
const watchRows = new Map();
$('stageMode').textContent = liveMode ? 'LIVE MARKET' : mode === 'custom' ? 'CUSTOM REPLAY' : 'HISTORICAL REPLAY';
function updateWatchlist() {
  $('watchCount').textContent = String(fighters.length).padStart(2,'0') + ' STOCKS';
  const labels = {human:'SURVIVOR',safe:'SAFE',neutral:'NEUTRAL',zombie:'INFECTED',cursed:'CURSED',boss:'BOSS'};
  for (const f of fighters) {
    let row = watchRows.get(f.ticker);
    if (!row) {
      const button = document.createElement('button'); button.type = 'button';
      const dot = document.createElement('span'); dot.className = 'watch-dot'; dot.setAttribute('aria-hidden','true');
      const ticker = document.createElement('strong'); ticker.textContent = f.ticker;
      const state = document.createElement('span'); state.className = 'watch-state';
      const value = document.createElement('span'); value.className = 'watch-value';
      button.append(dot,ticker,state,value);
      button.addEventListener('click',()=>openInspect(f.ticker));
      $('watchRows').append(button); row = {button,state,value}; watchRows.set(f.ticker,row);
    }
    row.button.className = 'watch-row '+f.state;
    row.button.setAttribute('aria-pressed',String(selected===f.ticker));
    row.state.textContent = labels[f.state]; row.value.textContent = percent(f.value);
  }
}
function updateMarketStats() {
    updateWatchlist();
    const total = fighters.length;

    const humans = fighters.filter(f =>
        ['human', 'safe', 'neutral'].includes(f.state)
    ).length;

    const infected = fighters.filter(f =>
        ['zombie', 'cursed', 'boss'].includes(f.state)
    ).length;

    const bosses = fighters.filter(f =>
        f.state === 'boss'
    ).length;

    const pad = n => String(n).padStart(2, '0');

    $('humanCount').textContent = pad(humans);
    $('infectedCount').textContent = pad(infected);
    $('bossCount').textContent = pad(bosses);

    $('humanDescription').textContent =
        `${humans} of ${total} stocks`;

    $('infectedDescription').textContent =
        `${infected} of ${total} stocks`;

    $('bossDescription').textContent =
        `${bosses} of ${infected} infected`;
}
function reset() {
  elapsed = 0;
  previousTime = undefined;
  currentFrame = -1;
  bite = null;
  history = new Map(runners.map(r => [r.ticker,{hasFallen:false,vaccinated:false,cursed:false,last:0}]));
  fighters = runners.map(r => ({...r,x:0,y:0,recoveredAt:-Infinity}));
  updateFrame(0);
  fighters.forEach(f => {f.x = f.targetX; f.y = f.targetY;});
}
function phaseAt(age) {
  if (age < 0 || age >= BITE_TIMING.transform) return 'run';
  if (age < BITE_TIMING.chase) return 'lunge';
  if (age < BITE_TIMING.bite) return 'bite';
  if (age < BITE_TIMING.freeze) return 'freeze';
  return 'transform';
}

function fit(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  return [canvas.getContext('2d'),w,h];
}
// Load the two independent parallax layers.
const worldImages = {};
await Promise.all(['city', 'road'].map(name => new Promise(resolve => {
  const img = new Image();
  img.onload = () => { worldImages[name] = img; resolve(); };
  img.onerror = () => { console.warn(`Missing background: ${name}.png`); resolve(); };
  img.src = `./assets/backgrounds/${name}.png`;
})));
function drawTiled(ctx, img, w, y, height, speed) {
  if (!img || height <= 0) return;
  const tileWidth = Math.max(1, Math.round(img.naturalWidth * height / img.naturalHeight));
  const offset = Math.floor(elapsed * speed) % tileWidth;
  for (let x = offset - tileWidth; x < w; x += tileWidth) {
    ctx.drawImage(img, x, y, tileWidth, height);
  }
}
function drawStreet() {
  const [ctx,w,h] = fit(street);
  const horizon = Math.round(h * .66);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#191922'; ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#15151d'; ctx.fillRect(0,horizon,w,h-horizon);
  drawTiled(ctx, worldImages.city, w, 0, horizon, 15);
  drawTiled(ctx, worldImages.road, w, horizon, h-horizon, 90);
  if (witchDay) {
    ctx.fillStyle = 'rgba(157,123,255,.07)'; ctx.fillRect(0,0,w,horizon);
  }
  if (witchDay) for (let i=0;i<4;i++) {
    const x = w + 60 - ((elapsed * 85 + i * (w+120)/4) % (w+120));
    const y = h * (.12 + i%2 * .12);
    drawAsset(ctx,animationImage(effectImages['마녀'],elapsed*8+i),x,y+20,100,85);
  }
}

function rescuePose(f) {
  const a = elapsed - f.recoveredAt;
  if (a < 0 || a >= 4.5) return null;
  const x0 = f.rescueX, y0 = f.rescueY;
  const endX = .08 + fighters.filter(g => g !== f && g.recoveredAt === f.recoveredAt && g.index < f.index).length * .12;
  const endY = .85;
  const lift = ease((a-2)/.5), travel = ease((a-2.5)/.7), drop = ease((a-3.2)/.6);
  const x = x0 + (endX-x0)*travel;
  const y = y0 + (.42-y0)*lift + (endY-.42)*drop;
  const hx = a < .8 ? x0 + (1.13-x0)*(1-ease(a/.8)) : a > 3.8 ? endX-(endX+.15)*ease((a-3.8)/.7) : x;
  const hy = a > 3.8 ? .16-.25*ease((a-3.8)/.7) : Math.max(.08,y-.30);
  return {a,x,y,hx,hy,endX,endY,heal:ease((a-1.2)/.8)};
}
function drawRescue(f,r,w,h) {
  const ctx = street.getContext('2d');
  const x=r.hx*w,y=r.hy*h;
  ctx.save();
  if (r.a >= .8 && r.a < 1.2) {
    const p=ease((r.a-.8)/.4);
    drawAsset(ctx,effectImages.vaccine,x+(r.x*w-x)*p,y+18+(r.y*h-45-y-18)*p,30,30);
  }
  if (r.a >= 1.2 && r.a < 2) {
    ctx.strokeStyle='#55D9F3';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(r.x*w,r.y*h-40,18+30*r.heal,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<8;i++){const t=i*Math.PI/4+elapsed*2;const px=r.x*w+Math.cos(t)*36,py=r.y*h-40+Math.sin(t)*36;ctx.fillStyle='#55D9F3';ctx.fillRect(px-4,py-1,8,2);ctx.fillRect(px-1,py-4,2,8);}
  }
  if(r.a>=2 && r.a<3.8){ctx.strokeStyle='#c4dbe3';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,y+19);ctx.lineTo(r.x*w,r.y*h-75);ctx.stroke();}
  drawAsset(ctx,animationImage(effectImages['헬리콥터'],elapsed*12),x,y,150,95);
  ctx.restore();
}
function drawSprite(f, frozen, attack, infection, rescue, fleeing) {
    const ctx = f.sprite.getContext('2d');
    const w = f.sprite.width;
    const h = f.sprite.height;

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    const stride = f.runPhase ?? 0;

    const bob = frozen ? 0 : Math.abs(Math.sin(stride * Math.PI / 2)) * (1 + 2 * (f.panic || 0));
    function drawCharacter(state, opacity = 1) {
        const seq = sequences[state];
        const special =
        (attack && ['boss','zombie','cursed'].includes(state)) ||
        (fleeing && ['neutral','safe','human'].includes(state));
        const img = frozen ? characterImages[state] || animationImage(seq?.base,0) : animationImage(special ? seq?.special : seq?.base,stride) || characterImages[state];

        if (!img) return;

        const scale = Math.min(
            (w - 4) / img.width,
            (h - 6) / img.height
        );

        const width = img.width * scale;
        const height = img.height * scale;

        ctx.save();
        ctx.globalAlpha = opacity;
        if (['boss','zombie','cursed','human','survivor','safe','neutral'].includes(state)) {
            ctx.translate(w, 0);
            ctx.scale(-1, 1);
        }
        if (fleeing && !frozen && ['human','safe','neutral'].includes(state)) {
            ctx.translate(w/2,h-4);
            ctx.rotate(Math.sin(elapsed * (5 + 5 * f.panic) + f.index) * (0.035 + 0.085 * f.panic));
            ctx.translate(-w/2,-h+4);
        }
        ctx.drawImage(
            img,
            (w - width) / 2,
            h - height - bob,
            width,
            height
        );

        ctx.restore();
    }

    ctx.save();

    // 인간에서 좀비로 점진적 변환
    if (rescue) {
        drawCharacter(f.rescueFrom, 1 - rescue.heal);
        drawCharacter(f.state, rescue.heal);
    } else if (
        f.state === 'zombie' ||
        f.state === 'cursed' ||
        f.state === 'boss'
    ) {
        const progress = Math.max(0, Math.min(1, infection));

        drawCharacter(bite?.victim === f.ticker ? bite.fromState : 'human', 1 - progress);
        drawCharacter(f.state, progress);
    } else {
        drawCharacter(f.state);
    }

    ctx.restore();
    if (witchDay && history.get(f.ticker)?.cursed && f.value < 0 && !rescue && infection > .5) {
        ctx.save();
        ctx.strokeStyle = '#9D7BFF';
        ctx.shadowColor = '#9D7BFF'; ctx.shadowBlur = 8;
        ctx.globalAlpha = .65;
        for(let i=0;i<7;i++) {
            const a = elapsed*2+i*Math.PI*2/7;
            const x = w/2+Math.cos(a)*45, y = h/2+Math.sin(a)*48;
            ctx.strokeRect(x,y,3,3);
        }
        ctx.restore();
    }
}

function render(dt = 0) {
  const age = bite ? elapsed - bite.start : -1;
  const phase = phaseAt(age);
  const victim = fighters.find(f => f.ticker === bite?.victim);
  const boss = fighters.find(f => f.ticker === bite?.attacker);
  const recovery = fighters.some(f => rescuePose(f) !== null);
  const curse = fighters.some(f => elapsed - f.curseAt < 1.45);
  $('announcement').textContent = phase === 'bite' ? 'BITE · '+victim.ticker :
    phase === 'freeze' ? victim.ticker+' · FALLING BEHIND' :
    phase === 'transform' ? victim.ticker+' · TURNING' :
    curse ? (witchDay ? 'THE WITCHES CAST A CURSE' : 'NEW INFECTION') : recovery ? 'VACCINE · BACK IN THE GREEN' : '';
  drawStreet();
  const w = track.clientWidth, h = track.clientHeight;
  // Snapshot positions so both sides react to the same gap.
  const positions = fighters.map(g => ({f:g,x:g.x}));
  const threatRange = .36;
  const bossGap = Math.max(.055, 68 / Math.max(w,1));
  const bossRunner = fighters.find(g => g.state === 'boss');
  const bossPos = positions.find(g => g.f === bossRunner);
  const bossTarget = bossPos && positions.filter(g => g.f.value >= 0 && g.x < bossPos.x && !rescuePose(g.f)).sort((a,b)=>b.x-a.x)[0];
  const pairGap = bossTarget ? bossPos.x-bossTarget.x : Infinity;
  const pairPanic = bossTarget ? clamp(1-(pairGap-bossGap)/(threatRange-bossGap),0,1) : 0;
  soundtrack.update({playing, inspecting: !!selected, infected: fighters.filter(f=>f.value<0).length, total: fighters.length, chasing: phase !== 'run' || pairPanic > 0, witch: witchDay });
  fighters.forEach(f => {
    const speed = runSpeed(f);
    const fx = positions.find(g=>g.f===f).x;
    const human = f.value >= 0;
    const distances = positions.filter(g=>human ? g.f.value<0 && g.x>fx : g.f.value>=0 && g.x<fx).map(g=>Math.abs(g.x-fx));
    const distance = Math.min(Infinity,...distances);
    const danger = clamp(1-distance/threatRange,0,1);
    const fleeing = (f === victim && phase === 'lunge') || human && distance < threatRange;
    const pursuing = !human && distance < threatRange;
    const paired = f === bossRunner || f === bossTarget?.f;
    const urgency = Math.max(danger, paired ? pairPanic : 0, f===victim && phase==='lunge' ? 1 : 0);
    f.panic = urgency;
    const rescueNow = rescuePose(f);
    const stopped = (f === victim && ['bite','freeze'].includes(phase)) || !!rescueNow && rescueNow.a < 3.8;
    const fps = (human || f===victim && phase==='lunge') ? 5 + speed + 6 * urgency : 4 + 2 * speed + (f.state==='boss'?7:4)*urgency;
    if (!stopped) f.runPhase = (f.runPhase ?? 0) + dt * fps;
    const blend = 1 - Math.exp(-dt * (1.5 + 3 * speed));
    f.x += (f.targetX - f.x) * blend;
    f.y += (f.targetY - f.y) * blend;
    // Symmetric wobble, not a permanent leftward displacement.
    let x = f.x + (stopped ? 0 : Math.sin(elapsed*(5+4*urgency)+f.index)*(.002+.008*urgency));
    // Visual chase: close the gap without changing quote-based ranks.
    if (f === bossRunner && bossTarget && pairPanic > 0 && phase === 'run') {
      const desiredGap = bossGap + .012 + .009*Math.sin(elapsed*5);
      const targetX = bossTarget.x + desiredGap;
      x -= Math.max(0, x-targetX) * pairPanic * .85;
      x = Math.max(x,bossTarget.x+bossGap);
    }
    let y = f.y;

    const isVictim = f === victim && phase !== 'run';

    const conversion = ease(
        (age - BITE_TIMING.freeze) /
        (BITE_TIMING.transform - BITE_TIMING.freeze)
    );

    const victimX = bite
        ? Math.min(
            .94,
            bite.startX +
            clamp(
                (age - BITE_TIMING.chase) * .12,
                0,
                .25
            )
        )
        : 0;
    // 보스의 추격 및 물림
    if (f === boss && phase !== 'run') {
        const contactX = Math.min(
            .945,
            victimX + 54 / w
        );
        const approach = ease(
            age / BITE_TIMING.chase
        );
        const retreat = ease(
            (age - BITE_TIMING.bite) / .8
        );

        const lunge = approach * (1 - retreat);

        x += (contactX - x) * lunge;
        y += (bite.startY - y) * lunge;
    }
    // 물린 인간의 정지 및 좀비화
    if (isVictim) {
        x = victimX + (x - victimX) * conversion;
        y = bite.startY + (y - bite.startY) * conversion;
    }
    const rescue = rescuePose(f);
    const recovered = !!rescue;
    if (rescue) {
      if (rescue.a < 3.8) { x = rescue.x; y = rescue.y; }
      else { x = rescue.endX + (x-rescue.endX)*ease((rescue.a-3.8)/.7); y = rescue.endY+(y-rescue.endY)*ease((rescue.a-3.8)/.7); }
      drawRescue(f,rescue,w,h);
    }
    f.button.style.left = (clamp(x,.055,.95)*w)+'px';
    f.button.style.top = (y*h)+'px';
    const infection = isVictim ? conversion : Number(f.value < 0);
    f.button.className = 'runner '+(rescue && rescue.heal < .5 ? f.rescueFrom : isVictim && infection < .58 ? 'human' : f.state);
    f.button.classList.toggle(
      'bitten',
      isVictim && phase === 'bite'
    );
    f.button.classList.toggle(
      'turning',
      isVictim && phase === 'transform'
    );
    f.button.setAttribute('aria-pressed',String(selected === f.ticker));
    f.button.classList.toggle('inspect-selected', selected === f.ticker);
    
    const labelKey = f.ticker;

    if (f.labelKey !== labelKey) {
        const ticker = document.createElement('span');
        ticker.className = 'ticker';
        ticker.textContent = f.ticker;

        const change = document.createElement('span');
        change.className = 'change';

        f.quote.replaceChildren(ticker, change);
        f.changeNode = change;
        f.labelKey = labelKey;
    }

    f.changeNode.textContent = percent(f.value);

    f.hint.textContent = isVictim && (phase === 'bite' || phase === 'freeze') ? 'BITTEN' :
      isVictim && phase === 'transform' ? 'TURNING' :
      recovered ? (rescue.a < 1.2 ? '✚ VACCINE' : rescue.a < 2 ? 'RECOVERING' : rescue.a < 3.8 ? 'AIRLIFT' : 'RESCUED!') : f.state === 'boss' ? 'BOSS' : '';
    f.button.style.zIndex = recovered ? 4 : isVictim ? 3 : f.state === 'boss' ? 2 : 1;
    drawSprite(f,(recovered && rescue.a < 3.8) || (isVictim && (phase === 'bite' || phase === 'freeze')),(f === boss && ['lunge','bite'].includes(phase)) || pursuing,infection,rescue,fleeing);
  });
}
function renderDetail() {
  if (!selected || $('detail').hidden) return;
  const f = fighters.find(entry => entry.ticker === selected);
  const labels = {human:'SURVIVOR',safe:'SAFE',neutral:'NEUTRAL',zombie:'INFECTED',cursed:'CURSED',boss:'BOSS'};
  $('company').textContent = f.ticker;
  $('inspectName').textContent = f.name || '';
  $('inspectName').hidden = !f.name || f.name === f.ticker;
  $('inspectStatus').textContent = labels[f.state];
  $('detail').style.setProperty('--target-color', colors[f.state]);
  const observed = frames.slice(0,currentFrame+1).map(frame => frame.quotes[selected]);
  const low = Math.min(...observed), high = Math.max(...observed);
  for (const [id,value] of [['inspectLow',low],['inspectHigh',high]]) {
    $(id).textContent = percent(value);
    $(id).style.color = value < 0 ? colors.zombie : value > 0 ? colors.human : colors.neutral;
  }
  $('inspectRelated').replaceChildren(...fighters.filter(g => g !== f).map(g => {
    const row = document.createElement('div');
    const ticker = document.createElement('span'); ticker.className = 'related-ticker'; ticker.textContent = g.ticker;
    const value = document.createElement('span'); value.textContent = percent(g.value); value.style.color = colors[g.state];
    row.append(ticker,value); return row;
  }));
  const events = [];
  for(let i=1;i<=currentFrame;i++) {
    const prev=frames[i-1].quotes[selected], next=frames[i].quotes[selected];
    if(prev>=0 && next<0) events.push(frames[i].t+' · '+(witchDay?'CURSED':'INFECTED'));
    if(next>0 && prev<=0 && frames.slice(0,i).some(frame=>frame.quotes[selected]<0)) events.push(frames[i].t+' · RECOVERY');
  }
  $('inspectLog').replaceChildren(...(events.length ? events : ['No transitions observed']).map(event => {
    const line = document.createElement('div'); line.textContent = event; return line;
  }));
  $('last').textContent = percent(f.value);
  $('inspectTime').textContent = frames[currentFrame].t+' ET';
  $('inspectChartNote').hidden = observed.length !== 1;
  const [ctx,w,h] = fit($('chart'));
  ctx.clearRect(0,0,w,h);
  const max = Math.max(.1,...observed), min = Math.min(-.1,...observed);
  const y = v => 8+(max-v)/(max-min)*(h-28);
  const x = i => observed.length === 1 ? w/2 : 8+i*(w-16)/(observed.length-1);
  ctx.strokeStyle = '#333542'; ctx.setLineDash([4,4]); ctx.beginPath();ctx.moveTo(8,y(0));ctx.lineTo(w-8,y(0));ctx.stroke();
  ctx.setLineDash([]); ctx.strokeStyle = ctx.fillStyle = colors[f.state]; ctx.lineWidth = 2;
  ctx.beginPath(); observed.forEach((v,i) => i ? ctx.lineTo(x(i),y(v)) : ctx.moveTo(x(i),y(v))); ctx.stroke();
  ctx.beginPath();ctx.arc(x(observed.length-1),y(observed.at(-1)),4,0,Math.PI*2);ctx.fill();
  ctx.fillStyle = '#A0A3B1'; ctx.font = '11px "Departure Mono", monospace';
  ctx.textAlign = observed.length === 1 ? 'center' : 'left'; ctx.fillText(frames[0].t,observed.length === 1 ? w/2 : 8,h-3);
  if(observed.length > 1) { ctx.textAlign = 'right'; ctx.fillText(frames[currentFrame].t,w-8,h-3); }
  ctx.textAlign = 'left';
}
function setPlaying(value) {
  playing = value;
  soundtrack.setPlaying(value);
  previousTime = undefined;
  $('play').textContent = value ? '⏸ Pause' : liveMode ? '▶ Resume' : '▶ Play';
}
function tick(now) {
  if (playing) {
    const dt = previousTime === undefined ? 0 : Math.min(.05,(now-previousTime)/1000) * (selected ? INSPECT_SPEED : 1);
    previousTime = now;
    elapsed = liveMode ? elapsed+dt : Math.min(DURATION,elapsed+dt);
    const index = Math.min(frames.length-1,Math.floor(elapsed/FRAME_SECONDS));
    if (!liveMode && index !== currentFrame) updateFrame(index);
    render(dt);
    if (!liveMode && elapsed >= DURATION) setPlaying(false);
  }
  requestAnimationFrame(tick);
}
$('timeline').max = frames.length-1;
$('timeline').addEventListener('input', event => {
  const index = Number(event.target.value);
  reset();
  for (let i = 1; i <= index; i++) {
    updateFrame(i);
    if (i !== index || bite?.start !== index * FRAME_SECONDS) {
      fighters.forEach(f => {f.x=f.targetX; f.y=f.targetY;});
    }
  }
  elapsed = index * FRAME_SECONDS;
  render();
});
$('restart').addEventListener('click', () => {setPlaying(false);reset();render();});
$('play').addEventListener('click', () => {
  if (!liveMode && elapsed >= DURATION) reset();
  if (!playing) soundtrack.unlock();
  setPlaying(!playing);
  render();
});
$('close').addEventListener('click', closeInspect);
document.addEventListener('keydown', e => { if(e.key === 'Escape' && selected) closeInspect(); });
window.addEventListener('resize', () => {render();renderDetail();});
reset();
render();
requestAnimationFrame(tick);


if (liveMode) {
  $('timeline').hidden = true;
  $('restart').hidden = true;
  setPlaying(true);
  function liveStatus(data) {
    status.classList.remove('load-error');
    $('frameCount').textContent = data.market_open ? 'LIVE MARKET' : 'MARKET CLOSED';
    status.textContent = `${data.meta.source} · Session ${data.meta.date} · Latest bar ${data.frames[0].t} ET · ${data.market_open ? 'LIVE MARKET' : 'MARKET CLOSED'} · Refresh every 60s`;
    $('dataFooter').textContent = 'Live market · Latest completed IEX minute bars (timestamps may differ by stock) · Change vs. previous close';
  }
  liveStatus(dataset);
  async function refreshLive() {
    try {
      const data = await json(`${API}/api/live?${new URLSearchParams({sector})}`);
      const next = data.frames[0];
      if (!next || !meta.tickers.every(t=>Number.isFinite(next.quotes?.[t.ticker]))) throw new Error('Incomplete live quotes');
      if(data.meta.date !== date) {location.reload();return;}
      const last = frames.at(-1);
      if(next.timestamp !== last.timestamp || JSON.stringify(next.quotes)!==JSON.stringify(last.quotes)) {
        frames.push(next);
        DURATION=frames.length*FRAME_SECONDS;
        
        updateFrame(frames.length-1);
        $('timeline').max=frames.length-1;
        $('timeline').value=frames.length-1;

      }
      liveStatus(data);
    } catch(e) {
      status.classList.add('load-error');
      status.textContent=`Live refresh failed: ${e.message}. Keeping last data; retrying in 60s.`;
    } finally {setTimeout(refreshLive,60000);}
  }
  setTimeout(refreshLive,60000);
}
