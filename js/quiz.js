// Surprise Arena - Upgraded Solo Quiz & Prank Engine
window.QuizModule = (() => {
  const C = window.ArenaCore;
  let currentCat = null;
  let questions = [];
  let idx = 0;
  let score = 0;
  let correctCount = 0;
  let streak = 0;
  let hearts = 3;
  let locked = false;
  let timerId = null;
  let timeLeft = 15;
  let lifelines = { fifty: true, skip: true, time: true };

  function updateStats() {
    document.getElementById('highScoreVal').textContent = C.state.highScore;
    document.getElementById('bestStreakVal').textContent = C.state.bestStreak;
    const total = window.TOTAL_QUESTIONS_COUNT || 1000;
    const seen = (C.state.seenQuestions || []).length;
    const bankEl = document.getElementById('quizBankProgress');
    if (bankEl) bankEl.textContent = `بنك الأسئلة: ${seen} / ${total} سؤال`;
    // Sync difficulty pills
    const curDiff = C.state.quizDifficulty || 'progressive';
    document.querySelectorAll('.diff-mode-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.diff === curDiff);
    });
    // Keep prank mode 100% stealthy on screen so friends never suspect!
    const pill = document.getElementById('prankPill');
    if (pill) pill.style.display = 'none';
  }

  function renderCategories() {
    const grid = document.getElementById('categoriesGrid');
    grid.innerHTML = '';
    // Put the merged "All-in-One" Mega Mix first as a full-width hero card!
    const totalAll = window.TOTAL_QUESTIONS_COUNT || 1200;
    const mixCat = window.CATEGORIES.find(c => c.id === 'mix');
    if (mixCat) {
      const hero = document.createElement('button');
      hero.className = 'cat-card';
      hero.style.gridColumn = 'span 2';
      hero.style.background = 'linear-gradient(135deg, #ef4444, #f59e0b, #be185d)';
      hero.style.minHeight = '98px';
      hero.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="cat-icon" style="font-size:36px;">🔥</div>
          <div>
            <div class="cat-name" style="font-size:17px;">التحدي الشامل (كل الأسئلة مدمجة)</div>
            <div class="cat-sub">+${totalAll} سؤال متنوع بدون تكرار: كورة، أعلام، معكوس، تاريخ، فن، ذكاء، ألعاب</div>
          </div>
        </div>
      `;
      hero.addEventListener('click', () => startCategory(mixCat));
      grid.appendChild(hero);
    }

    window.CATEGORIES.filter(c => c.id !== 'mix').forEach(cat => {
      const cnt = (window.QUESTIONS[cat.id] || []).length;
      const btn = document.createElement('button');
      btn.className = 'cat-card';
      btn.style.background = cat.gradient;
      btn.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div class="cat-icon">${cat.icon}</div>
          <span class="badge" style="background:rgba(0,0,0,0.28);border:none;font-size:10.5px;">${cnt} سؤال</span>
        </div>
        <div>
          <div class="cat-name">${cat.name}</div>
          <div class="cat-sub">${cat.subtitle}</div>
        </div>
      `;
      btn.addEventListener('click', () => startCategory(cat));
      grid.appendChild(btn);
    });
  }

  function pickUnseen(list, count) {
    const seenSet = new Set(C.state.seenQuestions || []);
    const unseen = C.shuffle(list.filter(q => !seenSet.has(q.id)));
    if (unseen.length >= count) return unseen.slice(0, count);
    // If category exhausted, top up from shuffled seen questions
    const fallback = C.shuffle(list.filter(q => seenSet.has(q.id)));
    return unseen.concat(fallback).slice(0, count);
  }

  function buildRound(catId) {
    let pool = [];
    if (catId === 'mix') {
      Object.values(window.QUESTIONS).forEach(list => { pool = pool.concat(list); });
    } else {
      pool = window.QUESTIONS[catId] || [];
    }

    const mode = C.state.quizDifficulty || 'progressive';
    if (mode === '1' || mode === '2' || mode === '3') {
      const target = Number(mode);
      const filtered = pool.filter(q => q.difficulty === target);
      return pickUnseen(filtered.length >= 6 ? filtered : pool, 12);
    }
    // Progressive: 4 Easy -> 4 Medium -> 4 Hard
    return [
      ...pickUnseen(pool.filter(q => q.difficulty === 1), 4),
      ...pickUnseen(pool.filter(q => q.difficulty === 2), 4),
      ...pickUnseen(pool.filter(q => q.difficulty === 3), 4)
    ];
  }

  function markSeen(item) {
    if (!item || !item.id) return;
    if (!C.state.seenQuestions) C.state.seenQuestions = [];
    if (!C.state.seenQuestions.includes(item.id)) {
      C.state.seenQuestions.push(item.id);
      C.save();
    }
  }

  function startCategory(cat) {
    currentCat = cat;
    questions = buildRound(cat.id);
    idx = 0;
    score = 0;
    correctCount = 0;
    streak = 0;
    hearts = 3;
    lifelines = { fifty: true, skip: true, time: true };
    document.getElementById('catTitleBadge').textContent = `${cat.icon} ${cat.name}`;
    C.showScreen('quizScreen');
    renderQuestion();
  }

  function stopTimer() {
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    timeLeft = 15;
    updateTimerUI();
    timerId = setInterval(() => {
      timeLeft--;
      updateTimerUI();
      if (timeLeft <= 5 && timeLeft > 0) C.playTick(true);
      if (timeLeft <= 0) {
        stopTimer();
        handleTimeout();
      }
    }, 1000);
  }

  function updateTimerUI() {
    const fill = document.getElementById('quizTimerFill');
    const num = document.getElementById('quizTimerNum');
    const pct = Math.max(0, Math.min(100, (timeLeft / 15) * 100));
    fill.style.width = `${pct}%`;
    fill.classList.toggle('danger', timeLeft <= 5);
    num.textContent = `${timeLeft}s`;
  }

  function renderLifelines() {
    document.getElementById('llFiftyBtn').disabled = !lifelines.fifty || locked;
    document.getElementById('llSkipBtn').disabled = !lifelines.skip || locked;
    document.getElementById('llTimeBtn').disabled = !lifelines.time || locked;
  }

  function renderQuestion() {
    locked = false;
    document.getElementById('wrongBar').classList.remove('show');
    const item = questions[idx];
    const total = questions.length;

    const diffBadge = document.getElementById('diffBadge');
    diffBadge.className = `badge diff-${item.difficulty}`;
    diffBadge.textContent = item.difficulty === 1 ? 'سهل' : item.difficulty === 2 ? 'متوسط' : 'صعب 🔥';

    const comboBadge = document.getElementById('comboBadge');
    const mult = streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
    if (mult > 1) {
      comboBadge.style.display = 'inline-block';
      comboBadge.textContent = `كومبو x${mult} 🔥`;
    } else {
      comboBadge.style.display = 'none';
    }

    const heartsEl = document.getElementById('heartsDisplay');
    heartsEl.textContent = '❤️'.repeat(hearts) + '🖤'.repeat(Math.max(0, 3 - hearts));

    document.getElementById('qCounter').textContent = `سؤال ${idx + 1} من ${total} • النقاط: ${score}`;
    document.getElementById('qText').textContent = item.q;

    const correctText = item.choices[item.correct];
    const shuffled = C.shuffle(item.choices);
    const letters = ['أ', 'ب', 'ج'];
    const box = document.getElementById('choicesContainer');
    box.innerHTML = '';

    shuffled.forEach((choiceText, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.dataset.choice = choiceText;
      btn.innerHTML = `<span class="choice-letter">${letters[i]}</span><span>${choiceText}</span>`;
      btn.addEventListener('click', () => handleChoice(btn, choiceText, correctText, item));
      box.appendChild(btn);
    });

    renderLifelines();
    startTimer();
  }

  function handleTimeout() {
    if (locked) return;
    locked = true;
    renderLifelines();
    const item = questions[idx];
    const correctText = item.choices[item.correct];
    streak = 0;
    if (!C.state.prankEnabled) hearts--;
    document.getElementById('heartsDisplay').textContent = '❤️'.repeat(Math.max(0, hearts)) + '🖤'.repeat(Math.max(0, 3 - hearts));
    C.playWrong();
    C.vibrate([140]);
    document.querySelectorAll('#choicesContainer .choice-btn').forEach(b => {
      if (b.dataset.choice === correctText) b.classList.add('correct');
    });
    document.getElementById('wrongInfo').innerHTML = `خلص الوقت ⏰! الصح: <strong>${correctText}</strong>`;
    document.getElementById('wrongBar').classList.add('show');
  }

  function handleChoice(btn, chosenText, correctText, item) {
    if (locked) return;
    locked = true;
    stopTimer();
    renderLifelines();
    markSeen(item);

    const isCorrect = chosenText === correctText;
    const prankOn = !!C.state.prankEnabled;
    const prankAny = prankOn && !!C.state.prankAnyAnswer;
    const hidePrankForCamo = prankOn && C.state.camouflageMode && idx < 2;

    if (prankAny && !hidePrankForCamo) {
      // Stealth Prank Mode (any answer triggers punchline!)
      btn.classList.add('correct');
      const mult = streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
      const points = item.difficulty * 100 * mult;
      if (isCorrect) {
        score += points;
        correctCount++;
        streak++;
        C.addCoins(15 * item.difficulty);
        if (score > C.state.highScore) C.state.highScore = score;
        if (streak > C.state.bestStreak) C.state.bestStreak = streak;
        C.save();
      }
      C.playPunch();
      C.vibrate([40, 30, 80]);
      C.confetti(50);
      showPunchlineModal(chosenText, item.type, isCorrect, points);
    } else if (isCorrect) {
      btn.classList.add('correct');
      const mult = streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
      const points = item.difficulty * 100 * mult;
      score += points;
      correctCount++;
      streak++;
      C.addCoins(15 * item.difficulty);
      if (score > C.state.highScore) C.state.highScore = score;
      if (streak > C.state.bestStreak) C.state.bestStreak = streak;
      C.save();
      C.playPunch();
      C.vibrate([40, 30, 80]);
      C.confetti(45);

      if (prankOn && !hidePrankForCamo) {
        showPunchlineModal(chosenText, item.type, true, points);
      } else {
        showCleanCorrectModal(chosenText, points);
      }
    } else {
      btn.classList.add('wrong', 'shake');
      streak = 0;
      hearts--;
      document.getElementById('heartsDisplay').textContent = '❤️'.repeat(Math.max(0, hearts)) + '🖤'.repeat(Math.max(0, 3 - hearts));
      C.playWrong();
      C.vibrate([120]);
      document.querySelectorAll('#choicesContainer .choice-btn').forEach(b => {
        if (b.dataset.choice === correctText) b.classList.add('correct');
      });
      document.getElementById('wrongInfo').innerHTML = `إجابة غلط! الصح: <strong>${correctText}</strong>`;
      document.getElementById('wrongBar').classList.add('show');
    }
  }

  function showCleanCorrectModal(chosenText, points) {
    document.getElementById('punchEmoji').textContent = '🎯✨';
    document.getElementById('punchBadge').textContent = `إجابة صحيحة! +${points} نقطة`;
    document.getElementById('punchChosen').textContent = chosenText;
    document.getElementById('punchText').textContent = 'عاش يا عبقري!';
    document.getElementById('punchOverlay').classList.add('show');
  }

  function showPunchlineModal(chosenText, type, isCorrect, points) {
    document.getElementById('punchEmoji').textContent = '😂🔥';
    document.getElementById('punchChosen').textContent = `${chosenText}؟`;
    document.getElementById('punchText').textContent = type === 'thing' ? C.state.thingPunchline : C.state.personPunchline;
    document.getElementById('punchBadge').textContent = (C.state.prankEnabled && !isCorrect)
      ? 'لبست المقلب 😂'
      : `إجابة صحيحة! +${points} نقطة (+🪙)`;
    document.getElementById('punchOverlay').classList.add('show');
  }

  function nextStep() {
    document.getElementById('punchOverlay').classList.remove('show');
    if (!C.state.prankEnabled && hearts <= 0) {
      showResults(false);
      return;
    }
    idx++;
    if (idx >= questions.length) showResults(true);
    else renderQuestion();
  }

  function showResults(completed) {
    stopTimer();
    updateStats();
    const total = questions.length;
    const bonusCoins = completed ? 60 : 20;
    C.addCoins(bonusCoins);

    document.getElementById('finalScore').textContent = score;
    document.getElementById('finalCorrect').textContent = `${correctCount}/${total}`;
    const ratio = correctCount / total;
    document.getElementById('resultTrophy').textContent = !completed ? '💀' : ratio >= 0.8 ? '👑' : ratio >= 0.5 ? '🏆' : '😅';
    document.getElementById('resultTitle').textContent = !completed ? 'القلوب خلصت!' : ratio >= 0.8 ? 'عبقري زمانك!' : ratio >= 0.5 ? 'شاطر يا نجم!' : 'محتاج تركيز!';
    document.getElementById('resultSub').textContent = `كسبت +${bonusCoins} عملة 🪙 في رصيدك!`;
    if (completed && ratio >= 0.7) C.confetti(70);
    C.showScreen('resultScreen');
  }

  // Lifelines
  function useFifty() {
    if (!lifelines.fifty || locked) return;
    lifelines.fifty = false;
    const item = questions[idx];
    const correctText = item.choices[item.correct];
    const wrongBtns = Array.from(document.querySelectorAll('#choicesContainer .choice-btn'))
      .filter(b => b.dataset.choice !== correctText);
    if (wrongBtns.length > 0) {
      wrongBtns[Math.floor(Math.random() * wrongBtns.length)].classList.add('hidden-choice');
    }
    C.playTone(740, 0.12);
    renderLifelines();
  }

  function useSkip() {
    if (!lifelines.skip || locked) return;
    lifelines.skip = false;
    stopTimer();
    C.playTone(620, 0.12);
    idx++;
    if (idx >= questions.length) showResults(true);
    else renderQuestion();
  }

  function useExtraTime() {
    if (!lifelines.time || locked) return;
    lifelines.time = false;
    timeLeft = Math.min(25, timeLeft + 10);
    updateTimerUI();
    C.playTone(880, 0.14);
    renderLifelines();
  }

  function init() {
    renderCategories();
    updateStats();
    document.getElementById('punchNextBtn').addEventListener('click', nextStep);
    document.getElementById('wrongNextBtn').addEventListener('click', nextStep);
    document.getElementById('llFiftyBtn').addEventListener('click', useFifty);
    document.getElementById('llSkipBtn').addEventListener('click', useSkip);
    document.getElementById('llTimeBtn').addEventListener('click', useExtraTime);
    document.getElementById('playAgainBtn').addEventListener('click', () => { if (currentCat) startCategory(currentCat); });
    document.querySelectorAll('.diff-mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        C.state.quizDifficulty = btn.dataset.diff;
        C.save();
        C.playTone(680, 0.07);
        updateStats();
      });
    });
  }

  return { init, updateStats, stopTimer };
})();
