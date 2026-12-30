const $ = s => document.querySelector(s);
const KEY = 'rutinku.v1';
const defaults = () => ({days:{}, debts:[], settings:{dinner17:'17:15',weekend:'08:00',theme:'auto',pulang:'17',sound:false}, fired:{}});
let db = defaults();
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) db = {...db,...s,settings:{...db.settings,...s.settings}}; } catch(e){}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch(e){ $('#banner').hidden=false; $('#banner').textContent='Data gagal disimpan. Cek ruang penyimpanan atau mode privat.'; } };

// WIB = UTC+7 tanpa DST, tidak bergantung pada zona waktu perangkat
function wib(){
  const d = new Date(Date.now()+7*36e5);
  return {key:d.toISOString().slice(0,10), min:d.getUTCHours()*60+d.getUTCMinutes(), sec:d.getUTCSeconds(), d};
}
db.settings.tpl = cleanTemplate(db.settings.tpl);
const T = () => db.settings.tpl;
const day = k => db.days[k] || (db.days[k] = {checks:{},gear:{},sets:0,jog:false,pr:false,libur:false,pulang:db.settings.pulang,symptoms:[],stopped:false});
const opts = k => ({...db.settings, ...(db.days[k]||{}), pulang:(db.days[k]||{}).pulang || db.settings.pulang});
const schedule = k => buildSchedule(k, opts(k));
const el = (tag,props={},...kids) => { const n = Object.assign(document.createElement(tag),props); n.append(...kids); return n; };
const checkRow = (label,on,fn) => { const i = el('input',{type:'checkbox',checked:!!on}); i.onchange=()=>{fn(i.checked);save();render();}; return el('label',{className:'check'},i,el('span',{textContent:label})); };

/* ---------- streak ---------- */
function complete(k){
  const r = db.days[k]; if (!r) return false;
  const items = schedule(k).filter(b=>b.check && b.id!=='olahraga');
  const done = items.filter(b=>r.checks[b.id]).length;
  const ex = exerciseFor(k,T());
  const exOk = ex.type==='rest' || r.sets>=2 || r.stopped; // berhenti karena gejala tidak memutus streak
  return done >= Math.ceil(items.length*0.8) && exOk;
}
function streak(today){
  let n = complete(today)?1:0;
  for (let k=addDays(today,-1); complete(k); k=addDays(k,-1)) n++;
  return n;
}

/* ---------- render ---------- */
let shownKey, shownMin;
function render(){
  const {key,min} = wib(), r = day(key), S = schedule(key), d = dow(key);
  const weekend = d===0||d===6, school = !weekend && !r.libur, ex = exerciseFor(key,T());
  shownKey=key; shownMin=min;
  $('#tanggal').textContent = new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(new Date());
  $('#streak').textContent = `🔥 ${streak(key)} hari`;
  if (key>PROGRAM_END){ $('#banner').hidden=false; $('#banner').textContent='Program 2027 selesai. Unduh cadangan datamu di menu Atur.'; }

  $('#pulangSeg').hidden = !school;
  document.querySelectorAll('[data-pulang]').forEach(b=>b.classList.toggle('on', b.dataset.pulang===r.pulang));
  $('#prWrap').hidden = weekend || !onDay(T().hariKegiatan,d);
  $('#sapa').textContent = T().nama ? `Halo, ${T().nama}` : '';
  $('#pr').checked = r.pr; $('#libur').checked = r.libur; $('#libur').parentElement.hidden = weekend;

  const home = school && r.pulang==='15';
  const gear = ex.type==='rest' ? (school?['Air minum','Camilan']:[])
    : school && !home ? ['Baju ganti','Handuk kecil','Air minum','Camilan']
    : home ? ['Air minum','Camilan','Baju ganti (di rumah)','Handuk kecil (di rumah)'] : ['Handuk kecil','Air minum','Camilan'];
  $('#gearCard').hidden = !gear.length;
  $('#gear').replaceChildren(...gear.map(g=>{const id=g.split(' (')[0]; return checkRow(g,r.gear[id],v=>r.gear[id]=v);}));

  const items = S.filter(b=>b.check && b.id!=='olahraga');
  $('#checklist').replaceChildren(...items.map(b=>checkRow(`${fmt(b.start)} · ${b.title}`,r.checks[b.id],v=>r.checks[b.id]=v)));
  $('#count').textContent = `${items.filter(b=>r.checks[b.id]).length}/${items.length} · streak butuh 80%${ex.type==='rest'?'':' + min. 2 set'}`;

  $('#timeline').replaceChildren(...S.map(b=>el('li',{className: min>=b.end?'past':min>=b.start?'on':''},
    el('time',{textContent:`${fmt(b.start)}–${b.end===1440?'24.00':fmt(b.end)}`}), el('span',{textContent:b.title}))));

  renderExercise(r,ex);
  renderStudy(r,d,key);
  $('#dinner17').value=db.settings.dinner17; $('#weekend').value=db.settings.weekend; $('#theme').value=db.settings.theme;
  tickView();
}

