// Общий код для сборщика, браузера и бота: семейства, цены, поиск, рисунок флакона.
export const VOLUMES = ['3', '5', '10', '15'];
export const FAMILIES = {
  flo: { name: 'Цветочные', one: 'Цветочный', slug: 'cvetochnye', tint: '#d99b93' },
  woo: { name: 'Древесные', one: 'Древесный', slug: 'drevesnye', tint: '#b78a58' },
  gou: { name: 'Гурманские', one: 'Гурманский', slug: 'gurmanskie', tint: '#a8663a' },
  fru: { name: 'Фруктовые', one: 'Фруктовый', slug: 'fruktovye', tint: '#c8564a' },
  cit: { name: 'Цитрусовые', one: 'Цитрусовый', slug: 'citrusovye', tint: '#dcbf55' },
  amb: { name: 'Амбровые', one: 'Амбровый', slug: 'ambrovye', tint: '#cc8136' },
  mus: { name: 'Мускусные', one: 'Мускусный', slug: 'muskusnye', tint: '#d6c3ae' },
  spi: { name: 'Пряные и табачные', one: 'Пряный', slug: 'pryanye-tabachnye', tint: '#a04f26' },
  lea: { name: 'Кожаные', one: 'Кожаный', slug: 'kozhanye', tint: '#7a4c34' },
  aqu: { name: 'Свежие и морские', one: 'Свежий', slug: 'svezhie-morskie', tint: '#9db6b2' },
};
export const rub = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const slugify = (s) => String(s).replace(/œ/gi, 'oe').replace(/[`'’]/g, '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const volumesOf = (p) => VOLUMES.filter((v) => p.prices[v]);
export const minPrice = (p) => Math.min(...Object.values(p.prices));
export const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);

// ---------- поиск: понимает кириллицу («баккара», «том форд», «килиан») ----------
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'iu', я: 'ia' };
const ALIAS = { байредо: 'byredo', буредо: 'byredo', мфк: 'maison francis kurkdjian', куркджан: 'kurkdjian', луи: 'louis', витон: 'vuitton', виттон: 'vuitton', вюиттон: 'vuitton', лв: 'louis vuitton', ив: 'yves', сен: 'saint', лоран: 'laurent', ysl: 'yves saint laurent', mfk: 'maison francis kurkdjian', руж: 'rouge', роуз: 'rose', вуд: 'wood', черри: 'cherry', чери: 'cherry', авентус: 'aventus', энджел: 'angels', энджелс: 'angels', ангел: 'angels', шер: 'share', блю: 'blue', блу: 'blue', джо: 'jo', малон: 'malone', эскада: 'escada', молекула: 'molecule', молекулы: 'molecule', герлен: 'guerlain', гуччи: 'gucci', живанши: 'givenchy', хфс: 'hfc', этро: 'etro', шанс: 'chance', сантал: 'santal', тобакко: 'tobacco', табакко: 'tobacco', ваниль: 'vanille', лаб: 'lab', зелински: 'zielinski', розен: 'rozen', блэк: 'black', опиум: 'opium', хас: 'has', ган: 'gun', кензо: 'kenzo', марджела: 'margiela', маржела: 'margiela', джаз: 'jazz', клаб: 'club' };
export function phon(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe')
    .replace(/[а-яё]/g, (c) => CYR[c] ?? '').replace(/[`'’]/g, '')
    .replace(/sch|ch/g, 'sh').replace(/ph/g, 'f').replace(/ee/g, 'i').replace(/ou/g, 'u').replace(/qu|q|c/g, 'k').replace(/x/g, 'ks').replace(/y/g, 'i').replace(/w/g, 'v').replace(/h/g, '')
    .replace(/([a-z])\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
}
export function search(list, query) {
  const toks = String(query).toLowerCase().replace(/ё/g, 'е').split(/[^a-zа-я0-9]+/i).filter(Boolean);
  if (!toks.length) return list;
  // «й» после NFKD теряет бреве, поэтому псевдонимы смотрим до транслитерации
  const keys = toks.flatMap((t) => (ALIAS[t] ? phon(ALIAS[t]).split(' ') : [phon(t.replace(/й/g, 'и'))])).filter(Boolean);
  if (!keys.length) return [];
  const scored = [];
  for (const p of list) {
    const name = phon(p.name), brand = phon(p.brand), all = brand + ' ' + name + ' ' + phon((p.notes || []).join(' ').replace(/й/g, 'и'));
    const glued = all.replace(/ /g, '');
    if (!keys.every((k) => (k.length < 3 ? (' ' + all).includes(' ' + k) : all.includes(k) || glued.includes(k)))) continue;
    const s = keys.reduce((a, k) => a + ((' ' + name).includes(' ' + k) ? 3 : (' ' + brand).includes(' ' + k) ? 2 : 0), 0) + (name === keys.join(' ') ? 5 : 0) + (p.hit ? 0.5 : 0);
    scored.push([s, p]);
  }
  return scored.sort((a, b) => b[0] - a[0]).map((x) => x[1]);
}

// ---------- флакон-отливант: высота зависит от объёма, цвет от семейства ----------
const BODY = { 3: 112, 5: 142, 10: 182, 15: 218 };
const WIDTH = { 3: 44, 5: 48, 10: 55, 15: 61 };
export function vial(p, ml = '5', box = '0 0 200 320') {
  const h = BODY[ml], w = WIDTH[ml], x = 100 - w / 2, base = 300, top = base - h, capH = 50, capW = w - 6;
  const tint = FAMILIES[p.family]?.tint || '#cdb190';
  const len = h - 34, size = Math.min(w * 0.33, (len / Math.max(p.name.length, 5)) * 1.75);
  return `<svg class="vial" viewBox="${box}" aria-hidden="true" focusable="false">
<ellipse cx="100" cy="${base}" rx="${w * 0.72}" ry="4.5" fill="url(#v-sh)"/>
<rect x="${100 - capW / 2}" y="${top - capH}" width="${capW}" height="${capH + 3}" rx="3" fill="url(#v-cap)"/>
<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="6" fill="#fff"/>
<rect x="${x + 2}" y="${top + 12}" width="${w - 4}" height="${h - 16}" rx="4.5" fill="${tint}" opacity=".42"/>
<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="6" fill="url(#v-gl)"/>
<text transform="translate(${(100 + size * 0.34).toFixed(1)} ${base - 13}) rotate(-90)" font-size="${size.toFixed(1)}" font-weight="600" letter-spacing="-.2" fill="#1c1210">${esc(p.name)}</text>
</svg>`;
}
export const vialDefs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="v-cap"><stop offset="0" stop-color="#a9a6a3"/><stop offset=".2" stop-color="#efedeb"/><stop offset=".45" stop-color="#c3c0bd"/><stop offset=".8" stop-color="#8f8c89"/><stop offset="1" stop-color="#b5b2af"/></linearGradient>
<linearGradient id="v-gl"><stop offset="0" stop-color="#3a1a0c" stop-opacity=".1"/><stop offset=".1" stop-color="#fff" stop-opacity=".55"/><stop offset=".24" stop-color="#fff" stop-opacity="0"/><stop offset=".82" stop-color="#3a1a0c" stop-opacity="0"/><stop offset="1" stop-color="#3a1a0c" stop-opacity=".16"/></linearGradient>
<radialGradient id="v-sh"><stop offset="0" stop-color="#4a2c1c" stop-opacity=".34"/><stop offset="1" stop-color="#4a2c1c" stop-opacity="0"/></radialGradient>
</defs></svg>`;

const bag = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6.5h14v11H3zM6.8 9V5a3.2 3.2 0 0 1 6.4 0v4"/></svg>';
export const kind = (p) => (FAMILIES[p.family] ? FAMILIES[p.family].one + ' аромат' : 'Аромат');
export const title = (p) => `<b>${esc(p.brand)}</b> <span>${esc(p.name)}</span>`;
export const addButton = (p) => { const ml = volumesOf(p)[0]; return `<button class="add" type="button" data-ml="${ml}" title="В корзину, ${ml} мл" aria-label="Добавить в корзину ${esc(p.brand + ' ' + p.name)}, ${ml} мл">${bag}</button>`; };
export function card(p) {
  return `<article class="card${p.stock ? '' : ' out'}" data-id="${esc(p.id)}">
<div class="pic${p.photo ? ' ph' : ''}">${p.photo ? `<img src="/menssana/assets/photo/${p.id}.webp?v=${p.photo}" alt="Флакон ${esc(p.brand + ' ' + p.name)}" loading="lazy">` : vial(p, '5', '10 84 180 236')}${p.stock ? addButton(p) : '<p class="no">нет в наличии</p>'}</div>
<p class="kind">${kind(p)}</p>
<a class="ttl" href="/menssana/aromat/${p.id}/">${title(p)}</a>
<p class="kind ml">${volumesOf(p).join(' · ')} мл</p>
${p.stock ? `<p class="cost">${volumesOf(p).length > 1 ? 'от ' : ''}${rub(minPrice(p))}</p>` : ''}
</article>`;
}
