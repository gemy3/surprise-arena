// Surprise Arena - Dominoes (دومينو مصرية - 28 بلاطة ضد الكمبيوتر)
window.DominoModule = (() => {
  const C = window.ArenaCore;
  let playerHand = [];
  let aiHand = [];
  let boneyard = [];
  let board = []; // [{a, b}] where left end is board[0].a and right end is board[board.length-1].b
  let turn = 'player';
  let pendingTileIdx = null;
  let gameOver = false;

  const PIP_MAP = {
    0: [],
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  function pipHtml(n) {
    const active = PIP_MAP[n] || [];
    let cells = '';
    for (let i = 0; i < 9; i++) {
      cells += `<span class="pip ${active.includes(i) ? 'on' : ''}"></span>`;
    }
    return `<div class="dom-half">${cells}</div>`;
  }

  function tileHtml(tile, horizontal = false) {
    return `<div class="dom-tile ${horizontal ? 'horiz' : 'vert'}">${pipHtml(tile.a)}<div class="dom-div"></div>${pipHtml(tile.b)}</div>`;
  }

  function leftEnd() { return board.length ? board[0].a : null; }
  function rightEnd() { return board.length ? board[board.length - 1].b : null; }

  function canPlayTile(t) {
    if (!board.length) return true;
    const l = leftEnd(), r = rightEnd();
    return t.a === l || t.b === l || t.a === r || t.b === r;
  }

  function start() {
    C.showScreen('dominoScreen');
    document.getElementById('domEndOverlay').classList.remove('show');
    document.getElementById('domSideChoice').style.display = 'none';

    const deck = [];
    for (let i = 0; i <= 6; i++) {
      for (let j = i; j <= 6; j++) {
        deck.push({ a: i, b: j });
      }
    }
    const shuffled = C.shuffle(deck);
    playerHand = shuffled.slice(0, 7);
    aiHand = shuffled.slice(7, 14);
    boneyard = shuffled.slice(14);
    board = [];
    turn = 'player';
    pendingTileIdx = null;
    gameOver = false;

    setMsg('دورك! اختار أي بلاطة تبدأ بيها اللعب');
    render();
  }

  function setMsg(txt) {
    document.getElementById('domStatus').textContent = txt;
  }

  function render() {
    document.getElementById('domAiCount').textContent = `🤖 الكمبيوتر: ${aiHand.length} ورقات`;
    document.getElementById('domBoneCount').textContent = `🎲 السحب: ${boneyard.length}`;

    // Board rendering (show last 10 tiles cleanly + ends clearly)
    const boardEl = document.getElementById('domBoard');
    if (!board.length) {
      boardEl.innerHTML = '<div style="color:#94a3b8;font-size:13px;padding:18px;">الترابيزة فاضية — العب أول بلاطة!</div>';
    } else {
      const visible = board.length > 9 ? board.slice(0, 4).concat([{ sep: true }], board.slice(-4)) : board;
      boardEl.innerHTML = visible.map(t => t.sep
        ? '<span style="color:#fbbf24;font-weight:900;padding:0 4px;">•••</span>'
        : tileHtml(t, true)
      ).join('');
      document.getElementById('domEndsHud').textContent = `الطرف الشمال: [ ${leftEnd()} ]  •  الطرف اليمين: [ ${rightEnd()} ]`;
    }
    if (!board.length) {
      document.getElementById('domEndsHud').textContent = 'ابدأ بأي بلاطة من إيدك';
    }

    // Player hand
    const handEl = document.getElementById('domPlayerHand');
    handEl.innerHTML = '';
    let hasPlayable = false;

    playerHand.forEach((t, idx) => {
      const ok = !gameOver && turn === 'player' && canPlayTile(t);
      if (ok) hasPlayable = true;
      const btn = document.createElement('button');
      btn.className = `dom-hand-btn ${ok ? 'playable' : ''}`;
      btn.innerHTML = tileHtml(t, false);
      btn.disabled = !ok;
      btn.addEventListener('click', () => onPlayerTileClick(idx));
      handEl.appendChild(btn);
    });

    const drawBtn = document.getElementById('domDrawBtn');
    if (!gameOver && turn === 'player' && !hasPlayable) {
      drawBtn.style.display = 'block';
      drawBtn.textContent = boneyard.length > 0 ? `🎲 اسحب من البرة (${boneyard.length})` : '⏭️ مفيش ورق — فوت الدور (باس)';
    } else {
      drawBtn.style.display = 'none';
    }
  }

  function placeTile(hand, idx, side) {
    const t = hand.splice(idx, 1)[0];
    if (!board.length) {
      board.push(t);
    } else if (side === 'left') {
      const l = leftEnd();
      if (t.b === l) board.unshift({ a: t.a, b: t.b });
      else board.unshift({ a: t.b, b: t.a });
    } else {
      const r = rightEnd();
      if (t.a === r) board.push({ a: t.a, b: t.b });
      else board.push({ a: t.b, b: t.a });
    }
    C.playTone(520, 0.08, 'triangle', 0.14);
    C.vibrate([20]);
  }

  function onPlayerTileClick(idx) {
    if (turn !== 'player' || gameOver) return;
    const t = playerHand[idx];
    if (!board.length) {
      placeTile(playerHand, idx, 'right');
      afterMove('player');
      return;
    }
    const l = leftEnd(), r = rightEnd();
    const fitL = (t.a === l || t.b === l);
    const fitR = (t.a === r || t.b === r);

    if (fitL && fitR && l !== r) {
      pendingTileIdx = idx;
      document.getElementById('domSideChoice').style.display = 'flex';
      document.getElementById('domPlaceLeftBtn').textContent = `⬅️ حطها شمال (${l})`;
      document.getElementById('domPlaceRightBtn').textContent = `حطها يمين (${r}) ➡️`;
    } else {
      placeTile(playerHand, idx, fitL ? 'left' : 'right');
      afterMove('player');
    }
  }

  function chooseSide(side) {
    if (pendingTileIdx === null) return;
    document.getElementById('domSideChoice').style.display = 'none';
    placeTile(playerHand, pendingTileIdx, side);
    pendingTileIdx = null;
    afterMove('player');
  }

  function onDrawOrPass() {
    if (turn !== 'player' || gameOver) return;
    if (boneyard.length > 0) {
      const drawn = boneyard.pop();
      playerHand.push(drawn);
      C.playTone(400, 0.08);
      setMsg(`سحبت [${drawn.a} | ${drawn.b}]`);
      render();
    } else {
      setMsg('فوّت الدور (باس) — دور الكمبيوتر...');
      turn = 'ai';
      render();
      checkBlockedOrAi();
    }
  }

  function pipSum(hand) {
    return hand.reduce((s, t) => s + t.a + t.b, 0);
  }

  function afterMove(who) {
    if (playerHand.length === 0) return finish(true, 'خلّصت كل ورقك! دومينو! 🎉');
    if (aiHand.length === 0) return finish(false, 'الكمبيوتر خلّص ورقه قبلك!');

    turn = who === 'player' ? 'ai' : 'player';
    render();
    if (turn === 'ai') {
      setMsg('الكمبيوتر بيفكر...');
      setTimeout(aiMove, 750);
    } else {
      setMsg('دورك! العب بلاطة مناسبة');
    }
  }

  function checkBlockedOrAi() {
    const pCan = playerHand.some(canPlayTile);
    const aCan = aiHand.some(canPlayTile);
    if (!pCan && !aCan && boneyard.length === 0) {
      const ps = pipSum(playerHand);
      const as = pipSum(aiHand);
      if (ps <= as) finish(true, `قفلة! مجموعك (${ps}) أقل من الكمبيوتر (${as}) 🏆`);
      else finish(false, `قفلة! مجموع الكمبيوتر (${as}) أقل منك (${ps})`);
      return;
    }
    setTimeout(aiMove, 700);
  }

  function aiMove() {
    if (gameOver || turn !== 'ai') return;
    // Draw until playable or boneyard empty
    while (!aiHand.some(canPlayTile) && boneyard.length > 0) {
      aiHand.push(boneyard.pop());
    }
    // Pick highest pip playable tile
    let bestIdx = -1;
    let bestScore = -1;
    aiHand.forEach((t, i) => {
      if (canPlayTile(t) && (t.a + t.b) > bestScore) {
        bestScore = t.a + t.b;
        bestIdx = i;
      }
    });

    if (bestIdx === -1) {
      // AI passes
      if (!playerHand.some(canPlayTile) && boneyard.length === 0) {
        const ps = pipSum(playerHand), as = pipSum(aiHand);
        if (ps <= as) finish(true, `قفلة! مجموعك (${ps}) أقل من الكمبيوتر (${as}) 🏆`);
        else finish(false, `قفلة! مجموع الكمبيوتر (${as}) أقل منك (${ps})`);
        return;
      }
      setMsg('الكمبيوتر قال باس! دورك تاني');
      turn = 'player';
      render();
      return;
    }

    const t = aiHand[bestIdx];
    const l = leftEnd();
    const side = (!board.length || t.a === l || t.b === l) ? 'left' : 'right';
    placeTile(aiHand, bestIdx, side);
    afterMove('ai');
  }

  function finish(won, reason) {
    gameOver = true;
    render();
    const reward = won ? 90 : 20;
    C.addCoins(reward);
    if (won) { C.playPunch(); C.confetti(70); } else { C.playWrong(); }
    document.getElementById('domEndEmoji').textContent = won ? '🏆🔥' : '😅';
    document.getElementById('domEndTitle').textContent = won ? 'كسبت الدور!' : 'خسرت الدور!';
    document.getElementById('domEndSub').textContent = `${reason} • كسبت +${reward} عملة 🪙`;
    document.getElementById('domEndOverlay').classList.add('show');
  }

  function init() {
    document.getElementById('domDrawBtn').addEventListener('click', onDrawOrPass);
    document.getElementById('domPlaceLeftBtn').addEventListener('click', () => chooseSide('left'));
    document.getElementById('domPlaceRightBtn').addEventListener('click', () => chooseSide('right'));
    document.getElementById('domAgainBtn').addEventListener('click', start);
    document.getElementById('domHomeBtn').addEventListener('click', () => {
      document.getElementById('domEndOverlay').classList.remove('show');
      C.showScreen('hubScreen');
    });
  }

  return { init, start };
})();