function renderExercise(r,ex){
  $('#exTitle').textContent = ex.name;
  const body = $('#exBody');
  if (ex.type==='rest'){ body.replaceChildren(el('p',{textContent:'Tidak ada target set. Peregangan ringan kalau badan mau.'})); return; }
  const list = el('ul',{}, ...ex.moves.map(m=>el('li',{textContent:m})));
  const sets = el('div',{className:'sets'}, ...[1,2,3].map(n=>{
    const b = el('button',{textContent:`Set ${n} ${r.sets>=n?'✓':''}`, className:r.sets>=n?'on':''});
    b.onclick=()=>{ r.sets = r.sets===n ? n-1 : n; save(); render(); }; return b;
  }));
  const kids = [list,sets,el('p',{className:'muted',textContent: r.sets>=3?'3 set selesai. Lanjut pendinginan.':r.sets===2?'2 set sudah cukup dan streak aman. Set ke-3 opsional.':'Mulai dengan 2 set. Naik ke 3 set bertahap saat badan siap.'})];
  if (ex.type==='lower') kids.push(checkRow('Jogging santai 3–5 km (pace 9–10 menit/km)',r.jog,v=>r.jog=v));
  if (r.stopped) kids.push(el('p',{textContent:'Kamu berhenti karena gejala. Streak tetap aman.'}));
  body.replaceChildren(...kids);
}

function renderStudy(r,d,key){
  const b = schedule(key).find(x=>x.id==='belajar');
  $('#fokus').textContent = `${fmt(b.start)}–${fmt(b.end)} · ${b.title}. ${b.detail}`;
  const open = db.debts.filter(x=>!x.done);
  $('#debts').replaceChildren(...(open.length ? open.map(x=>el('li',{},checkRow(`${x.date}: ${x.topic}`,false,()=>x.done=true))) : [el('li',{textContent:'Tidak ada utang. 👍'})]));
  $('#prio').replaceChildren(...[1,2,3,4,5].map(i=>el('li',{textContent:`${HARI[i]}: ${T()['p'+i]}`})));
}

function tickView(){
  const {min,sec,d,key} = wib(), S = schedule(key);
  $('#jam').textContent = d.toISOString().slice(11,19).replace(/:/g,'.');
  const i = S.findIndex(b=>min>=b.start && min<b.end), cur = S[i];
  let nxt = S[i+1], offset = 0;
  if (!nxt || (cur.title==='Tidur' && min>720)){ nxt = schedule(addDays(key,1)).find(b=>b.id==='bangun'); offset=1440; }
  $('#now').textContent = cur.title;
  $('#nowDetail').textContent = cur.detail;
  $('#progress').style.width = ((min*60+sec-cur.start*60)/((cur.end-cur.start)*60)*100)+'%';
  const left = (nxt.start+offset)*60 - (min*60+sec);
  const p = n => String(n).padStart(2,'0');
  $('#next').textContent = `Berikutnya: ${nxt.title} (${fmt(nxt.start)}) dalam ${p(Math.floor(left/3600))}:${p(Math.floor(left/60)%60)}:${p(left%60)}`;
  const t = db.settings.theme;
  const dark = t==='dark' || (t==='auto' && (min>=hm(T().tidur)-30 || min<hm(T().bangun)+90));
  document.documentElement.dataset.theme = dark?'dark':'light';
  $('meta[name=theme-color]').content = dark?'#0c100f':'#0f766e';
}

