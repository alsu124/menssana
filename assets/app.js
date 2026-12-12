import { FAMILIES, card, kind, title, esc, minPrice, plural, rub, search, slugify, vial, volumesOf } from './shared.js?v=ab8c5b45';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
let loading;
const catalog = () => (loading ||= fetch('/menssana/catalog.json', { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('catalog'); return r.json(); }).catch((e) => { loading = null; throw e; }));
const api = async (path, body) => {
  const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.message || 'Ошибка'), { code: j.error, server: !!j.message });
  return j;
};

// ---------- корзина ----------
const KEY = 'menssana-cart';
const cart = {
  get() { try { const c = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(c) ? c.filter((x) => x && typeof x.id === 'string' && x.ml && x.q > 0) : []; } catch { return []; } },
  set(c) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { toast('Браузер не разрешает сохранить корзину'); } badge(); },
  add(id, ml) { const c = this.get(), x = c.find((i) => i.id === id && i.ml === ml); if (x) x.q = Math.min(x.q + 1, 20); else c.push({ id, ml, q: 1 }); this.set(c); },
};
function badge() { const n = cart.get().reduce((a, x) => a + x.q, 0), b = $('#cart-n'); b.textContent = n; b.hidden = !n; }
badge();
addEventListener('storage', badge);
let tt;
function toast(text, link) {
  const t = $('.toast'); t.textContent = text;
  if (link) { const a = document.createElement('a'); a.href = link[1]; a.textContent = link[0]; t.append(a); }
  t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3500);
}
function goal(name) { const id = document.body.dataset.metrika; if (id && window.ym) window.ym(+id, 'reachGoal', name); }

document.addEventListener('click', (e) => {
  const add = e.target.closest('.add');
  if (!add) return;
  const box = add.closest('[data-id]'), ml = add.dataset.ml || $('input[type=radio]:checked', box).value;
  cart.add(box.dataset.id, ml); goal('add_to_cart');
  toast(`Добавили ${ml} мл`, ['Оформить', '/menssana/korzina/']);
});
document.addEventListener('change', async (e) => {
  const c = e.target.closest('.prod');
  if (!c || e.target.type !== 'radio') return;
  const p = (await catalog()).find((x) => x.id === c.dataset.id);
  if (!p) return;
  const ml = e.target.value;
  $('#price').textContent = rub(p.prices[ml]);
  $('#per-ml').textContent = rub(p.prices[ml] / ml) + ' за мл';
  $('.prod-pic .v').innerHTML = vial(p, ml);
});

// ---------- меню и подсказки поиска ----------
const burger = $('.burger'), menu = $('#menu');
burger.addEventListener('click', () => { const on = menu.classList.toggle('on'); burger.setAttribute('aria-expanded', on); burger.textContent = on ? 'закрыть' : 'меню'; });
const find = $('#find'), findB = $('.find-b');
const toggleFind = (on) => { find.hidden = !on; findB.setAttribute('aria-expanded', on); if (on) $('#q-top').focus(); };
findB.addEventListener('click', () => toggleFind(find.hidden));
const top = $('#q-top'), hints = $('.hints');
top.addEventListener('input', async () => {
  const q = top.value.trim();
  if (q.length < 2) { hints.hidden = true; return; }
  let res; try { res = search(await catalog(), q); } catch { return; }
  if (top.value.trim() !== q) return;
  hints.innerHTML = res.slice(0, 6).map((p) => `<a href="/menssana/aromat/${esc(p.id)}/"><div><b>${esc(p.brand)}</b> ${esc(p.name)}</div><span>${p.stock ? 'от ' + rub(minPrice(p)) : 'нет в наличии'}</span></a>`).join('') + (res.length > 6 ? `<a href="/menssana/katalog/?q=${encodeURIComponent(q)}"><b>Показать все: ${res.length}</b></a>` : '') || '<a href="/menssana/katalog/">Не нашли. Открыть весь каталог</a>';
  hints.hidden = false;
});
document.addEventListener('click', (e) => { if (!e.target.closest('.find')) hints.hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !find.hidden) { hints.hidden = true; toggleFind(false); findB.focus(); } });

