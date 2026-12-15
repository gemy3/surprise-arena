// Surprise Arena - Party Hangout Modes (Pass & Play, Hot Potato Bomb, Most Likely To, Spin Wheel)
window.PartyModule = (() => {
  const C = window.ArenaCore;

  // 1. Player Roster Management
  function renderPlayers() {
    const wrap = document.getElementById('partyPlayersChips');
    wrap.innerHTML = '';
    C.state.players.forEach((name, idx) => {
      const chip = document.createElement('span');
      chip.className = 'player-chip';
      chip.innerHTML = `${name} <button data-i="${idx}" aria-label="حذف">✕</button>`;
      chip.querySelector('button').addEventListener('click', () => {
        if (C.state.players.length <= 2) return;
        C.state.players.splice(idx, 1);
        C.save();
        renderPlayers();
      });
      wrap.appendChild(chip);
    });
  }

  function addPlayer() {
    const input = document.getElementById('newPlayerInput');
    const name = input.value.trim();
    if (!name || C.state.players.length >= 8) return;
    C.state.players.push(name);
    input.value = '';
    C.save();
    renderPlayers();
  }

  // 2. Pass & Play Turn Quiz
  let ppScores = {};
  let ppOrder = [];
  let ppTurn = 0;
  let ppQuestions = [];
  let ppTimer = null;
  let ppTime = 15;
  let ppLocked = false;

  function startPassPlay() {
    const players = C.state.players;
    ppScores = {};
    players.forEach(p => { ppScores[p] = 0; });
    ppOrder = [];
    // 2 rounds per player
    for (let r = 0; r < 2; r++) {
      players.forEach(p => ppOrder.push(p));
    }
    let allQ = [];
    Object.values(window.QUESTIONS).forEach(list => { allQ = allQ.concat(list); });
    ppQuestions = C.shuffle(allQ).slice(0, ppOrder.length);
    ppTurn = 0;
    C.showScreen('partyPassScreen');
    showPassHandoff();
  }

  function stopPassTimer() {
    if (ppTimer) { clearInterval(ppTimer); ppTimer = null; }
  }

  function showPassHandoff() {
    stopPassTimer();
    const player = ppOrder[ppTurn];
    document.getElementById('ppHandoffBox').style.display = 'block';
    document.getElementById('ppQuestionArea').style.display = 'none';
    document.getElementById('ppResultArea').style.display = 'none';
    document.getElementById('ppCurrentPlayerName').textContent = player;
    document.getElementById('ppTurnInfo').textContent = `الدور ${ppTurn + 1} من ${ppOrder.length}`;
  }

  function revealPassQuestion() {
    const player = ppOrder[ppTurn];
    const item = ppQuestions[ppTurn];
    ppLocked = false;
    document.getElementById('ppHandoffBox').style.display = 'none';
    document.getElementById('ppQuestionArea').style.display = 'block';
    document.getElementById('ppFeedbackBox').style.display = 'none';
    document.getElementById('ppActiveName').textContent = `دور: ${player}`;
    document.getElementById('ppQText').textContent = item.q;

    const correctText = item.choices[item.correct];
    const shuffled = C.shuffle(item.choices);
    const letters = ['أ', 'ب', 'ج'];
    const box = document.getElementById('ppChoices');
    box.innerHTML = '';

    shuffled.forEach((txt, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.dataset.choice = txt;
      btn.innerHTML = `<span class="choice-letter">${letters[i]}</span><span>${txt}</span>`;
      btn.addEventListener('click', () => handlePassChoice(btn, txt, correctText, item, player));
      box.appendChild(btn);
    });

    ppTime = 15;
    updatePassTimer();
    ppTimer = setInterval(() => {
      ppTime--;
      updatePassTimer();
      if (ppTime <= 5 && ppTime > 0) C.playTick(true);
      if (ppTime <= 0) {
        stopPassTimer();
        handlePassChoice(null, '', correctText, item, player);
      }
    }, 1000);
  }

  function updatePassTimer() {
    document.getElementById('ppTimerNum').textContent = `${ppTime}s`;
    const fill = document.getElementById('ppTimerFill');
    fill.style.width = `${(ppTime / 15) * 100}%`;
    fill.classList.toggle('danger', ppTime <= 5);
  }

  function handlePassChoice(btn, chosen, correctText, item, player) {
    if (ppLocked) return;
    ppLocked = true;
    stopPassTimer();

    const isCorrect = chosen === correctText;
    const fb = document.getElementById('ppFeedbackBox');
    const fbText = document.getElementById('ppFeedbackText');
    fb.style.display = 'block';

    if (isCorrect) {
      if (btn) btn.classList.add('correct');
      ppScores[player] += 100;
      C.playPunch();
      C.vibrate([40, 30, 80]);
      C.confetti(40);
      const punch = item.type === 'thing' ? C.state.thingPunchline : C.state.personPunchline;
      const line = C.state.prankEnabled ? `${chosen}؟ ${punch} 😂🔥` : `عاش يا ${player}! إجابة عالمية 🔥`;
      fbText.innerHTML = `<div style="color:#6ee7b7;font-weight:900;font-size:15px;">✅ صح يا ${player}! +100 نقطة</div>
        <div style="color:#fbbf24;font-weight:900;font-size:22px;margin-top:6px;">${line}</div>`;
    } else {
      if (btn) btn.classList.add('wrong', 'shake');
      C.playWrong();
      C.vibrate([140]);
      document.querySelectorAll('#ppChoices .choice-btn').forEach(b => {
        if (b.dataset.choice === correctText) b.classList.add('correct');
      });
      const dare = window.PARTY_DARES[Math.floor(Math.random() * window.PARTY_DARES.length)];
      fbText.innerHTML = `<div style="color:#fca5a5;font-weight:900;font-size:15px;">❌ غلط يا ${player}! (الصح: ${correctText})</div>
        <div style="margin-top:8px;padding:10px;border-radius:12px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.4);font-size:13.5px;">
          😈 <strong>حُكمك:</strong> ${dare}
        </div>`;
    }
  }

  function nextPassTurn() {
    ppTurn++;
    if (ppTurn >= ppOrder.length) {
      showPassLeaderboard();
    } else {
      showPassHandoff();
    }
  }

  function showPassLeaderboard() {
    stopPassTimer();
    document.getElementById('ppHandoffBox').style.display = 'none';
    document.getElementById('ppQuestionArea').style.display = 'none';
    document.getElementById('ppResultArea').style.display = 'block';
    const sorted = Object.entries(ppScores).sort((a, b) => b[1] - a[1]);
    const list = document.getElementById('ppLeaderboard');
    list.innerHTML = '';
    sorted.forEach(([name, sc], i) => {
      const row = document.createElement('div');
      row.className = `leaderboard-row ${i === 0 ? 'first' : ''}`;
      const medal = i === 0 ? '👑' : i === sorted.length - 1 ? '💀' : `#${i + 1}`;
      row.innerHTML = `<span>${medal} ${name}</span><span style="color:#fbbf24">${sc} نقطة</span>`;
      list.appendChild(row);
    });
    C.addCoins(50);
    C.confetti(70);
  }

  // 3. Hot Potato Bomb Mode
  let bombTimeout = null;
  let bombTickTimeout = null;
  let bombEndTime = 0;
  let bombRunning = false;

  function openBomb() {
    stopBomb();
    document.getElementById('bombPrompt').textContent = 'جاهزين؟ اضغط ابدأ القنبلة ولفّوا الموبايل!';
    document.getElementById('bombEmoji').textContent = '💣';
    document.getElementById('bombStartBtn').style.display = 'block';
    document.getElementById('bombPassBtn').style.display = 'none';
    document.getElementById('bombDareBox').style.display = 'none';
    C.showScreen('partyBombScreen');
  }

  function stopBomb() {
    bombRunning = false;
    if (bombTimeout) { clearTimeout(bombTimeout); bombTimeout = null; }
    if (bombTickTimeout) { clearTimeout(bombTickTimeout); bombTickTimeout = null; }
  }

  function startBomb() {
    stopBomb();
    bombRunning = true;
    const duration = 14000 + Math.random() * 20000; // 14s to 34s secret fuse
    bombEndTime = Date.now() + duration;
    pickBombPrompt();
    document.getElementById('bombEmoji').textContent = '💣';
    document.getElementById('bombStartBtn').style.display = 'none';
    document.getElementById('bombPassBtn').style.display = 'block';
    document.getElementById('bombDareBox').style.display = 'none';

    function tickLoop() {
      if (!bombRunning) return;
      const rem = bombEndTime - Date.now();
      if (rem <= 0) return;
      const ratio = rem / duration;
      C.playTick(ratio < 0.3);
      C.vibrate([25]);
      const interval = Math.max(140, Math.round(750 * ratio));
      bombTickTimeout = setTimeout(tickLoop, interval);
    }
    tickLoop();

    bombTimeout = setTimeout(() => {
      bombRunning = false;
      if (bombTickTimeout) clearTimeout(bombTickTimeout);
      C.playExplosion();
      C.vibrate([250, 80, 300]);
      document.getElementById('bombEmoji').textContent = '💥';
      document.getElementById('bombPrompt').textContent = 'بوووووم!! اللي الموبايل في إيده خسر! 😂🔥';
      document.getElementById('bombPassBtn').style.display = 'none';
      document.getElementById('bombStartBtn').style.display = 'block';
      document.getElementById('bombStartBtn').textContent = 'جولة قنبلة جديدة 💣';
      const dare = window.PARTY_DARES[Math.floor(Math.random() * window.PARTY_DARES.length)];
      const dareBox = document.getElementById('bombDareBox');
      dareBox.innerHTML = `😈 <strong>الحُكم على الخسران:</strong><br>${dare}`;
      dareBox.style.display = 'block';
    }, duration);
  }

  function pickBombPrompt() {
    const p = window.HOT_POTATO_PROMPTS[Math.floor(Math.random() * window.HOT_POTATO_PROMPTS.length)];
    document.getElementById('bombPrompt').textContent = p;
    C.playTone(680, 0.08);
  }

  // 4. Most Likely To Mode
  let mlQueue = [];
  let mlIdx = 0;
  let mlVotes = {};

  function openMostLikely() {
    mlQueue = C.shuffle(window.MOST_LIKELY_PROMPTS);
    mlIdx = 0;
    mlVotes = {};
    C.state.players.forEach(p => { mlVotes[p] = 0; });
    C.showScreen('partyMostLikelyScreen');
    renderMostLikely();
  }

  function renderMostLikely() {
    if (mlIdx >= mlQueue.length) {
      mlQueue = C.shuffle(window.MOST_LIKELY_PROMPTS);
      mlIdx = 0;
    }
    document.getElementById('mlPromptText').textContent = mlQueue[mlIdx];
    const grid = document.getElementById('mlVoteGrid');
    grid.innerHTML = '';
    C.state.players.forEach(p => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.style.justifyContent = 'space-between';
      btn.innerHTML = `<span>👤 ${p}</span><span class="badge">${mlVotes[p] || 0} أصوات</span>`;
      btn.addEventListener('click', () => {
        mlVotes[p] = (mlVotes[p] || 0) + 1;
        C.playPunch();
        C.confetti(28);
        mlIdx++;
        renderMostLikely();
      });
      grid.appendChild(btn);
    });
  }

  // 5. Spin the Wheel of Dares
  let wheelAngle = 0;
  let wheelSpinning = false;
  const wheelColors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316'];

  function openWheel() {
    C.showScreen('partyWheelScreen');
    document.getElementById('wheelResultBox').style.display = 'none';
    drawWheel();
  }

  function drawWheel() {
    const canvas = document.getElementById('wheelCanvas');
    const ctx = canvas.getContext('2d');
    const players = C.state.players;
    const n = players.length;
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const r = cx - 8;
    const slice = (Math.PI * 2) / n;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < n; i++) {
      const start = wheelAngle + i * slice;
      const end = start + slice;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, end);
      ctx.closePath();
      ctx.fillStyle = wheelColors[i % wheelColors.length];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#090d1f';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(players[i], r - 18, 0);
      ctx.restore();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#090d1f';
    ctx.stroke();
  }

  function spinWheel() {
    if (wheelSpinning) return;
    wheelSpinning = true;
    document.getElementById('wheelResultBox').style.display = 'none';
    let vel = 0.32 + Math.random() * 0.22;
    const friction = 0.985;
    let lastSlice = -1;

    function anim() {
      wheelAngle += vel;
      vel *= friction;
      drawWheel();

      const n = C.state.players.length;
      const slice = (Math.PI * 2) / n;
      const pointerAngle = (Math.PI * 1.5 - wheelAngle % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const curSlice = Math.floor(pointerAngle / slice) % n;
      if (curSlice !== lastSlice) {
        lastSlice = curSlice;
        C.playTick(false);
      }

      if (vel > 0.0025) {
        requestAnimationFrame(anim);
      } else {
        wheelSpinning = false;
        const winner = C.state.players[curSlice];
        const dare = window.PARTY_DARES[Math.floor(Math.random() * window.PARTY_DARES.length)];
        C.playPunch();
        C.vibrate([50, 40, 100]);
        C.confetti(50);
        const box = document.getElementById('wheelResultBox');
        box.innerHTML = `<div style="font-size:20px;font-weight:900;color:#fbbf24;margin-bottom:6px;">🎯 الاختيار وقع على: ${winner}!</div>
          <div style="font-size:14px;line-height:1.5;">😈 <strong>الحُكم:</strong> ${dare}</div>`;
        box.style.display = 'block';
      }
    }
    requestAnimationFrame(anim);
  }

  function init() {
    renderPlayers();
    document.getElementById('addPlayerBtn').addEventListener('click', addPlayer);
    document.getElementById('newPlayerInput').addEventListener('keydown', e => { if (e.key === 'Enter') addPlayer(); });
    document.getElementById('startPassPlayBtn').addEventListener('click', startPassPlay);
    document.getElementById('ppRevealBtn').addEventListener('click', revealPassQuestion);
    document.getElementById('ppNextBtn').addEventListener('click', nextPassTurn);
    document.getElementById('ppPlayAgainBtn').addEventListener('click', startPassPlay);

    document.getElementById('openBombBtn').addEventListener('click', openBomb);
    document.getElementById('bombStartBtn').addEventListener('click', startBomb);
    document.getElementById('bombPassBtn').addEventListener('click', pickBombPrompt);

    document.getElementById('openMostLikelyBtn').addEventListener('click', openMostLikely);
    document.getElementById('mlSkipBtn').addEventListener('click', () => { mlIdx++; renderMostLikely(); });

    document.getElementById('openWheelBtn').addEventListener('click', openWheel);
    document.getElementById('spinWheelBtn').addEventListener('click', spinWheel);
  }

  return { init, renderPlayers, stopBomb };
})();
