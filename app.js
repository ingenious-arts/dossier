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
function zetThema() { document.documentElement.dataset.thema = S.inst.thema; }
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

/* ---------------- toast & modal ---------------- */
let toastTimer;
function toast(tekst, fout = false) {
  const t = $('#toast');
  t.textContent = tekst; t.classList.toggle('fout', fout); t.classList.add('zichtbaar');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('zichtbaar'), fout ? 3400 : 2400);
}
function modal(html, bijOpen) {
  const m = $('#modal');
  m.innerHTML = `<div class="venster" role="dialog" aria-modal="true">${html}</div>`;
  m.hidden = false;
  m.onclick = e => { if (e.target === m) sluitModal(); };
  if (bijOpen) bijOpen($('.venster', m));
}
function sluitModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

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
function toonKast() {
  huidig = null;
  const klaar = D.zaken.filter(z => S.zaken[z.nr] && S.zaken[z.nr].opgelost).length;
  const sterren = D.zaken.reduce((a, z) => a + (S.zaken[z.nr] && S.zaken[z.nr].opgelost ? sterrenVoor(S.zaken[z.nr]) : 0), 0);
  const items = D.zaken.map(z => {
    const st = S.zaken[z.nr], isOpen = open(z.nr);
    let status;
    if (st && st.opgelost) status = `<span class="sterren">${'★'.repeat(sterrenVoor(st))}${'☆'.repeat(3 - sterrenVoor(st))}</span><br>${S.inst.timer ? tijd(st.t) : 'gesloten'}`;
    else if (st && st.overgeslagen) status = 'overgeslagen';
    else if (!isOpen) status = '🔒';
    else if (st && (Object.keys(st.pl).length || st.x.length)) status = 'bezig';
    else status = 'nieuw';
    const cls = st && st.opgelost ? 'klaar' : (isOpen ? '' : 'dicht');
    return `<li><button class="zaak-kaartje ${cls}" data-nr="${z.nr}" aria-label="Zaak ${z.nr}: ${esc(z.titel)}">
      <span class="nr">${st && st.opgelost ? '✓' : z.nr}</span>
      <span class="info"><b>${esc(z.titel)}</b><small>${esc(z.locatie)} · <span class="moeilijk" aria-label="moeilijkheid ${z.sterren} van 5">${'●'.repeat(z.sterren)}${'○'.repeat(5 - z.sterren)}</span></small></span>
      <span class="status">${status}</span></button></li>`;
  }).join('');
  app.innerHTML = `<main class="pagina">
    <div class="kast-knoppen"><button class="ikoon" data-ga="#/uitleg" aria-label="Uitleg">?</button><button class="ikoon" data-ga="#/instellingen" aria-label="Instellingen">⚙︎</button></div>
    <div class="kast-kop"><div class="boven">Politie · Recherche</div><h1>Dossier M. Arts</h1>
      <div class="onder">${klaar} van de 25 zaken gesloten · ${sterren} ★</div>
      <div class="voortgang"><span style="width:${klaar / 25 * 100}%"></span></div></div>
    <ul class="zaken">${items}</ul></main>`;
  $$('[data-ga]').forEach(b => b.onclick = () => ga(b.dataset.ga));
  $$('.zaak-kaartje').forEach(b => b.onclick = () => {
    const nr = +b.dataset.nr;
    if (!open(nr)) { toast(`Sluit eerst zaak ${nr - 1}. Lukt dat niet? Na 3 tips mag je een zaak overslaan.`); tril(20); return; }
    ga(`#/zaak/${nr}`);
  });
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
  huidig = {nr, z, st, G: geheim(z), M: maakModel(z), gereedschap: null, zoom: 1, terug: [], sheetOpen: false};
  huidig.gereedschap = z.personen.find(p => !st.pl[p]) || z.personen[0];
  const kamers = [...new Set(z.kamers.join(''))];

  app.innerHTML = `<div class="zaak" id="zaak">
    <header class="balk">
      <button class="ikoon" data-a="kast" aria-label="Terug naar de dossierkast">‹</button>
      <div class="titel"><small>Zaak ${nr} · ${esc(z.locatie)}</small><b>${esc(z.titel)}</b></div>
      <span class="klok" id="klok" aria-label="tijd"></span>
      <button class="ikoon" data-a="menu" aria-label="Menu">⋯</button>
    </header>
    <div class="kaart-vak" id="vak">
      <div class="kaart-scroll" id="scroll"><div class="kaart" id="kaart">${z.svg}<svg class="laag" id="laag" viewBox="0 0 ${z.breedte} ${z.breedte}" aria-label="Plattegrond"></svg></div></div>
      <div class="stempel" id="stempel">Zaak gesloten</div>
      <div class="zoom"><button data-a="in" aria-label="Inzoomen">+</button><button data-a="uit" aria-label="Uitzoomen">−</button></div>
    </div>
    <div class="legenda" aria-label="Legenda">${z.legenda.map(l => `<span class="lg ${l.staan ? 'staan' : ''}">${l.svg}${esc(l.naam)}${l.staan ? `<span class="voet" aria-label="hier kan iemand staan">${D.voetjes}</span>` : ''}</span>`).join('')}</div>
    <div class="personen" id="personen" role="toolbar" aria-label="Kies een persoon"></div>
    <div class="sheet-ruimte"></div>
    <section class="sheet" id="sheet" aria-label="Verklaringen">
      <div class="greep" id="greep"><span class="streepje"></span><div class="kort" id="kort"></div></div>
      <div class="inhoud"><p class="verhaal">${esc(z.verhaal)}</p><ul class="verkl" id="verkl"></ul></div>
    </section>
    <nav class="acties" id="acties"></nav>
  </div>`;
  huidig.kamerNamen = kamers.map(k => z.kamerinfo[k].naam);

  $('[data-a="kast"]').onclick = () => ga('#/');
  $('[data-a="menu"]').onclick = zaakMenu;
  $('[data-a="in"]').onclick = () => zoom(huidig.zoom * 1.4);
  $('[data-a="uit"]').onclick = () => zoom(huidig.zoom / 1.4);
  $('#laag').addEventListener('click', tikKaart);
  knijpZoom($('#scroll'));
  sheetBediening();
  window.onresize = () => { pasKaart(); pasNamen(); };
  pasKaart();
  tekenAlles();
  startKlok();
  if (st.opgelost) $('#stempel').classList.add('zichtbaar');
}

