// Surprise Arena - Turbo Arena (2D Racing vs AI + Car Garage & Upgrades)
window.RacingModule = (() => {
  const C = window.ArenaCore;

  const CARS = [
    { id: 0, name: 'سيدان ستريت', emoji: '🚙', color: '#38bdf8', accent: '#0284c7', price: 0, baseSpeed: 1.0 },
    { id: 1, name: 'توربو سبورت', emoji: '🏎️', color: '#ef4444', accent: '#b91c1c', price: 200, baseSpeed: 1.12 },
    { id: 2, name: 'نيون فانتوم', emoji: '⚡', color: '#ec4899', accent: '#9d174d', price: 450, baseSpeed: 1.24 },
    { id: 3, name: 'الوحش الذهبي', emoji: '👑', color: '#fbbf24', accent: '#b45309', price: 800, baseSpeed: 1.38 }
  ];

  let rafId = null;
  let running = false;
  let keys = { left: false, right: false, nitro: false };
  let player = null;
  let rivals = [];
  let roadCoins = [];
  let raceLen = 4000;
  let roadOffset = 0;
  let collectedCoins = 0;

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

  function startRace() {
    C.showScreen('racePlayScreen');
    document.getElementById('raceEndOverlay').classList.remove('show');
    const canvas = document.getElementById('raceCanvas');
    const W = canvas.width;
    const H = canvas.height;
    const carSpec = CARS[C.state.selectedCar] || CARS[0];
    const up = C.state.upgrades;
    const lv = C.state.raceLevel;

    raceLen = 4200 + lv * 650;
    collectedCoins = 0;
    roadOffset = 0;
    keys = { left: false, right: false, nitro: false };

    player = {
      x: W / 2,
      y: H - 95,
      w: 36,
      h: 64,
      dist: 0,
      speed: 0,
      maxSpeed: (7.4 + up.speed * 0.55) * carSpec.baseSpeed,
      handling: 4.5 + up.handling * 0.65,
      nitro: 100,
      nitroPower: 2.8 + up.nitro * 0.45,
      color: carSpec.color,
      accent: carSpec.accent
    };

    const rivalColors = ['#22c55e', '#f97316', '#a855f7'];
    const rivalNames = ['أبو تريكة', 'الزعيم', 'تيربو'];
    rivals = rivalColors.map((col, i) => ({
      name: rivalNames[i],
      x: 75 + i * 105,
      targetX: 75 + i * 105,
      w: 36,
      h: 64,
      dist: 80 + i * 65,
      baseSpeed: 6.4 + lv * 0.45 + i * 0.32,
      speed: 6.4 + lv * 0.45,
      color: col,
      laneTimer: 40 + i * 30
    }));

    roadCoins = [];
    for (let d = 350; d < raceLen - 250; d += 260) {
      roadCoins.push({
        dist: d,
        x: 65 + Math.random() * (W - 130),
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

  function drawCar(ctx, x, y, w, h, color, accent, isNitro = false) {
    ctx.save();
    ctx.translate(x, y);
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
      ctx.lineTo(0, h / 2 + 20 + Math.random() * 14);
      ctx.lineTo(10, h / 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-5, h / 2);
      ctx.lineTo(0, h / 2 + 12 + Math.random() * 8);
      ctx.lineTo(5, h / 2);
      ctx.fill();
    }

    // Body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-w / 2, -h / 2, w, h, 10);
    ctx.fill();

    // Hood stripe
    ctx.fillStyle = accent;
    ctx.fillRect(-5, -h / 2 + 3, 10, h - 6);

    // Windshield
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 5, -h / 2 + 13, w - 10, 16, 4);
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
    const roadLeft = 36;
    const roadRight = W - 36;

    // Player physics
    const usingNitro = keys.nitro && player.nitro > 4;
    if (usingNitro) {
      player.nitro = Math.max(0, player.nitro - 1.3);
    } else {
      player.nitro = Math.min(100, player.nitro + 0.25);
    }
    const targetSpeed = player.maxSpeed + (usingNitro ? player.nitroPower : 0);
    player.speed += (targetSpeed - player.speed) * 0.08;
    player.dist += player.speed;
    roadOffset = (roadOffset + player.speed * 1.8) % 60;

    if (keys.left) player.x -= player.handling;
    if (keys.right) player.x += player.handling;
    player.x = Math.max(roadLeft + player.w / 2 + 4, Math.min(roadRight - player.w / 2 - 4, player.x));

    // Rivals AI & collisions
    rivals.forEach(r => {
      r.laneTimer--;
      if (r.laneTimer <= 0) {
        r.laneTimer = 55 + Math.floor(Math.random() * 80);
        r.targetX = roadLeft + 32 + Math.random() * (roadRight - roadLeft - 64);
      }
      r.x += (r.targetX - r.x) * 0.04;
      // Rubber-banding slightly so races stay exciting
      const diff = player.dist - r.dist;
      const adj = diff > 250 ? 0.55 : diff < -250 ? -0.35 : 0;
      r.speed += (r.baseSpeed + adj - r.speed) * 0.05;
      r.dist += r.speed;

      // Screen Y relative to player
      const ry = player.y - (r.dist - player.dist) * 1.15;
      if (Math.abs(ry - player.y) < 52 && Math.abs(r.x - player.x) < 32) {
        // Bump!
        const push = player.x < r.x ? -1 : 1;
        player.x += push * 10;
        r.x -= push * 10;
        player.speed *= 0.86;
        C.vibrate([30]);
        C.playTone(180, 0.07, 'sawtooth', 0.1);
      }
    });

    // Coins pickup
    roadCoins.forEach(coin => {
      if (coin.taken) return;
      const cy = player.y - (coin.dist - player.dist) * 1.15;
      if (Math.abs(cy - player.y) < 38 && Math.abs(coin.x - player.x) < 30) {
        coin.taken = true;
        collectedCoins += 10;
        player.nitro = Math.min(100, player.nitro + 18);
        C.playTone(960, 0.08, 'sine', 0.12);
      }
    });

    // Draw Road
    ctx.fillStyle = '#0b1021';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(roadLeft, 0, roadRight - roadLeft, H);

    // Neon road borders
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(roadLeft - 5, 0, 5, H);
    ctx.fillRect(roadRight, 0, 5, H);

    // Lane dashes
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 32]);
    ctx.lineDashOffset = -roadOffset;
    const laneW = (roadRight - roadLeft) / 3;
    for (let l = 1; l <= 2; l++) {
      ctx.beginPath();
      ctx.moveTo(roadLeft + laneW * l, 0);
      ctx.lineTo(roadLeft + laneW * l, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Finish Line
    const finishY = player.y - (raceLen - player.dist) * 1.15;
    if (finishY > -40 && finishY < H + 40) {
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#fff' : '#000';
        ctx.fillRect(roadLeft + i * ((roadRight - roadLeft) / 12), finishY - 12, (roadRight - roadLeft) / 12, 12);
        ctx.fillStyle = i % 2 === 0 ? '#000' : '#fff';
        ctx.fillRect(roadLeft + i * ((roadRight - roadLeft) / 12), finishY, (roadRight - roadLeft) / 12, 12);
      }
    }

    // Draw Coins
    roadCoins.forEach(coin => {
      if (coin.taken) return;
      const cy = player.y - (coin.dist - player.dist) * 1.15;
      if (cy > -20 && cy < H + 20) {
        ctx.beginPath();
        ctx.arc(coin.x, cy, 11, 0, Math.PI * 2);
        ctx.fillStyle = '#fbbf24';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();
      }
    });

    // Draw Rivals
    rivals.forEach(r => {
      const ry = player.y - (r.dist - player.dist) * 1.15;
      if (ry > -80 && ry < H + 80) {
        drawCar(ctx, r.x, ry, r.w, r.h, r.color, '#0f172a', false);
      }
    });

    // Draw Player
    drawCar(ctx, player.x, player.y, player.w, player.h, player.color, player.accent, usingNitro);

    // HUD
    let rank = 1;
    rivals.forEach(r => { if (r.dist > player.dist) rank++; });
    const pct = Math.min(100, Math.floor((player.dist / raceLen) * 100));
    document.getElementById('racePosHud').textContent = `المركز: #${rank} من 4`;
    document.getElementById('raceProgHud').textContent = `${pct}%`;
    document.getElementById('raceNitroHud').textContent = `🔥 ${Math.floor(player.nitro)}%`;

    // Check Finish
    if (player.dist >= raceLen) {
      stop();
      const reward = (rank === 1 ? 120 : rank === 2 ? 75 : rank === 3 ? 45 : 25) + collectedCoins;
      C.addCoins(reward);
      if (rank === 1) {
        C.state.raceLevel++;
        C.save();
        C.playPunch();
        C.confetti(70);
      } else {
        C.playTone(440, 0.25);
      }
      document.getElementById('raceEndEmoji').textContent = rank === 1 ? '🏆🔥' : rank === 2 ? '🥈' : '🏎️';
      document.getElementById('raceEndTitle').textContent = rank === 1 ? 'المركز الأول! بطل السباق!' : `خلصت السباق في المركز #${rank}`;
      document.getElementById('raceEndSub').textContent = `كسبت +${reward} عملة 🪙 ${rank === 1 ? 'وفتحت المستوى اللي بعده!' : '— طوّر عربيتك من الجراج وحاول تاني!'}`;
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

    // Touch & mouse hold controls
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

    // Direct drag steering on canvas
    const canvas = document.getElementById('raceCanvas');
    canvas.addEventListener('touchmove', e => {
      if (!running || !player) return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const tx = (e.touches[0].clientX - rect.left) * (canvas.width / rect.width);
      player.x += (tx - player.x) * 0.25;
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
