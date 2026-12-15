// Surprise Arena - Ashk (أشك - كوتشينة الخداع المصرية ضد 3 بوتات)
window.AshkModule = (() => {
  const C = window.ArenaCore;
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♠️', '♥️', '♦️', '♣️'];
  const NAMES = ['إنت', 'عادل', 'مصطفى', 'يوسف'];

  let hands = [[], [], [], []];
  let pile = [];
  let turn = 0;
  let rankIdx = 0;
  let selected = new Set();
  let lastPlay = null; // { player, cards, claimedRank }
  let awaitingChallenge = false;
  let gameOver = false;

  function buildDeck() {
    const d = [];
    RANKS.forEach(r => SUITS.forEach(s => d.push({ r, s, red: s === '♥️' || s === '♦️' })));
    return C.shuffle(d);
  }

  function start() {
    C.showScreen('ashkScreen');
    document.getElementById('ashkEndOverlay').classList.remove('show');
    const deck = buildDeck();
    hands = [deck.slice(0, 13), deck.slice(13, 26), deck.slice(26, 39), deck.slice(39, 52)];
    sortPlayerHand();
    pile = [];
    turn = 0;
    rankIdx = 0;
    selected = new Set();
    lastPlay = null;
    awaitingChallenge = false;
    gameOver = false;
    setLog('دورك تبدأ! المطلوب دلوقتي ورق: A (تقدر تصدق أو تكذب 😈)');
    render();
  }

  function sortPlayerHand() {
    hands[0].sort((a, b) => RANKS.indexOf(a.r) - RANKS.indexOf(b.r));
  }

  function setLog(txt) {
    document.getElementById('ashkLog').textContent = txt;
  }

  function render() {
    const reqRank = RANKS[rankIdx];
    document.getElementById('ashkRankHud').textContent = `المطلوب: ${reqRank}`;
    document.getElementById('ashkPileHud').textContent = `🃏 الكومة: ${pile.length}`;

    // Bots row
    const botsEl = document.getElementById('ashkBotsRow');
    botsEl.innerHTML = [1, 2, 3].map(i => `
      <div class="stat-card" style="padding:8px 10px;justify-content:center;${turn === i ? 'border-color:#fbbf24;background:rgba(251,191,36,0.16);' : ''}">
        <div style="text-align:center;">
          <div style="font-size:12px;font-weight:800;">${NAMES[i]}</div>
          <div style="font-size:15px;font-weight:900;color:#fbbf24;">${hands[i].length} 🃏</div>
        </div>
      </div>
    `).join('');

    // Challenge buttons visibility
    document.getElementById('ashkChallengeBar').style.display = awaitingChallenge ? 'flex' : 'none';
    document.getElementById('ashkPlayBar').style.display = (!awaitingChallenge && turn === 0 && !gameOver) ? 'block' : 'none';
    document.getElementById('ashkPlayBtn').textContent = selected.size > 0
      ? `ارمي ${selected.size} ورقات وقول إنهم (${reqRank}) 🃏`
      : `اختار 1 إلى 4 ورقات عشان ترميها (${reqRank})`;
    document.getElementById('ashkPlayBtn').disabled = selected.size === 0;

    // Player hand
    const handEl = document.getElementById('ashkPlayerHand');
    handEl.innerHTML = '';
    hands[0].forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.className = `playing-card ${c.red ? 'red' : ''} ${selected.has(idx) ? 'picked' : ''} ${c.r === reqRank ? 'match' : ''}`;
      btn.innerHTML = `<span>${c.r}</span><span>${c.s}</span>`;
      btn.addEventListener('click', () => {
        if (turn !== 0 || awaitingChallenge || gameOver) return;
        if (selected.has(idx)) selected.delete(idx);
        else if (selected.size < 4) selected.add(idx);
        C.playTone(620, 0.05);
        render();
      });
      handEl.appendChild(btn);
    });
  }

  function playerPlayCards() {
    if (turn !== 0 || selected.size === 0 || gameOver) return;
    const reqRank = RANKS[rankIdx];
    const indices = Array.from(selected).sort((a, b) => b - a);
    const played = indices.map(i => hands[0].splice(i, 1)[0]);
    selected.clear();
    pile.push(...played);
    lastPlay = { player: 0, cards: played, claimedRank: reqRank };
    C.playTone(480, 0.09);

    // Check if a bot calls Ashk on player!
    const suspicious = played.length >= 3 ? 0.55 : played.length === 2 ? 0.25 : 0.14;
    const challenger = Math.random() < suspicious ? (1 + Math.floor(Math.random() * 3)) : -1;

    if (challenger !== -1) {
      resolveChallenge(challenger);
    } else {
      if (hands[0].length === 0) return finish(0);
      advanceTurn();
    }
  }

  function resolveChallenge(challengerIdx) {
    const lp = lastPlay;
    const lied = lp.cards.some(c => c.r !== lp.claimedRank);
    const revealed = lp.cards.map(c => `${c.r}${c.s}`).join(' ');
    awaitingChallenge = false;

    if (lied) {
      // Catcher wins! Liar takes pile
      hands[lp.player].push(...pile);
      if (lp.player === 0) sortPlayerHand();
      pile = [];
      C.playPunch();
      C.vibrate([40, 30, 80]);
      setLog(`🤨 ${NAMES[challengerIdx]} قال أشك! الورق كان [${revealed}] — كذاب! ${NAMES[lp.player]} شال الكومة كلها! 😂`);
    } else {
      // Honest! Challenger takes pile
      hands[challengerIdx].push(...pile);
      if (challengerIdx === 0) sortPlayerHand();
      pile = [];
      C.playWrong();
      C.vibrate([120]);
      setLog(`✅ ${NAMES[challengerIdx]} قال أشك! بس طلع صادق [${revealed}] — ${NAMES[challengerIdx]} شال الكومة كلها!`);
    }

    if (hands[lp.player].length === 0) return finish(lp.player);
    advanceTurn();
  }

  function advanceTurn() {
    rankIdx = (rankIdx + 1) % RANKS.length;
    turn = (turn + 1) % 4;
    render();
    if (turn !== 0 && !gameOver) {
      setTimeout(botTurn, 950);
    } else if (!gameOver) {
      setLog(`دورك! المطلوب دلوقتي: ${RANKS[rankIdx]}`);
    }
  }

  function botTurn() {
    if (gameOver || turn === 0) return;
    const p = turn;
    const reqRank = RANKS[rankIdx];
    const hand = hands[p];
    const matching = hand.filter(c => c.r === reqRank);
    let played = [];

    if (matching.length > 0) {
      // Play 1-2 matching truthfully
      const take = matching.slice(0, Math.min(2, matching.length));
      take.forEach(card => {
        const i = hand.indexOf(card);
        if (i !== -1) played.push(hand.splice(i, 1)[0]);
      });
    } else {
      // Bluff 1-2 random cards
      const cnt = Math.min(hand.length, Math.random() < 0.7 ? 1 : 2);
      for (let k = 0; k < cnt; k++) played.push(hand.pop());
    }

    pile.push(...played);
    lastPlay = { player: p, cards: played, claimedRank: reqRank };
    awaitingChallenge = true;
    C.playTone(430, 0.08);
    setLog(`🃏 ${NAMES[p]} رمى ${played.length} ورقات وقال إنهم (${reqRank}) — تصدّقه ولا أشك؟`);
    render();
  }

  function playerPassChallenge() {
    if (!awaitingChallenge || gameOver) return;
    awaitingChallenge = false;
    if (hands[lastPlay.player].length === 0) return finish(lastPlay.player);
    advanceTurn();
  }

  function finish(winnerIdx) {
    gameOver = true;
    awaitingChallenge = false;
    render();
    const won = winnerIdx === 0;
    const reward = won ? 100 : 25;
    C.addCoins(reward);
    if (won) { C.playPunch(); C.confetti(70); } else { C.playWrong(); }
    document.getElementById('ashkEndEmoji').textContent = won ? '🃏👑' : '😅';
    document.getElementById('ashkEndTitle').textContent = won ? 'كسبت الأشك يا معلم!' : `${NAMES[winnerIdx]} خلّص ورقه وكسب!`;
    document.getElementById('ashkEndSub').textContent = `كسبت +${reward} عملة 🪙`;
    document.getElementById('ashkEndOverlay').classList.add('show');
  }

  function init() {
    document.getElementById('ashkPlayBtn').addEventListener('click', playerPlayCards);
    document.getElementById('ashkCallBtn').addEventListener('click', () => { if (awaitingChallenge) resolveChallenge(0); });
    document.getElementById('ashkTrustBtn').addEventListener('click', playerPassChallenge);
    document.getElementById('ashkAgainBtn').addEventListener('click', start);
    document.getElementById('ashkHomeBtn').addEventListener('click', () => {
      document.getElementById('ashkEndOverlay').classList.remove('show');
      C.showScreen('hubScreen');
    });
  }

  return { init, start };
})();