function pasKaart() {
  if (!huidig) return;
  const vak = $('#vak'); if (!vak) return;
  const basis = Math.max(120, Math.min(vak.clientWidth - 8, vak.clientHeight - 8));
  $('#kaart').style.width = Math.round(basis * huidig.zoom) + 'px';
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
  // iOS Safari: voorkom dat de hele pagina inzoomt
  document.addEventListener('gesturestart', e => e.preventDefault());
}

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
  huidig.sheetOpen = openen;
  $('#sheet').classList.toggle('open', openen);
  tekenKort();
}

/* --- tekenen --- */
function tekenAlles() { tekenLaag(); tekenPersonen(); tekenVerklaringen(); tekenKort(); tekenActies(); }

function kleur(p) { return p === huidig.z.slachtoffer ? '#111' : D.personen[p].kleur; }
// Slachtoffer: zwart bolletje met een getekend wit kruis (geen kruisteken als letter: iPhones maken daar een paarse emoji van).
const KRUIS = '<svg class="kruis" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5v17M6 9h12" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>';
const kruisPad = (cx, cy, s) => `<path d="M${cx} ${cy - 8.5 * s}v${17 * s}M${cx - 6 * s} ${cy - 3 * s}h${12 * s}" fill="none" stroke="#fff" stroke-width="${3.4 * s}" stroke-linecap="round"/>`;
function letter(p) { return p === huidig.z.slachtoffer ? KRUIS : D.personen[p].letter; }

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
  const {z, st, G} = huidig, n = z.n, T = z.tegel, R = z.rand;
  const toonOplossing = st.opgelost;
  const pl = toonOplossing ? G.oplossing : st.pl;
  const o = [];
  // weggestreepte rijen/kolommen
  if (S.inst.wegstrepen && !toonOplossing) {
    const grijs = new Set();
    for (const p in pl) {
      const [r, c] = pl[p];
      for (let i = 0; i < n; i++) { if (i !== c) grijs.add(r + ',' + i); if (i !== r) grijs.add(i + ',' + c); }
    }
    for (const k of grijs) {
      const [r, c] = k.split(',').map(Number);
      o.push(`<rect x="${R + c * T}" y="${R + r * T}" width="${T}" height="${T}" fill="var(--grijs-tegel)"/>`);
    }
  }
  if (!toonOplossing) for (const k of st.x) {
    const [r, c] = k.split(',').map(Number), x = R + c * T, y = R + r * T;
    o.push(`<g stroke="#b3261e" stroke-width="7" stroke-linecap="round" opacity=".85"><line x1="${x + 30}" y1="${y + 30}" x2="${x + 70}" y2="${y + 70}"/><line x1="${x + 70}" y1="${y + 30}" x2="${x + 30}" y2="${y + 70}"/></g>`);
  }
  const slecht = S.inst.veelHulp && !toonOplossing ? conflicten() : new Map();
  for (const p in pl) {
    const [r, c] = pl[p], cx = R + c * T + T / 2, cy = R + r * T + T / 2;
    const gekozen = huidig.gereedschap === p && !toonOplossing;
    const rand = slecht.has(p) ? '#e3120b' : (gekozen ? 'var(--inkt)' : '#fff');
    o.push(`<circle cx="${cx}" cy="${cy}" r="31" fill="${kleur(p)}" stroke="${rand}" stroke-width="${gekozen || slecht.has(p) ? 8 : 4.5}"/>`
      + (p === huidig.z.slachtoffer ? kruisPad(cx, cy, 2.3)
        : `<text x="${cx}" y="${cy + 14}" font-size="40" font-weight="800" fill="#fff" text-anchor="middle" font-family="Helvetica, Arial, sans-serif">${letter(p)}</text>`));
    if (st.vast.includes(p) && !toonOplossing) o.push(`<circle cx="${cx + 24}" cy="${cy - 24}" r="12" fill="#d39b1c" stroke="#fff" stroke-width="3"/><text x="${cx + 24}" y="${cy - 18.5}" font-size="16" font-weight="800" fill="#fff" text-anchor="middle">★</text>`);
  }
  $('#laag').innerHTML = o.join('');
}

