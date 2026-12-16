/* 班級空間共用資料與工具（班級老師端 t17／t18、學員端 m22 共用同一份，資料存 localStorage）
 * 20261209 使用者指示：一階段 B 新增；班級空間以班級為單位；個人班與團體班共用同一套作業流程。
 * 20261209 使用者續指示：原本 TLI 中心教師的功能不動，新功能先加在班級老師端；一階段 A 的班級老師不開放。
 * 班級、學員、上課日期取自 TLI_PL（專案合作主檔），功課、繳交、考試、備課為本模組示範資料（示意）。
 * 依據與待確認：docs/04-待確認事項.md H 節（H1–H15）。需先載入 _shared_masters.js、_project_learning.js。 */
(function(g){
  var KEY = 'tli_cs_v2';
  var PL = g.TLI_PL;
  var TODAY = PL ? PL.today : '2027-03-15';
  function T(zh,en){ return (g.TLI_I18N && g.TLI_I18N.t) ? g.TLI_I18N.t(zh,en) : zh; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }

  /* ---------- 待確認議題（對應 docs/04 H 節；畫面上的「待確認」標籤點開顯示） ---------- */
  var TBC = {
    H1:{t:'範圍與報價',d:'備課、派功課、批改、學生提交、班級空間需要學生端、通知、檔案儲存一起做，是否屬報價內、是否追加，待與 vicki 確認。'},
    H2:{t:'專案班是否適用',d:'專案班屬一階段 A，班級老師是學校老師，內容是自學與 Mandarin Lounge。派功課、批改對專案班是否適用，待確認。功能模組清單 R137 已把專案合作班級的實體點名與紙本成績列為不納入。'},
    H3:{t:'成員可見性',d:'團體班學生能否看到他人的作業與批改？企業學員的班級空間，HR 能看到什麼？目前暫定：學生只看到自己的繳交與批改，HR 可見範圍待確認。'},
    H4:{t:'換班、代課、插班',d:'換班、代課老師、學期班插班時，班級空間的成員、歷史作業與批改是否跟著走，待確認。'},
    H5:{t:'班級空間生命週期',d:'何時自動產生（成班、報名完成、排課發布）、班級結束後保留多久、唯讀或關閉，待確認。目前暫定：班級成立時自動產生。'},
    H6:{t:'作業與測驗的分工',d:'派考試派的是階段考、測驗管理的線上測驗，還是兩者都派；作業與測驗管理並存時怎麼分工，文件沒有定義，待確認。'},
    H7:{t:'作業型態',d:'文字、檔案上傳、口說錄音？目前沿用 Mandarin Lounge 隨堂作業的做法（可複選音檔、圖檔；都不勾＝不需上傳），待確認。'},
    H8:{t:'批改方式',d:'只有人工批改？選擇題是否自動計分？評語、分數、等第、可否退回重交。目前暫定：分數＋評語＋可退回，自動計分待確認。'},
    H9:{t:'時效與期限',d:'課後紀錄要在課後多久內填、逾期如何處理；備課、批改是否有時限；繳交期限、逾期可否補交。文件查無任何數字，待確認。'},
    H10:{t:'備課的內容',d:'備課是在 TLI 教材課綱上加老師筆記，還是上傳教案？是否與學生共享？目前暫定：每堂一份筆記加附件，僅老師可見，待確認。'},
    H11:{t:'通知渠道',d:'派功課、繳交、批改、逾期是否通知學生、老師、家長／HR；走站內、Email 或 LINE，待確認。目前只示意站內提示。'},
    H12:{t:'課後紀錄的作業欄',d:'中心教師課後紀錄的作業目前是 3 個勾選框，這次不動；派功課是否要與它連動，待確認。'},
    H13:{t:'與實體點名與紙本成績的關係',d:'功能模組清單 R137 把專案合作班級實體點名與紙本成績列為不納入。班級空間的批改若記成績，是否算紙本成績的線上版，待確認。'},
    H14:{t:'儀表板內容',d:'教師個人儀表板要看哪些指標，文件沒有定義。目前暫定：本週課堂、待批改、待備課、班級概況。'},
    H15:{t:'功能模組清單未列',d:'備課、派功課、派考試、批改、提交作業、班級空間、教師儀表板都沒有列在 SA 文件功能模組清單，原型先做，SA 文件待同步。'}
  };
  /* 「待確認」小標籤；點開看議題 */
  function tbc(code, label){
    var x = TBC[code]; if(!x) return '';
    return '<button type="button" class="tbc" onclick="TLI_CS.showTbc(\''+code+'\',event)" title="'+esc(x.t)+'">'+T('待確認','TBC')+' '+code+(label?'：'+esc(label):'')+'</button>';
  }
  function showTbc(code, ev){
    if(ev) ev.stopPropagation();
    var x = TBC[code]; if(!x) return;
    var ov = document.getElementById('tbcOv');
    if(!ov){ ov = document.createElement('div'); ov.id = 'tbcOv'; ov.className = 'tbc-ov hidden';
      ov.onclick = function(e){ if(e.target===ov) ov.classList.add('hidden'); };
      document.body.appendChild(ov); }
    ov.innerHTML = '<div class="tbc-box"><div class="tbc-h">'+T('待確認議題','Open question')+' '+code+'｜'+esc(x.t)+'</div><p>'+esc(x.d)+'</p><p class="tbc-s">'+T('來源：docs/04 待確認事項 H 節（使用者 2026-12-09 指示，尚無書面、未經 TLI 確認）','Source: docs/04 section H (verbal instruction 2026-12-09, not confirmed by TLI)')+'</p><button type="button" class="tbc-x" onclick="document.getElementById(\'tbcOv\').classList.add(\'hidden\')">'+T('知道了','Close')+'</button></div>';
    ov.classList.remove('hidden');
  }
  var TBC_CSS = '.tbc{display:inline-flex;align-items:center;gap:4px;border:1px dashed #E8792B;background:#FFF6EE;color:#B35310;border-radius:20px;padding:1px 9px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;line-height:1.7;vertical-align:middle;white-space:nowrap;}'+
    '.tbc:hover{background:#FCEBDC;}.tbc-ov{position:fixed;inset:0;background:rgba(16,24,40,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;}.tbc-ov.hidden{display:none;}'+
    '.tbc-box{background:#fff;border-radius:14px;max-width:440px;width:100%;padding:18px;box-shadow:0 8px 24px rgba(16,24,40,.16);}.tbc-h{font-weight:700;font-size:15px;color:#B35310;margin-bottom:8px;}.tbc-box p{margin:0 0 10px;font-size:13.5px;line-height:1.7;color:#101828;}.tbc-s{font-size:11.5px!important;color:#667085!important;}'+
    '.tbc-x{border:1px solid #E4E7EC;background:#fff;border-radius:8px;padding:8px 16px;font-weight:700;cursor:pointer;font-family:inherit;}';
  (function(){ var s = document.createElement('style'); s.textContent = TBC_CSS; (document.head||document.documentElement).appendChild(s); })();

  /* ---------- 班級（取自專案合作主檔） ---------- */
  var WD = ['日','一','二','三','四','五','六'];
  function wdOf(d){ var p = d.split('-'); return '週' + WD[new Date(Date.UTC(+p[0], +p[1]-1, +p[2])).getUTCDay()]; }
  var TYPE_LBL = {one:['個人班（一對一）','1-on-1 class'], group:['團體班','Group class'], project:['專案班','Project class']};
  function typeLbl(t){ return T(TYPE_LBL[t][0], TYPE_LBL[t][1]); }
  function buildClasses(){
    return PL.classes().map(function(c){
      var ss = PL.classSessions(c.id).filter(function(s){ return !s.off; });
      var up = ss.filter(function(s){ return s.date >= TODAY; });
      var f = ss[0], t = PL.teacherOfClass(c.id);
      return {id:c.id, type:'project', name:c.name, level:T('專案合作','Project'), teacherRid:c.teacherRid, teacher:(t?t.name:'')+T(' 老師（班級老師）',' (class teacher)'),
        members:PL.students(c.id).map(function(r){return r.id;}), from:c.from, to:c.to,
        when: f ? wdOf(f.date)+' '+f.start+'–'+f.end : '', next: up[0] ? up[0].date+' '+up[0].start : '',
        sessions: up.slice(0,6).map(function(s){ return s.date; })};
    });
  }
  var CLASSES = PL ? buildClasses() : [];
  function myClasses(){ var me = PL.teacherMe(); return CLASSES.filter(function(c){ return c.teacherRid === me.id; }); }

  function seed(){
    var s = {v:2, nextId:100, hw:[], sub:[], exam:[], prep:{}};
    CLASSES.forEach(function(c, ci){
      var act = c.members.filter(function(id){ return (PL.rosterById(id)||{}).status === '已啟用'; });
      var defs = [
        {k:1, title:'單元 1 生詞造句（示意）', desc:'選 5 個生詞造句，文字回覆即可。', due:'2027-03-12', up:[], created:'2027-03-05'},
        {k:2, title:'朗讀本週對話並錄音（示意）', desc:'朗讀本週對話，錄音上傳。', due:'2027-03-19', up:['audio'], created:'2027-03-12'},
        {k:3, title:'週末行程短文（示意）', desc:'寫 3–5 句週末行程，可拍照上傳手寫稿。', due:'2027-03-24', up:['image'], created:'2027-03-14'}
      ];
      defs.forEach(function(d){
        var id = 'h' + c.id + d.k;
        s.hw.push({id:id, cid:c.id, title:d.title, desc:d.desc, due:d.due, to:c.members.slice(), up:d.up, from:'manual', created:d.created});
        c.members.forEach(function(m){
          var ai = act.indexOf(m), x = {hid:id, sid:m, st:'none'};
          if(ai >= 0){
            if(d.k === 1){
              if((ai+ci)%3 === 0){ x.st='graded'; x.text='我喜歡吃牛肉麵，也喜歡喝珍珠奶茶。'; x.files=[]; x.at='2027-03-11 20:10'; x.score=80+((ai*5+ci*3)%15); x.comment='句子通順，注意量詞。'; }
              else if((ai+ci)%3 === 1){ x.st='submitted'; x.text='今天我去圖書館看書。'; x.files=[]; x.at='2027-03-12 09:30'; }
            } else if(d.k === 2){
              if(ai === 1 && ci === 1){ x.st='returned'; x.text=''; x.files=['朗讀對話.m4a']; x.at='2027-03-14 22:00'; x.comment='聲音太小，請重錄一次。'; }
              else if((ai+ci)%2 === 0){ x.st='submitted'; x.text=''; x.files=['朗讀對話.m4a']; x.at='2027-03-14 21:15'; }
            } else if(d.k === 3 && ai === 2 && ci === 1){ x.st='submitted'; x.text='週末我和朋友去爬山。'; x.files=['手寫稿.jpg']; x.at='2027-03-15 08:20'; }
          }
          s.sub.push(x);
        });
      });
      s.exam.push({id:'e'+c.id, cid:c.id, title:'單元測驗：第 1–5 週（示意）', src:'quiz', due:'2027-03-31', to:c.members.slice(), created:'2027-03-10'});
      if(c.sessions[0]) s.prep[c.id+'|'+c.sessions[0]] = {note:'複習上週生詞；準備 5 分鐘口說活動（點餐）。', files:['生詞整理.pdf'], at:'2027-03-14'};
    });
    return s;
  }
  var S = null;
  function load(){ if(S) return S; try{ S = JSON.parse(localStorage.getItem(KEY)||'null'); }catch(e){ S=null; } if(!S || S.v!==2){ S = seed(); persist(); } return S; }
  function persist(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
  function reset(){ S = seed(); persist(); }

  function name(id){ var r = PL.rosterById(id); return r ? r.name : id; }
  function classById(id){ return CLASSES.filter(function(c){return c.id===id;})[0]; }
  function classesOfStudent(sid){ return CLASSES.filter(function(c){ return c.members.indexOf(sid)>=0; }); }
  function hwOf(cid){ return load().hw.filter(function(h){return h.cid===cid;}).sort(function(a,b){ return a.due<b.due?1:-1; }); }
  function subOf(hid){ return load().sub.filter(function(s){return s.hid===hid;}); }
  function subGet(hid,sid){ return load().sub.filter(function(s){return s.hid===hid&&s.sid===sid;})[0]; }
  function hwById(id){ return load().hw.filter(function(h){return h.id===id;})[0]; }
  function examOf(cid){ return load().exam.filter(function(e){return e.cid===cid;}); }
  function stLbl(st){ return st==='graded'?T('已批改','Graded'):st==='submitted'?T('待批改','To grade'):st==='returned'?T('已退回重交','Returned'):T('未繳交','Not submitted'); }
  function stCls(st){ return st==='graded'?'badge-ok':st==='submitted'?'badge-warn':st==='returned'?'badge-info':'badge-muted'; }
  function stat(hid){
    var h = hwById(hid), r = {n:h.to.length, submitted:0, graded:0, none:0, returned:0};
    h.to.forEach(function(sid){ var s = subGet(hid,sid)||{st:'none'}; if(s.st==='graded') {r.graded++; r.submitted++;} else if(s.st==='submitted') r.submitted++; else if(s.st==='returned') r.returned++; else r.none++; });
    return r;
  }
  function pendingGrade(cid){ var n=0; load().hw.forEach(function(h){ if(cid && h.cid!==cid) return; n += subOf(h.id).filter(function(s){return s.st==='submitted';}).length; }); return n; }
  /* ids：只算這些班級（班級老師只看自己的班） */
  function pendingGradeOf(ids){ var n=0; ids.forEach(function(id){ n += pendingGrade(id); }); return n; }
  function unprepared(ids){ var n=0; (ids||[]).forEach(function(id){ var c = classById(id); c.sessions.forEach(function(d){ var p = load().prep[c.id+'|'+d]; if(!p || !p.note) n++; }); }); return n; }

  function addHw(o){
    var s = load(); o.id = 'h'+(s.nextId++); o.created = TODAY; s.hw.push(o);
    o.to.forEach(function(sid){ s.sub.push({hid:o.id, sid:sid, st:'none'}); }); persist(); return o;
  }
  function addExam(o){ var s = load(); o.id = 'e'+(s.nextId++); o.created = TODAY; s.exam.push(o); persist(); return o; }
  function submit(hid, sid, data){
    var x = subGet(hid,sid); if(!x){ x = {hid:hid, sid:sid}; load().sub.push(x); }
    x.st = 'submitted'; x.text = data.text||''; x.files = data.files||[]; x.at = TODAY+' '+(data.time||'10:00'); delete x.comment; delete x.score; persist();
  }
  /* mode：graded 或 returned */
  function grade(hid, sid, mode, score, comment){
    var x = subGet(hid,sid); if(!x) return;
    x.st = mode; x.comment = comment||''; if(mode==='graded') x.score = score; else delete x.score; persist();
  }
  function setPrep(cid, date, note, files){ load().prep[cid+'|'+date] = {note:note, files:files||[], at:TODAY}; persist(); }

  function md(d){ return d ? d.slice(5).replace('-','/') : '－'; }
  function dueState(h){ return h.due < TODAY ? 'over' : (h.due===TODAY ? 'today' : 'ok'); }

  g.TLI_CS = {TODAY:TODAY, T:T, esc:esc, TBC:TBC, tbc:tbc, showTbc:showTbc, CLASSES:CLASSES, myClasses:myClasses, typeLbl:typeLbl,
    load:load, reset:reset, name:name, classById:classById, classesOfStudent:classesOfStudent, hwOf:hwOf, hwById:hwById, subOf:subOf, subGet:subGet, examOf:examOf,
    stLbl:stLbl, stCls:stCls, stat:stat, pendingGrade:pendingGrade, pendingGradeOf:pendingGradeOf, unprepared:unprepared,
    addHw:addHw, addExam:addExam, submit:submit, grade:grade, setPrep:setPrep, md:md, dueState:dueState};
})(window);
