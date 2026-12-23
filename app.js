'use strict';
/* Dossier M. Arts — Murdoku-app. Geen frameworks; data komt uit data.js (window.DOSSIER). */
const D = window.DOSSIER;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const app = $('#app');
const MAX_TIPS = 3;

/* ---------------- opslag ---------------- */
const SLEUTEL = 'dossier-marts-v1';
const STANDAARD = {wegstrepen: false, veelHulp: false, geluid: false, trillen: true, timer: true, thema: 'auto'};
let S = laad();
function laad() {
  try {
    const s = JSON.parse(localStorage.getItem(SLEUTEL));
    if (s && s.v === 1) { s.inst = Object.assign({}, STANDAARD, s.inst); return s; }
  } catch (e) { /* leeg of kapot: opnieuw beginnen */ }
  return {v: 1, uitlegGezien: false, inst: Object.assign({}, STANDAARD), zaken: {}};
}
function bewaar() { try { localStorage.setItem(SLEUTEL, JSON.stringify(S)); } catch (e) { /* vol of privé-modus */ } }
function zaakStaat(nr) {
  if (!S.zaken[nr]) S.zaken[nr] = {pl: {}, x: [], vast: [], tips: 0, fout: 0, opgelost: false, overgeslagen: false, t: 0};
  return S.zaken[nr];
}
const open = nr => nr === 1 || !!(S.zaken[nr - 1] && (S.zaken[nr - 1].opgelost || S.zaken[nr - 1].overgeslagen));
const sterrenVoor = st => Math.max(0, 3 - st.tips);
function geheim(z) {
  const bytes = Uint8Array.from(atob(z.x), c => c.charCodeAt(0));
  return JSON.parse([...new TextDecoder().decode(bytes)].reverse().join(''));
}

/* ---------------- thema, geluid, trillen ---------------- */
const donkerSysteem = matchMedia('(prefers-color-scheme: dark)');
function zetThema() {
  document.documentElement.dataset.thema = S.inst.thema;
  const donker = S.inst.thema === 'donker' || (S.inst.thema === 'auto' && donkerSysteem.matches);
  $('meta[name="theme-color"]').content = donker ? '#1a1714' : '#f3ecdc';
}
donkerSysteem.addEventListener('change', zetThema);
let audio;
function geluid(soort) {
  if (!S.inst.geluid) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const reeks = {plaats: [[660, .06]], weg: [[420, .06]], fout: [[220, .12], [165, .2]], goed: [[523, .12], [659, .12], [784, .25]], tik: [[900, .03]]}[soort];
    let t = audio.currentTime;
    for (const [f, d] of reeks) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + d + .03); t += d * .9;
    }
  } catch (e) { /* geen geluid mogelijk */ }
}
const kanTrillen = 'vibrate' in navigator;
function tril(patroon) { if (S.inst.trillen && kanTrillen) try { navigator.vibrate(patroon); } catch (e) { /* */ } }

/* ---------------- tekenen: iconen, pionnen, plattegrondjes ---------------- */
$('#defs').innerHTML = D.defs;   // vloeren, verlopen en schaduw, gedeeld door alle kaarten en icoontjes
const PAD = {
  terug: '<path d="M15 5l-7 7 7 7"/>', verder: '<path d="M9 5l7 7-7 7"/>', op: '<path d="M6 15l6-6 6 6"/>', neer: '<path d="M6 9l6 6 6-6"/>',
  menu: '<g fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2.1"/><circle cx="12" cy="12" r="2.1"/><circle cx="19" cy="12" r="2.1"/></g>',
  vraag: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.3a2.7 2.7 0 1 1 3.9 2.6c-.9.5-1.3 1-1.3 2"/><path d="M12 17.2v.1"/>',
  schuif: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
  ongedaan: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  lamp: '<path d="M9 17.5h6M10 21h4"/><path d="M12 3a6.2 6.2 0 0 0-3.8 11.1c.6.5.8 1 .8 1.7V17h6v-1.2c0-.7.3-1.2.8-1.7A6.2 6.2 0 0 0 12 3z"/>',
  hamer: '<path d="M13.4 12.4l-7.7 7.7a1.9 1.9 0 0 1-2.7-2.7l7.7-7.7"/><path d="M9 7.2l6.8 6.8M14.8 3.4l5.8 5.8M8 8.2l5.8-5.8M15 15.2l5.8-5.8M13 21h8"/>',
  loepin: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M10.5 7.8v5.4M7.8 10.5h5.4"/>',
  loepuit: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.8 10.5h5.4"/>',
  boek: '<path d="M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14C17 4.5 14 5 12 6.5zM12 6.5v14"/>',
  gum: '<path d="M8.5 19.5L4 15a1.7 1.7 0 0 1 0-2.4l8.6-8.6a1.7 1.7 0 0 1 2.4 0l5 5a1.7 1.7 0 0 1 0 2.4l-8.1 8.1zM8.3 8.3l7.4 7.4M8.5 19.5H20"/>',
  sla: '<path d="M5 5l9 7-9 7zM19 5v14"/>', kruis: '<path d="M6 6l12 12M18 6L6 18"/>', vink: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  slot: '<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3M12 15v2"/>',
  raster: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  klok: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', geluid: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  tril: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 9v6M19.5 9v6"/>', letop: '<path d="M12 4L2.8 19.5h18.4zM12 10v4.5M12 17.2v.1"/>',
};
const icoon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PAD[n]}</svg>`;
const STER = 'M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7L12 17.7l-6.3 3.4 1.3-7L1.8 9.2l7.1-.9z';
const ster = (cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STER}" fill="currentColor"/></svg>`;
const sterren = s => `<span class="sterren" role="img" aria-label="${s} van 3 sterren">${[0, 1, 2].map(i => ster(i < s ? '' : 'leeg')).join('')}</span>`;

// Pion: zelfde vorm op de kaart, in de balk en in de vensters. Lichte kleuren krijgen een donkere letter.
function letterKleur(hex) {
  const l = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return 1.05 / (.2126 * l[0] + .7152 * l[1] + .0722 * l[2] + .05) < 2.75 ? '#33230f' : '#fff';
}
function pionVorm(p, slachtoffer, rand = '#fff', dik = 4) {
  const kl = slachtoffer ? '#1c1a19' : D.personen[p].kleur, kat = p === 'Bucky' && !slachtoffer;
  // Slachtoffer: getekend wit kruis (geen kruisteken als letter: iPhones maken daar een paarse emoji van).
  return (kat ? `<path d="M-26 -8L-24 -37 -5 -25ZM26 -8L24 -37 5 -25Z" fill="${kl}" stroke="${rand}" stroke-width="${dik}" stroke-linejoin="round"/><path d="M-20.5 -17L-20 -29 -11.5 -23ZM20.5 -17L20 -29 11.5 -23Z" fill="#eab4aa"/>` : '')
    + `<circle r="28" fill="${kl}" stroke="${rand}" stroke-width="${dik}"/><circle r="27" fill="url(#g-pion)"/><circle r="22.5" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="1.7"/>`
    + (slachtoffer ? '<path d="M0 -15V16M-9.5 -5.5H9.5" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>'
      : `<text y="12.5" font-size="35" font-weight="800" fill="${letterKleur(kl)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif">${D.personen[p].letter}</text>`)
    + (kat ? '<path d="M-17 7l-17-3M-17 12l-16 4M17 7l17-3M17 12l16 4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".9"/>' : '');
}
const pion = (p, slachtoffer = false) => `<svg class="pion" viewBox="-34 -34 68 68" aria-hidden="true">${pionVorm(p, slachtoffer)}</svg>`;
const KRUISJE = 'M-19 -18Q0 -3 20 20M19 -19Q-2 0 -20 19';
const kruisjePion = `<svg class="pion" viewBox="-34 -34 68 68" aria-hidden="true"><rect x="-28" y="-28" width="56" height="56" rx="13" fill="var(--papier)" stroke="var(--zacht)" stroke-width="3" stroke-dasharray="8 6"/><path d="${KRUISJE}" transform="scale(.82)" fill="none" stroke="#c4271d" stroke-width="9" stroke-linecap="round"/></svg>`;

// Klein plattegrondje voor in de dossierkast: kamers, muren en objecten als vlakjes.
const VLOER = {gras: '#c9dfaf', stenen: '#d8cebc', tegels: '#efe6d3', mozaiek: '#cbe1e8', planken: '#ecd5ad', parket: '#dfbd89', tapijt: '#e8d1de', beton: '#d5d3cb',
  plavuis: '#e2dacb', vinyl: '#d0e0e8', terracotta: '#ecc5a8', zand: '#efdca9', zaal: '#efcd92'};
const DING = {zwembad: '#7fc0de', bad: '#fff', douche: '#f4fafc', wc: '#fff', wastafel: '#fff', bank: '#5f82b0', bed: '#86b596', stapelbed: '#d9694f', kleed: '#c4604c', plant: '#5c9a52', struik: '#5c9a52',
  cactus: '#5c9a52', kerstboom: '#2f7a42', grill: '#3a3838', ligbed: '#fff', tuinstoel: '#f7f4ec', koelkast: '#fff', aanrecht: '#f7f2e8', labtafel: '#fff', balie: '#f1ebdf', kluis: '#8a979f',
  koffieautomaat: '#4a4f53', microscoop: '#fff', ballenkar: '#7d8a92', grasmaaier: '#cf3b34', barkruk: '#b8322a', stoel: '#c9604c'};
