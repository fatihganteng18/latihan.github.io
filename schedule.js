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
const UPPER = [['Push-up','15 rep'],['Pull-up','5 rep'],['Sit-up','15 rep']];
const LOWER = [['Squat','12–15 rep'],['Reverse lunge','8 rep per kaki']];

const hm = s => { const [h,m] = s.split(/[:.]/).map(Number); return h*60+m; };
const fmt = m => String(Math.floor(m/60)%24).padStart(2,'0')+'.'+String(m%60).padStart(2,'0');
const dow = key => new Date(key+'T00:00:00Z').getUTCDay();
const addDays = (key,n) => new Date(Date.parse(key+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);

function exerciseFor(key){
  if (key < PROGRAM_START) return {type:'rest', name: key==='2026-12-31' ? 'Istirahat penuh' : 'Istirahat (program mulai 1 Jan 2027)'};
  const d = dow(key);
  if (d===1||d===5) return {type:'upper', name:'Olahraga: Tubuh Atas', moves:UPPER};
  if (d===2||d===6) return {type:'lower', name:'Olahraga: Tubuh Bawah + jogging', moves:LOWER};
  return {type:'rest', name:'Istirahat / peregangan ringan'};
}

// opt: {pulang:'15'|'17', pr:bool, libur:bool, dinner17:'17:15', weekend:'08:00'}
function buildSchedule(key, opt){
  const d = dow(key), weekend = d===0||d===6, school = !weekend && !opt.libur;
  const ex = exerciseFor(key), B = [];
  // id, mulai, selesai, judul, detail, masuk checklist, bunyikan alarm
  const add = (id,s,e,title,detail='',check=false,alarm=true) =>
    B.push({id,start:hm(s),end:hm(e),title,detail,check,alarm});

  add('bangun','04:00','04:30','Bangun tidur','Minum air, buka jendela.',true);
  add('sarapan','05:10','05:40','Sarapan','Piring: ¼ karbohidrat, ¼ protein, ½ sayur/buah.',true);
  if (school) add('berangkat','05:40','12:30','Berangkat & sekolah','SMK Negeri 1 Surabaya.',true);
  add('siang','12:30','13:00','Makan siang','',true);
  if (school) add('kelas','13:00','15:00','Sekolah','',false,false);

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
  const dn = school && !home ? hm(opt.dinner17||'17:15') : hm('17:15');
  const dinnerEnd = Math.min(dn+30, hm('18:00'));
  add('malam',fmt(dn),fmt(Math.max(dinnerEnd,dn+10)),'Makan malam','',true);

  if (d===1||d===3||d===5){
    add('ngaji','18:00','20:00','Ngaji','',true);
    add('belajar','20:15','20:55', opt.pr?'Kerjakan PR':'Belajar fokus',
        opt.pr?'PR dulu. UTBK hari ini masuk daftar akhir pekan.':PRIORITAS[d],true);
  } else if (d===2||d===4){
    add('belajar','19:00','20:15','PR sekolah + UTBK/TKA',PRIORITAS[d],true);
  } else {
    const w = Math.max(hm('06:00'), Math.min(hm(opt.weekend||'08:00'), hm('13:00')));
    // hindari tabrakan dengan makan siang
    const s = (w < hm('13:00') && w+90 > hm('12:30')) ? hm('13:00') : w;
    add('belajar',fmt(s),fmt(s+90),'Evaluasi soal & 3 mapel wajib TKA','60–90 menit. Lunasi juga utang UTBK.',true);
  }
  add('tidur','21:00','21:15','Jam tidur wajib','Layar mati. Tidak begadang.',true);

  B.sort((a,b)=>a.start-b.start);
  const out = []; let t = 0;
  const gap = (s,e) => out.push({id:'jeda'+s,start:s,end:e,
    title: s===0 || s>=hm('21:15') ? 'Tidur' : 'Waktu transisi / bebas', detail:'',check:false,alarm:false});
  for (const b of B){ if (b.start>t) gap(t,b.start); out.push(b); t = Math.max(t,b.end); }
  if (t<1440) gap(t,1440);
  return out;
}
if (typeof module!=='undefined') module.exports = {buildSchedule,exerciseFor,hm,fmt,dow,addDays};