/* ---------- suara & notifikasi ---------- */
let ac, ringer;
function unlockAudio(){
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = ac || new C(); if (ac.state!=='running') ac.resume().then(status,()=>{});
}
function chime(){
  if (!ac) return;
  [523.25,659.25,783.99].forEach((f,i)=>{
    const o=ac.createOscillator(), g=ac.createGain(), t=ac.currentTime+i*0.35;
    o.type='sine'; o.frequency.value=f;
    g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.25,t+0.05); g.gain.exponentialRampToValueAtTime(0.0001,t+1.2);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t+1.3);
  });
}
async function notify(title,body){
  if (!('Notification' in window) || Notification.permission!=='granted') return;
  const o = {body,icon:'icon-192.png',tag:'rutinku',renotify:true};
  try {
    const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
    if (reg) await reg.showNotification(title,o); else new Notification(title,o);
  } catch(e){}
}
function alarm(title,body,repeat){
  $('#mTitle').textContent=title; $('#mBody').textContent=body||'Saatnya pindah aktivitas.'; $('#modal').hidden=false;
  clearInterval(ringer);
  if (db.settings.sound){
    chime(); let n=0;
    if (repeat) ringer=setInterval(()=>{ chime(); if(++n>=20) clearInterval(ringer); },3000);
  }
  notify(title,body);
}
$('#mClose').onclick = () => { $('#modal').hidden=true; clearInterval(ringer); };

function checkAlarms(){
  const {key,min} = wib();
  if (key>PROGRAM_END) return;
  const S = schedule(key), events = [];
  for (const b of S) if (b.alarm) events.push([b.start,b.id,b.title,b.detail,b.id==='bangun']);
  events.push([hm(T().tidur)-15,'redup','15 menit lagi tidur','Rapikan buku, siapkan perlengkapan besok.']);
  const x = S.find(b=>b.id==='olahraga');
  if (exerciseFor(key,T()).type!=='rest' && !day(key).stopped){
    for (let t=x.start+20;t<x.end;t+=20) events.push([t,'air','Minum air dulu','Beberapa teguk. Kalau pusing, berhenti.']);
    events.push([x.end-10,'dingin','Waktunya pendinginan','Turunkan tempo bertahap, lalu peregangan.']);
  }
  for (const [t,id,title,body,repeat] of events){
    const k = `${key}|${t}|${id}`;
    if (min>=t && min<t+3 && !db.fired[k]){
      db.fired = Object.fromEntries(Object.entries(db.fired).filter(([f])=>f.startsWith(key)));
      db.fired[k]=1; save(); alarm(title,body,repeat);
    }
  }
}
function status(){
  const n = 'Notification' in window ? {granted:'aktif',denied:'diblokir (ubah di pengaturan situs browser)',default:'belum diizinkan'}[Notification.permission] : 'tidak didukung di browser ini (iPhone: pasang ke Layar Utama dulu)';
  const s = !db.settings.sound ? 'belum diaktifkan' : ac && ac.state==='running' ? 'aktif' : 'ketuk layar sekali untuk menyalakan lagi';
  $('#alarmStatus').textContent = `Suara: ${s}. Notifikasi: ${n}.`;
}
$('#enable').onclick = async () => {
  unlockAudio(); db.settings.sound=true; save(); chime();
  if ('Notification' in window) { try { await Notification.requestPermission(); } catch(e){} }
  status();
};
$('#test').onclick = () => { unlockAudio(); const was=db.settings.sound; db.settings.sound=true; alarm('Uji alarm','Kalau terdengar, suaranya berfungsi.'); db.settings.sound=was; };
document.addEventListener('pointerdown', ()=>{ if (db.settings.sound) unlockAudio(); });