function miniPlan(z) {
  const n = z.n, K = 10, o = [];
  let muur = `M0 0H${n * K}V${n * K}H0Z`;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    o.push(`<rect x="${c * K}" y="${r * K}" width="${K + .3}" height="${K + .3}" fill="${VLOER[z.kamerinfo[z.kamers[r][c]].vloer]}"/>`);
    if (c + 1 < n && z.kamers[r][c] !== z.kamers[r][c + 1]) muur += `M${(c + 1) * K} ${r * K}v${K}`;
    if (r + 1 < n && z.kamers[r][c] !== z.kamers[r + 1][c]) muur += `M${c * K} ${(r + 1) * K}h${K}`;
  }
  for (const b of z.objecten) {
    const m = b.breedte * b.hoogte > 1 ? 1.2 : 2;
    o.push(`<rect x="${b.kolom * K + m}" y="${b.rij * K + m}" width="${b.breedte * K - 2 * m}" height="${b.hoogte * K - 2 * m}" rx="1.5" fill="${DING[b.type] || '#b27f4d'}" stroke="#43362b" stroke-opacity=".45" stroke-width=".7"/>`);
  }
  const d = n * .9;
  return `<svg viewBox="${-d} ${-d} ${n * K + 2 * d} ${n * K + 2 * d}" aria-hidden="true">${o.join('')}<path d="${muur}" fill="none" stroke="#3a2d22" stroke-width="${n * .26}" stroke-linecap="square"/></svg>`;
}
// Het echte objecticoon uit een van de legenda's (voor uitleg en spelregels).
function dingIcoon(soort) { for (const z of D.zaken) for (const l of z.legenda) if (l.soort === soort) return l.svg; return ''; }

// Politiefoto van de dader.
function politiefoto(p, regel1, regel2) {
  let lijn = '';
  for (let i = 0; i < 9; i++) lijn += `<path d="M0 ${14 + i * 18}H${i % 2 ? 240 : 240}" stroke="#8d9aa0" stroke-width="${i % 2 ? .8 : 1.7}" opacity=".75"/><path d="M0 ${14 + i * 18}h${i % 2 ? 8 : 15}M240 ${14 + i * 18}h-${i % 2 ? 8 : 15}" stroke="#3d484e" stroke-width="2.4"/>`;
  return `<svg class="foto" viewBox="0 0 240 176" role="img" aria-label="Politiefoto"><defs><radialGradient id="g-flits" cx=".5" cy=".38" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".55" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#1f2a30" stop-opacity=".42"/></radialGradient></defs>
    <rect width="240" height="176" fill="#c3cdd1"/>${lijn}<rect width="240" height="176" fill="url(#g-flits)"/>
    <ellipse cx="125" cy="80" rx="45" ry="44" fill="#1f2a30" opacity=".28"/><g transform="translate(120 72) scale(1.5)">${p ? pionVorm(p, false) : '<circle r="28" fill="#6d7a81" stroke="#fff" stroke-width="4"/><circle r="27" fill="url(#g-pion)"/><text y="13" font-size="37" font-weight="800" fill="#fff" text-anchor="middle" font-family="Helvetica, Arial, sans-serif">?</text>'}</g>
    <g><rect x="54" y="122" width="132" height="42" rx="3" fill="#1c1a19" stroke="#f6efe0" stroke-width="2"/><g fill="#f6efe0" text-anchor="middle" font-family="Georgia, serif"><text x="120" y="139" font-size="12.5">${esc(regel1)}</text><text x="120" y="156.5" font-size="17" font-weight="700">${esc(regel2)}</text></g></g></svg>`;
}

/* ---------------- toast & modal ---------------- */
let toastTimer;
function toast(tekst, fout = false) {
  const t = $('#toast');
  t.textContent = tekst; t.classList.toggle('fout', fout); t.classList.add('zichtbaar');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('zichtbaar'), fout ? 3400 : 2400);
}
let modalSluit = null, modalVorige = null;
function modal(html, bijOpen, bijSluit) {
  const m = $('#modal');
  modalSluit = bijSluit || null; modalVorige = document.activeElement;
  m.innerHTML = `<div class="venster" role="dialog" aria-modal="true" tabindex="-1">${html}</div>`;
  m.hidden = false;
  m.onclick = e => { if (e.target === m) sluitModal(); };
  if (bijOpen) bijOpen($('.venster', m));
  $('.venster', m).focus({preventScroll: true});
}
function sluitModal() {
  const m = $('#modal'), na = modalSluit; m.hidden = true; m.innerHTML = '';
  modalSluit = null;
  if (na) na();
  if (modalVorige && modalVorige.isConnected) modalVorige.focus({preventScroll: true});
  modalVorige = null;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) sluitModal(); });

