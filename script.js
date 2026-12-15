const API = location.protocol === 'file:' ? 'http://localhost:8000' : '';

// ---- Form definition (edit labels here) -------------------------------
const NUM = [
  {k:'Age', l:'Age', u:' yrs', min:1, max:100, step:1, v:35},
  {k:'BMI', l:'BMI', u:'', min:12, max:50, step:.1, v:24.5},
  {k:'Blood_Pressure', l:'Blood pressure', u:' mmHg', min:70, max:200, step:1, v:120},
  {k:'Cholesterol', l:'Cholesterol', u:' mg/dL', min:120, max:320, step:1, v:200},
  {k:'Glucose_Level', l:'Glucose', u:' mg/dL', min:60, max:250, step:1, v:100},
  {k:'Heart_Rate', l:'Heart rate', u:' bpm', min:40, max:140, step:1, v:73},
  {k:'Sleep_Hours', l:'Sleep per night', u:' h', min:0, max:14, step:.5, v:7},
  {k:'Exercise_Hours', l:'Exercise per week', u:' h', min:0, max:20, step:.5, v:3},
  {k:'Water_Intake', l:'Water per day', u:' L', min:0, max:8, step:.1, v:2.5},
  {k:'Stress_Level', l:'Stress level', u:' / 10', min:0, max:10, step:1, v:4},
];
// Levels map to 0 / 1 / 2 in the model
const SEG = [
  {k:'Smoking', l:'Smoking', o:['None','Some','Heavy']},
  {k:'Alcohol', l:'Alcohol', o:['None','Some','Heavy']},
  {k:'Diet', l:'Diet quality', o:['Poor','Average','Good']},
  {k:'MentalHealth', l:'Mental wellbeing', o:['Poor','Average','Good']},
  {k:'PhysicalActivity', l:'Daily activity', o:['Low','Moderate','High']},
  {k:'MedicalHistory', l:'Medical history', o:['None','Minor','Major']},
  {k:'Allergies', l:'Allergies', o:['None','Mild','Severe']},
];
const CHIPS = [
  {k:'Diet_Type', l:'Diet type', o:['Non-Vegetarian','Vegetarian','Vegan']},
  {k:'Blood_Group', l:'Blood group', o:['A','B','AB','O']},
];
const state = {};
const $ = id => document.getElementById(id);

// ---- Build UI -----------------------------------------------------------
function fmt(f, v){ return (f.step < 1 ? (+v).toFixed(1) : v) + f.u; }
NUM.forEach(f => {
  state[f.k] = f.v;
  const d = document.createElement('div'); d.className = 'f';
  d.innerHTML = `<label for="${f.k}">${f.l}<b id="${f.k}_v"></b></label>
    <input type="range" id="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${f.v}">`;
  $('sliders').append(d);
  const inp = d.querySelector('input');
  const sync = () => {
    state[f.k] = +inp.value;
    $(f.k + '_v').textContent = fmt(f, inp.value);
    inp.style.setProperty('--p', (inp.value - f.min) / (f.max - f.min) * 100 + '%');
  };
  inp.addEventListener('input', sync); sync();
});

function group(host, cfg, cls, init, valueOf){
  cfg.forEach(f => {
    state[f.k] = init(f);
    const d = document.createElement('div');
    d.innerHTML = `<label style="font-size:.85rem;color:var(--muted);display:block;margin-bottom:8px">${f.l}</label><div class="${cls}"></div>`;
    host.append(d);
    f.o.forEach((name, i) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
      b.dataset.k = f.k; b.dataset.v = valueOf(name, i);
      b.className = state[f.k] == b.dataset.v ? 'on' : '';
      b.onclick = () => pick(b, f.k, b.dataset.v, valueOf(name, i));
      d.querySelector('.' + cls).append(b);
    });
  });
}
function pick(btn, k, raw, val){
  state[k] = val;
  btn.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === btn));
}
group($('segs'), SEG, 'seg', () => 1, (n, i) => i);
group($('chips'), CHIPS, 'chipset', f => f.o[0], n => n);

// ---- Entrance: one orchestrated reveal ----------------------------------
document.querySelectorAll('.card').forEach((c, i) => { c.classList.add('reveal'); c.style.animationDelay = i * 120 + 'ms'; });

