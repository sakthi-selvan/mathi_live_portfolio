import { createScene } from './scene.js';
import { moonAt, eventEvening, describe } from './moon.js';
import { sing } from './voice.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const cfg = window.MATHI || {};
const ig = cfg.instagram || 'ranjith_mathi71';
const wa = (cfg.whatsapp || '').replace(/\D/g, '');

let world = null;
try { world = createScene($('#scene'), { still: matchMedia('(prefers-reduced-motion: reduce)').matches }); }
catch (e) { console.warn('3D scene unavailable, showing the plain sky instead.', e); }

// Scroll position as a float between [data-scene] sections
const offers = $('.offers');
const stops = $$('[data-scene]');
function onScroll() {
  if (!world) return;
  const o = offers.getBoundingClientRect(); world.setCovered(o.top <= 0 && o.bottom >= innerHeight); // nothing to draw behind the yellow section
  const mid = innerHeight / 2;
  const c = stops.map(el => { const r = el.getBoundingClientRect(); return el === stops[0] ? r.top + mid : r.top + Math.min(r.height / 2, innerHeight * .7); });
  let i = 0; while (i < c.length - 1 && c[i + 1] <= mid) i++;
  const next = c[i + 1];
  world.scrollTo(next === undefined ? i : i + Math.min(1, Math.max(0, (mid - c[i]) / (next - c[i]))));
}
const bar = $('.bar');
addEventListener('scroll', () => bar.classList.toggle('solid', scrollY > innerHeight * .7), { passive: true });
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();

// Tamil and Latin faces must be in before the lights can spell with them
Promise.all([document.fonts.load("800 200px Anek", 'வணக்கம்'), document.fonts.load("800 200px Anek", 'MATHI')]).catch(() => {}).then(() => world?.fontsReady());

// Headlines rise into view
const seen = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && e.target.classList.add('in')), { threshold: .35 });
$$('.rise').forEach(el => seen.observe(el));

// Playing the moon
let n = 0;
const play = i => {
  sing(i); world?.pulse();
  const b = $(`[data-note="${i}"]`); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), 260);
};
$$('[data-note]').forEach(b => b.addEventListener('click', () => play(+b.dataset.note)));
const free = t => !t.closest('a,button,input,select,textarea,label,form,.reel,.offers,footer,header');
addEventListener('click', e => { if (world && free(e.target) && world.hit(e.clientX, e.clientY)) play([0, 1, 2, 3, 4, 3, 2, 1][n++ % 8]); });
addEventListener('pointermove', e => {
  if (!world || e.pointerType !== 'mouse') return;
  world.point(e.clientX, e.clientY);
  document.body.style.cursor = free(e.target) && world.hit(e.clientX, e.clientY) ? 'pointer' : '';
}, { passive: true });

// Prices
$$('[data-price]').forEach(el => { const p = cfg.prices?.[el.dataset.price]; if (p) el.textContent = p; });

// Booking
const form = $('#form'), msg = $('#msg'), note = $('#note');
const iso = d => new Date(d.getTime() + 5.5 * 36e5).toISOString().slice(0, 10);
form.date.min = iso(new Date());
form.date.value = iso(new Date(Date.now() + 30 * 864e5));
const NEED = { 'Host and sing': 'someone to host and sing', 'Host only': 'a host', 'Sing only': 'a singer', 'Song by voice note': 'a song by voice note' };
const FOR = { 'Birthday': 'a birthday', 'College event': 'a college event', 'Office function': 'an office function', 'Wedding or reception': 'a wedding or reception', 'Temple or village festival': 'a temple or village festival', 'Something else': 'an event' };
let spell;
function update() {
  const v = form.date.value, when = v ? eventEvening(v) : null, ok = when && !isNaN(when);
  if (ok) { const m = moonAt(when); world?.setPhase(m.phase); $('#phase').textContent = describe(m); }
  else $('#phase').textContent = 'Pick a date to see it.';
  const day = ok ? when.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : 'a date we can fix together';
  const town = form.town.value.trim(), who = form.who.value.trim();
  clearTimeout(spell);
  const sky = [...who].slice(0, 22).join('') || (ok ? when.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }).toUpperCase() : 'MATHI');
  spell = setTimeout(() => world?.setName(sky), spell === undefined ? 0 : 450);
  msg.value = `Hi Ranjith, I need ${NEED[form.need.value]} for ${FOR[form.occasion.value]}${town ? ' in ' + town : ''} on ${day}. Are you free, and what would it cost?${who ? '\n' + who : ''}`;
}
form.addEventListener('input', update); update();
$$('[data-pick]').forEach(a => a.addEventListener('click', () => { form.need.value = a.dataset.pick; update(); }));

if (wa) { $('#send').textContent = 'Send on WhatsApp'; note.textContent = 'WhatsApp opens with your message typed. You press send.'; }
form.addEventListener('submit', async e => {
  e.preventDefault();
  if (wa) { window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg.value)}`, '_blank', 'noopener'); return; }
  let copied = false;
  try { await navigator.clipboard.writeText(msg.value); copied = true; }
  catch { msg.focus(); msg.select(); try { copied = document.execCommand('copy'); } catch { /* shown below */ } }
  note.textContent = copied ? 'Message copied. Paste it into the Instagram chat and send.' : 'Copy the message above, then paste it into the Instagram chat.';
  window.open(`https://ig.me/m/${ig}`, '_blank', 'noopener');
});
$('#ig').href = `https://www.instagram.com/${ig}/`; $('#ig').textContent = `@${ig} on Instagram`;