/* ---------------- router ---------------- */
let huidig = null;   // actieve zaak (puzzelscherm)
function ga(pad) { if (location.hash !== pad) location.hash = pad; else toon(); }
window.addEventListener('hashchange', toon);
function toon() {
  stopKlok(); sluitModal();
  const h = location.hash.replace(/^#\/?/, '');
  if (!S.uitlegGezien && h !== 'uitleg') return ga('#/uitleg');
  const [deel, arg] = h.split('/');
  if (deel === 'zaak') return toonZaak(parseInt(arg, 10));
  if (deel === 'uitleg') return toonUitleg();
  if (deel === 'regels') return toonRegels();
  if (deel === 'instellingen') return toonInstellingen();
  toonKast();
}

/* ---------------- dossierkast ---------------- */
let kastScroll = 0;   // waar je was in de lijst, zodat je na een zaak niet weer bovenaan begint
function volgendeZaak() {
  const telt = z => open(z.nr) && !(S.zaken[z.nr] && S.zaken[z.nr].opgelost), over = nr => S.zaken[nr] && S.zaken[nr].overgeslagen;
  const laatst = S.laatst && D.zaken[S.laatst - 1];
  if (laatst && telt(laatst) && !over(laatst.nr)) return laatst;
  return D.zaken.find(z => telt(z) && !over(z.nr)) || D.zaken.find(telt) || null;
}
const begonnen = st => !!st && (Object.keys(st.pl).length > 0 || st.x.length > 0);
function toonKast() {
  huidig = null;
  const isKlaar = z => !!(S.zaken[z.nr] && S.zaken[z.nr].opgelost);
  const klaar = D.zaken.filter(isKlaar).length;
  const punten = D.zaken.reduce((a, z) => a + (isKlaar(z) ? sterrenVoor(S.zaken[z.nr]) : 0), 0);
  const nu = volgendeZaak();
  const kaartje = z => {
    const st = S.zaken[z.nr], isOpen = open(z.nr), af = isKlaar(z);
    let status = '<span class="pil">nieuw</span>';
    if (af) status = `${sterren(sterrenVoor(st))}<br>${S.inst.timer ? tijd(st.t) : 'gesloten'}`;
    else if (st && st.overgeslagen) status = '<span class="pil stil">overgeslagen</span>';
    else if (!isOpen) status = '';
    else if (begonnen(st)) status = '<span class="pil">bezig</span>';
    return `<li><button class="zaak-kaartje ${af ? 'klaar' : (isOpen ? '' : 'dicht')}" data-nr="${z.nr}" aria-label="Zaak ${z.nr}: ${esc(z.titel)}${isOpen ? '' : ', nog verzegeld'}">
      <span class="mini">${isOpen ? miniPlan(z) : icoon('slot')}<span class="nr">${z.nr}</span></span>
      <span class="info"><b>${esc(z.titel)}</b><small>${esc(z.locatie)}</small></span>
      <span class="status">${status}</span></button></li>`;
  };
  const laden = [1, 2, 3, 4, 5].map(m => {
    const zs = D.zaken.filter(z => z.sterren === m);
    return `<section class="lade"><div class="lade-kop"><h2>Lade ${m}</h2><span class="stip" role="img" aria-label="moeilijkheid ${m} van 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= m ? 'aan' : ''}"></i>`).join('')}</span>
      <span class="tel">${zs.filter(isKlaar).length} van ${zs.length} gesloten</span></div><ul class="zaken">${zs.map(kaartje).join('')}</ul></section>`;
  }).join('');
  const streepjes = [0, 1, 2, 3, 4].map(g => `<span>${D.zaken.slice(g * 5, g * 5 + 5).map(z => `<i class="${isKlaar(z) ? 'klaar' : (z === nu ? 'nu' : '')}"></i>`).join('')}</span>`).join('');
  app.innerHTML = `<main class="pagina">
    <div class="kast-top"><button class="ikoon" data-ga="#/uitleg" aria-label="Uitleg">${icoon('vraag')}</button><button class="ikoon" data-ga="#/instellingen" aria-label="Instellingen">${icoon('schuif')}</button></div>
    <header class="omslag"><span class="tab">Recherche</span>
      <div class="etiket"><h1>Dossier M. Arts</h1><div class="onder">${klaar === 25 ? 'Alle 25 zaken gesloten' : `${klaar} van de 25 zaken gesloten`}</div></div>
      <div class="voet"><div class="streepjes" aria-hidden="true">${streepjes}</div><span class="punten" role="img" aria-label="${punten} sterren verdiend">${punten}${ster()}</span></div></header>
    ${nu ? `<button class="verder" data-ga="#/zaak/${nu.nr}"><span class="plaat">${nu.svg}</span>
      <span class="info"><small>Zaak ${nu.nr}</small><b>${esc(nu.titel)}</b><small>${esc(nu.locatie)}</small><span class="knop">${begonnen(S.zaken[nu.nr]) ? 'Verder zoeken' : 'Open dossier'}${icoon('verder')}</span></span></button>` : ''}
    ${laden}</main>`;
  $$('[data-ga]').forEach(b => b.onclick = () => { kastScroll = b.matches('.verder') ? 0 : scrollY; ga(b.dataset.ga); });
  $$('.zaak-kaartje').forEach(b => b.onclick = () => {
    const nr = +b.dataset.nr;
    if (!open(nr)) { toast(`Sluit eerst zaak ${nr - 1}. Lukt dat niet? Na 3 tips mag je een zaak overslaan.`); tril(20); return; }
    kastScroll = scrollY; ga(`#/zaak/${nr}`);
  });
  scrollTo(0, kastScroll);
}
function tijd(ms) {
  const s = Math.floor((ms || 0) / 1000), m = Math.floor(s / 60), u = Math.floor(m / 60);
  return u ? `${u}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
}

/* ---------------- model van een zaak (regels uit puzzles.json) ---------------- */
function maakModel(z) {
  const n = z.n, soort = [], inst = [];
  for (let r = 0; r < n; r++) { soort.push(Array(n).fill(null)); inst.push(Array(n).fill(null)); }
  z.objecten.forEach((o, i) => {
    for (let a = 0; a < o.hoogte; a++) for (let b = 0; b < o.breedte; b++) { soort[o.rij + a][o.kolom + b] = o.type; inst[o.rij + a][o.kolom + b] = i; }
  });
  const staan = (r, c) => soort[r][c] === null || D.objecttypes[soort[r][c]].staan;
  const kamer = (r, c) => z.kamers[r][c];
  const rand = (r, c) => r === 0 || c === 0 || r === n - 1 || c === n - 1;
  function naast(r, c, t) {
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
      const rr = r + a, cc = c + b;
      return rr >= 0 && cc >= 0 && rr < n && cc < n && soort[rr][cc] === t && inst[rr][cc] !== inst[r][c];
    });
  }
  // geeft true/false, of null als het nog niet te zeggen is
  function test(h, pl) {
    const x = pl[h.persoon]; if (!x) return null;
    const [r, c] = x, w = h.waarde;
    switch (h.soort) {
      case 'room': return kamer(r, c) === w;
      case 'notroom': return kamer(r, c) !== w;
      case 'on': return soort[r][c] === w;
      case 'floor': return soort[r][c] === null;
      case 'adj': return naast(r, c, w);
      case 'row': return soort[r][c] !== w && soort[r].some(t => t === w);
      case 'col': return soort[r][c] !== w && soort.some(rij => rij[c] === w);
      case 'edge': return rand(r, c);
      case 'inner': return !rand(r, c);
      case 'corner': return (r === 0 || r === n - 1) && (c === 0 || c === n - 1);
    }
    const y = pl[h.ander]; if (!y) return null;
    switch (h.soort) {
      case 'dir': return {N: r < y[0], Z: r > y[0], W: c < y[1], O: c > y[1]}[w];
      case 'same': return kamer(r, c) === kamer(y[0], y[1]);
      case 'diff': return kamer(r, c) !== kamer(y[0], y[1]);
    }
    return null;
  }
  return {n, soort, staan, kamer, test};
}

/* ---------------- puzzelscherm ---------------- */
let klokTimer = null;
function toonZaak(nr) {
  const z = D.zaken[nr - 1];
  if (!z) return ga('#/');
  if (!open(nr)) { toast(`Sluit eerst zaak ${nr - 1}.`); return ga('#/'); }
  const st = zaakStaat(nr);
  S.laatst = nr;
  huidig = {nr, z, st, G: geheim(z), M: maakModel(z), gereedschap: null, zoom: 1, terug: [], sheetOpen: false, nieuw: null, wijs: null, veegTot: 0};
  huidig.gereedschap = st.opgelost ? null : (z.personen.find(p => !st.pl[p]) || z.personen[0]);
  const kamers = [...new Set(z.kamers.join(''))];
  huidig.kamers = kamers.map(k => z.kamerinfo[k]);

  app.innerHTML = `<div class="zaak" id="zaak">
    <header class="balk">
      <button class="ikoon" data-a="kast" aria-label="Terug naar de dossierkast">${icoon('terug')}</button>
      <div class="titel"><b>${esc(z.titel)}</b><small>Zaak ${nr}, ${esc(z.locatie)}</small></div>
      <span class="klok" id="klok" aria-label="tijd"></span>
      <button class="ikoon" data-a="menu" aria-label="Menu">${icoon('menu')}</button>
    </header>
    <div class="kaart-vak" id="vak">
      <div class="kaart-scroll" id="scroll"><div class="kaart" id="kaart"><div class="blad">${z.svg}</div><svg class="laag" id="laag" viewBox="0 0 ${z.breedte} ${z.breedte}" aria-label="Plattegrond"></svg></div></div>
      <div class="stempel" id="stempel"><span>Zaak gesloten</span></div>
    </div>
    <div class="legenda-rij"><div class="legenda" aria-label="Legenda: tik om een object op de kaart aan te wijzen">${z.legenda.map(l => `<button class="lg ${l.staan ? 'staan' : ''}" data-soort="${l.soort}">${l.svg}${esc(l.naam)}${l.staan ? `<span class="voet" role="img" aria-label="hier kan iemand staan">${D.voetjes}</span>` : ''}</button>`).join('')}</div>
      <button class="loep" id="loep" aria-label="Inzoomen">${icoon('loepin')}</button></div>
    <div class="personen" id="personen" role="toolbar" aria-label="Kies een persoon"></div>
    <div class="sheet-ruimte" id="ruimte"></div>
    <section class="sheet" id="sheet" aria-label="Verklaringen">
      <div class="greep" id="greep"><span class="streepje"></span><div class="kort" id="kort"></div></div>
      <div class="inhoud" id="inhoud"><div id="oplossing"></div><p class="verhaal">${esc(z.verhaal)}</p><ul class="verkl" id="verkl"></ul></div>
    </section>
    <nav class="acties" id="acties"></nav>
  </div>`;

  $('[data-a="kast"]').onclick = () => ga('#/');
  $('[data-a="menu"]').onclick = zaakMenu;
  $('#loep').onclick = () => zoom(huidig.zoom > 1.05 ? 1 : (z.n > 6 ? 2 : 1.7));
  $$('.legenda .lg').forEach(b => b.onclick = () => wijsAan(b));
  $('#laag').addEventListener('click', tikKaart);
  veegKruisjes($('#laag'));
  knijpZoom($('#scroll'));
  sheetBediening();
  window.onresize = () => { indelen(); pasNamen(); tekenKort(); };
  tekenAlles();
  indelen();
  tekenKort();
  startKlok();
}

// De kaart zo groot als de breedte toelaat; wat daaronder overblijft is voor de verklaringen.
function indelen() {
  if (!huidig) return;
  const doos = $('#zaak'); if (!doos) return;
  const vast = ['.balk', '.legenda-rij', '.personen'].reduce((a, s) => a + $(s).offsetHeight, 0) + 8 + parseFloat(getComputedStyle(doos).paddingBottom);
  const vrij = doos.clientHeight - vast, PEEK = 66;
  const zij = Math.max(150, Math.min(doos.clientWidth - 8, vrij - PEEK - 6)), peek = Math.max(PEEK, vrij - zij - 6);
  huidig.basis = zij;
  $('#vak').style.height = zij + 6 + 'px';
  doos.style.setProperty('--peek', peek + 'px');
  $('#sheet').classList.toggle('ruim', peek >= 132);
  pasKaart();
}
function pasKaart() {
  $('#kaart').style.width = Math.round(huidig.basis * huidig.zoom) + 'px';
  const groot = huidig.zoom > 1.05, l = $('#loep');
  l.classList.toggle('aan', groot); l.innerHTML = icoon(groot ? 'loepuit' : 'loepin'); l.setAttribute('aria-label', groot ? 'Hele kaart tonen' : 'Inzoomen');
  zetVegen();
}
// Legenda: tik op een object en het licht even op op de kaart.
let wijsTimer;
function wijsAan(knop) {
  const soort = knop.dataset.soort, uit = huidig.wijs === soort;
  clearTimeout(wijsTimer);
  huidig.wijs = uit ? null : soort; geluid('tik'); tril(8);
  $$('.legenda .lg').forEach(b => b.classList.toggle('aan', !uit && b === knop));
  tekenLaag();
  if (!uit) wijsTimer = setTimeout(() => { if (!huidig || !$('#laag')) return; huidig.wijs = null; $$('.legenda .lg').forEach(b => b.classList.remove('aan')); tekenLaag(); }, 2800);
}
function zoom(nieuw) {
  const sc = $('#scroll'), oud = huidig.zoom;
  nieuw = Math.min(3.2, Math.max(1, nieuw));
  if (Math.abs(nieuw - oud) < .01) return;
  const fx = (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth, fy = (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight;
  huidig.zoom = nieuw; pasKaart();
  sc.scrollLeft = fx * sc.scrollWidth - sc.clientWidth / 2; sc.scrollTop = fy * sc.scrollHeight - sc.clientHeight / 2;
}
function knijpZoom(el) {
  let start = null;
  const afstand = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  el.addEventListener('touchstart', e => { if (e.touches.length === 2) start = {d: afstand(e.touches), z: huidig.zoom}; }, {passive: true});
  el.addEventListener('touchmove', e => {
    if (start && e.touches.length === 2) { e.preventDefault(); zoom(start.z * afstand(e.touches) / start.d); }
  }, {passive: false});
  el.addEventListener('touchend', e => { if (e.touches.length < 2) start = null; });
}
// iOS Safari: voorkom dat de hele pagina inzoomt
document.addEventListener('gesturestart', e => e.preventDefault());

function sheetBediening() {
  const greep = $('#greep');
  let y0 = null;
  greep.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, {passive: true});
  greep.addEventListener('touchend', e => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0; y0 = null;
    if (dy < -25) zetSheet(true); else if (dy > 25) zetSheet(false); else zetSheet(!huidig.sheetOpen);
    e.preventDefault();
  });
  greep.addEventListener('click', () => zetSheet(!huidig.sheetOpen));
}
function zetSheet(openen) {
  huidig.sheetOpen = openen; $('#sheet').classList.add('glijdt');
  $('#sheet').classList.toggle('open', openen);
  tekenKort();
}

/* --- tekenen --- */
function tekenAlles() { tekenLaag(); tekenPersonen(); tekenVerklaringen(); tekenKort(); tekenActies(); }

const isSl = p => p === huidig.z.slachtoffer;
const pionVan = p => pion(p, isSl(p));

function conflicten() {
  // alleen gebruikt bij 'Veel hulp': welke personen botsen met een regel of hint?
  const {z, st, M} = huidig, pl = st.pl, slecht = new Map();
  const zet = (p, reden) => { if (!slecht.has(p)) slecht.set(p, reden); };
  const ps = Object.keys(pl);
  for (const a of ps) for (const b of ps) {
    if (a < b && (pl[a][0] === pl[b][0] || pl[a][1] === pl[b][1])) {
      const r = pl[a][0] === pl[b][0] ? 'rij' : 'kolom';
      zet(a, `${a} en ${b} staan in dezelfde ${r}.`); zet(b, `${a} en ${b} staan in dezelfde ${r}.`);
    }
  }
  for (const h of z.hints) {
    if (M.test(h, pl) === false) {
      const zin = h.persoon === z.slachtoffer ? `${h.persoon} werd gevonden ${h.tekst}` : `${h.persoon} ${h.tekst}`;
      zet(h.persoon, `Klopt niet met: “${zin}”`);
      if (h.ander) zet(h.ander, `Klopt niet met: “${zin}”`);
    }
  }
  const v = pl[z.slachtoffer];
  if (v) {
    const bij = ps.filter(p => p !== z.slachtoffer && M.kamer(pl[p][0], pl[p][1]) === M.kamer(v[0], v[1]));
    if (bij.length > 1) bij.forEach(p => zet(p, 'Er mag maar één verdachte in dezelfde ruimte als het slachtoffer zijn.'));
  }
  return slecht;
}

function tekenLaag() {
  const {z, st, G, M} = huidig, n = z.n, T = z.tegel, R = z.rand;
  const toonOplossing = st.opgelost;
  const pl = toonOplossing ? G.oplossing : st.pl;
  const o = [];
  const vak = (r, c, extra) => `<rect x="${R + c * T}" y="${R + r * T}" width="${T}" height="${T}" ${extra}/>`;
  // opgelost: de plaats delict is afgezet
  if (toonOplossing) {
    const [vr, vc] = pl[z.slachtoffer]; let lint = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (M.kamer(r, c) !== M.kamer(vr, vc)) continue;
      const ander = (a, b) => a < 0 || b < 0 || a >= n || b >= n || M.kamer(a, b) !== M.kamer(vr, vc), x = R + c * T, y = R + r * T;
      o.push(vak(r, c, 'fill="#d3281c" opacity=".09"'));
      if (ander(r - 1, c)) lint += `M${x} ${y + 10}h${T}`; if (ander(r + 1, c)) lint += `M${x} ${y + T - 10}h${T}`;
      if (ander(r, c - 1)) lint += `M${x + 10} ${y}v${T}`; if (ander(r, c + 1)) lint += `M${x + T - 10} ${y}v${T}`;
    }
    o.push(`<path d="${lint}" stroke="#f7cf3d" stroke-width="9"/><path d="${lint}" stroke="#2b2119" stroke-width="9" stroke-dasharray="10 10"/>`);   // afzetlint
  }
  // weggestreepte rijen/kolommen
  if (S.inst.wegstrepen && !toonOplossing) {
    const grijs = new Set();
    for (const p in pl) {
      const [r, c] = pl[p];
      for (let i = 0; i < n; i++) { if (i !== c) grijs.add(r + ',' + i); if (i !== r) grijs.add(i + ',' + c); }
    }
    for (const k of grijs) { const [r, c] = k.split(',').map(Number); o.push(vak(r, c, 'fill="var(--grijs-tegel)"')); }
  }
  if (huidig.wijs) for (const b of z.objecten) if (b.type === huidig.wijs) {
    o.push(`<g class="wijs"><rect x="${R + b.kolom * T + 3}" y="${R + b.rij * T + 3}" width="${b.breedte * T - 6}" height="${b.hoogte * T - 6}" rx="12" fill="#ffd84a" fill-opacity=".3" stroke="#fff" stroke-width="11"/><rect x="${R + b.kolom * T + 3}" y="${R + b.rij * T + 3}" width="${b.breedte * T - 6}" height="${b.hoogte * T - 6}" rx="12" fill="none" stroke="#c4271d" stroke-width="6"/></g>`);
  }
  if (!toonOplossing) for (const k of st.x) {
    const [r, c] = k.split(',').map(Number);
    o.push(`<g transform="translate(${R + c * T + T / 2} ${R + r * T + T / 2 + 4})"><g class="${huidig.nieuw === k ? 'val' : ''}"><path d="${KRUISJE}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="13" stroke-linecap="round"/><path d="${KRUISJE}" fill="none" stroke="#c4271d" stroke-width="7.5" stroke-linecap="round"/></g></g>`);
  }
  const slecht = S.inst.veelHulp && !toonOplossing ? conflicten() : new Map();
  for (const p in pl) {
    // iets onder het midden, zodat de naam van de ruimte leesbaar blijft
    const [r, c] = pl[p], cx = R + c * T + T / 2, cy = R + r * T + T / 2 + 6;
    const gekozen = huidig.gereedschap === p && !toonOplossing, dader = toonOplossing && p === G.moordenaar;
    const ring = slecht.has(p) || dader ? '#e3120b' : (gekozen ? '#2b2119' : null);
    o.push(`<g transform="translate(${cx} ${cy})"><g class="${huidig.nieuw === p ? 'val' : ''}"><ellipse cx="3" cy="6" rx="30" ry="28" fill="#1f1408" opacity=".3"/>`
      + (ring ? `<circle class="${gekozen ? 'ring' : ''}" r="34" fill="none" stroke="${ring}" stroke-width="5"/>` : '')
      + pionVorm(p, p === z.slachtoffer)
      + (st.vast.includes(p) && !toonOplossing ? `<circle cx="22" cy="-21" r="13" fill="#c98a12" stroke="#fff" stroke-width="3"/><path d="${STER}" transform="translate(13.5 -29.5) scale(.71)" fill="#fff"/>` : '')
      + (slecht.has(p) ? '<circle cx="-22" cy="-21" r="13" fill="#e3120b" stroke="#fff" stroke-width="3"/><path d="M-22 -28v8M-22 -15v.1" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' : '')
      + '</g></g>');
  }
  $('#laag').innerHTML = o.join('');
  huidig.nieuw = null;
}