// ---- Mouse glow + subtle tilt on the result card ------------------------
const glow = $('glow'), result = $('result');
addEventListener('pointermove', e => { glow.style.left = e.clientX + 'px'; glow.style.top = e.clientY + 'px'; });
result.addEventListener('pointermove', e => {
  const r = result.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
  result.style.transform = `perspective(800px) rotateY(${x * 6}deg) rotateX(${-y * 6}deg)`;
});
result.addEventListener('pointerleave', () => result.style.transform = '');

// ---- Helpers ------------------------------------------------------------
function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 4500); }
function countUp(el, to, ms = 1600){
  const t0 = performance.now();
  (function tick(t){
    const p = Math.min((t - t0) / ms, 1), e = 1 - Math.pow(1 - p, 4);
    el.textContent = (to * e).toFixed(1);
    if (p < 1) requestAnimationFrame(tick);
  })(t0);
}
function applyUI(){
  document.querySelectorAll('input[type=range]').forEach(i => { i.value = state[i.id]; i.dispatchEvent(new Event('input')); });
  document.querySelectorAll('.seg button,.chipset button').forEach(b => b.classList.toggle('on', state[b.dataset.k] == b.dataset.v));
}

// ---- Result display -----------------------------------------------------
const MSG = {
  Low: 'Your inputs point to a lower estimated risk. Keep up the habits that got you here.',
  Moderate: 'Your risk looks moderate. Small changes in sleep, activity or stress could help.',
  High: 'Your inputs point to a higher estimated risk. Consider a check-up with your doctor.',
};
function show(d){
  const pct = d.risk_probability * 100;
  const col = d.risk_level === 'Low' ? '#2de2c4' : d.risk_level === 'Moderate' ? '#ffc247' : '#ff5d73';
  document.documentElement.style.setProperty('--risk', col);
  $('bar').style.strokeDashoffset = 100 - pct;
  countUp($('pct'), pct);
  $('verdict').textContent = d.risk_level + ' risk';
  $('msg').textContent = MSG[d.risk_level];
  const p0 = (d.probabilities['0'] ?? 1 - d.risk_probability) * 100, p1 = d.risk_probability * 100;
  $('p0').style.width = p0 + '%'; $('p1').style.width = p1 + '%';
  $('v0').textContent = p0.toFixed(1) + '%'; $('v1').textContent = p1.toFixed(1) + '%';
  result.classList.remove('done', 'pulse'); void result.offsetWidth; result.classList.add('done', 'pulse');
  if (innerWidth < 940) result.scrollIntoView({behavior: 'smooth', block: 'center'});
}

// ---- Submit -------------------------------------------------------------
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('go');
  const r = document.createElement('span'); r.className = 'rip';
  r.style.cssText = 'width:60px;height:60px;left:calc(50% - 30px);top:calc(50% - 30px)'; btn.append(r); setTimeout(() => r.remove(), 600);
  btn.classList.add('busy'); btn.disabled = true;
  try {
    const res = await fetch(API + '/predict', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(state)});
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const first = Array.isArray(err.detail) ? err.detail[0] : null;
      throw new Error(first ? `${first.loc.slice(-1)}: ${first.msg}` : 'The server rejected the request.');
    }
    show(await res.json());
  } catch (err) {
    toast(err instanceof TypeError ? 'Cannot reach the server. Start it with: uvicorn main:app --reload' : err.message);
  } finally { btn.classList.remove('busy'); btn.disabled = false; }
});

$('sample').onclick = () => {
  Object.assign(state, {Age:58, BMI:29.5, Blood_Pressure:152, Cholesterol:201, Glucose_Level:104, Heart_Rate:77, Sleep_Hours:5, Exercise_Hours:1, Water_Intake:1.2, Stress_Level:8,
    Smoking:2, Alcohol:1, Diet:0, MentalHealth:0, PhysicalActivity:0, MedicalHistory:1, Allergies:0, Diet_Type:'Non-Vegetarian', Blood_Group:'O'});
  applyUI();
};
$('reset').onclick = () => {
  NUM.forEach(f => state[f.k] = f.v); SEG.forEach(f => state[f.k] = 1); state.Diet_Type = 'Non-Vegetarian'; state.Blood_Group = 'A';
  applyUI();
  $('bar').style.strokeDashoffset = 100; $('pct').textContent = '--'; $('verdict').textContent = 'Waiting for data';
  $('msg').innerHTML = 'Fill in the form and press <b>Check my risk</b>.';
  ['p0','p1'].forEach(i => $(i).style.width = 0); $('v0').textContent = $('v1').textContent = '–';
  document.documentElement.style.setProperty('--risk', '#2de2c4');
};
