// Surprise Arena - Core State, Audio, Confetti, Navigation & Coins System
window.ArenaCore = (() => {
  const STORAGE_KEY = 'surprise_arena_v2';
  const defaultState = {
    coins: 250,
    highScore: 0,
    bestStreak: 0,
    sound: true,
    vibe: true,
    prankEnabled: false,      // Master persistent prank toggle (stays ON across app restarts until manually turned OFF)
    prankAnyAnswer: true,     // When prankEnabled is ON: trigger on ANY answer (true) or only correct answers (false)
    camouflageMode: false,    // First 2 questions clean, prank starts on 3rd
    personPunchline: 'خليه ينيكك',
    thingPunchline: 'حطه ف طيزك',
    players: ['أحمد', 'محمد', 'كريم'],
    raceLevel: 1,
    selectedCar: 0,
    ownedCars: [0],
    upgrades: { speed: 1, nitro: 1, handling: 1 },
    knockoutWins: 0,
    quizDifficulty: 'progressive', // '1' | '2' | '3' | 'progressive'
    seenQuestions: []
  };

  let state = { ...defaultState };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    state = {
      ...defaultState,
      ...saved,
      upgrades: { ...defaultState.upgrades, ...(saved.upgrades || {}) }
    };
  } catch (e) {}

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
    syncCoinsUI();
  }

  function addCoins(amount) {
    state.coins = Math.max(0, Math.round(state.coins + amount));
    save();
  }

  function syncCoinsUI() {
    document.querySelectorAll('.js-coins').forEach(el => {
      el.textContent = state.coins;
    });
  }

  // Audio Synth
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function playTone(freq, dur = 0.15, type = 'sine', vol = 0.14, delay = 0) {
    if (!state.sound) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playPunch() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => playTone(f, 0.24, i === 3 ? 'triangle' : 'sine', 0.16, i * 0.06));
  }

  function playWrong() {
    if (!state.sound) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.28);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  function playTick(high = false) {
    playTone(high ? 920 : 620, 0.06, 'square', 0.09);
  }

  function playExplosion() {
    if (!state.sound) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * 0.5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.48);
    noise.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  function vibrate(pattern) {
    if (state.vibe && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  }

  // Confetti
  const canvas = document.getElementById('confettiCanvas');
  const cctx = canvas.getContext('2d');
  let pieces = [];
  let animId = null;

  function resizeConfetti() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resizeConfetti);
  resizeConfetti();

  function confetti(count = 55) {
    const colors = ['#fbbf24', '#10b981', '#ec4899', '#38bdf8', '#ef4444', '#a855f7'];
    pieces = Array.from({ length: count }, () => ({
      x: canvas.width / 2 + (Math.random() - 0.5) * 160,
      y: canvas.height / 2 - 40,
      vx: (Math.random() - 0.5) * 13,
      vy: Math.random() * -12 - 4,
      size: Math.random() * 7 + 5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * 360,
      vrot: (Math.random() - 0.5) * 13,
      life: 72
    }));
    if (animId) cancelAnimationFrame(animId);
    renderConfetti();
  }

  function renderConfetti() {
    cctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    pieces.forEach(p => {
      if (p.life <= 0) return;
      alive = true;
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.42;
      p.rot += p.vrot;
      p.life--;
      cctx.save();
      cctx.translate(p.x, p.y);
      cctx.rotate((p.rot * Math.PI) / 180);
      cctx.fillStyle = p.color;
      cctx.globalAlpha = Math.max(0, p.life / 72);
      cctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      cctx.restore();
    });
    if (alive) animId = requestAnimationFrame(renderConfetti);
    else cctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Screen Navigation & Smart Back-Button Handling
  let currentScreenId = 'hubScreen';
  const PARENT_SCREEN = {
    quizScreen: 'quizHomeScreen',
    resultScreen: 'quizHomeScreen',
    partyPassScreen: 'partyHubScreen',
    partyBombScreen: 'partyHubScreen',
    partyMostLikelyScreen: 'partyHubScreen',
    partyWheelScreen: 'partyHubScreen',
    racePlayScreen: 'raceGarageScreen'
  };

  function showScreen(id, fromPop = false) {
    // Stop active loops when leaving screens
    if (window.QuizModule && id !== 'quizScreen') window.QuizModule.stopTimer();
    if (window.PartyModule && id !== 'partyBombScreen') window.PartyModule.stopBomb();
    if (window.RacingModule && id !== 'racePlayScreen') window.RacingModule.stop();
    if (window.KnockoutModule && id !== 'knockoutPlayScreen') window.KnockoutModule.stop();
    if (window.CasinoModule && id !== 'casinoScreen') window.CasinoModule.stopTimer();

    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    const target = document.getElementById(id);
    if (target) target.classList.add('active');
    currentScreenId = id;
    syncCoinsUI();
    window.scrollTo(0, 0);

    // Push browser history state for web/PWA back swipe support
    if (!fromPop && id !== 'hubScreen' && window.history && window.history.pushState) {
      try { window.history.pushState({ screen: id }, '', '#s=' + id); } catch (e) {}
    }
  }

  // Returns true if back was handled inside the app, false if already on main Hub (allow exit)
  function handleBack() {
    // 1. Close any open overlay/modal first
    const openOverlay = document.querySelector('.overlay.show');
    if (openOverlay) {
      openOverlay.classList.remove('show');
      return true;
    }
    // 2. Navigate to parent screen if not on hubScreen
    if (currentScreenId && currentScreenId !== 'hubScreen') {
      const parent = PARENT_SCREEN[currentScreenId] || 'hubScreen';
      showScreen(parent, true);
      return true;
    }
    return false;
  }

  window.addEventListener('popstate', () => {
    if (currentScreenId !== 'hubScreen' || document.querySelector('.overlay.show')) {
      handleBack();
    }
  });

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  return {
    get state() { return state; },
    save,
    addCoins,
    syncCoinsUI,
    playTone,
    playPunch,
    playWrong,
    playTick,
    playExplosion,
    vibrate,
    confetti,
    showScreen,
    handleBack,
    shuffle
  };
})();