function tekenPersonen() {
  const {z, st} = huidig;
  const items = z.personen.map(p => `<button class="persoon ${huidig.gereedschap === p ? 'gekozen' : ''} ${st.pl[p] && !st.opgelost ? 'geplaatst' : ''}" data-p="${esc(p)}" aria-pressed="${huidig.gereedschap === p}" aria-label="${esc(p)}${isSl(p) ? ', slachtoffer' : ''}${st.pl[p] ? ', geplaatst' : ''}">
    <span class="bol">${pionVan(p)}</span><span class="naam">${esc(p)}</span></button>`);
  if (!st.opgelost) items.push(`<button class="persoon weg ${huidig.gereedschap === '✕' ? 'gekozen' : ''}" data-p="✕" aria-pressed="${huidig.gereedschap === '✕'}" aria-label="Kruisje: tegel wegstrepen"><span class="bol">${kruisjePion}</span><span class="naam">Kruisje</span></button>`);
  $('#personen').innerHTML = items.join('');
  $$('#personen .persoon').forEach(b => b.onclick = () => kies(b.dataset.p));
  pasNamen();
}
// Volledige namen: maak de letters van alle namen even klein, zodat de langste past.
function pasNamen() {
  const namen = $$('#personen .naam');
  if (!namen.length) return;
  namen.forEach(n => n.style.fontSize = '');
  let f = 1;
  namen.forEach(n => { const w = n.parentElement.clientWidth - 2; if (n.scrollWidth > w) f = Math.min(f, w / n.scrollWidth); });
  if (f < 1) { const px = Math.max(8, Math.floor(11 * f * 10) / 10); namen.forEach(n => n.style.fontSize = px + 'px'); }
}
function kies(p) {
  if (huidig.st.opgelost) return;
  huidig.gereedschap = p; geluid('tik'); tril(8);
  tekenPersonen(); tekenLaag(); tekenVerklaringen(); tekenKort(); zetVegen(); toonGekozen();
}