// ---------- каталог ----------
const filters = $('#filters');
if (filters) {
  const f = { q: $('#f-q'), brand: $('#f-brand'), max: $('#f-max'), sort: $('#f-sort') }, fam = filters.dataset.family;
  const qs = new URLSearchParams(location.search);
  let hit = qs.get('hit') === '1', shown = 24, list = [];
  for (const k in f) if (qs.get(k)) f[k].value = qs.get(k);
  const draw = () => { $('#grid').innerHTML = list.slice(0, shown).map(card).join(''); $('#more').hidden = list.length <= shown; };
  const apply = async (push = true) => {
    let all; try { all = await catalog(); } catch { $('#count').textContent = 'Не удалось загрузить каталог. Обновите страницу.'; return; }
    list = all.filter((p) => (!fam || p.family === fam) && (!hit || p.hit) && (!f.brand.value || slugify(p.brand) === f.brand.value) && (!f.max.value || (p.prices['3'] ?? minPrice(p)) <= +f.max.value));
    list = f.q.value.trim() ? search(list, f.q.value) : [...list].sort((a, b) => b.hit - a.hit);
    const s = f.sort.value;
    if (s === 'low') list.sort((a, b) => minPrice(a) - minPrice(b));
    if (s === 'high') list.sort((a, b) => minPrice(b) - minPrice(a));
    if (s === 'name') list.sort((a, b) => a.brand.localeCompare(b.brand, 'en') || a.name.localeCompare(b.name, 'en'));
    list.sort((a, b) => b.stock - a.stock);
    $('#count').textContent = (hit ? 'Популярные: ' : '') + `${list.length} ${plural(list.length, 'аромат', 'аромата', 'ароматов')}`;
    $('#empty').hidden = list.length > 0;
    draw();
    if (push) { const u = new URLSearchParams(); for (const k in f) if (f[k].value) u.set(k, f[k].value); if (hit) u.set('hit', 1); history.replaceState(null, '', location.pathname + (u.size ? '?' + u : '')); }
  };
  let t;
  f.q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { shown = 24; apply(); }, 180); });
  for (const k of ['brand', 'max', 'sort']) f[k].addEventListener('change', () => { shown = 24; apply(); });
  filters.addEventListener('submit', (e) => { e.preventDefault(); apply(); });
  $('#more').addEventListener('click', async () => { if (!list.length) await apply(false); shown += 24; draw(); });
  $('#reset').addEventListener('click', () => { if (fam) { location.href = '/menssana/katalog/'; return; } hit = false; for (const k in f) f[k].value = ''; shown = 24; apply(); });
  if (qs.size) apply(false);
}

