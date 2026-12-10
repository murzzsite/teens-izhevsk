const LEAD_ENDPOINT = 'https://lead-relay.leestygpt.workers.dev/lead/VA2AJ6ZKWA';

(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* hero: домашний разговор */
  const TALK = [
    ['Как дела в школе?', 'Нормально.', 'Тебе сейчас помочь подумать или просто послушать?', 'Общение и эмпатия'],
    ['Что случилось?', 'Отстань!', 'Ты сейчас злишься, расстроен или устал?', 'Эмоциональный интеллект'],
    ['Когда сядешь за уроки?', 'Потом.', 'Какой первый шаг займёт не больше двадцати минут?', 'Тайм-менеджмент'],
    ['Кем ты хочешь стать?', 'Не знаю.', 'Что ты делал и не заметил, как прошло время?', 'Профориентация'],
    ['Телефон до ночи нельзя.', 'Всем можно, а мне нет?', 'Что тебе тут важно? Давай придумаем три варианта.', 'Переговоры'],
  ];
  const msgs = $$('.chat .msg');
  $$('.chips button').forEach(btn => btn.addEventListener('click', () => {
    const [q, a, tip, skill] = TALK[+btn.dataset.k];
    $$('.chips button').forEach(b => b.setAttribute('aria-pressed', b === btn));
    $('#mQ').textContent = q;
    $('#mA').textContent = a;
    $('#mTip').textContent = tip;
    $('#mSkill').textContent = `«${skill}»`;
    msgs.forEach(m => { m.style.animationName = 'none'; void m.offsetWidth; m.style.animationName = ''; });
  }));

  /* манифест по словам */
  const man = $('#manifest');
  let words = [];
  if (man && !reduce) {
    man.innerHTML = man.textContent.trim().split(/\s+/).map(w => `<span class="off">${w}</span>`).join(' ');
    words = $$('span', man);
  }

  /* программа: активное занятие */
  const steps = $$('.step');
  const stage = $('.stage');
  const cnt = $('#cnt'), cntName = $('#cntName');
  const COLORS = ['#591157', '#591157', '#591157', '#591157', '#b91967', '#b91967', '#b91967', '#b91967', '#8a1a60', '#8a1a60', '#8a1a60', '#d9437f'];
  const POS = [[0, 4], [0, 3], [0, 2], [0, 1], [4, 4], [4, 3], [4, 2], [4, 1], [1, 1.7], [2, 2.5], [3, 1.7], [2, 0]];
  const flat = $('#flat');
  const cells = POS.map(([x, y], i) => {
    const c = document.createElement('i');
    c.style.left = x * 57 + 'px';
    c.style.top = y * 54 + 'px';
    c.style.setProperty('--c', COLORS[i]);
    c.textContent = i + 1;
    flat.appendChild(c);
    return c;
  });

  let done = -1;
  const setDone = n => {
    if (n === done) return;
    done = n;
    cnt.textContent = n;
    cntName.textContent = n ? steps[n - 1].querySelector('h4').textContent : 'Листайте, чтобы собрать';
    steps.forEach((s, i) => s.classList.toggle('on', i === n - 1));
    cells.forEach((c, i) => c.classList.toggle('on', i < n));
    window.teensDone = n;
    dispatchEvent(new CustomEvent('teens:step', { detail: n }));
  };
  addEventListener('teens:pick', e => steps[e.detail].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }));

  /* абонемент: отметки */
  const punches = $$('.punch i');
  const pass = $('#pass');

  const onScroll = () => {
    const h = innerHeight;
    const line = h * (innerWidth <= 760 ? .82 : .62);
    let n = 0;
    steps.forEach((s, i) => { if (s.getBoundingClientRect().top + 40 < line) n = i + 1; });
    setDone(n);
    if (words.length) {
      const r = man.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (h * .9 - r.top) / (r.height + h * .35)));
      words.forEach((w, i) => w.classList.toggle('off', i / words.length >= p));
    }
    const pr = pass.getBoundingClientRect();
    const k = reduce ? 12 : Math.round(12 * Math.min(1, Math.max(0, (h - pr.top) / (pr.height + 60))));
    punches.forEach((el, i) => el.classList.toggle('on', i < k));
  };
  let tick = false;
  addEventListener('scroll', () => {
    if (tick) return;
    tick = true;
    requestAnimationFrame(() => { tick = false; onScroll(); });
  }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* cookie */
  const ck = $('#cookie');
  let seen = false;
  try { seen = localStorage.getItem('ck') === '1'; } catch (e) {}
  if (!seen) ck.hidden = false;
  ck.querySelector('button').addEventListener('click', () => {
    ck.hidden = true;
    try { localStorage.setItem('ck', '1'); } catch (e) {}
  });

  /* форма -> Worker -> Telegram */
  const form = $('#leadForm');
  const note = $('#formNote');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const f = form.elements;
    if (f._gotcha.value) return;
    const name = f.name.value.trim(), phone = f.phone.value.trim();
    if (!name || phone.replace(/\D/g, '').length < 10) { note.textContent = 'Напишите имя и телефон полностью'; return; }
    if (!f.consent.checked) { note.textContent = 'Отметьте согласие на обработку данных'; return; }
    const payload = { name, phone, topic: 'Курс «Базовый»' + (f.age.value ? ', подростку ' + f.age.value : '') };
    if (f.comment.value.trim()) payload.comment = f.comment.value.trim();
    btn.disabled = true;
    btn.textContent = 'Отправляем…';
    note.textContent = '';
    try {
      const resp = await fetch(LEAD_ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      form.reset();
      note.textContent = 'Заявка отправлена. Мы свяжемся с вами.';
    } catch (err) {
      note.innerHTML = 'Заявка не ушла. Позвоните: <a href="tel:+79128513400">+7 (912) 851-34-00</a> или напишите в <a href="https://t.me/izhevsk_tnmln_bot">бот записи</a>.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Отправить заявку';
    }
  });
})();