const zinVan = p => huidig.z.zinnen[p];
const zonderNaam = (p, zin) => esc(zin.replace(new RegExp('^' + p + ' '), ''));
function tekenVerklaringen() {
  const {z, st, G} = huidig;
  const slecht = S.inst.veelHulp && !st.opgelost ? conflicten() : new Map();
  const volgorde = [z.slachtoffer, ...z.personen.filter(p => p !== z.slachtoffer)];
  $('#oplossing').innerHTML = st.opgelost ? `<div class="oplossing">${pion(G.moordenaar)}<div><p><b>${esc(G.moordenaar)}</b> was met ${esc(z.slachtoffer)} in de ruimte <b>${esc(G.moordkamer)}</b>.</p><p><i>${esc(z.motief)}</i></p></div></div>` : '';
  $('#verkl').innerHTML = volgorde.map(p => {
    const zin = zinVan(p), teken = slecht.has(p) ? icoon('letop') : (st.pl[p] && !st.opgelost ? icoon('vink') : '');
    return `<li class="${huidig.gereedschap === p ? 'gekozen' : ''} ${slecht.has(p) ? 'fout' : ''}" data-p="${esc(p)}">${pionVan(p)}
      <span><b>${esc(p)}</b> ${zin ? zonderNaam(p, zin) : '<span class="leeg">legde geen verklaring af. Zoek het zelf uit.</span>'}${isSl(p) ? ' <small>Slachtoffer</small>' : ''}</span>${teken}</li>`;
  }).join('');
  $$('#verkl li').forEach(li => li.onclick = () => { kies(li.dataset.p); if (huidig.sheetOpen) zetSheet(false); });
}
// Schuif de verklaring van de gekozen persoon in beeld als het paneel ruim genoeg is.
function toonGekozen() {
  const el = $('#verkl .gekozen'), vak = $('#inhoud');
  if (!el || !$('#sheet').classList.contains('ruim')) return;
  const a = el.offsetTop - vak.offsetTop, b = a + el.offsetHeight;
  if (a < vak.scrollTop || b > vak.scrollTop + vak.clientHeight - 8) vak.scrollTo({top: Math.max(0, a - 8), behavior: 'smooth'});
}
function tekenKort() {
  const k = $('#kort'), p = huidig.gereedschap, {z, st} = huidig, op = huidig.sheetOpen;
  const pijl = tekst => `<span class="alles">${tekst}${icoon(op ? 'neer' : 'op')}</span>`;
  if (op || $('#sheet').classList.contains('ruim')) {
    k.innerHTML = st.opgelost ? `<h3>Verklaringen</h3><span class="tel"></span><span class="stempeltje">Gesloten</span>`
      : `<h3>Verklaringen</h3><span class="tel">${Object.keys(st.pl).length} van ${z.personen.length} geplaatst</span>${pijl(op ? 'Sluiten' : 'Alles')}`;
    return;
  }
  let regel;
  if (st.opgelost) regel = `<b>Opgelost.</b> ${esc(z.motief)}`;
  else if (p && p !== '✕') { const zin = zinVan(p); regel = `<b>${esc(p)}</b> ${zin ? zonderNaam(p, zin) : 'legde geen verklaring af.'}`; }
  else regel = '<b>Kruisje</b> Tik op tegels waar niemand kan zijn, of veeg eroverheen.';
  k.innerHTML = `<span class="regel">${regel}</span>${pijl('')}`;
  // lange verklaring op een kleine telefoon: iets kleiner, zodat er nooit een woord wegvalt
  const r = $('.regel', k), past = () => r.scrollHeight <= r.clientHeight + 1;
  if (!past()) { r.classList.add('lang'); if (!past()) r.classList.replace('lang', 'heellang'); }
}
function tekenActies() {
  const {st, z} = huidig, a = $('#acties');
  if (st.opgelost) {
    const volgende = huidig.nr < 25;
    a.innerHTML = `<button class="knop licht" data-a="kast2">Dossierkast</button>${volgende ? `<button class="knop hoofd" data-a="volgende">Volgende zaak${icoon('verder')}</button>` : ''}`;
    a.querySelector('[data-a="kast2"]').onclick = () => ga('#/');
    if (volgende) a.querySelector('[data-a="volgende"]').onclick = () => ga(`#/zaak/${huidig.nr + 1}`);
    return;
  }
  const over = MAX_TIPS - st.tips, iedereen = z.personen.every(p => st.pl[p]);
  a.innerHTML = `<button class="knop licht klein" data-a="terug" aria-label="Ongedaan maken" ${huidig.terug.length ? '' : 'disabled'}>${icoon('ongedaan')}</button>
    <button class="knop licht" data-a="tip" aria-label="Tip van de chef, nog ${over}" ${over ? '' : 'disabled'}>${icoon('lamp')}Tip (${over})</button>
    <button class="knop hoofd ${iedereen ? 'klaar' : ''}" data-a="beschuldig">${icoon('hamer')}Beschuldig</button>`;
  a.querySelector('[data-a="terug"]').onclick = ongedaan;
  a.querySelector('[data-a="tip"]').onclick = vraagTip;
  a.querySelector('[data-a="beschuldig"]').onclick = beschuldig;
}

/* --- spelen --- */
function momentopname() {
  const st = huidig.st;
  huidig.terug.push(JSON.stringify({pl: st.pl, x: st.x}));
  if (huidig.terug.length > 100) huidig.terug.shift();
}
function ongedaan() {
  const s = huidig.terug.pop(); if (!s) return;
  const o = JSON.parse(s); huidig.st.pl = o.pl; huidig.st.x = o.x;
  bewaar(); geluid('weg'); tekenAlles();
}
const kolomNaam = c => String.fromCharCode(65 + c);

function tegelBij(x, y) {
  const {z} = huidig, rect = $('#laag').getBoundingClientRect(), schaal = z.breedte / rect.width;
  const c = Math.floor(((x - rect.left) * schaal - z.rand) / z.tegel), r = Math.floor(((y - rect.top) * schaal - z.rand) / z.tegel);
  return r < 0 || c < 0 || r >= z.n || c >= z.n ? null : [r, c];
}
// Met het kruisje kun je over meerdere tegels vegen (alleen als de kaart niet is ingezoomd: dan schuift vegen de kaart).
const magVegen = () => huidig && !huidig.st.opgelost && huidig.gereedschap === '✕' && huidig.zoom <= 1.05;
function zetVegen() { const l = $('#laag'); if (l) l.classList.toggle('vegen', magVegen()); }
function veegKruisjes(laag) {
  let v = null;
  const zet = ([r, c]) => {
    const st = huidig.st, k = r + ',' + c, i = st.x.indexOf(k);
    if (Object.values(st.pl).some(q => q[0] === r && q[1] === c)) return;
    if (v.erbij && i < 0) { st.x.push(k); huidig.nieuw = k; tril(6); } else if (!v.erbij && i >= 0) st.x.splice(i, 1);
  };
  laag.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { v = null; return; }
    const t = magVegen() && tegelBij(e.clientX, e.clientY);
    v = t ? {begin: t, laatst: t, erbij: !huidig.st.x.includes(t.join()), actief: false} : null;
  });
  laag.addEventListener('pointermove', e => {
    if (!v) return;
    const t = tegelBij(e.clientX, e.clientY);
    if (!t || t.join() === v.laatst.join()) return;
    if (!v.actief) { v.actief = true; momentopname(); zet(v.begin); }
    // snel vegen slaat tegels over: vul de lijn ertussen in
    const [r0, c0] = v.laatst, s = Math.max(Math.abs(t[0] - r0), Math.abs(t[1] - c0));
    for (let i = 1; i <= s; i++) zet([Math.round(r0 + (t[0] - r0) * i / s), Math.round(c0 + (t[1] - c0) * i / s)]);
    v.laatst = t; tekenLaag();
  });
  const klaar = () => { if (v && v.actief) { huidig.veegTot = performance.now(); bewaar(); geluid(v.erbij ? 'plaats' : 'weg'); tekenActies(); } v = null; };
  laag.addEventListener('pointerup', klaar); laag.addEventListener('pointercancel', klaar);
}

