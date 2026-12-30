// Logika jadwal (murni, tanpa DOM). Waktu = menit sejak 00.00 WIB.
const PROGRAM_START = '2027-01-01', PROGRAM_END = '2027-12-31';
const PRIORITAS = {
  1:'Aljabar dasar, pecahan, rasio, persamaan',
  2:'Soal cerita Penalaran Matematika',
  3:'Statistika deskriptif, tabel, peluang dasar',
  4:'Pengetahuan Kuantitatif & geometri dasar',
  5:'Literasi Bahasa Inggris & Literasi Ilmu Pengetahuan'
};
const HARI = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
// Template bawaan. Pengguna mengubahnya lewat menu Atur, tanpa menyentuh kode.
const TEMPLATE = {
  nama:'', sekolah:'',
  bangun:'04:00', sarapan:'05:10', berangkat:'05:40', siang:'12:30', malam:'17:15', tidur:'21:00',
  kegiatan:'Ngaji', hariKegiatan:'1,3,5', mulaiKegiatan:'18:00', selesaiKegiatan:'20:00',
  atas:'Push-up 15 rep, Pull-up 5 rep, Sit-up 15 rep', hariAtas:'1,5',
  bawah:'Squat 12–15 rep, Reverse lunge 8 rep per kaki', hariBawah:'2,6',
  p1:PRIORITAS[1], p2:PRIORITAS[2], p3:PRIORITAS[3], p4:PRIORITAS[4], p5:PRIORITAS[5]
};
// Terima hanya kunci yang dikenal dan nilai yang formatnya benar
function cleanTemplate(input){
  const t = {...TEMPLATE};
  for (const k in TEMPLATE){
    const v = input && input[k];
    if (typeof v!=='string') continue;
    const x = v.replace(/[\r\n]+/g,' ').trim().slice(0,160);
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(TEMPLATE[k])){ if (/^([01]\d|2[0-3]):[0-5]\d$/.test(x)) t[k]=x; }
    else if (k.startsWith('hari')){ if (/^([0-6](,[0-6])*)?$/.test(x)) t[k]=x; }
    else if (x || k==='nama' || k==='sekolah') t[k]=x;
  }
  return t;
}
const onDay = (list,d) => list.split(',').includes(String(d));

