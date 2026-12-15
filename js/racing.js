// Surprise Arena - Turbo Arena v4.0 (Overhauled Long-Track Arcade Racing + Curves + Boost Pads + Shield + Speedometer)
window.RacingModule = (() => {
  const C = window.ArenaCore;

  const CARS = [
    { id: 0, name: 'سيدان ستريت', emoji: '🚙', color: '#38bdf8', accent: '#0284c7', price: 0, baseSpeed: 1.0 },
    { id: 1, name: 'توربو سبورت', emoji: '🏎️', color: '#ef4444', accent: '#b91c1c', price: 200, baseSpeed: 1.12 },
    { id: 2, name: 'نيون فانتوم', emoji: '⚡', color: '#ec4899', accent: '#9d174d', price: 450, baseSpeed: 1.24 },
    { id: 3, name: 'الوحش الذهبي', emoji: '👑', color: '#fbbf24', accent: '#b45309', price: 800, baseSpeed: 1.38 }
  ];

  const TRACKS = [
    { name: 'طريق الكورنيش الليلي 🌃', bg: '#070b1a', road: '#1e293b', border: '#38bdf8', grass: '#0f172a' },
    { name: 'صحراء السباق الحارقة 🏜️', bg: '#1c1008', road: '#292524', border: '#f59e0b', grass: '#451a03' },
    { name: 'حلبة النيون السريعة 💜', bg: '#0f051d', road: '#1e1b4b', border: '#ec4899', grass: '#1e1035' }
  ];

  let rafId = null;
  let running = false;
  let keys = { left: false, right: false, nitro: false };
  let player = null;
  let rivals = [];
  let items = []; // coins, boost pads, shields
  let raceLen = 14000;
  let roadOffset = 0;
  let collectedCoins = 0;
  let shakeFrames = 0;
  let currentTrack = TRACKS[0];

  function renderGarage() {
    document.getElementById('raceLevelBadge').textContent = `المستوى ${C.state.raceLevel}`;
    const grid = document.getElementById('garageCarsGrid');
    grid.innerHTML = '';

    C.state.ownedCars = C.state.ownedCars || [0];
    CARS.forEach(car => {
      const owned = C.state.ownedCars.includes(car.id);
      const selected = C.state.selectedCar === car.id;
      const div = document.createElement('div');
      div.className = `car-card ${selected ? 'selected' : ''}`;
      div.innerHTML = `
        <div class="car-preview">${car.emoji}</div>
        <div class="car-name">${car.name}</div>
        <div class="car-price">${selected ? '✅ مختارة' : owned ? 'اضغط للاختيار' : `🪙 ${car.price}`}</div>
      `;
      div.addEventListener('click', () => {
        if (owned) {
          C.state.selectedCar = car.id;
          C.save();
          C.playTone(720, 0.08);
          renderGarage();
        } else if (C.state.coins >= car.price) {
          C.addCoins(-car.price);
          C.state.ownedCars.push(car.id);
          C.state.selectedCar = car.id;
          C.save();
          C.playPunch();
          C.confetti(40);
          renderGarage();
        } else {
          C.playWrong();
        }
      });
      grid.appendChild(div);
    });

    const upBox = document.getElementById('garageUpgrades');
    upBox.innerHTML = '';
    const stats = [
      { key: 'speed', label: '⚡ السرعة القصوى' },
      { key: 'nitro', label: '🔥 قوة النيترو' },
      { key: 'handling', label: '🎯 التحكم والانزلاق' }
    ];
    stats.forEach(st => {
      const lv = C.state.upgrades[st.key] || 1;
      const cost = lv * 90;
      const row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML = `
        <div>
          <div style="font-size:13.5px;font-weight:800;">${st.label}</div>
          <div style="font-size:11px;color:#94a3b8;">المستوى ${lv} / 5</div>
        </div>
        <button class="small-next-btn" ${lv >= 5 ? 'disabled style="opacity:0.4"' : ''}>
          ${lv >= 5 ? 'MAX' : `طوّر 🪙 ${cost}`}
        </button>
      `;
      const btn = row.querySelector('button');
      if (lv < 5) {
        btn.addEventListener('click', () => {
          if (C.state.coins >= cost) {
            C.addCoins(-cost);
            C.state.upgrades[st.key] = lv + 1;
            C.save();
            C.playPunch();
            renderGarage();
          } else {
            C.playWrong();
          }
        });
      }
      upBox.appendChild(row);
    });
  }

  function openGarage() {
    renderGarage();
    C.showScreen('raceGarageScreen');
  }

  // Smooth road curve center offset based on distance
  function roadCurveX(dist) {
    return Math.sin(dist * 0.00085) * 34 + Math.cos(dist * 0.00037) * 18;
  }

  function startRace() {
    C.showScreen('racePlayScreen');
    document.getElementById('raceEndOverlay').classList.remove('show');
    const canvas = document.getElementById('raceCanvas');
    const W = canvas.width;
    const H = canvas.height;
    const carSpec = CARS[C.state.selectedCar] || CARS[0];
    const up = C.state.upgrades;
    const lv = C.state.raceLevel;

    currentTrack = TRACKS[(lv - 1) % TRACKS.length];
    // Much longer, exciting 3-sector race!
    raceLen = 13500 + lv * 2200;
    collectedCoins = 0;
    roadOffset = 0;
    shakeFrames = 0;
    keys = { left: false, right: false, nitro: false };

    player = {
      relX: 0, // relative to road center (-105..+105)
      y: H - 96,
      w: 34,
      h: 62,
      dist: 0,
      speed: 0,
      maxSpeed: (9.2 + up.speed * 0.65) * carSpec.baseSpeed,
      handling: 4.8 + up.handling * 0.72,
      nitro: 100,
      nitroPower: 4.2 + up.nitro * 0.55,
      boostTimer: 0,
      shieldTimer: 0,
      tilt: 0,
      color: carSpec.color,
      accent: carSpec.accent
    };

    const rivalColors = ['#22c55e', '#f97316', '#a855f7', '#06b6d4', '#e11d48'];
    rivals = rivalColors.map((col, i) => ({
      relX: -85 + i * 42,
      targetRelX: -85 + i * 42,
      w: 34,
      h: 60,
      dist: 160 + i * 190,
      baseSpeed: 8.2 + lv * 0.48 + i * 0.28,
      speed: 8.2 + lv * 0.48,
      color: col,
      laneTimer: 35 + i * 25
    }));

    // Populate coins, boost pads, and shields along the long track
    items = [];
    for (let d = 400; d < raceLen - 350; d += 290) {
      const r = Math.random();
      const type = r < 0.14 ? 'boost' : r < 0.22 ? 'shield' : 'coin';
      items.push({
        type,
        dist: d,
        relX: (Math.random() - 0.5) * 190,
        taken: false
      });
    }

    running = true;
    loop();
  }

  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function drawCar(ctx, x, y, w, h, color, accent, isNitro, hasShield, tilt = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    if (hasShield) {
      ctx.beginPath();
      ctx.arc(0, 0, h * 0.68, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#38bdf8';
      ctx.stroke();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 4, -h / 2 + 5, w, h, 9);
    ctx.fill();

    // Nitro flame
    if (isNitro) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(-10, h / 2);
      ctx.lineTo(0, h / 2 + 24 + Math.random() * 16);
      ctx.lineTo(10, h / 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(-5, h / 2);
      ctx.lineTo(0, h / 2 + 14 + Math.random() * 8);
      ctx.lineTo(5, h / 2);
      ctx.fill();
    }

    // Tires
    ctx.fillStyle = '#090d1f';
    ctx.fillRect(-w / 2 - 3, -h / 2 + 9, 4, 14);
    ctx.fillRect(w / 2 - 1, -h / 2 + 9, 4, 14);
    ctx.fillRect(-w / 2 - 3, h / 2 - 22, 4, 14);
    ctx.fillRect(w / 2 - 1, h / 2 - 22, 4, 14);

    // Body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();

    // Center stripe
    ctx.fillStyle = accent;
    ctx.fillRect(-4.5, -h / 2 + 3, 9, h - 6);

    // Windshield
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, -h / 2 + 13, w - 10, 15, 4);
    ctx.fill();

    // Headlights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 1, 7, 4);
    ctx.fillRect(w / 2 - 11, -h / 2 + 1, 7, 4);
    ctx.restore();
  }

  function loop() {
    if (!running) return;
    const canvas = document.getElementById('raceCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const roadHalfW = 122;

    // Player physics
    if (player.boostTimer > 0) player.boostTimer--;
    if (player.shieldTimer > 0) player.shieldTimer--;

    const usingNitro = (keys.nitro && player.nitro > 3) || player.boostTimer > 0;
    if (keys.nitro && player.nitro > 3) player.nitro = Math.max(0, player.nitro - 1.15);
    else player.nitro = Math.min(100, player.nitro + 0.32);

    const extra = (keys.nitro && player.nitro > 3 ? player.nitroPower : 0) + (player.boostTimer > 0 ? 3.8 : 0);
    const targetSpeed = player.maxSpeed + extra;
    player.speed += (targetSpeed - player.speed) * 0.07;
    player.dist += player.speed;
    roadOffset = (roadOffset + player.speed * 2.1) % 60;

    let steer = 0;
    if (keys.left) steer = -1;
    if (keys.right) steer = 1;
    player.relX += steer * player.handling;
    player.relX = Math.max(-roadHalfW + 22, Math.min(roadHalfW - 22, player.relX));
    player.tilt += (steer * 0.14 - player.tilt) * 0.2;

    const pRoadCenter = W / 2 + roadCurveX(player.dist);
    const px = pRoadCenter + player.relX;

    // Rivals AI & collisions
    rivals.forEach(r => {
      r.laneTimer--;
      if (r.laneTimer <= 0) {
        r.laneTimer = 45 + Math.floor(Math.random() * 75);
        r.targetRelX = (Math.random() - 0.5) * (roadHalfW * 1.6);
      }
      r.relX += (r.targetRelX - r.relX) * 0.045;
      const diff = player.dist - r.dist;
      const rubber = diff > 360 ? 0.85 : diff < -360 ? -0.45 : 0;
      r.speed += (r.baseSpeed + rubber - r.speed) * 0.05;
      r.dist += r.speed;

      const ry = player.y - (r.dist - player.dist) * 1.1;
      const rx = W / 2 + roadCurveX(r.dist) + r.relX;
      if (Math.abs(ry - player.y) < 52 && Math.abs(rx - px) < 31) {
        const push = player.relX < r.relX ? -1 : 1;
        if (player.shieldTimer > 0) {
          r.relX -= push * 26;
          r.speed *= 0.65;
          C.playTone(760, 0.08);
        } else {
          player.relX += push * 13;
          r.relX -= push * 10;
          player.speed *= 0.82;
          shakeFrames = 8;
          C.vibrate([35]);
          C.playTone(170, 0.08, 'sawtooth', 0.11);
        }
      }
    });

    // Items pickup
    items.forEach(it => {
      if (it.taken) return;
      const iy = player.y - (it.dist - player.dist) * 1.1;
      const ix = W / 2 + roadCurveX(it.dist) + it.relX;
      if (Math.abs(iy - player.y) < 38 && Math.abs(ix - px) < 30) {
        it.taken = true;
        if (it.type === 'coin') {
          collectedCoins += 10;
          player.nitro = Math.min(100, player.nitro + 12);
          C.playTone(960, 0.07, 'sine', 0.11);
        } else if (it.type === 'boost') {
          player.boostTimer = 75;
          C.playPunch();
          C.vibrate([30]);
        } else if (it.type === 'shield') {
          player.shieldTimer = 240;
          C.playTone(720, 0.14, 'triangle', 0.14);
        }
      }
    });

    // Render with optional screen shake
    ctx.save();
    if (shakeFrames > 0) {
      shakeFrames--;
      ctx.translate((Math.random() - 0.5) * 7, (Math.random() - 0.5) * 7);
    }

    ctx.fillStyle = currentTrack.grass;
    ctx.fillRect(0, 0, W, H);

    // Draw curved road in horizontal slices for real arcade curve feel!
    const sliceH = 12;
    for (let y = 0; y < H; y += sliceH) {
      const worldD = player.dist + (player.y - y) / 1.1;
      const cx = W / 2 + roadCurveX(worldD);
      const isAlt = Math.floor(worldD / 45) % 2 === 0;

      // Road asphalt
      ctx.fillStyle = currentTrack.road;
      ctx.fillRect(cx - roadHalfW, y, roadHalfW * 2, sliceH + 1);

      // Alternating racing curbs
      ctx.fillStyle = isAlt ? currentTrack.border : '#f8fafc';
      ctx.fillRect(cx - roadHalfW - 6, y, 6, sliceH + 1);
      ctx.fillRect(cx + roadHalfW, y, 6, sliceH + 1);

      // Lane markers
      if (isAlt) {
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.fillRect(cx - roadHalfW / 3, y, 3, sliceH);
        ctx.fillRect(cx + roadHalfW / 3, y, 3, sliceH);
      }
    }

    // Speed lines when nitro active
    if (usingNitro) {
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const lx = Math.random() * W;
        const ly = Math.random() * H;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 42);
        ctx.stroke();
      }
    }

    // Finish Line
    const finishY = player.y - (raceLen - player.dist) * 1.1;
    if (finishY > -30 && finishY < H + 30) {
      const fcx = W / 2 + roadCurveX(raceLen);
      const cell = (roadHalfW * 2) / 12;
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fff' : '#000';
        ctx.fillRect(fcx - roadHalfW + i * cell, finishY - 12, cell, 12);
        ctx.fillStyle = i % 2 === 0 ? '#000' : '#fff';
        ctx.fillRect(fcx - roadHalfW + i * cell, finishY, cell, 12);
      }
    }

    // Draw Items
    items.forEach(it => {
      if (it.taken) return;
      const iy = player.y - (it.dist - player.dist) * 1.1;
      if (iy < -24 || iy > H + 24) return;
      const ix = W / 2 + roadCurveX(it.dist) + it.relX;
      if (it.type === 'coin') {
        ctx.beginPath();
        ctx.arc(ix, iy, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (it.type === 'boost') {
        ctx.fillStyle = '#ec4899';
        ctx.beginPath();
        ctx.moveTo(ix, iy - 14);
        ctx.lineTo(ix - 13, iy + 8);
        ctx.lineTo(ix + 13, iy + 8);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(ix, iy, 12, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    });

    // Draw Rivals
    rivals.forEach(r => {
      const ry = player.y - (r.dist - player.dist) * 1.1;
      if (ry > -80 && ry < H + 80) {
        const rx = W / 2 + roadCurveX(r.dist) + r.relX;
        drawCar(ctx, rx, ry, r.w, r.h, r.color, '#0f172a', false, false, 0);
      }
    });

    // Draw Player
    drawCar(ctx, px, player.y, player.w, player.h, player.color, player.accent, usingNitro, player.shieldTimer > 0, player.tilt);
    ctx.restore();

    // HUD
    let rank = 1;
    rivals.forEach(r => { if (r.dist > player.dist) rank++; });
    const pct = Math.min(100, Math.floor((player.dist / raceLen) * 100));
    const kmh = Math.round(player.speed * 22);
    const lap = Math.min(3, Math.floor((player.dist / raceLen) * 3) + 1);
    document.getElementById('racePosHud').textContent = `#${rank}/6 • لفة ${lap}/3`;
    document.getElementById('raceProgHud').textContent = `${kmh} km/h (${pct}%)`;
    document.getElementById('raceNitroHud').textContent = `🔥 ${Math.floor(player.nitro)}%`;

    if (player.dist >= raceLen) {
      stop();
      const reward = (rank === 1 ? 160 : rank === 2 ? 100 : rank === 3 ? 65 : 30) + collectedCoins;
      C.addCoins(reward);
      if (rank === 1) {
        C.state.raceLevel++;
        C.save();
        C.playPunch();
        C.confetti(80);
      } else {
        C.playTone(440, 0.25);
      }
      document.getElementById('raceEndEmoji').textContent = rank === 1 ? '🏆🔥' : rank <= 3 ? '🥈' : '🏎️';
      document.getElementById('raceEndTitle').textContent = rank === 1 ? 'بطل الحلبة — المركز الأول!' : `خلصت السباق في المركز #${rank} من 6`;
      document.getElementById('raceEndSub').textContent = `${currentTrack.name} • كسبت +${reward} عملة 🪙`;
      document.getElementById('raceEndOverlay').classList.add('show');
      return;
    }

    rafId = requestAnimationFrame(loop);
  }

  function init() {
    document.getElementById('startRaceBtn').addEventListener('click', startRace);
    document.getElementById('raceAgainBtn').addEventListener('click', startRace);
    document.getElementById('raceToGarageBtn').addEventListener('click', () => {
      document.getElementById('raceEndOverlay').classList.remove('show');
      openGarage();
    });

    const bindHold = (id, key) => {
      const el = document.getElementById(id);
      const on = e => { e.preventDefault(); keys[key] = true; };
      const off = e => { e.preventDefault(); keys[key] = false; };
      el.addEventListener('touchstart', on, { passive: false });
      el.addEventListener('touchend', off, { passive: false });
      el.addEventListener('touchcancel', off, { passive: false });
      el.addEventListener('mousedown', on);
      el.addEventListener('mouseup', off);
      el.addEventListener('mouseleave', off);
    };
    bindHold('raceLeftBtn', 'left');
    bindHold('raceRightBtn', 'right');
    bindHold('raceNitroBtn', 'nitro');

    const canvas = document.getElementById('raceCanvas');
    canvas.addEventListener('touchmove', e => {
      if (!running || !player) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const tx = (e.touches[0].clientX - rect.left) * (canvas.width / rect.width);
      const roadC = canvas.width / 2 + roadCurveX(player.dist);
      const desiredRel = Math.max(-100, Math.min(100, tx - roadC));
      player.relX += (desiredRel - player.relX) * 0.28;
    }, { passive: false });

    window.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') keys.left = true;
      if (e.key === 'ArrowRight') keys.right = true;
      if (e.key === ' ' || e.key === 'ArrowUp') keys.nitro = true;
    });
    window.addEventListener('keyup', e => {
      if (e.key === 'ArrowLeft') keys.left = false;
      if (e.key === 'ArrowRight') keys.right = false;
      if (e.key === ' ' || e.key === 'ArrowUp') keys.nitro = false;
    });
  }

  return { init, openGarage, stop };
})();