function tikKaart(e) {
  const {st, M, z} = huidig;
  if (st.opgelost || performance.now() - huidig.veegTot < 400) return;   // einde van een veeg is geen tik
  const tegel = tegelBij(e.clientX, e.clientY);
  if (!tegel) return;
  const [r, c] = tegel;
  const sleutel = r + ',' + c, wie = Object.keys(st.pl).find(p => st.pl[p][0] === r && st.pl[p][1] === c);
  const g = huidig.gereedschap;
  if (!g) { toast('Kies eerst een persoon in de balk onder de legenda.'); return; }
  if (g === '✕') {
    if (wie) { toast(`Hier staat ${wie}. Haal ${wie} eerst weg.`); return; }
    momentopname();
    const i = st.x.indexOf(sleutel);
    if (i >= 0) st.x.splice(i, 1); else { st.x.push(sleutel); huidig.nieuw = sleutel; }
    geluid(i >= 0 ? 'weg' : 'plaats'); tril(8);
    bewaar(); tekenLaag(); tekenActies(); return;
  }
  if (!M.staan(r, c)) {
    const t = D.objecttypes[M.soort[r][c]];
    toast(`Op ${t.lidwoord} ${t.naam} kan niemand staan.`); tril([15, 40, 15]); return;
  }
  if (wie === g) {
    if (st.vast.includes(g)) { toast(`${g} staat vast door een tip.`); return; }
    momentopname(); delete st.pl[g]; geluid('weg'); tril(8);
    bewaar(); tekenAlles(); return;
  }
  if (st.vast.includes(g)) { toast(`${g} staat al goed, dat zei de chef.`); return; }
  if (wie && st.vast.includes(wie)) { toast(`Hier staat ${wie} zeker (tip van de chef).`); return; }
  momentopname();
  if (wie) delete st.pl[wie];
  const xi = st.x.indexOf(sleutel); if (xi >= 0) st.x.splice(xi, 1);
  st.pl[g] = [r, c]; huidig.nieuw = g;
  geluid('plaats'); tril(10);
  bewaar(); tekenAlles();
  if (S.inst.veelHulp) {
    const slecht = conflicten();
    if (slecht.has(g)) { toast(slecht.get(g), true); tril([20, 60, 20]); geluid('fout'); }
  }
}

function vraagTip() {
  const {st} = huidig, over = MAX_TIPS - st.tips;
  if (!over) return;
  modal(`<div class="chef" role="img" aria-label="nog ${over} tips">${[0, 1, 2].map(i => ster(i < over - 1 ? '' : (i === over - 1 ? 'nu' : 'op'))).join('')}</div>
    <h3>Tip van de chef</h3>
    <p>De chef zet één persoon op de goede plek. Die persoon krijgt een gouden ster en kun je niet meer verplaatsen.</p>
    <p>Elke tip kost een ster voor deze zaak. Je hebt er nog <b>${over}</b>.${st.tips === 2 ? ' Na deze laatste tip mag je de zaak overslaan.' : ''}</p>
    <div class="rij"><button class="knop licht" data-a="nee">Toch niet</button><button class="knop" data-a="ja">Geef een tip</button></div>`, v => {
    v.querySelector('[data-a="nee"]').onclick = sluitModal;
    v.querySelector('[data-a="ja"]').onclick = () => { sluitModal(); geefTip(); };
  });
}
function geefTip() {
  const {z, st, G} = huidig, juist = G.oplossing;
  const fout = z.personen.filter(p => st.pl[p] && (st.pl[p][0] !== juist[p][0] || st.pl[p][1] !== juist[p][1]));
  const leeg = z.personen.filter(p => !st.pl[p]);
  const kandidaten = [...fout, ...leeg].filter(p => !st.vast.includes(p));
  const p = kandidaten[0] || z.personen.find(q => !st.vast.includes(q));
  if (!p) { toast('Iedereen staat al goed. Tijd om te beschuldigen!'); return; }
  momentopname();
  const [r, c] = juist[p];
  const wie = Object.keys(st.pl).find(q => q !== p && st.pl[q][0] === r && st.pl[q][1] === c);
  if (wie) delete st.pl[wie];
  st.x = st.x.filter(k => k !== r + ',' + c);
  st.pl[p] = [r, c]; st.vast.push(p); st.tips++; huidig.nieuw = p;
  bewaar(); geluid('goed'); tril(30);
  huidig.gereedschap = z.personen.find(q => !st.pl[q]) || huidig.gereedschap;
  tekenAlles(); toonGekozen();
  toast(`De chef weet het zeker: ${p} was op ${kolomNaam(c)}${r + 1}.${wie ? ` ${wie} moet ergens anders staan.` : ''}`);
  if (st.tips >= MAX_TIPS && !st.overgeslagen) setTimeout(() => toast('Geen tips meer. Vast? Via het menu rechtsboven kun je deze zaak overslaan.'), 2600);
}

function beschuldig() {
  const {z, st, M} = huidig;
  let dader = null, ruimte = null;
  const v = st.pl[z.slachtoffer];
  if (v) {
    const bij = Object.keys(st.pl).filter(p => p !== z.slachtoffer && M.kamer(st.pl[p][0], st.pl[p][1]) === M.kamer(v[0], v[1]));
    if (bij.length === 1) dader = bij[0];
    ruimte = z.kamerinfo[M.kamer(v[0], v[1])].naam;
  }
  const verdachten = z.personen.filter(p => p !== z.slachtoffer);
  modal(`<h3>Wie heeft ${esc(z.slachtoffer)} vermoord?</h3>
    <div class="label" id="l-dader">De dader</div>
    <div class="verdachten" id="k-dader" role="group" aria-labelledby="l-dader">${verdachten.map(p => `<button class="keuze verdachte ${p === dader ? 'aan' : ''}" data-v="${esc(p)}" aria-pressed="${p === dader}">${pion(p)}${esc(p)}</button>`).join('')}</div>
    <div class="label" id="l-ruimte">De ruimte</div>
    <div class="ruimtes" id="k-ruimte" role="group" aria-labelledby="l-ruimte">${huidig.kamers.map(k => `<button class="keuze ruimte ${k.naam === ruimte ? 'aan' : ''}" data-v="${esc(k.naam)}" aria-pressed="${k.naam === ruimte}"><svg viewBox="0 0 50 50" aria-hidden="true"><rect width="50" height="50" fill="url(#v-${k.vloer})"/></svg>${esc(k.naam)}</button>`).join('')}</div>
    <p class="aanklacht" id="aanklacht" aria-live="polite"></p>
    <div class="rij"><button class="knop licht" data-a="nee">Nog niet</button><button class="knop" data-a="ja">${icoon('hamer')}Beschuldig</button></div>`, w => {
    const ja = w.querySelector('[data-a="ja"]');
    const bij = () => {
      ja.disabled = !(dader && ruimte);
      $('#aanklacht', w).innerHTML = dader && ruimte ? `Ik beschuldig <b>${esc(dader)}</b>. Plaats delict: <b>${esc(ruimte)}</b>.`
        : `<span class="nog">${dader ? 'Kies nog de ruimte.' : (ruimte ? 'Kies nog de dader.' : 'Kies een dader en een ruimte.')}</span>`;
    };
    const groep = (id, zet) => $$(`#${id} .keuze`, w).forEach(b => b.onclick = () => {
      $$(`#${id} .keuze`, w).forEach(x => { x.classList.toggle('aan', x === b); x.setAttribute('aria-pressed', x === b); }); zet(b.dataset.v); geluid('tik'); bij();
    });
    groep('k-dader', x => dader = x); groep('k-ruimte', x => ruimte = x); bij();
    w.querySelector('[data-a="nee"]').onclick = sluitModal;
    ja.onclick = () => controleer(dader, ruimte, w);
  });
}
function controleer(dader, ruimte, venster) {
  const {st, G, nr} = huidig;
  if (dader === G.moordenaar && ruimte === G.moordkamer) {
    sluitModal();
    st.opgelost = true; bewaar(); stopKlok();
    geluid('goed'); tril([30, 50, 80]);
    huidig.gereedschap = null; zetSheet(false); huidig.zoom = 1;
    tekenAlles(); indelen(); $('#inhoud').scrollTop = 0;
    const s = $('#stempel'), k = $('#kaart'); s.classList.remove('zichtbaar'); void s.offsetWidth; s.classList.add('zichtbaar'); k.classList.add('dreun');
    setTimeout(() => { if (huidig && huidig.nr === nr) uitslag(); }, 1500);
  } else {
    st.fout++; bewaar();
    geluid('fout'); tril([40, 60, 40]);
    venster.classList.remove('schud'); void venster.offsetWidth; venster.classList.add('schud');
    toast(dader === G.moordenaar ? 'De dader klopt, maar de ruimte niet.' : 'Dat klopt niet, rechercheur. Kijk nog eens naar de verklaringen.', true);
  }
}
function uitslag() {
  const {z, st, nr, G} = huidig, s = sterrenVoor(st);
  modal(`<div class="uitslag">${politiefoto(G.moordenaar, `Zaak ${nr}`, G.moordenaar)}
    <h3>Zaak ${nr} gesloten</h3>${sterren(s)}
    <p><b>${esc(G.moordenaar)}</b> was met ${esc(z.slachtoffer)} in de ruimte <b>${esc(G.moordkamer)}</b>.</p>
    <p class="motief">${esc(z.motief)}</p>
    <div class="cijfers">${S.inst.timer ? `<div><b>${tijd(st.t)}</b>tijd</div>` : ''}<div><b>${st.tips}</b>${st.tips === 1 ? 'tip' : 'tips'}</div><div><b>${st.fout}</b>foute ${st.fout === 1 ? 'beschuldiging' : 'beschuldigingen'}</div></div></div>
    <div class="rij"><button class="knop licht" data-a="kijk">Bekijk kaart</button>${nr < 25 ? '<button class="knop" data-a="volgende">Volgende zaak</button>' : '<button class="knop" data-a="kast">Dossierkast</button>'}</div>`, v => {
    v.querySelector('[data-a="kijk"]').onclick = sluitModal;
    const k = v.querySelector('[data-a="volgende"]') || v.querySelector('[data-a="kast"]');
    k.onclick = () => ga(nr < 25 ? `#/zaak/${nr + 1}` : '#/');
  }, () => { const t = $('#stempel'); if (t) t.classList.remove('zichtbaar'); });   // stempel weg, zodat je de oplossing kunt bekijken
}