let lock;
async function keepAwake(){
  try {
    if ($('#awake').checked && document.visibilityState==='visible') lock = await navigator.wakeLock.request('screen');
    else if (lock) { await lock.release(); lock=null; }
  } catch(e){ $('#awake').checked=false; }
}
$('#awake').onchange = keepAwake;

/* ---------- kontrol ---------- */
const change = fn => { fn(day(wib().key)); save(); render(); };
document.querySelectorAll('[data-pulang]').forEach(b=>b.onclick=()=>change(r=>{ r.pulang=b.dataset.pulang; db.settings.pulang=r.pulang; }));
$('#libur').onchange = e => change(r=>r.libur=e.target.checked);
$('#pr').onchange = e => change(r=>{
  const k = wib().key; r.pr = e.target.checked;
  const old = db.debts.find(x=>x.date===k);
  if (r.pr && !old) db.debts.push({date:k,topic:T()['p'+dow(k)]||'Sesi UTBK',done:false});
  if (!r.pr) db.debts = db.debts.filter(x=>x.date!==k || x.done);
  delete r.checks.belajar;
});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));
  document.querySelectorAll('[data-tab]').forEach(s=>s.hidden=s.dataset.tab!==b.dataset.go);
  status(); scrollTo(0,0);
});
document.querySelectorAll('#symChips button').forEach(b=>b.onclick=()=>b.classList.toggle('on'));
$('#symAdd').onclick = () => {
  const picked = [...document.querySelectorAll('#symChips .on')];
  const text = [...picked.map(b=>b.textContent), $('#symText').value.trim()].filter(Boolean).join(', ');
  if (!text) return;
  change(r=>{ r.symptoms.push({t:fmt(wib().min),text}); r.stopped=true; });
  picked.forEach(b=>b.classList.remove('on')); $('#symText').value='';
  $('#symAlert').hidden=false; showLog(); if (db.settings.sound) chime();
};
function showLog(){
  const all = Object.entries(db.days).flatMap(([k,r])=>r.symptoms.map(s=>`${k} ${s.t} · ${s.text}`)).sort().reverse().slice(0,10);
  $('#symLog').replaceChildren(...all.map(t=>el('li',{textContent:t})));
}
$('#dinner17').onchange = e => { if(e.target.value){ db.settings.dinner17=e.target.value; save(); render(); } };
$('#weekend').onchange = e => { if(e.target.value){ db.settings.weekend=e.target.value; save(); render(); } };
$('#theme').onchange = e => { db.settings.theme=e.target.value; save(); tickView(); };

/* ---------- ekspor / impor ---------- */
function download(name,type,text){
  const a = el('a',{href:URL.createObjectURL(new Blob([text],{type})),download:name});
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
$('#export').onclick = () => download(`rutinku-cadangan-${wib().key}.json`,'application/json',JSON.stringify(db));
$('#import').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!d.days || !d.settings || !Array.isArray(d.debts)) throw 0;
    d.settings.tpl = cleanTemplate(d.settings.tpl);
    if (!confirm('Ganti semua data di HP ini dengan isi cadangan?')) return;
    db = {...defaults(),...d}; save(); fillTemplate(); render(); showLog();
  } catch(x){ alert('File cadangan tidak valid.'); }
};
function makeICS(){
  const code=['SU','MO','TU','WE','TH','FR','SA'];
  const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rutinku//ID','CALSCALE:GREGORIAN',
    'BEGIN:VTIMEZONE','TZID:Asia/Jakarta','BEGIN:STANDARD','DTSTART:19700101T000000','TZOFFSETFROM:+0700','TZOFFSETTO:+0700','TZNAME:WIB','END:STANDARD','END:VTIMEZONE'];
  const groups = {};
  for (let i=0;i<7;i++){ // minggu pertama program
    const k = addDays(PROGRAM_START,i);
    for (const b of buildSchedule(k,{...db.settings,pr:false,libur:false})){
      if (!b.alarm) continue;
      const g = groups[`${b.id}|${b.start}|${b.end}|${b.title}`] ||= {b,first:k,days:[]};
      g.days.push(code[dow(k)]);
    }
  }
  const t = m => String(Math.floor(m/60)).padStart(2,'0')+String(m%60).padStart(2,'0')+'00';
  Object.values(groups).forEach(({b,first,days},n)=>{
    const date = first.replace(/-/g,'');
    out.push('BEGIN:VEVENT',`UID:rutinku-${n}-${b.id}@local`,'DTSTAMP:20261230T000000Z',
      `DTSTART;TZID=Asia/Jakarta:${date}T${t(b.start)}`,`DTEND;TZID=Asia/Jakarta:${date}T${t(b.end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${days.join(',')};UNTIL=20271231T165959Z`,`SUMMARY:${b.title.replace(/([,;])/g,'\\$1')}`,
      'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Pengingat Rutinku','TRIGGER:PT0M','END:VALARM','END:VEVENT');
  });
  out.push('END:VCALENDAR'); return out.join('\r\n');
}
$('#ics').onclick = () => download('rutinku-2027.ics','text/calendar',makeICS());