function tekenPersonen() {
  const {z, st} = huidig;
  const items = z.personen.map(p => `<button class="persoon ${huidig.gereedschap === p ? 'gekozen' : ''} ${st.pl[p] ? 'geplaatst' : ''}" data-p="${esc(p)}" aria-pressed="${huidig.gereedschap === p}" aria-label="${esc(p)}${p === z.slachtoffer ? ', slachtoffer' : ''}">
    <span class="bol" style="background:${kleur(p)}">${letter(p)}</span><span class="naam">${esc(p)}</span></button>`);
  items.push(`<button class="persoon weg ${huidig.gereedschap === '✕' ? 'gekozen' : ''}" data-p="✕" aria-pressed="${huidig.gereedschap === '✕'}" aria-label="Kruisje: tegel wegstrepen"><span class="bol">✕</span><span class="naam">Kruisje</span></button>`);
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
  if (f < 1) { const px = Math.max(7.5, Math.floor(10.5 * f * 10) / 10); namen.forEach(n => n.style.fontSize = px + 'px'); }
}
function kies(p) {
  if (huidig.st.opgelost) return;
  huidig.gereedschap = p; geluid('tik'); tril(8);
  tekenPersonen(); tekenLaag(); tekenVerklaringen(); tekenKort();
}

function zinVan(p) { return huidig.z.zinnen[p]; }
function tekenVerklaringen() {
  const {z} = huidig;
  const volgorde = [z.slachtoffer, ...z.personen.filter(p => p !== z.slachtoffer)];
  $('#verkl').innerHTML = volgorde.map(p => {
    const zin = zinVan(p);
    return `<li class="${p === z.slachtoffer ? 'slachtoffer' : ''} ${huidig.gereedschap === p ? 'gekozen' : ''}" data-p="${esc(p)}">
      <span class="bol" style="background:${kleur(p)}">${letter(p)}</span>
      <span><span class="wie">${esc(p)}</span>${p === z.slachtoffer ? ' <small>(slachtoffer)</small>' : ''}<br>${zin ? esc(zin) : '<span class="leeg">Geen verklaring. Zoek het zelf uit.</span>'}</span></li>`;
  }).join('');
  $$('#verkl li').forEach(li => li.onclick = () => { kies(li.dataset.p); zetSheet(false); });
}
function tekenKort() {
  const k = $('#kort'), p = huidig.gereedschap;
  if (huidig.sheetOpen) { k.innerHTML = '<span class="hint-open">Tik op een naam om die persoon te kiezen · ▼ sluiten</span>'; return; }
  if (huidig.st.opgelost) { k.innerHTML = `<span class="wie">Opgelost.</span> Motief: ${esc(huidig.z.motief)}`; return; }
  if (p && p !== '✕') {
    const zin = zinVan(p);
    k.innerHTML = `<span class="wie">${esc(p)}:</span> ${zin ? esc(zin.replace(new RegExp('^' + p + ' '), '')) : '<span class="hint-open">geen verklaring</span>'} <span class="hint-open">· ▲ alle verklaringen</span>`;
  } else {
    k.innerHTML = '<span class="wie">Kruisje:</span> tik op een tegel waar niemand kan zijn. <span class="hint-open">· ▲ verklaringen</span>';
  }
}
function tekenActies() {
  const {st} = huidig, a = $('#acties');
  if (st.opgelost) {
    const volgende = huidig.nr < 25;
    a.innerHTML = `<button data-a="kast2">Dossierkast</button>${volgende ? '<button class="hoofd" data-a="volgende">Volgende zaak ›</button>' : ''}`;
    a.querySelector('[data-a="kast2"]').onclick = () => ga('#/');
    if (volgende) a.querySelector('[data-a="volgende"]').onclick = () => ga(`#/zaak/${huidig.nr + 1}`);
    return;
  }
  const over = MAX_TIPS - st.tips;
  a.innerHTML = `<button class="klein" data-a="terug" aria-label="Ongedaan maken" ${huidig.terug.length ? '' : 'disabled'}>↶</button>
    <button data-a="tip" ${over ? '' : 'disabled'}>Tip <span class="teller">${over}</span></button>
    <button class="hoofd" data-a="beschuldig">Beschuldig</button>`;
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

function tikKaart(e) {
  const {z, st, M} = huidig;
  if (st.opgelost) return;
  const rect = e.currentTarget.getBoundingClientRect(), schaal = z.breedte / rect.width;
  const c = Math.floor(((e.clientX - rect.left) * schaal - z.rand) / z.tegel), r = Math.floor(((e.clientY - rect.top) * schaal - z.rand) / z.tegel);
  if (r < 0 || c < 0 || r >= z.n || c >= z.n) return;
  const sleutel = r + ',' + c, wie = Object.keys(st.pl).find(p => st.pl[p][0] === r && st.pl[p][1] === c);
  const g = huidig.gereedschap;
  if (!g) { toast('Kies eerst een persoon in de balk onder de legenda.'); return; }
  if (g === '✕') {
    if (wie) { toast(`Hier staat ${wie}. Haal ${wie} eerst weg.`); return; }
    momentopname();
    const i = st.x.indexOf(sleutel);
    if (i >= 0) st.x.splice(i, 1); else st.x.push(sleutel);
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
  st.pl[g] = [r, c];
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
  modal(`<h3>Tip van de chef</h3>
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
  st.pl[p] = [r, c]; st.vast.push(p); st.tips++;
  bewaar(); geluid('goed'); tril(30);
  huidig.gereedschap = z.personen.find(q => !st.pl[q]) || huidig.gereedschap;
  tekenAlles();
  toast(`De chef weet het zeker: ${p} was op ${kolomNaam(c)}${r + 1}.${wie ? ` ${wie} moet ergens anders staan.` : ''}`);
  if (st.tips >= MAX_TIPS && !st.overgeslagen) setTimeout(() => toast('Geen tips meer. Vast? Via ⋯ kun je deze zaak overslaan.'), 2600);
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
    <div class="label">De dader</div>
    <div class="keuzes" id="k-dader">${verdachten.map(p => `<button class="keuze ${p === dader ? 'aan' : ''}" data-v="${esc(p)}"><span class="bol" style="background:${kleur(p)}">${letter(p)}</span>${esc(p)}</button>`).join('')}</div>
    <div class="label">In de ruimte</div>
    <div class="keuzes" id="k-ruimte">${huidig.kamerNamen.map(k => `<button class="keuze ${k === ruimte ? 'aan' : ''}" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>
    <div class="rij"><button class="knop licht" data-a="nee">Nog niet</button><button class="knop" data-a="ja" ${dader && ruimte ? '' : 'disabled'}>Beschuldig</button></div>`, w => {
    const ja = w.querySelector('[data-a="ja"]');
    const groep = (id, zet) => $$(`#${id} .keuze`, w).forEach(b => b.onclick = () => {
      $$(`#${id} .keuze`, w).forEach(x => x.classList.remove('aan')); b.classList.add('aan'); zet(b.dataset.v); geluid('tik');
      ja.disabled = !(dader && ruimte);
    });
    groep('k-dader', x => dader = x); groep('k-ruimte', x => ruimte = x);
    w.querySelector('[data-a="nee"]').onclick = sluitModal;
    ja.onclick = () => controleer(dader, ruimte, w);
  });
}
function controleer(dader, ruimte, venster) {
  const {st, G} = huidig;
  if (dader === G.moordenaar && ruimte === G.moordkamer) {
    sluitModal();
    st.opgelost = true; bewaar(); stopKlok();
    geluid('goed'); tril([30, 50, 80]);
    huidig.gereedschap = null; zetSheet(false);
    tekenAlles();
    const s = $('#stempel'); s.classList.remove('zichtbaar'); void s.offsetWidth; s.classList.add('zichtbaar');
    setTimeout(uitslag, 1100);
  } else {
    st.fout++; bewaar();
    geluid('fout'); tril([40, 60, 40]);
    venster.classList.remove('schud'); void venster.offsetWidth; venster.classList.add('schud');
    toast(dader === G.moordenaar ? 'De dader klopt, maar de ruimte niet.' : 'Dat klopt niet, rechercheur. Kijk nog eens naar de verklaringen.', true);
  }
}
function uitslag() {
  const {z, st, nr} = huidig, s = sterrenVoor(st);
  modal(`<div class="uitslag"><h3>Zaak ${nr} gesloten</h3>
    <div class="groot">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div>
    <p><b>${esc(huidig.G.moordenaar)}</b> was met ${esc(z.slachtoffer)} in de ruimte <b>${esc(huidig.G.moordkamer)}</b>.</p>
    <p class="motief">Motief: ${esc(z.motief)}</p>
    <p>${S.inst.timer ? `Tijd: ${tijd(st.t)} · ` : ''}tips: ${st.tips} · foute beschuldigingen: ${st.fout}</p></div>
    <div class="rij"><button class="knop licht" data-a="kijk">Bekijk kaart</button>${nr < 25 ? '<button class="knop" data-a="volgende">Volgende zaak</button>' : '<button class="knop" data-a="kast">Dossierkast</button>'}</div>`, v => {
    v.querySelector('[data-a="kijk"]').onclick = sluitModal;
    const k = v.querySelector('[data-a="volgende"]') || v.querySelector('[data-a="kast"]');
    k.onclick = () => ga(nr < 25 ? `#/zaak/${nr + 1}` : '#/');
  });
}

