(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const STORE_KEY = 'kindred-wellbeing-v1';
  const questions = [
    { title: 'How often have you felt overwhelmed by stress?', help: 'Think about the past week.', answers: ['Rarely — I’ve felt mostly at ease', 'Some days, but I can work through it', 'More days than not', 'Almost every day', 'It’s been with me nearly all the time'] },
    { title: 'How often have you had trouble getting enough restful sleep?', help: 'Think about your sleep quality, not just the hours.', answers: ['Rarely — I usually wake feeling rested', 'Some nights', 'Several nights this week', 'Most nights', 'Almost every night'] },
    { title: 'How often has your workload felt like too much to manage?', help: 'Include classes, work, and everything else on your plate.', answers: ['Rarely — it feels manageable', 'Some days, but I can catch up', 'Often, I’m having trouble keeping up', 'Most days, I feel behind', 'Nearly all the time, I feel buried'] },
    { title: 'How often have you felt disconnected from your studies?', help: 'It’s okay if motivation comes and goes.', answers: ['Rarely — I feel engaged', 'Now and then', 'Several days this week', 'Most days', 'Nearly all the time'] },
    { title: 'How often have you struggled to recharge, even after a break?', help: 'Rest and recovery count as part of the picture.', answers: ['Rarely — I can usually recharge', 'Now and then', 'It’s been harder this week', 'Most breaks haven’t helped much', 'I haven’t felt recharged at all'] },
  ];
  const sampleHistory = [
    { score: 43, date: daysAgo(42), label: '6 weeks ago' }, { score: 38, date: daysAgo(35), label: '5 weeks ago' },
    { score: 47, date: daysAgo(28), label: '4 weeks ago' }, { score: 40, date: daysAgo(21), label: '3 weeks ago' },
    { score: 36, date: daysAgo(14), label: '2 weeks ago' }, { score: 41, date: daysAgo(7), label: 'Last week' },
    { score: 32, date: todayISO(), label: 'Today' },
  ];
  function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
  function todayISO() { return new Date().toISOString().slice(0, 10); }
  function readStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY));
      if (raw && Array.isArray(raw.history)) return { ...raw, history: raw.history };
    } catch (_) { /* Use the local demo profile when storage is unavailable. */ }
    return { name: 'Alex Morgan', email: 'alex@kindred.demo', role: 'student', history: sampleHistory, custom: false };
  }
  let state = readStore();
  if (!state.history.length) state.history = sampleHistory.slice(-1);
  let questionIndex = 0;
  let answers = [];
  let authMode = 'login';
  let toastTimer;
  let breathTimer;
  const descriptions = {
    Low: { headline: 'You’re finding<br>your rhythm.', description: 'Keep protecting the small things that help you feel like you.', tipTitle: 'Rest is part of<br>the plan.', tipBody: 'You don’t have to earn a break. Try a short walk between study sessions today.' },
    Moderate: { headline: 'A lot is on<br>your plate.', description: 'A small reset today can make the next step feel more manageable.', tipTitle: 'Make room for<br>one small win.', tipBody: 'Choose one task to finish, then let yourself take a proper break. Progress can be gentle.' },
    High: { headline: 'You deserve<br>some support.', description: 'You don’t need to carry all of this by yourself. Reaching out is a good next step.', tipTitle: 'You don’t have<br>to do this alone.', tipBody: 'Consider talking with someone you trust or a campus counsellor. You deserve care and support.' },
  };
  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      if (state.custom && state.email) localStorage.setItem(`${STORE_KEY}:user:${state.email}`, JSON.stringify(state));
    } catch (_) {}
  }
  function currentScore() { return state.history[state.history.length - 1]?.score ?? 32; }
  function level(score) { return score <= 35 ? 'Low' : score <= 55 ? 'Moderate' : 'High'; }
  function dateLabel(date) {
    const d = new Date(`${date}T12:00:00`), now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }
  function render() {
    const score = currentScore(), currentLevel = level(score), copy = descriptions[currentLevel];
    $('#userName').textContent = state.name || 'Student';
    $('#userAvatar').textContent = (state.name || 'S').trim().charAt(0).toUpperCase();
    $('#userRole').textContent = state.role === 'admin' ? 'Counsellor account' : 'Student account';
    $('#roleSwitchLabel').textContent = state.role === 'admin' ? 'Counsellor view' : 'Student view';
    $('#todayLabel').textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    $('#latestScore').textContent = score;
    $('#scoreRing').style.background = `conic-gradient(${currentLevel === 'Low' ? '#8aa88b' : currentLevel === 'Moderate' ? '#d1ad61' : '#c77d6f'} 0deg ${Math.round(score / 75 * 360)}deg,#edf0e9 ${Math.round(score / 75 * 360)}deg 360deg)`;
    $('#levelTag').className = `level-tag ${currentLevel.toLowerCase()}`;
    $('#levelText').textContent = currentLevel.toUpperCase();
    $('#scoreHeadline').innerHTML = copy.headline;
    $('#scoreDescription').textContent = copy.description;
    $('#tipTitle').innerHTML = copy.tipTitle;
    $('#tipBody').textContent = copy.tipBody;
    $('#lastCheckin').textContent = `Last check-in · ${dateLabel(state.history.at(-1)?.date || todayISO())}`;
    const history = state.history.slice(-7);
    $('#chartLabels').innerHTML = history.map(item => `<span>${escapeHtml(dateLabel(item.date).toUpperCase())}</span>`).join('');
    $('#historyLabels').innerHTML = state.history.map(item => `<span>${escapeHtml(dateLabel(item.date).toUpperCase())}</span>`).join('');
    $('#historyCount').textContent = `${state.history.length} check-in${state.history.length === 1 ? '' : 's'}`;
    $('#historyList').innerHTML = [...state.history].reverse().map(item => `<div class="history-row"><div class="history-row-main"><i class="history-row-dot" style="background:${colorFor(level(item.score))}"></i><div><strong>${escapeHtml(dateLabel(item.date))}</strong><small>${escapeHtml(level(item.score))} pulse · A moment for you</small></div></div><div class="history-score" style="color:${colorFor(level(item.score))}">${item.score}<small style="font-size:9px;color:#98a198;font-weight:500"> / 75</small></div></div>`).join('') || '<div class="empty-history">Your check-ins will appear here.</div>';
    const navIsAdmin = state.role === 'admin';
    $('#homePage').classList.toggle('active', !navIsAdmin && activePage === 'home');
    if (navIsAdmin) { $$('.page-section').forEach(p => p.classList.remove('active')); $('#adminPage').classList.add('active'); $('#pageTitle').textContent = 'Counsellor overview'; }
    drawCharts();
  }
  function colorFor(lvl) { return lvl === 'Low' ? '#749477' : lvl === 'Moderate' ? '#c29a4a' : '#b96d60'; }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c])); }
  function drawChart(canvas, data, { color = '#749477', fill = true } = {}) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!rect.width) return;
    canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
    const w = rect.width, h = rect.height, left = 7, right = 8, top = 8, bottom = 8;
    const cw = w - left - right, ch = h - top - bottom;
    ctx.clearRect(0, 0, w, h);
    [0, 25, 50, 75].forEach(val => { const y = top + ch - val / 75 * ch; ctx.beginPath(); ctx.strokeStyle = '#eef0eb'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]); ctx.moveTo(left, y); ctx.lineTo(w - right, y); ctx.stroke(); });
    if (!data.length) return;
    const pts = data.map((d, i) => ({ x: left + (data.length === 1 ? cw / 2 : i * cw / (data.length - 1)), y: top + ch - d.score / 75 * ch }));
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    if (fill && pts.length > 1) { ctx.lineTo(pts.at(-1).x, top + ch); ctx.lineTo(pts[0].x, top + ch); ctx.closePath(); const gradient = ctx.createLinearGradient(0, top, 0, top + ch); gradient.addColorStop(0, color + '30'); gradient.addColorStop(1, color + '02'); ctx.fillStyle = gradient; ctx.fill(); }
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.strokeStyle = color; ctx.lineWidth = 2.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    pts.forEach((p, i) => { ctx.beginPath(); ctx.arc(p.x, p.y, i === pts.length - 1 ? 4 : 2.8, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = i === pts.length - 1 ? 2.3 : 1.5; ctx.stroke(); });
  }
  function drawCharts() {
    drawChart($('#progressChart'), state.history.slice(-7));
    drawChart($('#historyChart'), state.history);
    drawChart($('#adminChart'), [{ score:43 },{ score:41 },{ score:47 },{ score:42 },{ score:39 },{ score:38 }], { color:'#8a879e' });
  }
  let activePage = 'home';
  function navigate(page) {
    if (page === 'admin') return;
    if (page === 'checkin') {
      activePage = 'home';
      $$('.page-section').forEach(p => p.classList.remove('active'));
      $('#homePage').classList.add('active');
      $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === 'checkin'));
      $('#pageTitle').textContent = 'Check-in';
      $('#sidebar').classList.remove('open');
      openCheckin();
      return;
    }
    activePage = page;
    $$('.page-section').forEach(p => p.classList.remove('active'));
    $(`#${page}Page`)?.classList.add('active');
    $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === page));
    $('#pageTitle').textContent = ({ home:'Overview', checkin:'Check-in', history:'My progress', support:'Support & resources' })[page] || 'Overview';
    $('#sidebar').classList.remove('open');
    requestAnimationFrame(drawCharts);
  }
  function showToast(message) { const el = $('#toast'); el.textContent = message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2800); }
  function openModal(id) { $(`#${id}`).classList.remove('hidden'); }
  function closeModal(id) {
    $(`#${id}`).classList.add('hidden');
    if (id === 'checkinModal' && activePage === 'home') {
      $('#pageTitle').textContent = 'Overview';
      $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === 'home'));
    }
  }
  function openCheckin() { questionIndex = 0; answers = []; renderQuestion(); openModal('checkinModal'); }
  function renderQuestion() {
    const q = questions[questionIndex], content = $('#questionContent');
    $('#stepLabel').textContent = `A MOMENT FOR YOU · ${questionIndex + 1} OF ${questions.length}`;
    $('#progressFill').style.width = `${(questionIndex + 1) / questions.length * 100}%`;
    content.innerHTML = `<div class="question-eyebrow">${['STRESS','SLEEP','WORKLOAD','MOTIVATION','RECOVERY'][questionIndex]} CHECK-IN</div><h2 class="question-title" id="modalTitle">${escapeHtml(q.title)}</h2><p class="question-help">${escapeHtml(q.help)}</p><div class="answer-list">${q.answers.map((answer, i) => `<button type="button" class="answer-option ${answers[questionIndex] === i ? 'selected' : ''}" data-answer="${i}"><span class="option-dot"></span><span>${escapeHtml(answer)}</span><span class="answer-score">${i + 1}</span></button>`).join('')}</div><div class="question-nav">${questionIndex ? '<button class="back-button" id="questionBack">← Back</button>' : '<span class="question-help">Your answers are just for you.</span>'}<button class="button button-primary" id="questionNext" ${answers[questionIndex] === undefined ? 'disabled style="opacity:.5;cursor:not-allowed"' : ''}>${questionIndex === questions.length - 1 ? 'See my pulse' : 'Continue'} <span class="button-arrow">→</span></button></div>`;
    $$('.answer-option', content).forEach(button => button.addEventListener('click', () => { answers[questionIndex] = Number(button.dataset.answer); renderQuestion(); }));
    $('#questionBack')?.addEventListener('click', () => { questionIndex--; renderQuestion(); });
    $('#questionNext').addEventListener('click', () => { if (answers[questionIndex] === undefined) return; if (questionIndex < questions.length - 1) { questionIndex++; renderQuestion(); } else finishCheckin(); });
  }
  function finishCheckin() {
    const score = answers.reduce((sum, value) => sum + (value + 1) * 3, 0);
    const lvl = level(score);
    state.history.push({ score, date: todayISO(), label: 'Today' }); state.role = 'student'; persist();
    closeModal('checkinModal'); render(); navigate('home');
    showToast(`Your pulse is ${lvl.toLowerCase()} — thank you for checking in.`);
  }
  function setAuthMode(mode) {
    authMode = mode;
    $$('.auth-tab').forEach(tab => tab.classList.toggle('active', tab.dataset.auth === mode));
    $('#authName').classList.toggle('hidden', mode !== 'register');
    $('#nameLabel').classList.toggle('hidden', mode !== 'register');
    $('#authName').required = mode === 'register';
    $('#authTitle').innerHTML = mode === 'login' ? 'Welcome back<span class="heading-dot">.</span>' : 'A space for you<span class="heading-dot">.</span>';
    $('#authSubmit').innerHTML = `${mode === 'login' ? 'Sign in' : 'Create my account'} <span class="button-arrow">↗</span>`;
    $('#authPassword').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
    $('#authError').textContent = '';
  }
  $('#authForm').addEventListener('submit', event => {
    event.preventDefault(); const email = $('#authEmail').value.trim().toLowerCase(), pass = $('#authPassword').value;
    let accounts = {}; try { accounts = JSON.parse(localStorage.getItem(`${STORE_KEY}:accounts`) || '{}'); } catch (_) {}
    if (authMode === 'register') {
      if (accounts[email]) { $('#authError').textContent = 'An account with this email already exists. Sign in instead.'; return; }
      const name = $('#authName').value.trim(); accounts[email] = { name, pass };
      try { localStorage.setItem(`${STORE_KEY}:accounts`, JSON.stringify(accounts)); } catch (_) {}
      state = { name, email, role:'student', history:[{ score:32, date:todayISO(), label:'Today' }], custom:true }; persist();
    } else {
      const account = accounts[email];
      if (!account || account.pass !== pass) { $('#authError').textContent = 'We couldn’t find that sign-in. Try the demo student or create an account.'; return; }
      const saved = JSON.parse(localStorage.getItem(`${STORE_KEY}:user:${email}`) || 'null');
      state = saved || { name:account.name, email, role:'student', history:[{ score:32, date:todayISO(), label:'Today' }], custom:true };
    }
    persist(); closeModal('authModal'); render(); showToast(`Welcome${state.name ? `, ${state.name.split(' ')[0]}` : ''}. This is your space.`);
  });
  $('#demoSignin').addEventListener('click', () => { state = { name:'Alex Morgan', email:'alex@kindred.demo', role:'student', history:sampleHistory.map(x=>({...x})), custom:false }; persist(); closeModal('authModal'); render(); showToast('Welcome back, Alex.'); });
  $('#roleSwitch').addEventListener('click', () => {
    state.role = state.role === 'admin' ? 'student' : 'admin'; persist();
    $$('.page-section').forEach(p => p.classList.remove('active'));
    if (state.role === 'admin') { $('#adminPage').classList.add('active'); $('#pageTitle').textContent = 'Counsellor overview'; }
    else { activePage = 'home'; $('#homePage').classList.add('active'); $('#pageTitle').textContent = 'Overview'; $$('.nav-link').forEach(a => a.classList.toggle('active', a.dataset.page === 'home')); }
    render(); requestAnimationFrame(drawCharts);
  });
  $('#profileButton').addEventListener('click', () => openModal('authModal'));
  $('#accountButton').addEventListener('click', () => { setAuthMode('login'); openModal('authModal'); });
  $('#startCheckin').addEventListener('click', openCheckin);
  $$('.nav-link').forEach(link => link.addEventListener('click', event => { event.preventDefault(); navigate(link.dataset.page); }));
  $$('[data-nav]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); navigate(link.dataset.nav); }));
  $$('[data-close]').forEach(button => button.addEventListener('click', () => closeModal(button.dataset.close)));
  $$('.modal-backdrop').forEach(backdrop => backdrop.addEventListener('click', event => { if (event.target === backdrop) closeModal(backdrop.id); }));
  $$('.auth-tab').forEach(tab => tab.addEventListener('click', () => setAuthMode(tab.dataset.auth)));
  $('#mobileMenu').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  $('#breathButton').addEventListener('click', () => { openModal('breathModal'); let phase = 0; const phases = [['Breathe in','Take a slow breath in. You have time.'],['Breathe out','Let your shoulders soften as you breathe out.']]; clearInterval(breathTimer); breathTimer = setInterval(() => { phase = 1 - phase; $('#breathPhase').textContent = phases[phase][0]; $('#breathCaption').textContent = phases[phase][1]; }, 4000); });
  $('#restButton').addEventListener('click', () => showToast('A gentle reminder: pause, stretch, and drink some water.'));
  $('.dismiss-disclaimer').addEventListener('click', () => $('.disclaimer').remove());
  window.addEventListener('resize', () => requestAnimationFrame(drawCharts));
  render();
})();