/* ---------- template ---------- */
const LABEL = {nama:'Nama',sekolah:'Nama sekolah',bangun:'Bangun',sarapan:'Sarapan',berangkat:'Berangkat',siang:'Makan siang',malam:'Makan malam',tidur:'Tidur',
  kegiatan:'Nama kegiatan sore',hariKegiatan:'Hari kegiatan (Senin–Jumat)',mulaiKegiatan:'Mulai kegiatan',selesaiKegiatan:'Selesai kegiatan',
  atas:'Gerakan tubuh atas (pisahkan dengan koma)',hariAtas:'Hari tubuh atas',bawah:'Gerakan tubuh bawah (pisahkan dengan koma)',hariBawah:'Hari tubuh bawah',
  p1:'Belajar Senin',p2:'Belajar Selasa',p3:'Belajar Rabu',p4:'Belajar Kamis',p5:'Belajar Jumat'};
function fillTemplate(){
  $('#tplForm').replaceChildren(...Object.keys(TEMPLATE).map(k=>{
    if (k.startsWith('hari')){
      const boxes = [1,2,3,4,5,6,0].map(d=>el('label',{},el('input',{type:'checkbox',name:k,value:String(d),checked:onDay(T()[k],d)}),HARI[d].slice(0,3)));
      return el('fieldset',{},el('legend',{textContent:LABEL[k]}),...boxes);
    }
    const time = /^\d\d:\d\d$/.test(TEMPLATE[k]);
    return el('label',{className:'field'},LABEL[k],el('input',{name:k,type:time?'time':'text',value:T()[k],maxLength:160}));
  }));
}
function applyTemplate(t){ db.settings.tpl = cleanTemplate(t); db.settings.dinner17 = db.settings.tpl.malam; save(); fillTemplate(); render(); }
$('#tplForm').onsubmit = e => e.preventDefault();
$('#tplSave').onclick = () => {
  const data = new FormData($('#tplForm'));
  applyTemplate(Object.fromEntries(Object.keys(TEMPLATE).map(k=>[k, k.startsWith('hari') ? data.getAll(k).join(',') : String(data.get(k))])));
  alert('Template disimpan.');
};
$('#tplReset').onclick = () => { if (confirm('Kembalikan ke template bawaan?')) applyTemplate(TEMPLATE); };
$('#tplExport').onclick = () => download('template-rutinku.json','application/json',JSON.stringify({template:{...T(),nama:'',sekolah:''}},null,2));
$('#tplImport').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text());
    if (!d.template) throw 0;
    if (confirm('Pakai template ini? Checklist dan riwayatmu tetap ada.')) applyTemplate({...d.template,nama:T().nama,sekolah:T().sekolah});
  } catch(x){ alert('File template tidak valid.'); }
  e.target.value='';
};

/* ---------- loop ---------- */
function loop(){
  const n = wib();
  if (n.key!==shownKey || n.min!==shownMin){ if (n.key!==shownKey) $('#symAlert').hidden=true; render(); } else tickView();
  checkAlarms();
}
fillTemplate(); render(); showLog(); status(); save(); checkAlarms();
setInterval(loop,1000);
document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ loop(); keepAwake(); status(); } });
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(()=>{});