// ---------- оформление ----------
const order = $('#order');
if (order) (async () => {
  let all, conf = { pay: false, cdek: false };
  try { all = new Map((await catalog()).map((p) => [p.id, p])); } catch { $('#cart-empty').hidden = false; $('#cart-empty h2').textContent = 'Не удалось загрузить цены'; $('#cart-empty p').textContent = 'Проверьте интернет и обновите страницу. Корзина сохранилась.'; return; }
  const demo = !!document.body.dataset.demo; // версия без сервера: заказ не отправить, данные не собираем
  if (!demo) try { conf = await api('config'); } catch { /* оплату и расчёт СДЭК не показываем, заказ всё равно попробуем отправить */ }
  const form = $('#checkout'), err = $('#err'), btn = $('#submit');
  if (demo) { form.querySelectorAll('input,textarea').forEach((x) => { if (x.type !== 'radio') x.disabled = true; }); btn.disabled = true; }
  let ship = null, cities = [], points = [], cityCode = null, gone = false;
  const method = () => form.elements.delivery.value;
  const online = () => conf.pay && form.elements.pay.value === 'online';
  const goods = () => cart.get().reduce((a, x) => a + all.get(x.id).prices[x.ml] * x.q, 0);
  const total = () => goods() + (method() === 'cdek' && ship ? ship.price : 0);
  $('#pay').hidden = !conf.pay;

  function draw() {
    const raw = cart.get(), c = raw.filter((x) => all.get(x.id)?.stock && all.get(x.id).prices[x.ml]);
    if (c.length < raw.length) { cart.set(c); gone = true; }
    $('#cart-empty').hidden = !!c.length; order.hidden = !c.length;
    if (gone) toast('Часть ароматов закончилась, мы убрали их из корзины');
    gone = false;
    $('#lines').innerHTML = c.map((x, i) => { const p = all.get(x.id); return `<li data-i="${i}"><a href="/menssana/aromat/${esc(p.id)}/" tabindex="-1" aria-hidden="true">${vial(p, x.ml)}</a><a href="/menssana/aromat/${esc(p.id)}/"><span class="kind">${kind(p)}</span><span class="nm">${title(p)}</span><span class="kind ml">${x.ml} мл</span></a><div class="qty"><button type="button" data-d="-1" aria-label="Убрать один">−</button><span>${x.q}</span><button type="button" data-d="1" aria-label="Добавить один">+</button></div><span class="price">${rub(p.prices[x.ml] * x.q)}</span></li>`; }).join('');
    sum();
  }
  function sum() {
    const cd = method() === 'cdek';
    $('#cdek').hidden = !cd;
    $('#s-goods').textContent = rub(goods());
    $('#s-ship').textContent = !cd ? 'Самовывоз' : ship ? rub(ship.price) : 'Сообщим';
    $('#s-total').textContent = rub(total());
    btn.textContent = online() ? `оплатить ${rub(total())}` : 'оформить заказ';
    $('#s-note').textContent = demo ? 'Это демоверсия сайта: заказы пока не принимаются.' : online() ? (cd && !ship ? 'Сейчас вы платите только за товары. Доставку согласуем отдельно.' : 'Откроется защищённая страница ЮKassa.') : 'Менеджер подтвердит наличие и согласует оплату.';
  }
  $('#lines').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const c = cart.get(), i = +b.closest('li').dataset.i; if (!c[i]) return;
    c[i].q = Math.min(c[i].q + +b.dataset.d, 20); cart.set(c.filter((x) => x.q > 0)); draw(); quote();
  });
  form.addEventListener('change', sum);

  // СДЭК: подсказки городов, пункты и цена, если на сервере есть ключи
  let ct;
  async function quote() {
    if (!conf.cdek || !cityCode) return;
    const code = cityCode, n = cart.get().reduce((a, x) => a + x.q, 0);
    try { const q = await api(`cdek/price?city=${code}&n=${n}`); if (code !== cityCode) return; ship = q; $('#cdek-info').textContent = `Доставка ${rub(q.price)}, ${q.days[0] === q.days[1] ? q.days[0] : q.days.join('–')} ${plural(q.days[1], 'день', 'дня', 'дней')} в пути.`; } catch { ship = null; $('#cdek-info').textContent = 'Не удалось посчитать доставку. Стоимость сообщим, когда подтвердим заказ.'; }
    sum();
  }
  $('#city').addEventListener('input', () => {
    ship = null; cityCode = null; points = []; $('#points').innerHTML = ''; sum();
    if (!conf.cdek) return;
    clearTimeout(ct);
    ct = setTimeout(async () => {
      const v = $('#city').value.trim(); if (v.length < 2) return;
      try {
        if (!cities.some((c) => c.name === v)) cities = await api('cdek/cities?q=' + encodeURIComponent(v));
        if ($('#city').value.trim() !== v) return;
        $('#cities').innerHTML = cities.map((c) => `<option value="${esc(c.name)}">`).join('');
        const m = cities.find((c) => c.name === v) || (cities.length === 1 && cities[0]);
        if (m) { cityCode = m.code; quote(); points = await api('cdek/points?city=' + m.code); $('#points').innerHTML = points.map((p) => `<option value="${esc(p.address)}">`).join(''); }
      } catch { /* остаётся ручной ввод */ }
    }, 300);
  });

  const fail = (id, text) => { err.textContent = text; if (id) { const el = $('#' + id); el.setAttribute('aria-invalid', 'true'); el.focus(); } };
  form.addEventListener('input', (e) => { e.target.removeAttribute('aria-invalid'); err.textContent = ''; });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); if (demo) return; err.textContent = '';
    const v = (n) => form.elements[n].value.trim();
    if (!v('name')) return fail('name', 'Напишите, как к вам обращаться');
    if (v('phone').replace(/\D/g, '').length < 10) return fail('phone', 'Проверьте телефон: нужно не меньше 10 цифр');
    if (method() === 'cdek' && !v('city')) return fail('city', 'Укажите город доставки');
    if (method() === 'cdek' && !v('address')) return fail('address', 'Укажите пункт выдачи или адрес');
    if (online() && !v('email')) return fail('email', 'Для онлайн-оплаты нужна почта: на неё придёт чек');
    if (v('email') && !/^\S+@\S+\.\S+$/.test(v('email'))) return fail('email', 'Проверьте адрес почты');
    if (!form.elements.consent.checked) return fail('consent', 'Чтобы оформить заказ, нужно ваше согласие');
    btn.disabled = true; btn.textContent = 'отправляем…';
    try {
      const r = await api('order', { items: cart.get(), name: v('name'), phone: v('phone'), email: v('email'), comment: v('comment'), delivery: method(), city: v('city'), cityCode, address: v('address'), pay: online() ? 'online' : 'later', total: total(), consent: true });
      goal('order'); cart.set([]);
      location.href = r.payUrl || `/menssana/zakaz/?n=${r.number}&key=${r.key}${r.payError ? '&pe=1' : ''}`;
    } catch (x) {
      if (x.code === 'price_changed') { loading = null; all = new Map((await catalog()).map((p) => [p.id, p])); draw(); await quote(); }
      fail('', x.server ? x.message : 'Заказ не отправился. Проверьте интернет и попробуйте ещё раз: корзина сохранилась.');
      btn.disabled = false; sum();
    }
  });
  draw();
})();

