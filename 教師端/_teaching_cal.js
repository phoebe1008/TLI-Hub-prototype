/* 教學行事曆共用資料（t15 教學行事曆、t16 進入教室共用）
   20261125 由 t15_teaching_calendar.html 抽出：課表、一對一與 Mandarin Lounge 示意場次、點名／隨堂記錄／老師請假（localStorage tli_t15_cal_v1）。
   依賴：頁面先定義 PL、T、TC、pad（_teacher_common.js 之後）。 */
/* ================= 課表設定 =================
   20261125 使用者指示：2027-02-01～2027-05-31 期間，每週一堂、一堂 3 小時、共 20 週；先假設每週三 09:00–12:00。
   期間內只有 17 個週三，使用者選擇延長到 2027-06-16 共 20 週（2/3 起）。時間為學校當地時間（範例州立大學＝亞利桑那 UTC-7，_project_learning.js）。
   Section A、Chinese 201 的上課時間與教室名稱為本頁示意（使用者未指定）；地點依堂次設定（使用者 20261125 選「兩者都有」）。 */
var TODAY = PL.today;                    /* 原型今天 2027-03-15（週一） */
var COURSE_NAME = PL.classCourseName;   /* 同學習報告（使用者 20261124 指示）；20261201 起依語系顯示，改為函式 */
var N_SESS = PL.CLASS_N;
var TZ_LOCAL = -7, TZ_TPE = 8;
/* 20261125：課表與示意請假移到 _project_learning.js（學員首頁、我的課表共用同一份） */
var SCHED = PL.CLASS_SCHED;
/* 示意：老師請假一筆（Section B 第 10 堂停課，改 4/9 補課） */
var SEED_TLEAVE = PL.CLASS_SEED_TLEAVE;
/* 示意：學生已登記請假的堂次（請假資料從哪裡來尚待確認，見回覆） */
var SEED_STU_LEAVE = PL.CLASS_SEED_SLEAVE; /* 20261125 移到 _project_learning.js（學員學習儀表板共用） */
var ORDER = PL.CLASS_ORDER;

/* 多班示範：同學習報告頁，共用主檔每位老師只帶 1 班，本頁另列同機構其他班級 */
function myCls(){ var mine = TC.myClasses(), ids = mine.map(function(c){ return c.id; }); return mine.concat(PL.classes().filter(function(c){ return ids.indexOf(c.id)<0; })); }

/* ================= 一對一與 Mandarin Lounge（20261125 追加，示意） =================
   使用者 2026-11-25 指示：一對一與 Mandarin Lounge 團體場次也加入行事曆、可篩選，彈窗與班級共用；使用者選擇「假設同一位老師」。
   注意：docs/02（10-22 拍板）一對一與 Lounge 由 TLI 中心教師帶，班級老師不帶；本頁假設同一位老師，待確認。
   一對一：「中文一對一 50 分鐘」、顧問排定、Zoom（同 t02 課表；SA 功能清單 R38 一對一用 Zoom）。學員姓名、時段、方案堂數為示意。
   Lounge：30 分鐘、名額 6–10、Teams／Zoom、適用對象（直營／專案合作／全部）、化名名單、只勾出席不寫課後紀錄（同 t02 課表、SA R36／R55／R118）。
   主題沿用 _project_learning.js 的 Lounge 主題；時段、報名人數為示意。 */
