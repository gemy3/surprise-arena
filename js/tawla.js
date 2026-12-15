// Surprise Arena - Tawla (طاولة مصرية عادة / Backgammon vs AI)
window.TawlaModule = (() => {
  const C = window.ArenaCore;

  // Board: 24 points (0..23). Positive = Player (White, moves 0 -> 23 -> bear off 24), Negative = AI (Red, moves 23 -> 0 -> bear off -1)
  let pts = [];
  let barP = 0, barA = 0;
  let offP = 0, offA = 0;
  let dice = [];
  let turn = 'player'; // player | ai
  let selectedFrom = null; // 0..23 or 'bar'
  let gameOver = false;

  function start() {
    C.showScreen('tawlaScreen');
    document.getElementById('tawlaEndOverlay').classList.remove('show');
    pts = new Array(24).fill(0);
    // Standard Egyptian Tawla (3ada) setup
    pts[0] = 2; pts[11] = 5; pts[16] = 3; pts[18] = 5;
    pts[23] = -2; pts[12] = -5; pts[7] = -3; pts[5] = -5;
    barP = 0; barA = 0; offP = 0; offA = 0;
    dice = [];
    turn = 'player';
    selectedFrom = null;
    gameOver = false;
    setMsg('دورك! اضغط "ارمي الزهر 🎲" عشان تبدأ الطاولة');
    render();
  }

  function setMsg(txt) {
    document.getElementById('tawlaMsg').textContent = txt;
  }

  function allPlayerInHome() {
    if (barP > 0) return false;
    for (let i = 0; i < 18; i++) if (pts[i] > 0) return false;
    return true;
  }

  function allAiInHome() {
    if (barA > 0) return false;
    for (let i = 6; i < 24; i++) if (pts[i] < 0) return false;
    return true;
  }

  function getLegalMovesForPlayer() {
    const moves = [];
    const uniqDice = Array.from(new Set(dice));
    if (barP > 0) {
      uniqDice.forEach(d => {
        const to = d - 1;
        if (pts[to] >= -1) moves.push({ from: 'bar', to, die: d });
      });
      return moves;
    }
    const canBear = allPlayerInHome();
    for (let i = 0; i < 24; i++) {
      if (pts[i] <= 0) continue;
      uniqDice.forEach(d => {
        const to = i + d;
        if (to < 24) {
          if (pts[to] >= -1) moves.push({ from: i, to, die: d });
        } else if (canBear) {
          // Exact or highest checker in home
          let hasFurther = false;
          for (let k = 18; k < i; k++) if (pts[k] > 0) hasFurther = true;
          if (to === 24 || !hasFurther) moves.push({ from: i, to: 24, die: d });
        }
      });
    }
    return moves;
  }

  function getLegalMovesForAi() {
    const moves = [];
    const uniqDice = Array.from(new Set(dice));
    if (barA > 0) {
      uniqDice.forEach(d => {
        const to = 24 - d;
        if (pts[to] <= 1) moves.push({ from: 'bar', to, die: d });
      });
      return moves;
    }
    const canBear = allAiInHome();
    for (let i = 23; i >= 0; i--) {
      if (pts[i] >= 0) continue;
      uniqDice.forEach(d => {
        const to = i - d;
        if (to >= 0) {
          if (pts[to] <= 1) moves.push({ from: i, to, die: d });
        } else if (canBear) {
          let hasFurther = false;
          for (let k = 5; k > i; k--) if (pts[k] < 0) hasFurther = true;
          if (to === -1 || !hasFurther) moves.push({ from: i, to: -1, die: d });
        }
      });
    }
    return moves;
  }

  function applyMove(who, move) {
    const dIdx = dice.indexOf(move.die);
    if (dIdx !== -1) dice.splice(dIdx, 1);

    if (who === 'player') {
      if (move.from === 'bar') barP--;
      else pts[move.from]--;
      if (move.to === 24) {
        offP++;
      } else {
        if (pts[move.to] === -1) { pts[move.to] = 0; barA++; C.vibrate([35]); }
        pts[move.to]++;
      }
    } else {
      if (move.from === 'bar') barA--;
      else pts[move.from]++;
      if (move.to === -1) {
        offA++;
      } else {
        if (pts[move.to] === 1) { pts[move.to] = 0; barP++; C.vibrate([35]); }
        pts[move.to]--;
      }
    }
    C.playTone(520, 0.07, 'triangle', 0.13);
  }

  function rollDice() {
    if (gameOver || turn !== 'player' || dice.length > 0) return;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    selectedFrom = barP > 0 ? 'bar' : null;
    C.playTone(720, 0.08);
    C.vibrate([25]);

    const moves = getLegalMovesForPlayer();
    if (moves.length === 0) {
      setMsg(`الزهر [${d1}, ${d2}] — مفيش نقلة متاحة! دور الكمبيوتر...`);
      dice = [];
      turn = 'ai';
      render();
      setTimeout(aiTurn, 900);
      return;
    }
    setMsg(`الزهر: [${d1} , ${d2}] ${d1 === d2 ? 'دش! (4 نقلات)' : ''} — اضغط على القشاط وحركه`);
    render();
  }

  function aiTurn() {
    if (gameOver || turn !== 'ai') return;
    const d1 = 1 + Math.floor(Math.random() * 6);
    const d2 = 1 + Math.floor(Math.random() * 6);
    dice = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
    setMsg(`🤖 الكمبيوتر رمى [${d1}, ${d2}] وبيتحرك...`);
    render();

    function stepAi() {
      if (gameOver) return;
      const moves = getLegalMovesForAi();
      if (dice.length === 0 || moves.length === 0) {
        dice = [];
        if (offA >= 15) return finish(false);
        turn = 'player';
        setMsg('دورك! ارمي الزهر 🎲');
        render();
        return;
      }
      // Smart AI heuristic: prefer bearing off, hitting blots, making points, advancing further checkers
      moves.sort((a, b) => scoreAiMove(b) - scoreAiMove(a));
      applyMove('ai', moves[0]);
      render();
      if (offA >= 15) return finish(false);
      setTimeout(stepAi, 520);
    }
    setTimeout(stepAi, 550);
  }

  function scoreAiMove(m) {
    let s = 0;
    if (m.to === -1) s += 120;
    else {
      if (pts[m.to] === 1) s += 70; // Hit player blot!
      if (pts[m.to] === -1) s += 45; // Make safe point!
      if (m.to <= 5) s += 20;
    }
    if (m.from === 'bar') s += 100;
    return s + Math.random() * 5;
  }

  // Board geometry helpers for Canvas (360 x 380)
  function pointRect(idx) {
    // Top row: 12..23 (left to right: 12..17 | bar | 18..23)
    // Bottom row: 11..0 (left to right: 11..6 | bar | 5..0)
    const W = 360, H = 380, barW = 24, sideW = (W - barW) / 2, colW = sideW / 6;
    let isTop = idx >= 12;
    let col;
    if (isTop) {
      col = idx - 12; // 0..11
    } else {
      col = 11 - idx; // 0..11
    }
    const x = col < 6 ? col * colW : sideW + barW + (col - 6) * colW;
    return { x, y: isTop ? 0 : H / 2, w: colW, h: H / 2, isTop };
  }

  function render() {
    document.getElementById('tawlaScoreHud').textContent = `⚪ جمعك: ${offP}/15 • 🔴 الخصم: ${offA}/15`;
    document.getElementById('tawlaDiceHud').textContent = dice.length ? `🎲 ${dice.join(' - ')}` : '🎲 ارمي';
    document.getElementById('tawlaRollBtn').disabled = (turn !== 'player' || dice.length > 0 || gameOver);

    const legal = (turn === 'player' && dice.length > 0) ? getLegalMovesForPlayer() : [];
    const bearBtn = document.getElementById('tawlaBearBtn');
    const canBearSelected = selectedFrom !== null && legal.some(m => m.from === selectedFrom && m.to === 24);
    bearBtn.style.display = canBearSelected ? 'block' : 'none';

    const canvas = document.getElementById('tawlaCanvas');
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;

    // Wood board background
    ctx.fillStyle = '#2c1e16';
    ctx.fillRect(0, 0, W, H);
    // Bar
    ctx.fillStyle = '#1b110c';
    ctx.fillRect(W / 2 - 12, 0, 24, H);

    // Highlight legal destinations for selected checker
    const destSet = new Set(legal.filter(m => m.from === selectedFrom).map(m => m.to));
    const movableFromSet = new Set(legal.map(m => m.from));

    for (let i = 0; i < 24; i++) {
      const r = pointRect(i);
      // Triangle
      ctx.beginPath();
      if (r.isTop) {
        ctx.moveTo(r.x + 1, 0);
        ctx.lineTo(r.x + r.w - 1, 0);
        ctx.lineTo(r.x + r.w / 2, r.h - 24);
      } else {
        ctx.moveTo(r.x + 1, H);
        ctx.lineTo(r.x + r.w - 1, H);
        ctx.lineTo(r.x + r.w / 2, H - r.h + 24);
      }
      ctx.closePath();
      ctx.fillStyle = destSet.has(i) ? 'rgba(16, 185, 129, 0.72)' : (i % 2 === 0 ? '#7c2d12' : '#d97706');
      ctx.fill();

      // Draw checkers
      const count = Math.abs(pts[i]);
      const isWhite = pts[i] > 0;
      const showCount = Math.min(count, 5);
      for (let c = 0; c < showCount; c++) {
        const cx = r.x + r.w / 2;
        const cy = r.isTop ? 14 + c * 26 : H - 14 - c * 26;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fillStyle = isWhite ? '#f8fafc' : '#dc2626';
        ctx.fill();
        ctx.lineWidth = (selectedFrom === i && c === showCount - 1) ? 3 : 1.5;
        ctx.strokeStyle = (selectedFrom === i && c === showCount - 1)
          ? '#fbbf24'
          : (movableFromSet.has(i) && isWhite && c === showCount - 1 ? '#38bdf8' : '#0f172a');
        ctx.stroke();

        if (c === showCount - 1 && count > 5) {
          ctx.fillStyle = isWhite ? '#0f172a' : '#fff';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(count), cx, cy);
        }
      }
    }

    // Draw Bar checkers
    if (barP > 0) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 + 28, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(barP), W / 2, H / 2 + 28);
    }
    if (barA > 0) {
      ctx.beginPath();
      ctx.arc(W / 2, H / 2 - 28, 11, 0, Math.PI * 2);
      ctx.fillStyle = '#dc2626';
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(barA), W / 2, H / 2 - 28);
    }
  }

  function onCanvasTap(e) {
    if (gameOver || turn !== 'player' || dice.length === 0) return;
    const canvas = document.getElementById('tawlaCanvas');
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const legal = getLegalMovesForPlayer();

    // Find tapped point
    let tapped = null;
    for (let i = 0; i < 24; i++) {
      const r = pointRect(i);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        tapped = i;
        break;
      }
    }
    if (tapped === null) return;

    // If tapping a legal destination for selectedFrom -> execute move!
    if (selectedFrom !== null) {
      const move = legal.find(m => m.from === selectedFrom && m.to === tapped);
      if (move) {
        applyMove('player', move);
        selectedFrom = barP > 0 ? 'bar' : null;
        if (offP >= 15) return finish(true);
        if (dice.length === 0 || getLegalMovesForPlayer().length === 0) {
          dice = [];
          turn = 'ai';
          render();
          setTimeout(aiTurn, 750);
          return;
        }
        render();
        return;
      }
    }

    // Otherwise select checker if movable
    if (barP > 0) {
      selectedFrom = 'bar';
    } else if (legal.some(m => m.from === tapped)) {
      selectedFrom = tapped;
      C.playTone(640, 0.05);
    }
    render();
  }

  function bearOffSelected() {
    if (selectedFrom === null || turn !== 'player') return;
    const move = getLegalMovesForPlayer().find(m => m.from === selectedFrom && m.to === 24);
    if (!move) return;
    applyMove('player', move);
    selectedFrom = null;
    if (offP >= 15) return finish(true);
    if (dice.length === 0 || getLegalMovesForPlayer().length === 0) {
      dice = [];
      turn = 'ai';
      render();
      setTimeout(aiTurn, 750);
      return;
    }
    render();
  }

  function finish(won) {
    gameOver = true;
    render();
    const reward = won ? 120 : 25;
    C.addCoins(reward);
    if (won) { C.playPunch(); C.confetti(80); } else { C.playWrong(); }
    document.getElementById('tawlaEndEmoji').textContent = won ? '🎲👑' : '😅';
    document.getElementById('tawlaEndTitle').textContent = won ? 'مارس! كسبت الطاولة!' : 'الكمبيوتر كسب الطاولة!';
    document.getElementById('tawlaEndSub').textContent = `كسبت +${reward} عملة 🪙`;
    document.getElementById('tawlaEndOverlay').classList.add('show');
  }

  function init() {
    document.getElementById('tawlaRollBtn').addEventListener('click', rollDice);
    document.getElementById('tawlaBearBtn').addEventListener('click', bearOffSelected);
    document.getElementById('tawlaCanvas').addEventListener('click', onCanvasTap);
    document.getElementById('tawlaAgainBtn').addEventListener('click', start);
    document.getElementById('tawlaHomeBtn').addEventListener('click', () => {
      document.getElementById('tawlaEndOverlay').classList.remove('show');
      C.showScreen('hubScreen');
    });
  }

  return { init, start };
})();