// ---------- страница заказа ----------
const done = $('#done');
if (done) (async () => {
  const q = new URLSearchParams(location.search);
  const show = (h, p) => { done.innerHTML = `<h1>${h}</h1>${p}<a class="btn" href="/menssana/katalog/">Вернуться в каталог</a>`; };
  if (!q.get('n') || document.body.dataset.demo) return show('Заказ не найден', '<p>Откройте ссылку, которую получили после оформления.</p>');
  for (let i = 0; i < 6; i++) {
    let o; try { o = await api(`order?n=${encodeURIComponent(q.get('n'))}&key=${encodeURIComponent(q.get('key') || '')}`); } catch (e) { return show('Заказ не найден', e.server ? '<p>Проверьте ссылку.</p>' : '<p>Нет связи с магазином. Обновите страницу.</p>'); }
    const items = `<ul>${o.items.map((x) => `<li>${esc(x.title)}, ${esc(x.ml)} мл × ${x.q}</li>`).join('')}</ul><p>Сумма: <b>${rub(o.total)}</b></p>`;
    if (o.payment === 'paid') return show(`Заказ ${o.number} оплачен`, `<p>Спасибо! Собираем ваши ароматы и напишем, когда всё будет готово.</p>${items}`);
    if (o.payment === 'canceled') return show(`Оплата заказа ${o.number} не прошла`, `<p>Деньги не списаны. Заказ мы сохранили: менеджер свяжется с вами и предложит другой способ оплаты.</p>${items}`);
    if (o.payment !== 'pending') return show(`Заказ ${o.number} принят`, `<p>${q.get('pe') ? 'Страница оплаты сейчас не открылась, поэтому способ оплаты согласует менеджер.' : 'Менеджер проверит наличие и свяжется с вами.'}</p>${items}`);
    if (i === 5) return show(`Заказ ${o.number} ждёт оплаты`, `<p>Платёж ещё не подтверждён. Если вы заплатили, статус обновится в течение нескольких минут.</p>${o.payUrl ? `<p><a href="${esc(o.payUrl)}">Вернуться к оплате</a></p>` : ''}${items}`);
    await new Promise((r) => setTimeout(r, 2000));
  }
})();

// ---------- Яндекс Метрика: только после согласия ----------
const mid = document.body.dataset.metrika;
if (mid) {
  const start = () => { (function (m, e, t, r, i, k, a) { m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); }; m[i].l = 1 * new Date(); k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a); })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym'); window.ym(+mid, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true }); };
  let ok; try { ok = localStorage.getItem('menssana-cookie'); } catch { ok = 'no'; }
  if (ok === 'yes') start();
  else if (!ok) {
    const b = document.createElement('div'); b.className = 'cookie'; b.setAttribute('role', 'region'); b.setAttribute('aria-label', 'Cookie');
    b.innerHTML = '<p>Можно включить Яндекс Метрику? Она покажет нам, что на сайте неудобно. <a href="/menssana/politika/">Подробнее</a></p><div><button class="btn" value="yes">Разрешить</button><button class="btn line" value="no">Не нужно</button></div>';
    b.addEventListener('click', (e) => { if (e.target.value) { localStorage.setItem('menssana-cookie', e.target.value); b.remove(); if (e.target.value === 'yes') start(); } });
    document.body.append(b);
  }
}