const hm = s => { const [h,m] = s.split(/[:.]/).map(Number); return h*60+m; };
const fmt = m => String(Math.floor(m/60)%24).padStart(2,'0')+'.'+String(m%60).padStart(2,'0');
const dow = key => new Date(key+'T00:00:00Z').getUTCDay();
const addDays = (key,n) => new Date(Date.parse(key+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);

function exerciseFor(key, tpl=TEMPLATE){
  if (key < PROGRAM_START) return {type:'rest', name: key==='2026-12-31' ? 'Istirahat penuh' : 'Istirahat (program mulai 1 Jan 2027)'};
  const d = dow(key), moves = s => s.split(',').map(x=>x.trim()).filter(Boolean);
  if (onDay(tpl.hariAtas,d)) return {type:'upper', name:'Olahraga: Tubuh Atas', moves:moves(tpl.atas)};
  if (onDay(tpl.hariBawah,d)) return {type:'lower', name:'Olahraga: Tubuh Bawah + jogging', moves:moves(tpl.bawah)};
  return {type:'rest', name:'Istirahat / peregangan ringan'};
}

// opt: {pulang:'15'|'17', pr:bool, libur:bool, dinner17:'17:15', weekend:'08:00'}
function buildSchedule(key, opt){
  const d = dow(key), weekend = d===0||d===6, school = !weekend && !opt.libur;
  const tpl = opt.tpl || TEMPLATE, ex = exerciseFor(key,tpl), B = [];
  const plus = (t,n) => fmt(Math.min(hm(t)+n,1439)).replace('.',':');
  // id, mulai, selesai, judul, detail, masuk checklist, bunyikan alarm
  const add = (id,s,e,title,detail='',check=false,alarm=true) =>
    B.push({id,start:hm(s),end:Math.min(hm(e),1440),title,detail,check,alarm});

  add('bangun',tpl.bangun,plus(tpl.bangun,30),'Bangun tidur','Minum air, buka jendela.',true);
  add('sarapan',tpl.sarapan,plus(tpl.sarapan,30),'Sarapan','Piring: ¼ karbohidrat, ¼ protein, ½ sayur/buah.',true);
  if (school) add('berangkat',tpl.berangkat,tpl.siang,'Berangkat & sekolah',tpl.sekolah,true);
  add('siang',tpl.siang,plus(tpl.siang,30),'Makan siang','',true);
  if (school) add('kelas',plus(tpl.siang,30),'15:00','Sekolah','',false,false);

  const home = school && opt.pulang==='15';
  const exStart = home ? '15:30' : '15:15', exEnd = home ? '16:40' : '16:25';
  add('camilan','15:00',exStart, home?'Camilan & pulang':'Camilan & minum',
      'Pisang atau roti, minum bertahap sebelum olahraga.', ex.type!=='rest');
  add('olahraga',exStart,exEnd, ex.name,
      ex.type==='rest' ? 'Tidak ada set hari ini.' : 'Pemanasan dulu, akhiri dengan pendinginan.', true);
  if (school && !home){
    add('tunggu',exEnd,'17:00','Pendinginan & menunggu','',false,false);
    add('pulang','17:00','17:15','Pulang','',false,true);
  }
  const dn = school && !home ? hm(opt.dinner17||tpl.malam) : hm(tpl.malam);
  add('malam',fmt(dn),fmt(dn+30),'Makan malam','',true);

  const prio = tpl['p'+d];
  if (!weekend && onDay(tpl.hariKegiatan,d)){
    const after = plus(tpl.selesaiKegiatan,15);
    add('ngaji',tpl.mulaiKegiatan,tpl.selesaiKegiatan,tpl.kegiatan,'',true);
    add('belajar',after,plus(after,40), opt.pr?'Kerjakan PR':'Belajar fokus',
        opt.pr?'PR dulu. UTBK hari ini masuk daftar akhir pekan.':prio,true);
  } else if (!weekend){
    add('belajar','19:00','20:15','PR sekolah + UTBK/TKA',prio,true);
  } else {
    const w = Math.max(hm('06:00'), Math.min(hm(opt.weekend||'08:00'), hm('13:00')));
    // hindari tabrakan dengan makan siang
    const lunch = hm(tpl.siang);
    const s = (w < lunch+30 && w+90 > lunch) ? lunch+30 : w;
    add('belajar',fmt(s),fmt(s+90),'Evaluasi soal & 3 mapel wajib TKA','60–90 menit. Lunasi juga utang UTBK.',true);
  }
  add('tidur',tpl.tidur,plus(tpl.tidur,15),'Jam tidur wajib','Layar mati. Tidak begadang.',true);

  B.sort((a,b)=>a.start-b.start);
  B.forEach((b,i)=>{ if (B[i+1]) b.end = Math.min(b.end,B[i+1].start); });
  const out = []; let t = 0;
  const gap = (s,e) => out.push({id:'jeda'+s,start:s,end:e,
    title: e<=hm(tpl.bangun) || s>=hm(tpl.tidur) ? 'Tidur' : 'Waktu transisi / bebas', detail:'',check:false,alarm:false});
  for (const b of B.filter(b=>b.end>b.start)){ if (b.start>t) gap(t,b.start); out.push(b); t = Math.max(t,b.end); }
  if (t<1440) gap(t,1440);
  return out;
}
if (typeof module!=='undefined') module.exports = {TEMPLATE,cleanTemplate,buildSchedule,exerciseFor,hm,fmt,dow,addDays};
