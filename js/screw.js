// Surprise Arena - Screw (سكرو - لعبة الذاكرة والكوتشينة المصرية)
window.ScrewModule = (() => {
  const C = window.ArenaCore;
  let deck = [];
  let discard = [];
  let pCards = []; // 4 cards
  let bCards = []; // 4 cards
  let pPeek = [false, false, false, false];
  let bPeek = [false, false, false, false];
  let drawn = null;
  let phase = 'intro'; // intro | draw | decide | power_own | power_bot | power_swap_p | power_swap_b | bot | over
  let swapOwnIdx = null;
  let turnCount = 0;
  let screwCaller = null;

  function makeDeck() {
    const cards = [];
    for (let v = 1; v <= 6; v++) {
      for (let k = 0; k < 4; k++) cards.push({ label: String(v), val: v, power: null, color: '#38bdf8' });
    }
    [7, 8].forEach(v => {
      for (let k = 0; k < 3; k++) cards.push({ label: `${v} 👁️`, val: v, power: 'peek_own', color: '#10b981' });
    });
    [9, 10].forEach(v => {
      for (let k = 0; k < 3; k++) cards.push({ label: `${v} 🔎`, val: v, power: 'peek_bot', color: '#f59e0b' });
    });
    for (let k = 0; k < 4; k++) cards.push({ label: 'خد وهات 🔄', val: 10, power: 'swap', color: '#ec4899' });
    for (let k = 0; k < 3; k++) cards.push({ label: 'سكرو 0 ⭐', val: 0, power: null, color: '#fbbf24' });
    for (let k = 0; k < 2; k++) cards.push({ label: '+20 💀', val: 20, power: null, color: '#ef4444' });
    return C.shuffle(cards);
  }

  function start() {
    C.showScreen('screwScreen');
    document.getElementById('screwEndOverlay').classList.remove('show');
    deck = makeDeck();
    pCards = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    bCards = [deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    discard = [deck.pop()];
    pPeek = [false, false, true, true]; // Peek bottom 2 cards initially!
    bPeek = [false, false, false, false];
    drawn = null;
    swapOwnIdx = null;
    turnCount = 0;
    screwCaller = null;
    phase = 'intro';

    setMsg('احفظ ورقتينك اللي تحت بسرعة (3 ثواني)... 👀');
    render();
    setTimeout(() => {
      if (phase !== 'intro') return;
      pPeek = [false, false, false, false];
      phase = 'draw';
      setMsg('دورك! اسحب ورقة من الكومة أو خد اللي على الأرض');
      render();
    }, 3200);
  }

  function setMsg(txt) {
    document.getElementById('screwMsg').textContent = txt;
  }

  function cardSlotHtml(card, revealed, idx, owner) {
    const canTap =
      (owner === 'p' && (phase === 'decide' || phase === 'power_own' || phase === 'power_swap_p')) ||
      (owner === 'b' && (phase === 'power_bot' || phase === 'power_swap_b'));
    const cls = `screw-card ${revealed ? 'open' : ''} ${canTap ? 'selectable' : ''}`;
    const style = revealed ? `border-color:${card.color};` : '';
    const inner = revealed
      ? `<div style="font-size:15px;font-weight:900;color:${card.color};">${card.label}</div><div style="font-size:11px;color:#94a3b8;">(${card.val})</div>`
      : `<div style="font-size:24px;">🃏</div><div style="font-size:10px;color:#94a3b8;">#${idx + 1}</div>`;
    return `<button class="${cls}" style="${style}" data-owner="${owner}" data-idx="${idx}">${inner}</button>`;
  }

  function render() {
    document.getElementById('screwDeckCount').textContent = `السحب (${deck.length})`;
    const topDisc = discard[discard.length - 1];
    document.getElementById('screwDiscardCard').innerHTML = topDisc
      ? `<div style="font-size:15px;font-weight:900;color:${topDisc.color};">${topDisc.label}</div><div style="font-size:10px;color:#94a3b8;">الأرض (${topDisc.val})</div>`
      : 'فاضي';

    // Drawn preview
    const drawnBox = document.getElementById('screwDrawnBox');
    if (drawn && phase === 'decide') {
      drawnBox.style.display = 'flex';
      document.getElementById('screwDrawnLabel').innerHTML = `سحبت: <strong style="color:${drawn.color};">${drawn.label}</strong> (قيمتها ${drawn.val}) — دوس على أي ورقة عندك تبدّلها أو ارميها`;
    } else {
      drawnBox.style.display = 'none';
    }

    // Call Screw button
    const callBtn = document.getElementById('screwCallBtn');
    callBtn.style.display = (phase === 'draw' && turnCount >= 2 && !screwCaller) ? 'block' : 'none';

    // Bot cards
    const bEl = document.getElementById('screwBotGrid');
    bEl.innerHTML = bCards.map((c, i) => cardSlotHtml(c, phase === 'over' || bPeek[i], i, 'b')).join('');
    bEl.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => onCardTap('b', Number(btn.dataset.idx))));

    // Player cards
    const pEl = document.getElementById('screwPlayerGrid');
    pEl.innerHTML = pCards.map((c, i) => cardSlotHtml(c, phase === 'over' || pPeek[i], i, 'p')).join('');
    pEl.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => onCardTap('p', Number(btn.dataset.idx))));
  }

  function drawFromDeck() {
    if (phase !== 'draw') return;
    if (deck.length === 0) {
      const top = discard.pop();
      deck = C.shuffle(discard);
      discard = [top];
    }
    drawn = deck.pop();
    phase = 'decide';
    C.playTone(620, 0.08);
    setMsg('بدّل الورقة مع أي ورقة من ورقك الـ 4، أو ارميها على الأرض!');
    render();
  }

  function drawFromDiscard() {
    if (phase !== 'draw' || discard.length === 0) return;
    drawn = discard.pop();
    phase = 'decide';
    C.playTone(540, 0.08);
    setMsg('اخدت ورقة الأرض! دوس على الورقة اللي عاوز تبدّلها عندك');
    render();
  }

  function discardDrawn() {
    if (phase !== 'decide' || !drawn) return;
    const card = drawn;
    drawn = null;
    discard.push(card);
    C.playTone(420, 0.08);

    if (card.power === 'peek_own') {
      phase = 'power_own';
      setMsg('👁️ قوّة الورقة! دوس على أي ورقة من ورقك عشان تبص عليها');
      render();
    } else if (card.power === 'peek_bot') {
      phase = 'power_bot';
      setMsg('🔎 قوّة الورقة! دوس على أي ورقة من ورق الخصم عشان تكشفها');
      render();
    } else if (card.power === 'swap') {
      phase = 'power_swap_p';
      setMsg('🔄 خد وهات! اختار ورقة من ورقك الأول عشان تبدّلها مع الخصم');
      render();
    } else {
      endPlayerTurn();
    }
  }

  function onCardTap(owner, idx) {
    if (phase === 'decide' && owner === 'p' && drawn) {
      const old = pCards[idx];
      pCards[idx] = drawn;
      drawn = null;
      discard.push(old);
      C.playTone(700, 0.09);
      endPlayerTurn();
    } else if (phase === 'power_own' && owner === 'p') {
      pPeek[idx] = true;
      setMsg(`شوفت ورقتك #${idx + 1}: ${pCards[idx].label} — احفظها!`);
      render();
      setTimeout(() => { pPeek[idx] = false; endPlayerTurn(); }, 1800);
    } else if (phase === 'power_bot' && owner === 'b') {
      bPeek[idx] = true;
      setMsg(`كشفت ورقة الخصم #${idx + 1}: ${bCards[idx].label}`);
      render();
      setTimeout(() => { bPeek[idx] = false; endPlayerTurn(); }, 1800);
    } else if (phase === 'power_swap_p' && owner === 'p') {
      swapOwnIdx = idx;
      phase = 'power_swap_b';
      setMsg('تمام! دلوقتي اختار الورقة اللي هتاخدها من عند الخصم 🔄');
      render();
    } else if (phase === 'power_swap_b' && owner === 'b') {
      const tmp = pCards[swapOwnIdx];
      pCards[swapOwnIdx] = bCards[idx];
      bCards[idx] = tmp;
      swapOwnIdx = null;
      C.playPunch();
      setMsg('تم التبديل! 🔄');
      endPlayerTurn();
    }
  }

  function callScrew() {
    if (phase !== 'draw') return;
    screwCaller = 'player';
    C.playPunch();
    setMsg('🔥 قولت سكرو!! الخصم ليه آخر دور وبعدين نكشف الورق!');
    phase = 'bot';
    render();
    setTimeout(botTurn, 950);
  }

  function endPlayerTurn() {
    turnCount++;
    if (screwCaller === 'bot') {
      revealAndFinish();
      return;
    }
    phase = 'bot';
    setMsg('دور الخصم (حمو)...');
    render();
    setTimeout(botTurn, 900);
  }

  function botTurn() {
    if (phase !== 'bot') return;
    const bSum = bCards.reduce((s, c) => s + c.val, 0);
    if (!screwCaller && turnCount >= 3 && bSum <= 11) {
      screwCaller = 'bot';
      phase = 'draw';
      setMsg('😈 حمو قال "سكرو!" — ليك آخر دور وبعدين نكشف الورق!');
      render();
      return;
    }

    if (deck.length === 0) {
      const top = discard.pop();
      deck = C.shuffle(discard);
      discard = [top];
    }
    const topDisc = discard[discard.length - 1];
    let pick = (topDisc && topDisc.val <= 3) ? discard.pop() : deck.pop();

    // Replace bot's highest card if pick is smaller
    let maxIdx = 0;
    bCards.forEach((c, i) => { if (c.val > bCards[maxIdx].val) maxIdx = i; });
    if (pick.val < bCards[maxIdx].val) {
      discard.push(bCards[maxIdx]);
      bCards[maxIdx] = pick;
      setMsg('حمو بدّل ورقة من عنده!');
    } else {
      discard.push(pick);
      setMsg(`حمو سحب ورمى (${pick.label}) على الأرض`);
    }
    C.playTone(460, 0.08);

    if (screwCaller === 'player') {
      setTimeout(revealAndFinish, 700);
    } else {
      phase = 'draw';
      render();
    }
  }

  function revealAndFinish() {
    phase = 'over';
    render();
    const pSum = pCards.reduce((s, c) => s + c.val, 0);
    const bSum = bCards.reduce((s, c) => s + c.val, 0);
    const won = pSum <= bSum;
    const reward = won ? 110 : 25;
    C.addCoins(reward);
    if (won) { C.playPunch(); C.confetti(80); } else { C.playWrong(); }
    document.getElementById('screwEndEmoji').textContent = won ? '🔥👑' : '💀';
    document.getElementById('screwEndTitle').textContent = won ? 'سكروو! كسبت الجولة!' : 'حمو كسب الجولة!';
    document.getElementById('screwEndSub').textContent = `مجموعك: ${pSum} • مجموع حمو: ${bSum} • كسبت +${reward} عملة 🪙`;
    document.getElementById('screwEndOverlay').classList.add('show');
  }

  function init() {
    document.getElementById('screwDeckBtn').addEventListener('click', drawFromDeck);
    document.getElementById('screwDiscardBtn').addEventListener('click', drawFromDiscard);
    document.getElementById('screwDiscardDrawnBtn').addEventListener('click', discardDrawn);
    document.getElementById('screwCallBtn').addEventListener('click', callScrew);
    document.getElementById('screwAgainBtn').addEventListener('click', start);
    document.getElementById('screwHomeBtn').addEventListener('click', () => {
      document.getElementById('screwEndOverlay').classList.remove('show');
      C.showScreen('hubScreen');
    });
  }

  return { init, start };
})();