function zaakMenu() {
  const {st} = huidig, magOverslaan = st.tips >= MAX_TIPS && !st.opgelost && !st.overgeslagen && huidig.nr < 25;
  modal(`<div class="menu-lijst">
    <button data-a="regels">📖 Spelregels</button>
    <button data-a="uitleg">❓ Uitleg van de app</button>
    ${st.opgelost ? '' : '<button data-a="wis">🧽 Kaart leegmaken</button>'}
    ${magOverslaan ? '<button data-a="sla">⏭ Zaak overslaan</button>' : ''}
    <button data-a="inst">⚙︎ Instellingen</button>
    <button data-a="sluit">Sluiten</button></div>`, v => {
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
function demoPersoon(l, naam, kl, extra = '') {
  return `<span class="persoon ${extra}"><span class="bol" style="background:${kl}">${l}</span><span class="naam">${naam}</span></span>`;
}
function miniKaart() {
  // 3x3 voorbeeld: één per rij en kolom
  const T = 44, cel = (r, c, inhoud = '') => `<rect x="${c * T}" y="${r * T}" width="${T}" height="${T}" fill="#f1e4c8" stroke="#bfae8f"/>${inhoud}`;
  const bol = (r, c, kl, l) => `<circle cx="${c * T + 22}" cy="${r * T + 22}" r="16" fill="${kl}" stroke="#fff" stroke-width="2.5"/>` + (l === '+' ? kruisPad(c * T + 22, r * T + 22, 1)
    : `<text x="${c * T + 22}" y="${r * T + 29}" font-size="18" font-weight="800" fill="#fff" text-anchor="middle" font-family="Helvetica">${l}</text>`);
  let s = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) s += cel(r, c);
  s += bol(0, 1, '#111', '+') + bol(1, 2, '#3d7bd8', 'G') + bol(2, 0, '#e07a5f', 'S');
  return `<svg viewBox="-2 -2 136 136" width="150" height="150">${s}<rect x="0" y="0" width="132" height="132" fill="none" stroke="#2f2a25" stroke-width="4"/></svg>`;
}
function toonUitleg() {
  huidig = null;
  const eerste = !S.uitlegGezien;
  const slides = [
    `<div class="beeld"><img src="iconen/icoon.svg" width="110" height="110" alt="" style="border-radius:24px;box-shadow:var(--schaduw)"></div>
     <h2>Welkom, rechercheur Arts</h2>
     <p>In 25 zaken is iemand vermoord. Op de plattegrond zoek je uit waar iedereen was en wie de dader is.</p>
     <p>Swipe naar links voor een korte uitleg.</p>`,
    `<div class="beeld">${miniKaart()}</div>
     <h2>De regels</h2>
     <ul><li>In elke <b>rij</b> en elke <b>kolom</b> staat precies één persoon. Het slachtoffer telt mee.</li>
     <li>Lees de <b>verklaringen</b>: daarin staat waar iemand was.</li>
     <li>De <b>dader</b> is de enige verdachte die in dezelfde ruimte was als het slachtoffer.</li></ul>`,
    `<div class="beeld"><span class="lg staan" style="font-size:16px">${(D.zaken[0].legenda.find(l => l.staan) || {}).svg || ''} bank <span class="voet">${D.voetjes}</span></span>
       &nbsp;<span class="lg" style="font-size:16px">${(D.zaken[0].legenda.find(l => !l.staan) || {}).svg || ''} aanrecht</span></div>
     <h2>De kaart lezen</h2>
     <ul><li>Op lege vloer kan iemand altijd staan.</li>
     <li>Objecten met <b>voetstapjes</b> in de legenda (stoel, bank, bed, zwembad) zijn ook een plek: zitten, liggen of zwemmen.</li>
     <li>Objecten zonder voetstapjes (kast, tafel, plant) zijn géén plek.</li>
     <li>Lijnen zijn muren of heggen. Plankjes, vlaggetjes en bloemetjes zijn alleen sfeer.</li></ul>`,
    `<div class="beeld"><div class="demo-balk">${demoPersoon(KRUIS, 'Romy', '#111', 'gekozen')}${demoPersoon('S', 'Sjoerd', '#e07a5f')}${demoPersoon('G', 'Guus', '#3d7bd8')}<span class="persoon weg"><span class="bol">✕</span><span class="naam">Kruisje</span></span></div></div>
     <h2>Iemand neerzetten</h2>
     <ul><li>Tik in de <b>balk onder de legenda</b> op een persoon.</li>
     <li>Tik daarna op een <b>tegel</b> op de kaart. Nog een keer tikken haalt de persoon weg.</li>
     <li>Met <b>✕ Kruisje</b> markeer je tegels waar niemand kan zijn.</li>
     <li><b>↶</b> maakt je laatste stap ongedaan.</li>
     <li>Wil je hulp? Bij <b>Instellingen</b> kun je rij en kolom van iemand die staat vanzelf grijs laten worden.</li>
     <li>Knijp of tik op <b>+</b> om in te zoomen.</li></ul>`,
    `<div class="beeld" style="font-size:44px">📋</div>
     <h2>Verklaringen</h2>
     <ul><li>Onderaan zie je steeds de verklaring van de persoon die je gekozen hebt.</li>
     <li>Schuif het paneel <b>omhoog</b> (of tik erop) om het verhaal en alle verklaringen te lezen.</li>
     <li>Tik op een naam om meteen die persoon te kiezen.</li></ul>`,
    `<div class="beeld" style="font-size:44px">⚖️</div>
     <h2>Beschuldigen</h2>
     <ul><li>Weet je het? Tik op <b>Beschuldig</b> en kies de dader en de ruimte.</li>
     <li>Vast? De <b>Tip</b> van de chef zet één persoon goed. Maximaal 3 per zaak, en elke tip kost een ster.</li>
     <li>Na 3 tips mag je een zaak overslaan via <b>⋯</b>.</li>
     <li>Je voortgang wordt op deze telefoon bewaard. Spelregels en deze uitleg vind je altijd terug via <b>⋯</b>.</li></ul>
     <p style="margin-top:12px"><b>Tip:</b> zet de app op je beginscherm, dan werkt hij ook zonder internet.</p>`,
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
    volg.textContent = i === slides.length - 1 ? (eerste ? 'Open het eerste dossier' : 'Klaar') : 'Volgende';
    vor.style.visibility = i ? 'visible' : 'hidden';
  };
  const klaar = () => { S.uitlegGezien = true; bewaar(); ga(eerste ? '#/zaak/1' : '#/'); };
  sl.addEventListener('scroll', () => requestAnimationFrame(bij), {passive: true});
  volg.onclick = () => { const i = index(); if (i >= slides.length - 1) klaar(); else sl.scrollTo({left: (i + 1) * sl.clientWidth, behavior: 'smooth'}); };
  vor.onclick = () => sl.scrollTo({left: Math.max(0, index() - 1) * sl.clientWidth, behavior: 'smooth'});
  $('[data-a="klaar"]').onclick = klaar;
  bij();
}

/* ---------------- spelregels ---------------- */
function toonRegels() {
  huidig = null;
  app.innerHTML = `<main class="pagina regels">
    <div class="pagina-kop"><button class="ikoon" data-a="terug" aria-label="Terug">‹</button><h2>Spelregels</h2></div>
    <div class="blok"><ol>
      <li><b>Eén per rij en kolom:</b> in elke rij en elke kolom is precies één persoon (het slachtoffer telt mee). Per tegel past maar één persoon.</li>
      <li><b>Vloer:</b> op een lege tegel (vloer, gras, terras) kan altijd iemand staan.</li>
      <li><b>Objecten met voetstapjes</b> in de legenda (zoals een stoel, bank, bed, kleed, douche of zwembad): daar kan iemand op of in.</li>
      <li><b>Objecten zonder voetstapjes</b> (zoals een kast, tafel, plant of aanrecht): daar kan niemand staan.</li>
      <li><b>Grote objecten</b> beslaan meerdere tegels. "Op de bank" of "aan het zwemmen" betekent: op een van de tegels van dat object.</li>
      <li><b>Vlak naast</b> betekent direct links, rechts, boven of onder een tegel van het object (niet schuin, en niet erop).</li>
      <li><b>In dezelfde rij als de kast</b> betekent dat de kast ergens in die rij staat. Een groot object telt mee in elke rij en kolom die het raakt.</li>
      <li><b>Ten noorden van</b> betekent ergens hoger op de kaart, niet per se in dezelfde kolom. Zuiden is lager, westen links, oosten rechts.</li>
      <li><b>Buitenrand:</b> de buitenste rijen en kolommen van de plattegrond. <b>Hoek:</b> een van de vier hoektegels.</li>
      <li><b>De moordenaar</b> is de enige verdachte die in dezelfde ruimte was als het slachtoffer. Alle anderen hebben een alibi.</li>
    </ol></div>
    <div class="blok"><b>Kaart lezen:</b> zwarte lijnen zijn muren. Buiten scheidt een heg of een hek de ruimtes. Een houten streepje in de muur is een deur, een blauw streepje een raam: dat is versiering, de grens blijft gewoon staan. Een zwembad in de tuin hoort bij de tuin. Boekenplankjes, vlaggetjes, bloemetjes en lijnen op de vloer nemen geen tegel in. Een rode stippellijn scheidt boven en beneden.</div>
    <div class="blok"><b>Tip van de chef:</b> elke zaak heeft precies één oplossing, zonder gokken. De zaken worden steeds lastiger.</div></main>`;
  $('[data-a="terug"]').onclick = () => history.length > 1 ? history.back() : ga('#/');
}

/* ---------------- instellingen ---------------- */
function toonInstellingen() {
  huidig = null;
  const schakel = (k, titel, uitleg, uit = false) => `<label class="schakel"><span class="tekst">${titel}<small>${uitleg}</small></span>
    <span class="knopje"><input type="checkbox" data-k="${k}" ${S.inst[k] ? 'checked' : ''} ${uit ? 'disabled' : ''}><span></span></span></label>`;
  app.innerHTML = `<main class="pagina">
    <div class="pagina-kop"><button class="ikoon" data-a="terug" aria-label="Terug">‹</button><h2>Instellingen</h2></div>
    <div class="blok">
      ${schakel('wegstrepen', 'Automatisch wegstrepen', 'Rij en kolom van iemand die staat worden grijs.')}
      ${schakel('veelHulp', 'Veel hulp', 'Een persoon wordt rood en je krijgt een melding zodra hij niet klopt met een verklaring of regel.')}
      ${schakel('timer', 'Tijd bijhouden', 'Toont hoe lang je over een zaak doet.')}
      ${schakel('geluid', 'Geluid', 'Korte geluidjes bij plaatsen en oplossen.')}
      ${schakel('trillen', 'Trillen', kanTrillen ? 'Korte trilling bij tikken.' : 'Wordt door deze telefoon niet ondersteund (iPhone).', !kanTrillen)}
    </div>
    <div class="blok"><div class="label" style="margin:0 0 8px">Weergave</div>
      <div class="segment" id="thema">${[['auto', 'Automatisch'], ['licht', 'Licht'], ['donker', 'Donker']].map(([k, t]) => `<button data-t="${k}" class="${S.inst.thema === k ? 'aan' : ''}">${t}</button>`).join('')}</div></div>
    <div class="blok"><button class="knop licht" data-a="wis" style="width:100%">Alle voortgang wissen</button></div></main>`;
  $('[data-a="terug"]').onclick = () => history.length > 1 ? history.back() : ga('#/');
  $$('input[data-k]').forEach(i => i.onchange = () => { S.inst[i.dataset.k] = i.checked; bewaar(); if (i.checked) { geluid('tik'); tril(10); } });
  $$('#thema button').forEach(b => b.onclick = () => { S.inst.thema = b.dataset.t; bewaar(); zetThema(); $$('#thema button').forEach(x => x.classList.toggle('aan', x === b)); });
  $('[data-a="wis"]').onclick = () => modal(`<h3>Alles wissen?</h3><p>Alle zaken, sterren en tijden worden gewist. Dit kan niet ongedaan worden gemaakt.</p>
    <div class="rij"><button class="knop licht" data-a="nee">Annuleren</button><button class="knop" data-a="ja">Wis alles</button></div>`, v => {
    v.querySelector('[data-a="nee"]').onclick = sluitModal;
    v.querySelector('[data-a="ja"]').onclick = () => { S.zaken = {}; bewaar(); sluitModal(); toast('Alle voortgang is gewist.'); ga('#/'); };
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