function zaakMenu() {
  const {st} = huidig, magOverslaan = st.tips >= MAX_TIPS && !st.opgelost && !st.overgeslagen && huidig.nr < 25;
  modal(`<div class="menu-lijst">
    <button data-a="regels">${icoon('boek')}Spelregels</button>
    <button data-a="uitleg">${icoon('vraag')}Uitleg van de app</button>
    ${st.opgelost ? '' : `<button data-a="wis">${icoon('gum')}Kaart leegmaken</button>`}
    ${magOverslaan ? `<button data-a="sla">${icoon('sla')}Zaak overslaan</button>` : ''}
    <button data-a="inst">${icoon('schuif')}Instellingen</button>
    <button data-a="sluit">${icoon('kruis')}Sluiten</button></div>`, v => {
    v.querySelector('[data-a="regels"]').onclick = () => ga('#/regels');
    v.querySelector('[data-a="uitleg"]').onclick = () => ga('#/uitleg');
    v.querySelector('[data-a="inst"]').onclick = () => ga('#/instellingen');
    v.querySelector('[data-a="sluit"]').onclick = sluitModal;
    const w = v.querySelector('[data-a="wis"]');
    if (w) w.onclick = () => {
      momentopname();
      const houd = {}; for (const p of st.vast) houd[p] = st.pl[p];
      st.pl = houd; st.x = []; bewaar(); sluitModal(); tekenAlles(); toast('De kaart is leeg. Tips van de chef blijven staan.');
    };
    const o = v.querySelector('[data-a="sla"]');
    if (o) o.onclick = () => { st.overgeslagen = true; bewaar(); sluitModal(); toast(`Zaak ${huidig.nr + 1} is open. Je kunt hier later altijd terugkomen.`); ga(`#/zaak/${huidig.nr + 1}`); };
  });
}

/* --- klok --- */
function startKlok() {
  stopKlok();
  const k = $('#klok');
  const zet = () => { if (k) k.textContent = S.inst.timer ? tijd(huidig.st.t) : ''; };
  zet();
  if (!huidig || huidig.st.opgelost) return;
  let vorig = Date.now(), tel = 0;
  klokTimer = setInterval(() => {
    if (!huidig || document.hidden) { vorig = Date.now(); return; }
    const nu = Date.now(); huidig.st.t += nu - vorig; vorig = nu;
    zet(); if (++tel % 5 === 0) bewaar();
  }, 1000);
}
function stopKlok() { if (klokTimer) { clearInterval(klokTimer); klokTimer = null; bewaar(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) bewaar(); });

/* ---------------- uitleg (swipe-schermen) ---------------- */
function demoPersoon(vorm, naam, extra = '') {
  return `<span class="persoon ${extra}"><span class="bol">${vorm}</span><span class="naam">${naam}</span></span>`;
}
// Klein rasterkaartje met pionnen, gekleurde tegels en objecten (uitleg en spelregels).
function schema({n = 4, vloer = 'planken', goed = [], pionnen = [], dingen = '', kamer = null, cls = 'schema'}) {
  const T = 100, vak = (l, kl) => l.map(([r, c]) => `<rect x="${c * T}" y="${r * T}" width="${T}" height="${T}" fill="${kl}"/>`).join('');
  let raster = '';
  for (let i = 1; i < n; i++) raster += `M0 ${i * T}H${n * T}M${i * T} 0V${n * T}`;
  return `<svg class="${cls}" viewBox="-10 -10 ${n * T + 20} ${n * T + 20}" aria-hidden="true"><rect width="${n * T}" height="${n * T}" fill="url(#v-${vloer})"/>${kamer ? vak(kamer, 'rgba(211,40,28,.3)') : ''}${vak(goed, 'rgba(42,140,80,.5)')}${dingen}
    <path d="${raster}" stroke="#3c2c1c" stroke-opacity=".35" stroke-width="3"/><rect width="${n * T}" height="${n * T}" fill="none" stroke="#2b241e" stroke-width="12"/>
    ${pionnen.map(([r, c, p, sl]) => `<g transform="translate(${c * T + 50} ${r * T + 50}) scale(${n > 3 ? 1.5 : 1.3})">${pionVorm(p, !!sl)}</g>`).join('')}</svg>`;
}
const dingOp = (soort, r, c, b = 1, h = 1) => dingIcoon(soort).replace('<svg ', `<svg x="${c * 100 + 4}" y="${r * 100 + 4}" `).replace(/ width="\d+" height="\d+"/, ` width="${b * 100 - 8}" height="${h * 100 - 8}"`);
function toonUitleg() {
  huidig = null;
  const eerste = !S.uitlegGezien, z1 = D.zaken[0];
  const slides = [
    `<div class="beeld"><div class="welkom"><span class="mapje"></span><span class="plaat">${D.zaken[7].svg}</span><span class="stempeltje">Vertrouwelijk</span></div></div>
     <h2>Welkom, rechercheur Arts</h2>
     <p>In 25 zaken is iemand vermoord. Op de plattegrond zoek je uit waar iedereen was en wie de dader is.</p>
     <p>Swipe naar links voor een korte uitleg.</p>`,
    `<div class="beeld">${schema({n: 3, cls: 'voorbeeld', kamer: [[0, 1], [0, 2], [1, 2], [1, 1]], pionnen: [[0, 1, 'Romy', 1], [1, 2, 'Guus'], [2, 0, 'Sjoerd']]})}</div>
     <h2>De regels</h2>
     <ul><li>In elke <b>rij</b> en elke <b>kolom</b> staat precies één persoon. Het slachtoffer telt mee.</li>
     <li>Lees de <b>verklaringen</b>: daarin staat waar iemand was.</li>
     <li>De <b>dader</b> is de enige verdachte die in dezelfde ruimte was als het slachtoffer.</li></ul>`,
    `<div class="beeld"><div class="kan"><div class="plek">${dingIcoon('bank')}</div><b>Bank <span class="voet">${D.voetjes}</span></b>Hier kan iemand zitten</div>
       <div class="kan"><div class="plek">${dingIcoon('platenspeler')}</div><b>Platenspeler ${icoon('kruis')}</b>Hier kan niemand staan</div></div>
     <h2>De kaart lezen</h2>
     <ul><li>Op lege vloer kan iemand altijd staan.</li>
     <li>Objecten met <b>voetstapjes</b> in de legenda (stoel, bank, bed, zwembad) zijn ook een plek. Zonder voetstapjes (kast, tafel, plant) niet.</li>
     <li>Tik op een object in de <b>legenda</b> en het licht op op de kaart.</li>
     <li>Lijnen zijn muren, heggen of hekken. Plankjes, vlaggetjes en bloemetjes zijn alleen sfeer.</li></ul>`,
    `<div class="beeld"><div class="demo-balk">${demoPersoon(pion('Romy', true), 'Romy', 'gekozen')}${demoPersoon(pion('Sjoerd'), 'Sjoerd')}${demoPersoon(pion('Bucky'), 'Bucky')}${demoPersoon(kruisjePion, 'Kruisje')}</div></div>
     <h2>Iemand neerzetten</h2>
     <ul><li>Tik in de <b>balk onder de legenda</b> op een persoon en daarna op een <b>tegel</b>. Nog een keer tikken haalt de persoon weg.</li>
     <li>Met <b>Kruisje</b> markeer je tegels waar niemand kan zijn. Je kunt ook over meerdere tegels vegen.</li>
     <li>${icoon('ongedaan')} maakt je laatste stap ongedaan. Knijp of tik op ${icoon('loepin')} om in te zoomen.</li>
     <li>Wil je hulp? Bij <b>Instellingen</b> kun je rij en kolom van iemand die staat vanzelf grijs laten worden.</li></ul>`,
    `<div class="beeld"><ul class="verkl demo-lijst"><li>${pion('Romy', true)}<span><b>Romy</b> ${zonderNaam('Romy', z1.zinnen.Romy)} <small>Slachtoffer</small></span></li><li class="gekozen">${pion('Sjoerd')}<span><b>Sjoerd</b> ${zonderNaam('Sjoerd', z1.zinnen.Sjoerd)}</span></li></ul></div>
     <h2>Verklaringen</h2>
     <ul><li>Onder de personen lees je de verklaringen. De persoon die je gekozen hebt, licht op.</li>
     <li>Schuif het paneel <b>omhoog</b> (of tik erop) voor het verhaal en alle verklaringen.</li>
     <li>Tik op een verklaring om meteen die persoon te kiezen.</li></ul>`,
    `<div class="beeld">${politiefoto(null, 'Zaak 1', 'Dader onbekend').replace('width="132"', 'width="156"').replace('x="54" y="122"', 'x="42" y="122"')}</div>
     <h2>Beschuldigen</h2>
     <ul><li>Weet je het? Tik op <b>Beschuldig</b> en kies de dader en de ruimte.</li>
     <li>Vast? De <b>Tip</b> van de chef zet één persoon goed. Maximaal 3 per zaak, en elke tip kost een ster. Na 3 tips mag je een zaak overslaan via het menu rechtsboven.</li>
     <li>Je voortgang wordt op deze telefoon bewaard.</li>
     <li>Zet de app op je beginscherm, dan werkt hij ook zonder internet.</li></ul>`,
  ];
  app.innerHTML = `<div class="uitleg">
    <button class="overslaan" data-a="klaar">${eerste ? 'Overslaan' : 'Sluiten'}</button>
    <div class="slides" id="slides">${slides.map(s => `<section class="slide">${s}</section>`).join('')}</div>
    <div class="stipjes" id="stipjes">${slides.map((_, i) => `<span class="${i ? '' : 'aan'}"></span>`).join('')}</div>
    <div class="onder"><button class="knop licht" data-a="vorige" style="flex:.6">Vorige</button><button class="knop" data-a="volgende">Volgende</button></div></div>`;
  const sl = $('#slides'), stip = $$('#stipjes span'), volg = $('[data-a="volgende"]'), vor = $('[data-a="vorige"]');
  const index = () => Math.round(sl.scrollLeft / sl.clientWidth);
  const bij = () => {
    const i = index();
    stip.forEach((s, j) => s.classList.toggle('aan', j === i));
    volg.textContent = i === slides.length - 1 ? (eerste ? 'Open zaak 1' : 'Klaar') : 'Volgende';
    vor.style.display = i ? '' : 'none';
  };
  const klaar = () => {
    S.uitlegGezien = true; bewaar();
    if (eerste) ga('#/zaak/1'); else if (history.length > 1) history.back(); else ga('#/');   // terug naar waar je vandaan kwam
  };
  sl.addEventListener('scroll', () => requestAnimationFrame(bij), {passive: true});
  volg.onclick = () => { const i = index(); if (i >= slides.length - 1) klaar(); else sl.scrollTo({left: (i + 1) * sl.clientWidth, behavior: 'smooth'}); };
  vor.onclick = () => sl.scrollTo({left: Math.max(0, index() - 1) * sl.clientWidth, behavior: 'smooth'});
  $('[data-a="klaar"]').onclick = klaar;
  bij();
}

