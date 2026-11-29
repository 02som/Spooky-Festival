
'use strict';

const $ = id => document.getElementById(id);

const response = await fetch(
  './data/quad_witching_2026-03-20_tech_frames.json'
);

if (!response.ok) {
  throw new Error('Failed to load market data');
}

const { meta, frames } = await response.json();

const FRAME_SECONDS = 5;
const BITE_THRESHOLD = -3;
const DURATION = frames.length * FRAME_SECONDS;
const css = getComputedStyle(document.documentElement);

const colors = {
    human: css.getPropertyValue('--human').trim(),
    safe: css.getPropertyValue('--safe').trim(),
    neutral: css.getPropertyValue('--neutral').trim(),
    zombie: css.getPropertyValue('--zombie').trim(),
    boss: css.getPropertyValue('--boss').trim(),
    cursed: css.getPropertyValue('--curse').trim()
};

const CHARACTER_PATH = './assets/characters/';

const characterFiles = {
    boss: 'boss v.1.png',
    zombie: 'infected v.1.png',
    cursed: 'infected v.1.png',
    neutral: 'neutral v.1.png',
    human: 'survivor v.1.png',
    safe: 'safe v.1.png'
};

const characterImages = {};

await Promise.all(
    Object.entries(characterFiles).map(([state, filename]) =>
        new Promise(resolve => {
            const img = new Image();

            img.onload = () => {
                characterImages[state] = img;
                console.log('Loaded:', filename);
                resolve();
            };

            img.onerror = () => {
                console.error('Failed to load:', filename);
                resolve();
            };

            img.src = CHARACTER_PATH + filename;
        })
    )
);