var ONE_COURSE = '中文一對一 50 分鐘', N_ONE = 20;
var ONE = [
  {sid:'o1', name:'Emma Johnson', first:'2027-02-01', start:'14:00', end:'14:50'},
  {sid:'o2', name:'Kenji Sato',   first:'2027-02-03', start:'14:00', end:'14:50'},
  {sid:'o3', name:'Lena Weber',   first:'2027-02-05', start:'10:00', end:'10:50'}
];
var LNG_TOPICS = [['日常對話：自我介紹','Everyday Talk: Self-introduction'],['點餐與購物','Ordering Food and Shopping'],['週末計畫','Weekend Plans'],['交通與問路','Transport and Directions'],['校園生活','Campus Life'],['天氣與季節','Weather and Seasons'],['節慶與習俗','Festivals and Customs']];
var LNG_SLOTS = [
  {first:'2027-02-02', start:'15:30', end:'16:00', aud:'direct', tool:'zoom'},
  {first:'2027-02-04', start:'16:30', end:'17:00', aud:'project', tool:'teams', cid:'pcl2'},
  {first:'2027-02-05', start:'13:00', end:'13:30', aud:'all', tool:'zoom'}
];
var N_LNG = 20;
function oneSessions(){
  var out = [];
  ONE.forEach(function(u){ for(var n=1; n<=N_ONE; n++) out.push({id:'one-'+u.sid+'_'+n, cid:'one', kind:'one', stu:u, n:n, total:N_ONE, date:PL.addDays(u.first, 7*(n-1)), start:u.start, end:u.end, mode:'online', tool:'zoom', room:'', makeup:false, off:false}); });
  return out.sort(byTime);
}
function lngSessions(){
  var out = [];
  LNG_SLOTS.forEach(function(sl, k){ for(var n=1; n<=N_LNG; n++){
    var cap = 6 + (n*3 + k) % 5, taken = Math.max(3, cap - (n + k) % 4), tp = LNG_TOPICS[(n + k*2) % LNG_TOPICS.length], roster = [];
    for(var i=0; i<taken; i++) roster.push({id:'g'+i, name:T('學員 ','Learner ')+String.fromCharCode(65+i), org: sl.aud==='project' ? PL.classById(sl.cid).name : (sl.aud==='all' && i%2 ? PL.partner().name : T('直營','Direct'))});
    out.push({id:'lng-'+k+'_'+n, cid:'lng', kind:'lng', n:n, slot:sl, topic:tp, cap:cap, roster:roster, date:PL.addDays(sl.first, 7*(n-1)), start:sl.start, end:sl.end, mode:'online', tool:sl.tool, room:'', makeup:false, off:false});
  } });
  return out.sort(byTime);
}
function kindOf(s){ return s.kind || 'class'; }
function srcIds(){ return myCls().map(function(c){ return c.id; }).concat(['one','lng']); }
function allSess(){ return srcIds().reduce(function(a,id){ return a.concat(sessionsOf(id)); }, []); }
function titleOf(s){ var k = kindOf(s); return k==='one' ? T('一對一','1-on-1')+'・'+s.stu.name : (k==='lng' ? 'Mandarin Lounge' : PL.classById(s.cid).name); }
function topicOf(s){ return T(s.topic[0], s.topic[1]); }
function audOf(s){ var a = s.slot.aud; return a==='project' ? T('專案合作（','Project (')+PL.classById(s.slot.cid).name+T('）',')') : (a==='all' ? T('全部（全平台開放）','Everyone (platform-wide)') : T('直營學員','Direct learners')); }
function rosterOf(s){ var k = kindOf(s); return k==='one' ? [{id:s.stu.sid, name:s.stu.name}] : (k==='lng' ? s.roster : PL.students(s.cid)); }
function srcName(id){ return id==='one' ? T('一對一','1-on-1') : (id==='lng' ? 'Mandarin Lounge' : PL.classById(id).name); }

/* ================= 儲存 ================= */
var KEY = 'tli_t15_cal_v1';
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ return {}; } }
var DB = load(); ['att','log','tl'].forEach(function(k){ DB[k] = DB[k] || {}; });
function save(){ try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch(e){} }

/* ================= 時間 ================= */
function hm2m(s){ var p = s.split(':'); return +p[0]*60 + +p[1]; }
function slash(d){ return d.replace(/-/g,'/'); }
function ymdU(d){ return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate()); }
function toTpe(date, hm){ var p = date.split('-'), h = hm.split(':'); var u = Date.UTC(+p[0], +p[1]-1, +p[2], +h[0]-TZ_LOCAL, +h[1]); var d = new Date(u + TZ_TPE*3600000); return {date:ymdU(d), hm:pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())}; }
function dur(s){ return (hm2m(s.end)-hm2m(s.start))/60; }
function dLabel(date){ return PL.wd(date)+' '+slash(date); }
function monthOf(d){ return d.slice(0,7); }
var MON_EN = ['January','February','March','April','May','June','July','August','September','October','November','December'];

