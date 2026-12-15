// Surprise Arena - Casino Al-Alab v5.0 (كازينو الألعاب المصري الكامل: ميكس شامل + أعلام + كلمات معكوسة + أغاني + أمثال + أسئلة + 5 ثواني)
window.CasinoModule = (() => {
  const C = window.ArenaCore;

  const FIVE_SEC_PROMPTS = [
    'قول 3 أكلات مصرية شعبية 🍲', 'قول 3 لعيبة في ريال مدريد ⚽', 'قول 3 أفلام لعادل إمام 🎬',
    'قول 3 حاجات موجودة في التلاجة 🧊', 'قول 3 دول في أوروبا 🌍', 'قول 3 ماركات عربيات 🏎️',
    'قول 3 حاجات بتاخدها المصيف 🏖️', 'قول 3 ممثلين كوميديين مصريين 😂', 'قول 3 حيوانات مفترسة 🦁',
    'قول 3 فواكه لونها أحمر 🍓', 'قول 3 محافظات في مصر 🇪🇬', 'قول 3 ألعاب فيديو مشهورة 🎮',
    'قول 3 حاجات في الحمام 🚿', 'قول 3 مطربين مصريين 🎤', 'قول 3 أندية إنجليزية ⚽',
    'قول 3 عواصم عربية 🏙️', 'قول 3 مشروبات ساخنة ☕', 'قول 3 أبطال خارقين 🦸',
    'قول 3 حاجات في المطبخ 🍳', 'قول 3 مسلسلات رمضانية 📺', 'قول 3 حلويات شرقية 🍮',
    'قول 3 ماركات موبايلات 📱', 'قول 3 كلمات بتتقال في القهوة ☕', 'قول 3 تطبيقات سوشيال ميديا 📲'
  ];

  let score1 = 0;
  let score2 = 0;
  let filter = 'mix'; // mix | flags | reverse | songs | trivia | five_sec
  let decks = {};
  let currentCard = null;
  let buzzedTeam = null;
  let timerId = null;
  let timeLeft = 0;
  let mixTurn = 0;

  function stopTimer() {
    if (timerId) { clearInterval(timerId); timerId = null; }
  }

  function buildDecks() {
    const CD = window.CASINO_DATA || { FLAGS: [], WORDS_FOR_REVERSE: [], SINGERS: [], SONG_WORDS: [], PROVERBS: [], reverseArabic: s => s };

    // 1. Flags & Capitals deck
    const flagsDeck = [];
    CD.FLAGS.forEach(([flag, country, cap]) => {
      flagsDeck.push({
        tag: '🚩 علم أنهي دولة؟',
        big: flag,
        prompt: 'قول اسم الدولة بسرعة!',
        answer: `${country} (عاصمتها: ${cap})`
      });
      flagsDeck.push({
        tag: '🏙️ عاصمة العلم ده إيه؟',
        big: flag,
        prompt: `إيه عاصمة دولة ${country}؟`,
        answer: cap
      });
    });

    // 2. Reversed Words deck
    const reverseDeck = CD.WORDS_FOR_REVERSE.map(w => ({
      tag: '🔀 كلمة معكوسة!',
      big: CD.reverseArabic(w),
      bigIsText: true,
      prompt: 'اقرأ الكلمة دي صح بسرعة!',
      answer: w
    }));

    // 3. Singing & Songs deck
    const songsDeck = [];
    CD.SINGERS.forEach(s => {
      songsDeck.push({
        tag: '🎤 غنّي للفنان!',
        big: '🎤',
        prompt: `غنّي أي كوبليه للفنان: ${s}`,
        answer: `أي أغنية حقيقية لـ ${s} (القعدة تحكم!)`
      });
    });
    CD.SONG_WORDS.forEach(w => {
      songsDeck.push({
        tag: '🎵 كلمة في أغنية!',
        big: '🎵',
        prompt: `غنّي أغنية فيها كلمة: «${w}»`,
        answer: `أي أغنية فيها كلمة "${w}"`
      });
    });

    // 4. Proverbs & Movie Quotes
    const proverbsDeck = CD.PROVERBS.map(([q, a]) => ({
      tag: '📜 أكمل المثل / الإفيه!',
      big: '',
      prompt: q,
      answer: a
    }));

    // 5. Trivia from giant bank
    let allQ = [];
    Object.values(window.QUESTIONS || {}).forEach(list => { allQ = allQ.concat(list); });
    const triviaDeck = C.shuffle(allQ).map(item => ({
      tag: '🧠 سؤال معلومات عامة',
      big: '',
      prompt: item.q,
      answer: item.choices[item.correct]
    }));

    // 6. 5-Second Challenges
    const fiveDeck = FIVE_SEC_PROMPTS.map(p => ({
      tag: '⚡ تحدي الـ 5 ثواني!',
      big: '⚡',
      prompt: p,
      answer: 'لو قال الـ 3 قبل الـ 5 ثواني ياخد النقطة!'
    }));

    decks = {
      flags: C.shuffle(flagsDeck),
      reverse: C.shuffle(reverseDeck),
      songs: C.shuffle(songsDeck),
      proverbs: C.shuffle(proverbsDeck),
      trivia: C.shuffle(triviaDeck),
      five_sec: C.shuffle(fiveDeck)
    };
  }

  function drawCard(type) {
    if (!decks[type] || decks[type].length === 0) buildDecks();
    return decks[type].pop();
  }

  function open() {
    stopTimer();
    score1 = 0;
    score2 = 0;
    filter = 'mix';
    mixTurn = 0;
    buildDecks();
    C.showScreen('casinoScreen');
    syncScoreUI();
    setFilter('mix');
  }

  function syncScoreUI() {
    const n1 = document.getElementById('casTeam1Name').value.trim() || 'فريق 1';
    const n2 = document.getElementById('casTeam2Name').value.trim() || 'فريق 2';
    document.getElementById('casScore1').textContent = `${n1}: ${score1}`;
    document.getElementById('casScore2').textContent = `${n2}: ${score2}`;
    document.getElementById('casBuzz1Btn').textContent = `🔔 جرس ${n1}`;
    document.getElementById('casBuzz2Btn').textContent = `🔔 جرس ${n2}`;
  }

  function setFilter(newFilter) {
    stopTimer();
    filter = newFilter;
    document.querySelectorAll('.cas-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === filter));
    loadNextCard();
  }

  function loadNextCard() {
    stopTimer();
    buzzedTeam = null;

    let pickType = filter;
    if (filter === 'mix') {
      const cycle = ['flags', 'reverse', 'songs', 'trivia', 'five_sec', 'proverbs'];
      pickType = cycle[mixTurn % cycle.length];
      mixTurn++;
    }

    currentCard = drawCard(pickType);
    document.getElementById('casCardTag').textContent = currentCard.tag;
    const bigEl = document.getElementById('casCardBig');
    if (currentCard.big) {
      bigEl.style.display = 'block';
      bigEl.textContent = currentCard.big;
      bigEl.style.fontSize = currentCard.bigIsText ? '32px' : '58px';
      bigEl.style.letterSpacing = currentCard.bigIsText ? '3px' : '0';
      bigEl.style.color = currentCard.bigIsText ? '#fbbf24' : '#fff';
    } else {
      bigEl.style.display = 'none';
    }

    document.getElementById('casBuzzQ').textContent = currentCard.prompt;
    const ansEl = document.getElementById('casBuzzAnswer');
    ansEl.style.display = 'none';
    ansEl.textContent = `✅ الإجابة: ${currentCard.answer}`;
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
    document.getElementById('casBuzzStatus').textContent = `🔔 ${n} داس الجرس! قدامك ${timeLeft} ثواني!`;
    document.getElementById('casBuzzJudge').style.display = 'block';

    stopTimer();
    timerId = setInterval(() => {
      timeLeft--;
      if (timeLeft > 0) {
        C.playTick(true);
        document.getElementById('casBuzzStatus').textContent = `🔔 ${n} — باقي ${timeLeft} ثواني!`;
      } else {
        stopTimer();
        C.playExplosion();
        C.vibrate([180]);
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
    loadNextCard();
  }

  function init() {
    document.getElementById('casTeam1Name').addEventListener('input', syncScoreUI);
    document.getElementById('casTeam2Name').addEventListener('input', syncScoreUI);
    document.querySelectorAll('.cas-tab-btn').forEach(b => b.addEventListener('click', () => setFilter(b.dataset.mode)));

    document.getElementById('casBuzz1Btn').addEventListener('click', () => buzz(1));
    document.getElementById('casBuzz2Btn').addEventListener('click', () => buzz(2));
    document.getElementById('casRevealAnsBtn').addEventListener('click', () => {
      document.getElementById('casBuzzAnswer').style.display = 'block';
    });
    document.getElementById('casJudgeRightBtn').addEventListener('click', () => judgeBuzzer(true));
    document.getElementById('casJudgeWrongBtn').addEventListener('click', () => judgeBuzzer(false));
    document.getElementById('casSkipBuzzBtn').addEventListener('click', loadNextCard);
  }

  return { init, open, stopTimer };
})();