console.log('Character images:', characterImages);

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
    selected = ticker;
    $('detail').hidden = false;
    renderDetail();
  });
  track.append(button);
  return {ticker,name,index,button,quote,sprite,hint};
});
let playing = false, selected = null, elapsed = 0, currentFrame = -1, previousTime;
let bite, history, fighters;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const ease = value => {
  const t = clamp(value,0,1);
  return t * t * (3 - 2 * t);
};
function getBoss(quotes) {
  return Object.keys(quotes).reduce((boss,ticker) =>
    quotes[ticker] < (boss === null ? 0 : quotes[boss]) ? ticker : boss, null);
}
function formation() {
    const ordered = [
        ...fighters.filter(f => f.state === 'safe'),
        ...fighters.filter(f =>
            ['human', 'neutral'].includes(f.state)
        ),
        ...fighters.filter(f => f.state === 'boss'),
        ...fighters.filter(f =>
            ['zombie', 'cursed'].includes(f.state)
        )
    ];

    const start = 0.08;
    const end = 0.92;
    const spacing = (end - start) /
        Math.max(1, ordered.length - 1);

    ordered.forEach((f, i) => {
        f.targetX = start + i * spacing;
        f.targetY = i % 2 === 0 ? 0.73 : 0.83;
    });
}
function updateFrame(index) {
  const {quotes,t} = frames[index];
  const boss = getBoss(quotes);
  fighters.forEach(f => {
    const prior = history.get(f.ticker);
    f.value = quotes[f.ticker];
    const fell = index > 0 && f.value < 0 && prior.last >= 0;
    if (fell) prior.cursed = true;
    f.canBeBitten = fell && prior.last < 1;
    if (f.value < 0) prior.hasFallen = true;
    if (f.value > 0 && prior.hasFallen && !prior.vaccinated) {
      prior.vaccinated = true;
      f.recoveredAt = index * FRAME_SECONDS;
    }
    f.curseAt = index > 0 && f.value < 0 && prior.last >= 0 ? index * FRAME_SECONDS : -Infinity;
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
  const victim = fighters.find(f => f.canBeBitten && f.state === 'cursed');
  if (!bite && attacker?.value <= BITE_THRESHOLD && victim) {
    bite = {attacker:attacker.ticker,victim:victim.ticker,start:index * FRAME_SECONDS,
      startX:victim.x,startY:victim.y};
  }
  currentFrame = index;
  $('clock').value = t;
  $('timeline').value = index;
  $('frameCount').textContent = (index + 1) + ' / ' + frames.length;
  renderDetail();
  updateMarketStats();
}
function updateMarketStats() {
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
  if (age < 0 || age >= 3.45) return 'run';
  if (age < .95) return 'lunge';
  if (age < 1.22) return 'bite';
  if (age < 2.08) return 'freeze';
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
function drawStreet() {
  const [ctx,w,h] = fit(street);
  const sky = ctx.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#19122c'); sky.addColorStop(1,'#542d4f');
  ctx.fillStyle = sky; ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#e3a582'; ctx.beginPath(); ctx.arc(w*.79,h*.20,35,0,Math.PI*2); ctx.fill();
  for (let layer = 0; layer < 2; layer++) {
    const step = layer ? 108 : 74;
    const shift = elapsed * (layer ? 112 : 39);
    for (let i = -1; i <= Math.ceil(w / step); i++) {
      const x = i * step + shift % step;
      const n = i - Math.floor(shift / step);
      const height = h * (0.22 + (Math.sin(n * 4.71 + layer) + 1) * 0.105);
      const y = h * .66 - height;
      ctx.fillStyle = layer ? '#22172f' : '#352542'; ctx.fillRect(x,y,step-9,height);
      ctx.fillStyle = layer ? '#98624d' : '#604459';
      for (let row = y+15; row < h*.59; row += 23) {
        for (let col = 14; col < step-13; col += 20) {
          if (Math.sin(n+col+row) > -.12) ctx.fillRect(x+col,row,7,10);
        }
      }
    }
  }
  ctx.fillStyle = '#201a2a'; ctx.fillRect(0,h*.66,w,h*.34);
  ctx.fillStyle = '#56415a'; ctx.fillRect(0,h*.66,w,4);
  ctx.fillStyle = '#7b5b69';
  for (let x = -110 + elapsed * 185 % 110; x < w; x += 110) ctx.fillRect(x,h*.87,44,3);
  ctx.fillStyle = '#37293d'; ctx.fillRect(0,h*.94,w,3);
  if (elapsed < 1.45 || fighters.some(f => elapsed - f.curseAt < 1.45)) {
    const x = w * (1.03 - (elapsed % FRAME_SECONDS) * .53);
    const y = h * .29;
    ctx.fillStyle = '#c283ff';
    ctx.fillRect(x-25,y+6,60,3);
    ctx.fillStyle = '#140d23';
    ctx.fillRect(x-7,y-3,20,10);
    ctx.fillRect(x-12,y-9,23,5);
    ctx.fillRect(x-5,y-19,12,11);
    ctx.fillRect(x-1,y-26,7,7);
  }
}

function drawSprite(f, frozen, attack, infection) {
    const ctx = f.sprite.getContext('2d');
    const w = f.sprite.width;
    const h = f.sprite.height;

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;

    const stride = elapsed * 22 + f.index * 2;

    const bob = frozen
        ? 0
        : Math.abs(Math.sin(stride)) * 7;

    const sway = frozen
        ? 0
        : Math.sin(stride) * 0.07;

    function drawCharacter(state, opacity = 1) {
        const img = characterImages[state];

        if (!img) return;

        const scale = Math.min(
            (w - 4) / img.width,
            (h - 6) / img.height
        );

        const width = img.width * scale;
        const height = img.height * scale;

        ctx.globalAlpha = opacity;

        ctx.drawImage(
            img,
            (w - width) / 2,
            h - height - bob,
            width,
            height
        );

        ctx.globalAlpha = 1;
    }

    ctx.save();
    if (!frozen) {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.08 + sway);
      ctx.translate(-w / 2, -h / 2);
    }

    // 물림 직후 정지
    if (frozen) {
        ctx.translate(w / 2, h / 2);
        ctx.rotate(0.08);
        ctx.translate(-w / 2, -h / 2);
    }

    // 인간에서 좀비로 점진적 변환
    if (
        f.state === 'zombie' ||
        f.state === 'cursed' ||
        f.state === 'boss'
    ) {
        const progress = Math.max(0, Math.min(1, infection));

        drawCharacter('human', 1 - progress);
        drawCharacter(f.state, progress);
    } else {
        drawCharacter(f.state);
    }

    ctx.restore();
}

function render(dt = 0) {
  const age = bite ? elapsed - bite.start : -1;
  const phase = phaseAt(age);
  const victim = fighters.find(f => f.ticker === bite?.victim);
  const boss = fighters.find(f => f.ticker === bite?.attacker);
  const recovery = fighters.some(f => elapsed - f.recoveredAt < 1.4);
  const curse = fighters.some(f => elapsed - f.curseAt < 1.45);
  $('announcement').textContent = phase === 'bite' ? 'BITE · '+victim.ticker :
    phase === 'freeze' ? victim.ticker+' · FALLING BEHIND' :
    phase === 'transform' ? victim.ticker+' · TURNING' :
    curse ? 'THE WITCHES CAST A CURSE' : recovery ? 'VACCINE · BACK IN THE GREEN' : '';
  drawStreet();
  const w = track.clientWidth, h = track.clientHeight;
  fighters.forEach(f => {
    const blend = 1 - Math.exp(-dt * 3.5);
    f.x += (f.targetX - f.x) * blend;
    f.y += (f.targetY - f.y) * blend;
    // The camera follows the pack. Runners advance left in world space
    // while their visible spacing changes with pace and formation.
    const strideOffset = Math.sin(elapsed * 2.8 + f.index) * .015;
    const cameraLead = Math.sin(elapsed * .95) * .025;
    let x = f.x + strideOffset - cameraLead;
    if (f.value < 0) {
      const chase = (1 - Math.cos(elapsed * 1.65 + f.index * .35)) / 2;
      const nearest = Math.max(
          .30,
          ...fighters
              .filter(other =>
                  ['human', 'neutral'].includes(other.state) &&
                  other.x < f.x
              )
              .map(other => other.x)
      );

      const gap = f.state === 'boss' ? .09 : .13;
      x -= Math.min(.11, Math.max(0, x - nearest - gap)) * chase;
    }
    let y = f.y;
    const isVictim = f === victim && phase !== 'run';
    const fallBack = clamp((age-.95) * .19,0,.40);
    const victimX = bite ? Math.min(.94,bite.startX + fallBack) : 0;
    const conversion = ease((age-2.08)/1.37);
    if (f === boss && phase !== 'run') {
      const contactX = Math.min(.945,victimX + 54/w);
      const lunge = ease(age/.95) * (1-ease((age-1.22)/.65));
      x += (contactX - x) * lunge;
      y += (bite.startY - y) * lunge;
    }
    if (isVictim) {
      x = victimX + (x-victimX)*conversion;
      y = bite.startY + (y-bite.startY)*conversion;
    }
    const recovered = elapsed-f.recoveredAt < 1.4;
    if (recovered) x -= Math.sin(clamp((elapsed-f.recoveredAt)/1.4,0,1)*Math.PI)*.07;
    f.button.style.left = (clamp(x,.055,.95)*w)+'px';
    f.button.style.top = (y*h)+'px';
    const infection = isVictim ? conversion : Number(f.value < 0);
    f.button.className = 'runner '+(isVictim && infection < .58 ? 'human' : f.state);
    f.button.setAttribute('aria-pressed',String(selected === f.ticker));
    f.quote.innerHTML = `
      <span class="ticker">${f.ticker}</span>
      <span class="change">${percent(f.value)}</span>
    `;
    f.hint.textContent = isVictim && (phase === 'bite' || phase === 'freeze') ? 'BITTEN' :
      isVictim && phase === 'transform' ? 'TURNING' :
      recovered ? '✚ VACCINE' : f.state === 'boss' ? 'BOSS' : '';
    f.button.style.zIndex = isVictim ? 3 : f.state === 'boss' ? 2 : 1;
    drawSprite(f,isVictim && (phase === 'bite' || phase === 'freeze'),f === boss && phase === 'bite',infection);
  });
}
function renderDetail() {
  if (!selected || $('detail').hidden) return;
  const f = fighters.find(entry => entry.ticker === selected);
  $('company').textContent = f.name+' · '+f.ticker;
  $('last').textContent = percent(f.value)+' at '+frames[currentFrame].t+' ET';
  const [ctx,w,h] = fit($('chart'));
  ctx.clearRect(0,0,w,h);
  const values = frames.map(frame => frame.quotes[selected]);
  const max = Math.max(.1,...values), min = Math.min(-.1,...values);
  const y = v => 10+(max-v)/(max-min)*(h-30);
  const x = i => 8+i*(w-16)/(frames.length-1);
  ctx.strokeStyle = '#705b7e';ctx.beginPath();ctx.moveTo(8,y(0));ctx.lineTo(w-8,y(0));ctx.stroke();
  ctx.strokeStyle = ctx.fillStyle = colors[f.state];
  ctx.setLineDash([3,5]); ctx.lineWidth = 2;
  ctx.beginPath();
  values.slice(0,currentFrame+1).forEach((v,i) => i ? ctx.lineTo(x(i),y(v)) : ctx.moveTo(x(i),y(v)));
  ctx.stroke(); ctx.setLineDash([]);
  values.slice(0,currentFrame+1).forEach((v,i) => {
    ctx.beginPath();ctx.arc(x(i),y(v),i === currentFrame ? 5 : 3,0,Math.PI*2);ctx.fill();
  });
  ctx.fillStyle = '#cfbbda'; ctx.font = '11px monospace';
  ctx.fillText(frames[0].t,8,h-3); ctx.fillText(frames.at(-1).t,w-43,h-3);
}
function setPlaying(value) {
  playing = value;
  previousTime = undefined;
  $('play').textContent = value ? '⏸ Pause' : '▶ Play';
}
function tick(now) {
  if (playing) {
    const dt = previousTime === undefined ? 0 : Math.min(.05,(now-previousTime)/1000);
    previousTime = now;
    elapsed = Math.min(DURATION,elapsed+dt);
    const index = Math.min(frames.length-1,Math.floor(elapsed/FRAME_SECONDS));
    if (index !== currentFrame) updateFrame(index);
    render(dt);
    if (elapsed >= DURATION) setPlaying(false);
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
  if (elapsed >= DURATION) reset();
  setPlaying(!playing);
});
$('close').addEventListener('click', () => {$('detail').hidden=true;selected=null;render();});
window.addEventListener('resize', () => {render();renderDetail();});
reset();
render();
requestAnimationFrame(tick);
