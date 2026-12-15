// Surprise Arena - Live Cafe Rooms (كلاود محلي للعب على القهوة - كل واحد على موبايله أندرويد + آيفون عبر WebRTC P2P)
window.LiveRoomsModule = (() => {
  const C = window.ArenaCore;
  const PREFIX = 'SA-CAFE-';

  let peer = null;
  let isHost = false;
  let roomCode = '';
  let myName = '';
  let myId = '';
  let hostConn = null;        // client -> host connection
  let clientConns = new Map(); // host -> Map(peerId, { conn, name, score })
  let players = [];           // [{ id, name, score, isHost }]

  // Active live game state
  let liveMode = 'lobby'; // lobby | quiz | buzzer | vote
  let currentQ = null;
  let answeredMap = new Map(); // host tracks answers per round
  let hasAnswered = false;
  let buzzWinner = null;
  let votesMap = new Map();
  let hasVoted = false;

  function setStatus(txt, isErr = false) {
    const el = document.getElementById('liveStatus');
    if (el) {
      el.textContent = txt;
      el.style.color = isErr ? '#fca5a5' : '#6ee7b7';
    }
  }

  function open() {
    C.showScreen('liveRoomsScreen');
    const savedName = localStorage.getItem('sa_player_name') || C.state.players[0] || 'لاعب';
    document.getElementById('liveMyName').value = savedName;
    renderView();
  }

  function cleanup() {
    try { if (hostConn) hostConn.close(); } catch (e) {}
    clientConns.forEach(v => { try { v.conn.close(); } catch (e) {} });
    clientConns.clear();
    try { if (peer) peer.destroy(); } catch (e) {}
    peer = null;
    hostConn = null;
    isHost = false;
    roomCode = '';
    players = [];
    liveMode = 'lobby';
  }

  function ensurePeerJS() {
    if (typeof window.Peer === 'undefined') {
      setStatus('⚠️ محتاج واي فاي أو نت خفيف عشان الغرف تشتغل!', true);
      return false;
    }
    return true;
  }

  // ==================== HOST: CREATE ROOM ====================
  function createRoom() {
    if (!ensurePeerJS()) return;
    myName = document.getElementById('liveMyName').value.trim() || 'الكابتن';
    localStorage.setItem('sa_player_name', myName);
    cleanup();

    isHost = true;
    roomCode = String(1000 + Math.floor(Math.random() * 9000));
    setStatus('جاري فتح غرفة القهوة...');

    peer = new window.Peer(PREFIX + roomCode, { debug: 0 });
    peer.on('open', id => {
      myId = id;
      players = [{ id: myId, name: myName, score: 0, isHost: true }];
      setStatus(`✅ الغرفة مفتوحة! ادّي صحابك الكود: ${roomCode}`);
      C.playPunch();
      renderView();
    });

    peer.on('connection', conn => {
      conn.on('data', msg => handleHostReceive(conn, msg));
      conn.on('close', () => {
        clientConns.delete(conn.peer);
        rebuildHostPlayers();
        broadcast({ type: 'players', players });
        renderView();
      });
    });

    peer.on('error', err => {
      setStatus(`⚠️ مشكلة اتصال (${err.type}) — جرب تاني`, true);
    });
  }

  function rebuildHostPlayers() {
    const hostEntry = players.find(p => p.isHost) || { id: myId, name: myName, score: 0, isHost: true };
    const list = [hostEntry];
    clientConns.forEach((v, pid) => {
      list.push({ id: pid, name: v.name, score: v.score, isHost: false });
    });
    players = list;
  }

  function broadcast(msg) {
    clientConns.forEach(v => {
      try { v.conn.send(msg); } catch (e) {}
    });
    // Also apply locally on host
    handleClientReceive(msg);
  }

  function handleHostReceive(conn, msg) {
    if (!msg || !msg.type) return;

    if (msg.type === 'join') {
      clientConns.set(conn.peer, { conn, name: msg.name || 'صاحبك', score: 0 });
      rebuildHostPlayers();
      C.playTone(760, 0.08);
      broadcast({ type: 'players', players });
      if (liveMode !== 'lobby' && currentQ) {
        conn.send({ type: 'round', mode: liveMode, payload: currentQ });
      }
    } else if (msg.type === 'quiz_answer' && liveMode === 'quiz' && currentQ) {
      if (answeredMap.has(conn.peer)) return;
      const isRight = msg.choice === currentQ.correctText;
      const orderBonus = Math.max(0, 4 - answeredMap.size) * 30;
      const pts = isRight ? (100 + orderBonus) : 0;
      answeredMap.set(conn.peer, { isRight, pts });
      if (isRight) {
        const entry = clientConns.get(conn.peer);
        if (entry) entry.score += pts;
        rebuildHostPlayers();
      }
      broadcast({ type: 'players', players });
      broadcast({ type: 'quiz_progress', count: answeredMap.size, total: players.length });
    } else if (msg.type === 'buzz' && liveMode === 'buzzer') {
      if (buzzWinner) return;
      const entry = clientConns.get(conn.peer);
      buzzWinner = { id: conn.peer, name: entry ? entry.name : 'لاعب' };
      broadcast({ type: 'buzz_locked', winner: buzzWinner });
    } else if (msg.type === 'vote' && liveMode === 'vote') {
      votesMap.set(conn.peer, msg.target);
      broadcast({ type: 'vote_progress', count: votesMap.size, total: players.length });
    }
  }

  // ==================== CLIENT: JOIN ROOM ====================
  function joinRoom() {
    if (!ensurePeerJS()) return;
    myName = document.getElementById('liveMyName').value.trim() || 'لاعب';
    const code = document.getElementById('liveJoinCode').value.trim();
    if (code.length !== 4) {
      setStatus('⚠️ اكتب كود الغرفة المكون من 4 أرقام!', true);
      return;
    }
    localStorage.setItem('sa_player_name', myName);
    cleanup();

    isHost = false;
    roomCode = code;
    setStatus(`جاري الاتصال بالغرفة ${code}...`);

    peer = new window.Peer({ debug: 0 });
    peer.on('open', id => {
      myId = id;
      hostConn = peer.connect(PREFIX + code, { reliable: true });
      hostConn.on('open', () => {
        setStatus(`✅ دخلت غرفة القهوة #${code}!`);
        C.playPunch();
        hostConn.send({ type: 'join', name: myName });
        renderView();
      });
      hostConn.on('data', msg => handleClientReceive(msg));
      hostConn.on('close', () => {
        setStatus('انفصل الاتصال بالغرفة', true);
        cleanup();
        renderView();
      });
    });
    peer.on('error', err => {
      setStatus(`⚠️ ملقتش غرفة بالكود ${code} — اتأكد من الكود`, true);
    });
  }

  function sendToHost(msg) {
    if (isHost) {
      // Simulate receiving from host itself
      if (msg.type === 'quiz_answer' && liveMode === 'quiz' && currentQ) {
        if (answeredMap.has(myId)) return;
        const isRight = msg.choice === currentQ.correctText;
        const orderBonus = Math.max(0, 4 - answeredMap.size) * 30;
        const pts = isRight ? (100 + orderBonus) : 0;
        answeredMap.set(myId, { isRight, pts });
        if (isRight) {
          const h = players.find(p => p.isHost);
          if (h) h.score += pts;
        }
        broadcast({ type: 'players', players });
        broadcast({ type: 'quiz_progress', count: answeredMap.size, total: players.length });
      } else if (msg.type === 'buzz' && liveMode === 'buzzer') {
        if (buzzWinner) return;
        buzzWinner = { id: myId, name: myName };
        broadcast({ type: 'buzz_locked', winner: buzzWinner });
      } else if (msg.type === 'vote' && liveMode === 'vote') {
        votesMap.set(myId, msg.target);
        broadcast({ type: 'vote_progress', count: votesMap.size, total: players.length });
      }
    } else if (hostConn) {
      try { hostConn.send(msg); } catch (e) {}
    }
  }

  // ==================== RECEIVE BROADCASTS ON ALL PHONES ====================
  function handleClientReceive(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'players') {
      players = msg.players;
      renderPlayersList();
    } else if (msg.type === 'round') {
      liveMode = msg.mode;
      currentQ = msg.payload;
      hasAnswered = false;
      buzzWinner = null;
      hasVoted = false;
      C.playTone(680, 0.09);
      renderView();
    } else if (msg.type === 'quiz_progress') {
      const el = document.getElementById('liveQuizProgress');
      if (el) el.textContent = `جاوب ${msg.count} من ${msg.total} لاعبين`;
    } else if (msg.type === 'quiz_reveal') {
      const el = document.getElementById('liveQuizAnswerReveal');
      if (el) {
        el.style.display = 'block';
        el.textContent = `✅ الإجابة الصح: ${msg.correctText}`;
      }
      C.playPunch();
    } else if (msg.type === 'buzz_locked') {
      buzzWinner = msg.winner;
      C.playPunch();
      C.vibrate([80]);
      renderLiveBuzzer();
    } else if (msg.type === 'vote_progress') {
      const el = document.getElementById('liveVoteStatus');
      if (el) el.textContent = `صوّت ${msg.count} من ${msg.total} لاعبين...`;
    } else if (msg.type === 'vote_reveal') {
      const box = document.getElementById('liveVoteResults');
      if (box) {
        box.style.display = 'block';
        box.innerHTML = msg.results.map(([name, cnt], i) =>
          `<div class="leaderboard-row ${i === 0 ? 'first' : ''}"><span>${i === 0 ? '👑 ' : ''}${name}</span><span style="color:#fbbf24">${cnt} أصوات</span></div>`
        ).join('');
      }
      C.playPunch();
      C.confetti(45);
    }
  }

  // ==================== HOST GAME LAUNCHERS ====================
  function hostNextQuiz() {
    if (!isHost) return;
    let all = [];
    Object.values(window.QUESTIONS || {}).forEach(l => { all = all.concat(l); });
    const pick = all[Math.floor(Math.random() * all.length)];
    answeredMap.clear();
    const payload = {
      q: pick.q,
      choices: C.shuffle(pick.choices),
      correctText: pick.choices[pick.correct]
    };
    broadcast({ type: 'round', mode: 'quiz', payload });
  }

  function hostRevealQuiz() {
    if (!isHost || !currentQ) return;
    broadcast({ type: 'quiz_reveal', correctText: currentQ.correctText });
  }

  function hostNextBuzzer() {
    if (!isHost) return;
    const CD = window.CASINO_DATA || {};
    const r = Math.random();
    let payload;
    if (r < 0.3 && CD.FLAGS && CD.FLAGS.length) {
      const [flag, country, cap] = CD.FLAGS[Math.floor(Math.random() * CD.FLAGS.length)];
      payload = { tag: '🚩 علم أنهي دولة؟', big: flag, q: 'أول واحد يدوس جرسه ويقول اسم الدولة!', answer: `${country} (${cap})` };
    } else if (r < 0.58 && CD.WORDS_FOR_REVERSE && CD.WORDS_FOR_REVERSE.length) {
      const w = CD.WORDS_FOR_REVERSE[Math.floor(Math.random() * CD.WORDS_FOR_REVERSE.length)];
      payload = { tag: '🔀 كلمة معكوسة!', big: CD.reverseArabic(w), isText: true, q: 'اقرأ الكلمة المعكوسة بسرعة!', answer: w };
    } else if (r < 0.8 && CD.SINGERS && CD.SINGERS.length) {
      const s = CD.SINGERS[Math.floor(Math.random() * CD.SINGERS.length)];
      payload = { tag: '🎤 غنّي للفنان!', big: '🎤', q: `غنّي كوبليه للفنان: ${s}`, answer: `أغنية لـ ${s}` };
    } else {
      let all = [];
      Object.values(window.QUESTIONS || {}).forEach(l => { all = all.concat(l); });
      const item = all[Math.floor(Math.random() * all.length)];
      payload = { tag: '🧠 سؤال سريع!', big: '', q: item.q, answer: item.choices[item.correct] };
    }
    buzzWinner = null;
    broadcast({ type: 'round', mode: 'buzzer', payload });
  }

  function hostJudgeBuzz(correct) {
    if (!isHost || !buzzWinner) return;
    if (buzzWinner.id === myId) {
      const h = players.find(p => p.isHost);
      if (h) h.score += correct ? 100 : -50;
    } else {
      const entry = clientConns.get(buzzWinner.id);
      if (entry) entry.score += correct ? 100 : -50;
    }
    rebuildHostPlayers();
    broadcast({ type: 'players', players });
    hostNextBuzzer();
  }

  function hostNextVote() {
    if (!isHost) return;
    const prompts = window.MOST_LIKELY_PROMPTS || ['مين أكتر واحد بيتأخر؟'];
    const q = prompts[Math.floor(Math.random() * prompts.length)];
    votesMap.clear();
    broadcast({ type: 'round', mode: 'vote', payload: { q } });
  }

  function hostRevealVotes() {
    if (!isHost) return;
    const tally = {};
    players.forEach(p => { tally[p.name] = 0; });
    votesMap.forEach(target => { tally[target] = (tally[target] || 0) + 1; });
    const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
    broadcast({ type: 'vote_reveal', results: sorted });
  }

  // ==================== UI RENDERING ====================
  function renderPlayersList() {
    const el = document.getElementById('livePlayersList');
    if (!el) return;
    const sorted = players.slice().sort((a, b) => b.score - a.score);
    el.innerHTML = sorted.map((p, i) => `
      <div class="leaderboard-row ${i === 0 && p.score > 0 ? 'first' : ''}" style="padding:7px 10px;margin-bottom:5px;font-size:13px;">
        <span>${p.isHost ? '👑 ' : '📱 '}${p.name}</span>
        <span style="color:#fbbf24;">${p.score} نقطة</span>
      </div>
    `).join('');
  }

  function renderView() {
    const connected = !!roomCode && (isHost || !!hostConn);
    document.getElementById('liveConnectView').style.display = connected ? 'none' : 'block';
    document.getElementById('liveRoomView').style.display = connected ? 'block' : 'none';
    if (!connected) return;

    document.getElementById('liveRoomCodeBadge').textContent = `كود الغرفة: ${roomCode}`;
    document.getElementById('liveHostControls').style.display = isHost ? 'block' : 'none';
    renderPlayersList();

    document.getElementById('liveQuizArea').style.display = liveMode === 'quiz' ? 'block' : 'none';
    document.getElementById('liveBuzzerArea').style.display = liveMode === 'buzzer' ? 'block' : 'none';
    document.getElementById('liveVoteArea').style.display = liveMode === 'vote' ? 'block' : 'none';

    if (liveMode === 'quiz') renderLiveQuiz();
    else if (liveMode === 'buzzer') renderLiveBuzzer();
    else if (liveMode === 'vote') renderLiveVote();
  }

  function renderLiveQuiz() {
    if (!currentQ) return;
    document.getElementById('liveQuizQ').textContent = currentQ.q;
    document.getElementById('liveQuizAnswerReveal').style.display = 'none';
    document.getElementById('liveQuizProgress').textContent = 'اختار إجابتك بسرعة من موبايلك!';
    document.getElementById('liveQuizHostBtns').style.display = isHost ? 'flex' : 'none';

    const box = document.getElementById('liveQuizChoices');
    box.innerHTML = '';
    const letters = ['أ', 'ب', 'ج'];
    currentQ.choices.forEach((ch, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.innerHTML = `<span class="choice-letter">${letters[i]}</span><span>${ch}</span>`;
      btn.disabled = hasAnswered;
      btn.addEventListener('click', () => {
        if (hasAnswered) return;
        hasAnswered = true;
        btn.classList.add(ch === currentQ.correctText ? 'correct' : 'wrong');
        if (ch === currentQ.correctText) { C.playPunch(); C.addCoins(15); } else { C.playWrong(); }
        Array.from(box.children).forEach(b => { b.disabled = true; });
        sendToHost({ type: 'quiz_answer', choice: ch });
      });
      box.appendChild(btn);
    });
  }

  function renderLiveBuzzer() {
    if (!currentQ) return;
    document.getElementById('liveBuzzTag').textContent = currentQ.tag;
    const big = document.getElementById('liveBuzzBig');
    if (currentQ.big) {
      big.style.display = 'block';
      big.textContent = currentQ.big;
      big.style.fontSize = currentQ.isText ? '30px' : '54px';
      big.style.color = currentQ.isText ? '#fbbf24' : '#fff';
    } else {
      big.style.display = 'none';
    }
    document.getElementById('liveBuzzQ').textContent = currentQ.q;

    const btn = document.getElementById('liveMyBuzzerBtn');
    const st = document.getElementById('liveBuzzWinnerText');
    const hostJudge = document.getElementById('liveBuzzHostJudge');
    const ansEl = document.getElementById('liveBuzzHostAns');

    if (buzzWinner) {
      btn.disabled = true;
      st.textContent = `🔔 ${buzzWinner.name} داس الجرس الأول!`;
      st.style.color = '#fbbf24';
      hostJudge.style.display = isHost ? 'flex' : 'none';
      ansEl.style.display = isHost ? 'block' : 'none';
      ansEl.textContent = `الإجابة (للهوست): ${currentQ.answer}`;
    } else {
      btn.disabled = false;
      st.textContent = 'اضغط الجرس بأسرع ما عندك! ⚡';
      st.style.color = '#6ee7b7';
      hostJudge.style.display = 'none';
      ansEl.style.display = 'none';
    }
  }

  function renderLiveVote() {
    if (!currentQ) return;
    document.getElementById('liveVoteQ').textContent = currentQ.q;
    document.getElementById('liveVoteStatus').textContent = hasVoted ? '✅ تم تسجيل صوتك السري!' : 'اختار مين فينا بسرية من موبايلك 👇';
    document.getElementById('liveVoteResults').style.display = 'none';
    document.getElementById('liveVoteHostBtns').style.display = isHost ? 'flex' : 'none';

    const grid = document.getElementById('liveVoteChoices');
    grid.innerHTML = '';
    players.forEach(p => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = `👤 ${p.name}`;
      btn.disabled = hasVoted;
      btn.addEventListener('click', () => {
        if (hasVoted) return;
        hasVoted = true;
        C.playTone(740, 0.08);
        sendToHost({ type: 'vote', target: p.name });
        renderLiveVote();
      });
      grid.appendChild(btn);
    });
  }

  function init() {
    document.getElementById('liveCreateBtn').addEventListener('click', createRoom);
    document.getElementById('liveJoinBtn').addEventListener('click', joinRoom);
    document.getElementById('liveLeaveBtn').addEventListener('click', () => { cleanup(); renderView(); });

    document.getElementById('liveStartQuizBtn').addEventListener('click', hostNextQuiz);
    document.getElementById('liveStartBuzzerBtn').addEventListener('click', hostNextBuzzer);
    document.getElementById('liveStartVoteBtn').addEventListener('click', hostNextVote);

    document.getElementById('liveQuizRevealBtn').addEventListener('click', hostRevealQuiz);
    document.getElementById('liveQuizNextBtn').addEventListener('click', hostNextQuiz);

    document.getElementById('liveMyBuzzerBtn').addEventListener('click', () => sendToHost({ type: 'buzz' }));
    document.getElementById('liveBuzzRightBtn').addEventListener('click', () => hostJudgeBuzz(true));
    document.getElementById('liveBuzzWrongBtn').addEventListener('click', () => hostJudgeBuzz(false));

    document.getElementById('liveVoteRevealBtn').addEventListener('click', hostRevealVotes);
    document.getElementById('liveVoteNextBtn').addEventListener('click', hostNextVote);
  }

  return { init, open, cleanup };
})();
