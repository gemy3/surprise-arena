// Surprise Arena - Casino Al-Alab (كازينو الألعاب - لعبة الجرس والتحديات السريعة لقعدة الصحاب)
window.CasinoModule = (() => {
  const C = window.ArenaCore;

  const FIVE_SEC_PROMPTS = [
    'قول 3 أكلات مصرية شعبية 🍲',
    'قول 3 لعيبة كورة في ريال مدريد ⚽',
    'قول 3 أفلام لعادل إمام 🎬',
    'قول 3 حاجات موجودة في التلاجة 🧊',
    'قول 3 دول في قارة أوروبا 🌍',
    'قول 3 ماركات عربيات ألمانية 🏎️',
    'قول 3 حاجات بتاخدها معاك المصيف 🏖️',
    'قول 3 ممثلين كوميديين مصريين 😂',
    'قول 3 حيوانات مفترسة 🦁',
    'قول 3 فواكه لونها أحمر 🍓',
    'قول 3 محافظات في الصعيد 🇪🇬',
    'قول 3 ألعاب فيديو مشهورة 🎮',
    'قول 3 حاجات موجودة في الحمام 🚿',
    'قول 3 مطربين مصريين 🎤',
    'قول 3 أندية إنجليزية ⚽',
    'قول 3 حاجات بتتلبس في الرجل 👟',
    'قول 3 عواصم عربية 🏙️',
    'قول 3 مشروبات ساخنة ☕',
    'قول 3 حاجات بتعملها أول ما تصحى ☀️',
    'قول 3 مهن أو وظائف 💼',
    'قول 3 حاجات لونها أصفر 💛',
    'قول 3 أبطال خارقين (Superheroes) 🦸',
    'قول 3 حاجات موجودة في المطبخ 🍳',
    'قول 3 مسلسلات رمضانية مشهورة 📺',
    'قول 3 رياضات فيها كرة 🏀',
    'قول 3 أنواع حلويات شرقية 🍮',
    'قول 3 ماركات موبايلات 📱',
    'قول 3 حاجات بتخاف منها الناس 😱',
    'قول 3 كلمات بتتقال في القهوة ☕',
    'قول 3 حاجات بتشتريها من السوبر ماركت 🛒',
    'قول 3 أسباب للتأخير عن المواعيد ⏰',
    'قول 3 حاجات بتعمل صوت عالي 📢',
    'قول 3 تطبيقات سوشيال ميديا 📲',
    'قول 3 أدوات مدرسية ✏️',
    'قول 3 حاجات بتطير في السما ✈️'
  ];

  let score1 = 0;
  let score2 = 0;
  let mode = 'buzzer'; // buzzer | five_sec | rapid30
  let pool = [];
  let currentQ = null;
  let buzzedTeam = null; // 1 | 2
  let timerId = null;
  let timeLeft = 0;
  let rapidTeam = 1;

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function buildPool() {
    let all = [];
    Object.values(window.QUESTIONS || {}).forEach(list => { all = all.concat(list); });
    pool = C.shuffle(all);
  }

  function nextQuestionFromPool() {
    if (pool.length === 0) buildPool();
    return pool.pop();
  }

  function open() {
    stopTimer();
    score1 = 0;
    score2 = 0;
    mode = 'buzzer';
    buildPool();
    C.showScreen('casinoScreen');
    syncScoreUI();
    switchMode('buzzer');
  }

  function syncScoreUI() {
    const n1 = document.getElementById('casTeam1Name').value.trim() || 'فريق 1';
    const n2 = document.getElementById('casTeam2Name').value.trim() || 'فريق 2';
    document.getElementById('casScore1').textContent = `${n1}: ${score1}`;
    document.getElementById('casScore2').textContent = `${n2}: ${score2}`;
    document.getElementById('casBuzz1Btn').textContent = `🔔 جرس ${n1}`;
    document.getElementById('casBuzz2Btn').textContent = `🔔 جرس ${n2}`;
  }

  function switchMode(newMode) {
    stopTimer();
    mode = newMode;
    buzzedTeam = null;
    document.querySelectorAll('.cas-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
    document.getElementById('casBuzzerArea').style.display = mode === 'buzzer' ? 'block' : 'none';
    document.getElementById('casFiveSecArea').style.display = mode === 'five_sec' ? 'block' : 'none';
    document.getElementById('casRapidArea').style.display = mode === 'rapid30' ? 'block' : 'none';

    if (mode === 'buzzer') loadBuzzerQuestion();
    else if (mode === 'five_sec') loadFiveSecPrompt();
    else if (mode === 'rapid30') resetRapid();
  }

  // ---- MODE 1: BUZZER TRIVIA ----
  function loadBuzzerQuestion() {
    stopTimer();
    buzzedTeam = null;
    currentQ = nextQuestionFromPool();
    document.getElementById('casBuzzQ').textContent = currentQ.q;
    document.getElementById('casBuzzAnswer').style.display = 'none';
    document.getElementById('casBuzzAnswer').textContent = `الإجابة: ${currentQ.choices[currentQ.correct]}`;
    document.getElementById('casBuzzJudge').style.display = 'none';
    document.getElementById('casBuzzStatus').textContent = 'أول فريق يدوس الجرس ياخد 5 ثواني يجاوب! 🔔';
    document.getElementById('casBuzz1Btn').disabled = false;
    document.getElementById('casBuzz2Btn').disabled = false;
  }

  function buzz(team) {
    if (buzzedTeam !== null) return;
    buzzedTeam = team;
    document.getElementById('casBuzz1Btn').disabled = true;
    document.getElementById('casBuzz2Btn').disabled = true;
    const n = team === 1
      ? (document.getElementById('casTeam1Name').value.trim() || 'فريق 1')
      : (document.getElementById('casTeam2Name').value.trim() || 'فريق 2');

    C.playPunch();
    C.vibrate([50]);
    timeLeft = 5;
    document.getElementById('casBuzzStatus').textContent = `🔔 ${n} داس الجرس! قدامك ${timeLeft} ثواني تجاوب!`;
    document.getElementById('casBuzzJudge').style.display = 'block';

    stopTimer();
    timerId = setInterval(() => {
      timeLeft--;
      if (timeLeft > 0) {
        C.playTick(true);
        document.getElementById('casBuzzStatus').textContent = `🔔 ${n} — باقي ${timeLeft} ثواني!`;
      } else {
        stopTimer();
        C.playWrong();
        document.getElementById('casBuzzStatus').textContent = `⏰ خلصت الـ 5 ثواني على ${n}!`;
        document.getElementById('casBuzzAnswer').style.display = 'block';
      }
    }, 1000);
  }

  function judgeBuzzer(correct) {
    stopTimer();
    if (buzzedTeam === 1) score1 += correct ? 1 : -1;
    else if (buzzedTeam === 2) score2 += correct ? 1 : -1;
    if (correct) { C.playPunch(); C.confetti(35); C.addCoins(10); }
    else C.playWrong();
    syncScoreUI();
    loadBuzzerQuestion();
  }

  // ---- MODE 2: 5-SECOND RULE ----
  function loadFiveSecPrompt() {
    stopTimer();
    const p = FIVE_SEC_PROMPTS[Math.floor(Math.random() * FIVE_SEC_PROMPTS.length)];
    document.getElementById('casFivePrompt').textContent = p;
    document.getElementById('casFiveTimer').textContent = '5.0';
    document.getElementById('casFiveStartBtn').disabled = false;
  }

  function startFiveSecTimer() {
    stopTimer();
    let ms = 5000;
    document.getElementById('casFiveStartBtn').disabled = true;
    C.playTone(720, 0.1);
    timerId = setInterval(() => {
      ms -= 100;
      document.getElementById('casFiveTimer').textContent = Math.max(0, ms / 1000).toFixed(1);
      if (ms % 1000 === 0 && ms > 0) C.playTick(true);
      if (ms <= 0) {
        stopTimer();
        C.playExplosion();
        C.vibrate([200]);
        document.getElementById('casFiveTimer').textContent = '⏰ انتهى الوقت!';
        document.getElementById('casFiveStartBtn').disabled = false;
      }
    }, 100);
  }

  // ---- MODE 3: 30-SECOND RAPID FIRE ----
  function resetRapid() {
    stopTimer();
    document.getElementById('casRapidTimer').textContent = '30s';
    document.getElementById('casRapidQ').textContent = 'اختار الفريق واضغط ابدأ تحدي الـ 30 ثانية!';
    document.getElementById('casRapidAns').textContent = '';
    document.getElementById('casRapidControls').style.display = 'none';
    document.getElementById('casRapidStartBar').style.display = 'flex';
  }

  function startRapid(team) {
    rapidTeam = team;
    stopTimer();
    timeLeft = 30;
    document.getElementById('casRapidStartBar').style.display = 'none';
    document.getElementById('casRapidControls').style.display = 'flex';
    nextRapidQ();
    timerId = setInterval(() => {
      timeLeft--;
      document.getElementById('casRapidTimer').textContent = `${timeLeft}s`;
      if (timeLeft <= 5 && timeLeft > 0) C.playTick(true);
      if (timeLeft <= 0) {
        stopTimer();
        C.playExplosion();
        C.vibrate([180]);
        document.getElementById('casRapidControls').style.display = 'none';
        document.getElementById('casRapidStartBar').style.display = 'flex';
        document.getElementById('casRapidQ').textContent = '⏰ خلصت الـ 30 ثانية! دور الفريق التاني 🔥';
        document.getElementById('casRapidAns').textContent = '';
      }
    }, 1000);
  }

  function nextRapidQ() {
    const q = nextQuestionFromPool();
    document.getElementById('casRapidQ').textContent = q.q;
    document.getElementById('casRapidAns').textContent = `الإجابة: ${q.choices[q.correct]}`;
  }

  function rapidCorrect() {
    if (rapidTeam === 1) score1++;
    else score2++;
    C.playTone(880, 0.08);
    C.addCoins(5);
    syncScoreUI();
    nextRapidQ();
  }

  function init() {
    document.getElementById('casTeam1Name').addEventListener('input', syncScoreUI);
    document.getElementById('casTeam2Name').addEventListener('input', syncScoreUI);
    document.querySelectorAll('.cas-tab-btn').forEach(b => b.addEventListener('click', () => switchMode(b.dataset.mode)));

    document.getElementById('casBuzz1Btn').addEventListener('click', () => buzz(1));
    document.getElementById('casBuzz2Btn').addEventListener('click', () => buzz(2));
    document.getElementById('casRevealAnsBtn').addEventListener('click', () => {
      document.getElementById('casBuzzAnswer').style.display = 'block';
    });
    document.getElementById('casJudgeRightBtn').addEventListener('click', () => judgeBuzzer(true));
    document.getElementById('casJudgeWrongBtn').addEventListener('click', () => judgeBuzzer(false));
    document.getElementById('casSkipBuzzBtn').addEventListener('click', loadBuzzerQuestion);

    document.getElementById('casFiveStartBtn').addEventListener('click', startFiveSecTimer);
    document.getElementById('casFiveNewBtn').addEventListener('click', loadFiveSecPrompt);
    document.getElementById('casFiveP1Btn').addEventListener('click', () => { score1++; C.playPunch(); syncScoreUI(); loadFiveSecPrompt(); });
    document.getElementById('casFiveP2Btn').addEventListener('click', () => { score2++; C.playPunch(); syncScoreUI(); loadFiveSecPrompt(); });

    document.getElementById('casRapidT1Btn').addEventListener('click', () => startRapid(1));
    document.getElementById('casRapidT2Btn').addEventListener('click', () => startRapid(2));
    document.getElementById('casRapidRightBtn').addEventListener('click', rapidCorrect);
    document.getElementById('casRapidSkipBtn').addEventListener('click', nextRapidQ);
  }

  return { init, open, stopTimer };
})();
