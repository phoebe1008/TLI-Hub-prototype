/* 學習成果報告共用資料（教師端 t14 學習報告、學員端 m18 學習儀表板「學習成果」分頁共用）
   20261125 由 教師端/t14_learning_report.html 抽出：報告設定（時數、完課標準、測驗）、示範資料、教師評語標籤、讀寫 localStorage tli_t14_reports_v1。
   依據：客戶提供的資料/學習成果報告/GateWay_個人學習成果報告_示範版_v3.docx（附錄：個人報告數值須與班級彙總同一筆資料來源）、
   需求訪談紀錄/會議記錄_20261123_需求訪談.docx 決議 1、2。
   學員端顯示範圍（使用者 2026-11-25 決定）：出席與完課、測驗成績、教師評語＋下一階段建議；
   數據（出席、已施測的測驗）期中即時顯示，教師評語等報告發布後才顯示（20261130 起老師送出即發布，無須 TLI 審核）。
   依賴：_project_learning.js（TLI_PL）。 */
(function (g) {
  var PL = g.TLI_PL, T = PL.T;

  /* ================= 報告設定（由 TLI 教務／課程管理者設定） =================
     出處：班級報告 02「完課標準 a/b/c」、09；個人報告 02、附錄；11/23 會議決議 2（完課標準 By Course，A 出席／B 影片／C 測驗各自可設「是否納入」「是否顯示」） */
  var HOURS = 60;            /* 應上時數：兩份範本皆為 60 小時（示意） */
  var TARGET = 'A1';         /* 課程目標：個人報告 01「參照 CEFR A1」（示意） */
  var CRIT = [
    {k:'A', inc:true, show:true, zh:'出席時數至少 54 小時（應上 60 小時之 90%）', en:'Attendance of at least 54 hours (90% of 60 scheduled hours)', ok:function(d){ return d.att!=null && d.att>=54; }},
    {k:'B', inc:true, show:true, zh:'TLI Connect 影音學習完成率達 90%', en:'TLI Connect video learning completion of at least 90%' /* 20261215 使用者指示：「自學影片完成率」改「影音學習完成率」（學員端、教師端一致） */, ok:function(d){ return d.vid!=null && d.vid>=90; }},
    {k:'C', inc:true, show:true, zh:'單元測驗平均達 70 分，並完成期初與期末測驗', en:'Unit quiz average of at least 70, and both pre-course and final tests completed', ok:function(d){ return d.quiz!=null && d.quiz>=70 && d.tests.pre!=null && d.tests.fin!=null; }}
  ];
  var TEST_KEYS = ['pre','s1','s2','fin'];
  /* Mandarin Lounge 參與紀錄（20261125 使用者指示加入個人報告；先假設每位學生整期額度 10 堂，示意）。
     注意：平台設定目前是每週額度（範例州立大學每人每週 3 次，_shared_masters.js loungeQuota），整期額度與每週額度的關係待確認。 */
  var LNG_QUOTA = 10;
  function testName(k){ return PL.classTestName(k); }
  /* 測驗日期：20261126 起取班級課表上該測驗所在堂次的日期（PL.CLASS_TESTS，與教室頁「本堂課綱」同一份，示意）；沒有課表的班級才用舊的推算（開課後 1 週、第 7／12 週、結課前 10 天） */
  function testDate(c, k){ var d = PL.CLASS_SCHED[c.id] ? PL.classTestDate(c.id, k) : null; return d || {pre:PL.addDays(c.from,7), s1:PL.addDays(c.from,49), s2:PL.addDays(c.from,84), fin:PL.addDays(c.to,-10)}[k]; }
  /* 五項核心能力代號（順序同 t14 SKILLS：聽、說、讀、寫、互動） */
  var SK_KEYS = ['L','S','R','W','I'];
  /* 教師評語標籤：個人報告 07 */
  var STR_P = [['聽力理解良好','Good listening comprehension'],['閱讀進步明顯','Clear progress in reading'],['學習態度積極','Positive learning attitude'],['口語表達積極','Active in speaking'],['句型掌握良好','Good command of sentence patterns'],['情境任務完成度佳','Completes scenario tasks well']];
  var IMP_P = [['發音與聲調','Pronunciation and tones'],['句型結構','Sentence structure'],['書寫及拼音輸入','Writing and Pinyin input'],['口說流利度','Speaking fluency'],['詞彙運用','Vocabulary use'],['閱讀理解','Reading comprehension'],['課後複習習慣','After-class review habits']];

  /* ================= 示範資料 ================= */
  var KEY = 'tli_t14_reports_v1';
  var COURSE_NAME = PL.classCourseName; /* 20261124 使用者指示：報告的課程名稱用「職場與生活華語 1」（不沿用自學影音課程包名稱）；20261201 統一為「職場與生活華語（一）」；20261201 起依語系顯示（英文版見 _project_learning.js CLASS_COURSE），改為函式 */
  var DEMO_TODAY = '2027-06-08'; /* 期末報告示範日（使用者 2026-11-24 決定以期末完整報告示範；原型其他頁的今天仍是 2027-03-15） */
  function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch(e){ return {}; } }
  /* 每位學員依在班級內的順序套一組示範值（取自兩份範本的示範學員，略作變化） */
  var PROF = [
    {lng:8,  att:57,  vid:90,  qc:8,  quiz:82, t:[42,50,60,78],   pre:[2,2,1,1,1], fin:[4,3,4,2,3], sc:'IIIHH', str:[0,1,2], imp:[0,1,2], obs:1},
    {lng:10, att:60,  vid:100, qc:9,  quiz:88, t:[33,46,58,72],   pre:[2,1,1,1,1], fin:[4,4,3,3,4], sc:'IIIIH', str:[0,3,5], imp:[2,4]},
    {lng:7,  att:54,  vid:90,  qc:9,  quiz:76, t:[47,55,64,76],   pre:[2,2,2,1,2], fin:[4,3,4,3,3], sc:'IHIIH', str:[1,2],   imp:[0,3]},
    {lng:3,  att:48,  vid:70,  qc:6,  quiz:68, t:[49,55,61,null], pre:[2,2,1,1,1], fin:[3,3,3,2,3], sc:'HHINX', str:[2,3],   imp:[0,3,6]},
    {lng:6,  att:52.5,vid:80,  qc:7,  quiz:79, t:[51,58,66,79],   pre:[2,2,2,1,2], fin:[4,3,4,3,3], sc:'IHIHN', str:[0,4],   imp:[3,6]},
    {lng:9,  att:58.5,vid:90,  qc:9,  quiz:74, t:[40,49,57,69],   pre:[1,1,1,1,1], fin:[3,3,3,3,3], sc:'IHHHH', str:[2,4],   imp:[0,3]},
    {lng:10, att:60,  vid:100, qc:10, quiz:91, t:[55,63,72,83],   pre:[3,2,2,2,2], fin:[5,4,4,3,4], sc:'IIIIH', str:[0,1,5], imp:[2]},
    {lng:5,  att:55.5,vid:100, qc:9,  quiz:80, t:[36,47,56,70],   pre:[2,2,1,1,1], fin:[3,4,3,2,3], sc:'IIHHH', str:[3,4],   imp:[1,2]}
  ];
  var OBS = {L:['能理解熟悉提問與基本課室指令。','Understands familiar questions and basic classroom instructions.'], S:['能自我介紹，部分應答仍須提示。','Can introduce self; some responses still need prompting.'], R:['能閱讀附拼音的簡短訊息與常見詞彙。','Reads short Pinyin-supported messages and common words.'], W:['可用拼音輸入簡短句子，需改善語序。','Types short sentences in Pinyin; word order needs work.']};
  function indFrom(v){ return [0,1,0,-1,0].map(function(dlt){ return Math.max(1, Math.min(5, v+dlt)); }); }
  var PROF_OFF = {pcl1:3, pcl3:5}; /* 多班示範：其他班級錯開示範檔，避免各班數字一模一樣；Section B（pcl2）維持原樣 */
  function seed(r, idx){
    var p = PROF[(idx + (PROF_OFF[r.classId]||0)) % PROF.length];
    /* 班級內第 7 位：草稿（期末評量尚未填完）；其餘已發布。
       20261130 使用者指示報告送出即發布、無須 TLI 審核：原「第 6 位已送出待審」改為已發布 */
    var status = idx===6 ? 'draft' : 'pub';
    var d = {lng:p.lng, lngQ:LNG_QUOTA, status:status, ver:1, updated:'2027-06-0'+(1+idx%5), pubAt: status==='pub' ? '2027-06-0'+(1+idx%5) : null, /* 20261216 使用者指示：記錄老師發布的日期，教師端、學員端都顯示 */ att:p.att, vid:p.vid, vidN:Math.round(p.vid/10), vidT:10, qc:p.qc, qcT:10, quiz:p.quiz,
      tests:{pre:p.t[0], s1:p.t[1], s2:p.t[2], fin:p.t[3]}, ind:{pre:{}, fin:{}}, obs:{}, sc:p.sc.split(''), str:p.str.slice(), strOther:'', imp:p.imp.slice(), impOther:'',
      note:'', advice:'完成 TLI Connect 指定複習任務，並透過 Mandarin Lounge 增加口說機會。', next:'Basic Mandarin Level 2；可逐步銜接基礎生活與職場溝通課程。'};
    SK_KEYS.forEach(function(k,i){ d.ind.pre[k] = indFrom(p.pre[i]); d.ind.fin[k] = indFrom(p.fin[i]); d.obs[k] = p.obs && OBS[k] ? T(OBS[k][0],OBS[k][1]) : ''; });
    if(p.obs) d.note = r.name.split(' ')[0]+' 能理解常見課室指令，並逐漸運用所學詞彙進行簡單職場對話。';
    if(status==='draft'){ /* 草稿：期末測驗、期末評分、情境任務、評語尚未填 */
      d.tests.fin = null; SK_KEYS.forEach(function(k){ d.ind.fin[k] = [null,null,null,null,null]; d.obs[k]=''; });
      d.sc = ['','','','','']; d.str = []; d.imp = []; d.note=''; d.updated = '2027-05-28';
    }
    return d;
  }
  /* db 省略＝重新讀 localStorage（學員端每次都讀最新的，教師端在 t14 改過的也會反映） */
  function rep(rid, db){
    db = db || load();
    var r = PL.rosterById(rid); if(!r) return null;
    var idx = PL.students(r.classId).map(function(x){ return x.id; }).indexOf(rid);
    if(db[rid]){ var d = db[rid]; if(d.status==='review'){ d.status = 'pub'; delete d.prevPub; } if(d.status==='pub' && !d.pubAt) d.pubAt = d.updated; if(d.prevPub && !d.prevPub.pubAt) d.prevPub.pubAt = d.prevPub.updated; /* 20261216：舊存檔沒有發布日期，以最後更新日補上 */ /* 20261130：無審核，舊資料的「待審核」視為已發布 */ if(d.lng==null){ var sd = seed(r, idx); d.lng = sd.lng; d.lngQ = sd.lngQ; if(d.prevPub && d.prevPub.lng==null){ d.prevPub.lng = sd.lng; d.prevPub.lngQ = sd.lngQ; } } return d; } /* 舊的已存資料沒有 Lounge 欄位：補上示範值（系統資料，非教師填寫） */
    return seed(r, idx);
  }
  function pubData(d){ return !d ? null : (d.status==='pub' ? d : (d.prevPub || null)); } /* 只採用已發布的版本（20261130 起送出即發布） */
  function attRate(d){ return d.att==null ? null : d.att/HOURS*100; }
  function done(d){ return CRIT.filter(function(c){ return c.inc; }).every(function(c){ return c.ok(d); }); }

  g.TLI_RPT = { LNG_QUOTA:LNG_QUOTA, HOURS:HOURS, TARGET:TARGET, CRIT:CRIT, TEST_KEYS:TEST_KEYS, testName:testName, testDate:testDate, SK_KEYS:SK_KEYS, STR_P:STR_P, IMP_P:IMP_P,
    KEY:KEY, COURSE_NAME:COURSE_NAME, DEMO_TODAY:DEMO_TODAY, load:load, seed:seed, rep:rep, pubData:pubData, attRate:attRate, done:done };
})(window);