/* ---------------- spelregels ---------------- */
function toonRegels() {
  huidig = null;
  const iconen = l => `<span class="schema iconen">${l.map(dingIcoon).join('')}</span>`;
  const rand = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (r % 3 === 0 || c % 3 === 0) rand.push([r, c]);
  const regels = [
    [schema({pionnen: [[0, 1, 'Guus'], [1, 3, 'Romy', 1], [2, 0, 'Sjoerd'], [3, 2, 'Danielle']]}), 'Eén per rij en kolom', 'In elke rij en elke kolom is precies één persoon (het slachtoffer telt mee). Per tegel past maar één persoon.'],
    [schema({n: 2, vloer: 'gras', pionnen: [[1, 0, 'Peter']]}), 'Vloer', 'Op een lege tegel (vloer, gras, terras) kan altijd iemand staan.'],
    [iconen(['stoel', 'bed', 'kleed', 'ligbed']), 'Objecten met voetstapjes', 'Zoals een stoel, bank, bed, kleed, douche of zwembad: daar kan iemand op of in.'],
    [iconen(['kast', 'tafel', 'plant', 'koelkast']), 'Objecten zonder voetstapjes', 'Zoals een kast, tafel, plant of aanrecht: daar kan niemand staan.'],
    [schema({n: 3, dingen: dingOp('bank', 1, 0, 3), goed: [[1, 0], [1, 1], [1, 2]]}), 'Grote objecten', 'Die beslaan meerdere tegels. "Op de bank" of "aan het zwemmen" betekent: op een van de tegels van dat object.'],
    [schema({n: 3, dingen: dingOp('plant', 1, 1), goed: [[0, 1], [1, 0], [1, 2], [2, 1]]}), 'Vlak naast', 'Direct links, rechts, boven of onder een tegel van het object. Niet schuin, en niet erop.'],
    [schema({n: 4, dingen: dingOp('kast', 1, 1), goed: [[1, 0], [1, 2], [1, 3]]}), 'In dezelfde rij als de kast', 'De kast staat ergens in die rij. Een groot object telt mee in elke rij en kolom die het raakt.'],
    [schema({n: 4, pionnen: [[2, 1, 'Britt']], goed: [0, 1].flatMap(r => [0, 1, 2, 3].map(c => [r, c]))}), 'Ten noorden van', 'Ergens hoger op de kaart, niet per se in dezelfde kolom. Zuiden is lager, westen links, oosten rechts.'],
    [schema({n: 4, goed: rand}), 'Buitenrand en hoek', 'De buitenrand is de buitenste rijen en kolommen van de plattegrond. Een hoek is een van de vier hoektegels.'],
    [schema({n: 3, kamer: [[0, 0], [0, 1], [1, 0], [1, 1]], pionnen: [[0, 1, 'Romy', 1], [1, 0, 'Maik'], [2, 2, 'Jorn']]}), 'De moordenaar', 'De enige verdachte die in dezelfde ruimte was als het slachtoffer. Alle anderen hebben een alibi.'],
  ];
  app.innerHTML = `<main class="pagina">
    <div class="pagina-kop"><button class="ikoon" data-a="terug" aria-label="Terug">${icoon('terug')}</button><h2>Spelregels</h2></div>
    <div class="blok"><ul class="regel-lijst">${regels.map(([b, t, u]) => `<li>${b}<span><b>${t}</b>${u}</span></li>`).join('')}</ul></div>
    <div class="blok"><h3>Kaart lezen</h3><p>Donkere lijnen zijn muren. Buiten scheidt een heg of een hek de ruimtes. Een houten stuk in de muur is een deur, een blauw stuk een raam: dat is versiering, de grens blijft gewoon staan. Een zwembad in de tuin hoort bij de tuin. Boekenplankjes, vlaggetjes, bloemetjes en lijnen op de vloer nemen geen tegel in. Een rode stippellijn scheidt boven en beneden.</p></div>
    <div class="blok"><h3>Tip van de chef</h3><p>Elke zaak heeft precies één oplossing, zonder gokken. De zaken worden steeds lastiger.</p></div></main>`;
  $('[data-a="terug"]').onclick = () => history.length > 1 ? history.back() : ga('#/');
  scrollTo(0, 0);
}

/* ---------------- instellingen ---------------- */
function toonInstellingen() {
  huidig = null;
  const schakel = (k, ic, titel, uitleg, uit = false) => `<label class="schakel">${icoon(ic)}<span class="tekst">${titel}<small>${uitleg}</small></span>
    <span class="knopje"><input type="checkbox" data-k="${k}" ${S.inst[k] ? 'checked' : ''} ${uit ? 'disabled' : ''}><span></span></span></label>`;
  app.innerHTML = `<main class="pagina">
    <div class="pagina-kop"><button class="ikoon" data-a="terug" aria-label="Terug">${icoon('terug')}</button><h2>Instellingen</h2></div>
    <div class="blok">
      ${schakel('wegstrepen', 'raster', 'Automatisch wegstrepen', 'Rij en kolom van iemand die staat worden grijs.')}
      ${schakel('veelHulp', 'letop', 'Veel hulp', 'Een persoon wordt rood en je krijgt een melding zodra die niet klopt met een verklaring of regel.')}
      ${schakel('timer', 'klok', 'Tijd bijhouden', 'Toont hoe lang je over een zaak doet.')}
      ${schakel('geluid', 'geluid', 'Geluid', 'Korte geluidjes bij plaatsen en oplossen.')}
      ${schakel('trillen', 'tril', 'Trillen', kanTrillen ? 'Korte trilling bij tikken.' : 'Wordt door deze telefoon niet ondersteund (iPhone).', !kanTrillen)}
    </div>
    <div class="blok"><h3>Weergave</h3>
      <div class="segment" id="thema">${[['auto', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']].map(([k, t]) => `<button data-t="${k}" class="${S.inst.thema === k ? 'aan' : ''}">${t}</button>`).join('')}</div></div>
    <button class="knop licht gevaar" data-a="wis" style="width:100%">Alle voortgang wissen</button></main>`;
  $('[data-a="terug"]').onclick = () => history.length > 1 ? history.back() : ga('#/');
  scrollTo(0, 0);
  $$('input[data-k]').forEach(i => i.onchange = () => { S.inst[i.dataset.k] = i.checked; bewaar(); if (i.checked) { geluid('tik'); tril(10); } });
  $$('#thema button').forEach(b => b.onclick = () => { S.inst.thema = b.dataset.t; bewaar(); zetThema(); $$('#thema button').forEach(x => x.classList.toggle('aan', x === b)); });
  $('[data-a="wis"]').onclick = () => modal(`<h3>Alles wissen?</h3><p>Alle zaken, sterren en tijden worden gewist. Dit kan niet ongedaan worden gemaakt.</p>
    <div class="rij"><button class="knop licht" data-a="nee">Annuleren</button><button class="knop" data-a="ja">Wis alles</button></div>`, v => {
    v.querySelector('[data-a="nee"]').onclick = sluitModal;
    v.querySelector('[data-a="ja"]').onclick = () => { S.zaken = {}; delete S.laatst; kastScroll = 0; bewaar(); sluitModal(); toast('Alle voortgang is gewist.'); ga('#/'); };
  });
}

/* ---------------- start ---------------- */
zetThema();
toon();
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  // Nieuwe versie actief? Dan één keer herladen, zodat je meteen de nieuwste app ziet.
  const hadOud = !!navigator.serviceWorker.controller;
  let herladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadOud && !herladen) { herladen = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => { /* offline niet beschikbaar */ });
}
