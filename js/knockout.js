// Surprise Arena - Knockout Arena (البقاء للأقوى - Shrinking Sumo Battle Royale)
window.KnockoutModule = (() => {
  const C = window.ArenaCore;
  let rafId = null;
  let running = false;
  let fighters = [];
  let sparks = [];
  let arenaRadius = 158;
  let joy = { active: false, dx: 0, dy: 0, ox: 0, oy: 0 };
  let killCount = 0;

  const BOT_NAMES = ['عنتر', 'شيكا', 'تيتو', 'كابتن', 'بوشكاش', 'الوحش', 'زون'];
  const BOT_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6', '#06b6d4', '#f97316'];

  function start() {
    C.showScreen('knockoutPlayScreen');
    document.getElementById('koEndOverlay').classList.remove('show');
    document.getElementById('koFeed').textContent = 'اسحب بإيدك على الحلبة للتحرك واضغط ⚡ اندفاع!';

    const canvas = document.getElementById('koCanvas');
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    arenaRadius = 156;
    killCount = 0;
    sparks = [];
    joy = { active: false, dx: 0, dy: 0, ox: 0, oy: 0 };

    fighters = [];
    // Player
    fighters.push({
      id: 0,
      name: 'إنت',
      isPlayer: true,
      x: cx,
      y: cy + 75,
      vx: 0,
      vy: 0,
      r: 17,
      color: '#38bdf8',
      alive: true,
      dashCd: 0,
      dashTimer: 0,
      lastHitBy: null
    });

    // 7 AI Bots in circle
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 - Math.PI / 2;
      fighters.push({
        id: i + 1,
        name: BOT_NAMES[i],
        isPlayer: false,
        x: cx + Math.cos(ang) * 92,
        y: cy + Math.sin(ang) * 92,
        vx: 0,
        vy: 0,
        r: 16,
        color: BOT_COLORS[i],
        alive: true,
        dashCd: 40 + Math.floor(Math.random() * 60),
        dashTimer: 0,
        lastHitBy: null
      });
    }

    running = true;
    loop();
  }

  function stop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  function triggerDash() {
    if (!running) return;
    const p = fighters[0];
    if (!p || !p.alive || p.dashCd > 0) return;
    let dx = joy.dx;
    let dy = joy.dy;
    const mag = Math.hypot(dx, dy);
    if (mag < 0.1) {
      // Dash toward nearest enemy
      let nearest = null;
      let best = Infinity;
      fighters.forEach(f => {
        if (!f.isPlayer && f.alive) {
          const d = Math.hypot(f.x - p.x, f.y - p.y);
          if (d < best) { best = d; nearest = f; }
        }
      });
      if (nearest) {
        dx = nearest.x - p.x;
        dy = nearest.y - p.y;
      } else {
        dx = 0; dy = -1;
      }
    }
    const len = Math.hypot(dx, dy) || 1;
    p.vx += (dx / len) * 9.5;
    p.vy += (dy / len) * 9.5;
    p.dashCd = 70;
    p.dashTimer = 14;
    C.playTone(540, 0.1, 'triangle', 0.14);
    C.vibrate([25]);
  }

  function addSparks(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 4;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 20, color });
    }
  }

  function loop() {
    if (!running) return;
    const canvas = document.getElementById('koCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;

    // Shrink arena slowly
    arenaRadius = Math.max(58, arenaRadius - 0.045);

    const aliveList = fighters.filter(f => f.alive);

    // Update fighters
    aliveList.forEach(f => {
      if (f.dashCd > 0) f.dashCd--;
      if (f.dashTimer > 0) f.dashTimer--;

      if (f.isPlayer) {
        if (joy.active) {
          f.vx += joy.dx * 0.44;
          f.vy += joy.dy * 0.44;
        }
      } else {
        // AI behavior: stay inside arena + hunt nearest fighter
        const distCenter = Math.hypot(f.x - cx, f.y - cy);
        if (distCenter > arenaRadius - 32) {
          const toCx = (cx - f.x) / (distCenter || 1);
          const toCy = (cy - f.y) / (distCenter || 1);
          f.vx += toCx * 0.48;
          f.vy += toCy * 0.48;
        } else {
          let target = null;
          let best = Infinity;
          aliveList.forEach(other => {
            if (other.id !== f.id) {
              const d = Math.hypot(other.x - f.x, other.y - f.y);
              if (d < best) { best = d; target = other; }
            }
          });
          if (target) {
            const dx = (target.x - f.x) / (best || 1);
            const dy = (target.y - f.y) / (best || 1);
            f.vx += dx * 0.27;
            f.vy += dy * 0.27;
            if (best < 95 && f.dashCd <= 0 && Math.random() < 0.045) {
              f.vx += dx * 7.8;
              f.vy += dy * 7.8;
              f.dashCd = 95;
              f.dashTimer = 12;
            }
          }
        }
      }

      f.vx *= 0.91;
      f.vy *= 0.91;
      f.x += f.vx;
      f.y += f.vy;

      // Check ring-out
      if (Math.hypot(f.x - cx, f.y - cy) > arenaRadius + f.r * 0.4) {
        f.alive = false;
        addSparks(f.x, f.y, f.color);
        C.playWrong();
        if (f.lastHitBy === 0 && !f.isPlayer) {
          killCount++;
          document.getElementById('koFeed').textContent = `💥 طيّرت ${f.name} بره الحلبة! (+20 🪙)`;
          C.addCoins(20);
        } else if (!f.isPlayer) {
          document.getElementById('koFeed').textContent = `💀 ${f.name} وقع بره الحلبة!`;
        }
      }
    });

    // Fighter-fighter collisions
    for (let i = 0; i < aliveList.length; i++) {
      for (let j = i + 1; j < aliveList.length; j++) {
        const a = aliveList[i];
        const b = aliveList[j];
        if (!a.alive || !b.alive) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = a.r + b.r;
        if (dist < minDist && dist > 0.01) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          a.x -= nx * overlap * 0.5;
          a.y -= ny * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.y += ny * overlap * 0.5;

          const boostA = a.dashTimer > 0 ? 5.8 : 2.3;
          const boostB = b.dashTimer > 0 ? 5.8 : 2.3;
          b.vx += nx * boostA;
          b.vy += ny * boostA;
          a.vx -= nx * boostB;
          a.vy -= ny * boostB;

          a.lastHitBy = b.id;
          b.lastHitBy = a.id;
          addSparks((a.x + b.x) / 2, (a.y + b.y) / 2, '#fbbf24');
          if (a.isPlayer || b.isPlayer) {
            C.playTone(300, 0.06, 'square', 0.09);
            C.vibrate([20]);
          }
        }
      }
    }

    // Draw Background & Lava/Void
    ctx.fillStyle = '#070a14';
    ctx.fillRect(0, 0, W, H);

    // Outer danger glow
    ctx.beginPath();
    ctx.arc(cx, cy, arenaRadius + 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.fill();

    // Arena Platform
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, arenaRadius);
    grad.addColorStop(0, '#1e2952');
    grad.addColorStop(0.85, '#131a36');
    grad.addColorStop(1, '#312e81');
    ctx.beginPath();
    ctx.arc(cx, cy, arenaRadius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();

    // Inner decorative ring
    ctx.beginPath();
    ctx.arc(cx, cy, arenaRadius * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Sparks
    sparks.forEach(s => {
      s.x += s.vx;
      s.y += s.vy;
      s.life--;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / 20);
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
      ctx.globalAlpha = 1;
    });
    sparks = sparks.filter(s => s.life > 0);

    // Draw Fighters
    fighters.forEach(f => {
      if (!f.alive) return;
      ctx.save();
      if (f.dashTimer > 0) {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r + 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = f.color;
      ctx.fill();
      ctx.lineWidth = f.isPlayer ? 3.5 : 2;
      ctx.strokeStyle = f.isPlayer ? '#fef08a' : '#fff';
      ctx.stroke();

      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.name, f.x, f.y - f.r - 6);
      ctx.restore();
    });

    // HUD
    const remaining = fighters.filter(f => f.alive);
    document.getElementById('koAliveHud').textContent = `الباقين: ${remaining.length} / 8`;
    document.getElementById('koKillsHud').textContent = `💥 إقصاءات: ${killCount}`;
    const dashBtn = document.getElementById('koDashBtn');
    const p = fighters[0];
    dashBtn.textContent = p.dashCd > 0 ? `شحن... (${Math.ceil(p.dashCd / 20)})` : '⚡ اندفاع وضرب (DASH)';

    // End check
    if (!p.alive || remaining.length <= 1) {
      stop();
      const won = p.alive && remaining.length === 1;
      const reward = won ? 150 : 20 + killCount * 10;
      C.addCoins(reward);
      if (won) {
        C.state.knockoutWins = (C.state.knockoutWins || 0) + 1;
        C.save();
        C.playPunch();
        C.confetti(80);
      }
      document.getElementById('koEndEmoji').textContent = won ? '👑🔥' : '💀';
      document.getElementById('koEndTitle').textContent = won ? 'البقاء للأقوى — إنت البطل!' : `وقعت بره الحلبة! (المركز #${remaining.length + 1})`;
      document.getElementById('koEndSub').textContent = `إقصاءاتك: ${killCount} • كسبت +${reward} عملة 🪙`;
      document.getElementById('koEndOverlay').classList.add('show');
      return;
    }

    rafId = requestAnimationFrame(loop);
  }

  function init() {
    const canvas = document.getElementById('koCanvas');
    const startJoy = (x, y) => { joy.active = true; joy.ox = x; joy.oy = y; joy.dx = 0; joy.dy = 0; };
    const moveJoy = (x, y) => {
      if (!joy.active) return;
      const dx = x - joy.ox;
      const dy = y - joy.oy;
      const dist = Math.hypot(dx, dy);
      const maxD = 42;
      if (dist > 0) {
        joy.dx = (dx / dist) * Math.min(1, dist / maxD);
        joy.dy = (dy / dist) * Math.min(1, dist / maxD);
      }
    };
    const endJoy = () => { joy.active = false; joy.dx = 0; joy.dy = 0; };

    canvas.addEventListener('touchstart', e => { e.preventDefault(); startJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
    canvas.addEventListener('touchmove', e => { e.preventDefault(); moveJoy(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
    canvas.addEventListener('touchend', endJoy);
    canvas.addEventListener('mousedown', e => startJoy(e.clientX, e.clientY));
    window.addEventListener('mousemove', e => { if (joy.active) moveJoy(e.clientX, e.clientY); });
    window.addEventListener('mouseup', endJoy);

    document.getElementById('koDashBtn').addEventListener('click', triggerDash);
    document.getElementById('koAgainBtn').addEventListener('click', start);
    document.getElementById('koHomeBtn').addEventListener('click', () => {
      document.getElementById('koEndOverlay').classList.remove('show');
      C.showScreen('hubScreen');
    });
  }

  return { init, start, stop };
})();