/* ================= 堂次 ================= */
function tleave(sid){ if(!TLI_PHASE.atLeast('1B')) return null; /* 20261130：老師請假一階段 B 才有 */ return Object.prototype.hasOwnProperty.call(DB.tl, sid) ? DB.tl[sid] : (SEED_TLEAVE[sid] || null); }
function sessionsOf(cid){
  if(cid==='one') return oneSessions();
  if(cid==='lng') return lngSessions();
  return PL.classSessions(cid, tleave);
}
function byTime(a,b){ var x = a.date+a.start, y = b.date+b.start; return x<y ? -1 : (x>y ? 1 : 0); }
function shown(){ var a = []; srcIds().forEach(function(id){ if(st.cid==='all' || st.cid===id) a = a.concat(sessionsOf(id)); }); return a.sort(byTime); }
function sessById(id){ var cid = id.split('-')[0]; return sessionsOf(cid).filter(function(s){ return s.id===id; })[0]; }
function stuLeave(s){ return kindOf(s)==='class' ? (SEED_STU_LEAVE[s.id] || []) : []; }
function canRoll(s){ return !s.off && s.date <= TODAY; }
/* 已過的堂次預設已點名（示意值）；今天與之後的堂次由老師點名 */
function seedAtt(s){
  if(s.off || s.makeup || s.date >= TODAY) return null;
  var ci = ORDER.indexOf(s.cid), pre = stuLeave(s), o = {};
  var lng = kindOf(s)==='lng';
  rosterOf(s).forEach(function(r,i){ o[r.id] = PL.rollSeedMark(s.n, i, ci, pre.indexOf(r.id)>=0, lng); });
  return o;
}
/* 一對一：每位學員的出席統計（同班級公式：出席 ÷ 已點名堂數） */
function statsOne(){
  var ss = sessionsOf('one').filter(function(s){ return att(s); });
  return ONE.map(function(u){
    var c = {P:0, L:0, A:0}, mine = ss.filter(function(s){ return s.stu.sid===u.sid; });
    mine.forEach(function(s){ var v = att(s)[u.sid]; if(v) c[v]++; });
    var tot = c.P + c.L + c.A;
    return {r:{id:u.sid, name:u.name}, c:c, tot:tot, rate: tot ? c.P/tot*100 : null, held:mine.length};
  });
}
/* Lounge：已點名場次的出席人數 */
function statsLng(){
  var ss = sessionsOf('lng').filter(function(s){ return att(s); }), sign = 0, pres = 0;
  var rows = ss.map(function(s){ var a = att(s), p = s.roster.filter(function(r){ return a[r.id]==='P'; }).length; sign += s.roster.length; pres += p; return {s:s, p:p}; });
  return {rows:rows, rate: sign ? pres/sign*100 : null};
}
function att(s){ return DB.att[s.id] || seedAtt(s); }
function logOf(s){ if(DB.log[s.id]) return DB.log[s.id]; if(!s.off && !s.makeup && s.date < TODAY) return {seed:true}; return {prog:'', note:''}; }
function logTxt(l, k, s){ if(!l.seed) return l[k]||''; return k==='prog' ? T('（示意）第 '+s.n+' 堂教學進度','(Sample) Session '+s.n+' progress') : T('（示意）隨堂紀錄','(Sample) Class notes'); }

function stats(cid){
  var ss = sessionsOf(cid).filter(function(s){ return !s.off && att(s); });
  var rows = PL.students(cid).map(function(r){
    var c = {P:0, L:0, A:0}, hrs = 0;
    ss.forEach(function(s){ var v = att(s)[r.id]; if(v){ c[v]++; if(v==='P') hrs += dur(s); } });
    var tot = c.P + c.L + c.A;
    return {r:r, c:c, tot:tot, rate: tot ? c.P/tot*100 : null, hrs:hrs};
  });
  var rs = rows.filter(function(x){ return x.rate!=null; }).map(function(x){ return x.rate; });
  return {ss:ss, rows:rows, avg: rs.length ? rs.reduce(function(a,b){ return a+b; },0)/rs.length : null,
    L: rows.reduce(function(a,x){ return a+x.c.L; },0), A: rows.reduce(function(a,x){ return a+x.c.A; },0),
    todo: sessionsOf(cid).filter(function(s){ return canRoll(s) && !att(s); })};
}
function pct(v){ return v==null ? '—' : (Math.round(v*10)/10)+'%'; }
