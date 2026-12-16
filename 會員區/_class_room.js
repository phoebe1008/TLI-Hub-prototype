/* 學員端「進入教室」班級課模式（m16_classroom.html?type=class&sess=<堂次 id>）
   20261125 使用者指示：實體課也要像 Mandarin Lounge 有「進入教室」的概念，只是教室是實體的；也要有課綱、課前準備與教學教材。
   版面參考教師端 t16_classroom.html（課程資訊 → 上課狀態 → 課程大綱與目前階段｜課前準備＋課程教材）；學生版不顯示點名、隨堂記錄、「實際進度」（老師的隨堂紀錄）。
   資料：堂次＝PL.classSessions（含老師請假的停課／補課）；課綱、預習資料、教材＝PL.classPlanTitle／classPlanPoints／classPrepItems／CLASS_MAT_CID（與 t16 同一份，皆為示意）。
   入口：學習行事曆（_learning_cal.js）班級課彈窗「進入教室」。 */
(function (g) {
  var PL = g.TLI_PL; if (!PL) { return; }
  var T = PL.T, esc = PL.esc, pad = PL.pad, TZ = -7, N = PL.CLASS_N;
  /* 20261202：網址帶 #prep（學習行事曆列表的「課前準備」按鈕）時，捲到課前準備區塊；只在第一次繪製時捲動 */
  var PREP_DONE = false;
  function goPrep() { if (PREP_DONE || location.hash !== '#prep') { return; } PREP_DONE = true; var p = document.getElementById('crPrep'), b = p && p.closest('.cr-prep-blk'), c = p && p.closest('.card'), t = c && c.previousElementSibling; setTimeout(function () { (b || t || c || p).scrollIntoView({ block: 'start' }); }, 0); }
  var COURSE_NAME = PL.classCourseName; /* 同教師端學習報告、t16（使用者 20261124 指示）；20261201 起依語系顯示，改為函式 */
  var CSS = '.cr .c-cls{--cc:#2F6DB5;--cc-bg:#EAF1FA}.cr .c-lng{--cc:#B8336A;--cc-bg:#FBEAF1}.cr .ol.lr li{grid-template-columns:24px 124px minmax(0,1fr)}.cr .ol.lr li:not([data-go]){cursor:default}.cr .status .btn{max-width:360px}' + /* 20261130 Lounge 教室 */
    '.cr .sec-t{font-size:15px;font-weight:700;margin:20px 0 8px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.cr .sec-t .small{font-weight:600}' +
    '.cr .hd{border-top:5px solid var(--cc)}.cr .hd .kind{font-size:12px;font-weight:700;color:var(--cc)}.cr .hd h1{margin:2px 0 4px;font-size:21px;line-height:1.35}.cr .hd .sub{font-size:13px;color:var(--c-muted)}.cr .hd .badges{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}' +
    '.cr .info{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:12px}@media(max-width:900px){.cr .info{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:520px){.cr .info{grid-template-columns:1fr}}' +
    '.cr .info div{background:var(--c-bg);border-radius:8px;padding:8px 11px;font-size:11.5px;color:var(--c-muted);min-width:0}.cr .info b{display:block;font-size:13.5px;color:var(--c-text);margin-top:1px;overflow-wrap:anywhere}' +
    '.cr .hd-st{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;flex-wrap:wrap;margin-top:14px;padding-top:14px;border-top:1px solid var(--c-border)}.cr .hd-st .st-t{font-size:18px;font-weight:700;line-height:1.35}.cr .hd-st .st-s{font-size:12.5px;color:var(--c-muted);margin-top:2px}.cr .hd-st .st-loc{margin-top:0}.cr .hd-st .btn{min-width:200px}@media(max-width:520px){.cr .hd-st .btn{width:100%}}' + /* 20261203 上課狀態併入課程資訊卡 */
    '.cr .plan-topic{display:flex;margin-bottom:8px}.cr .plan-topic>b{flex:none}.cr .plan-topic>div{min-width:0;flex:1}.cr .tp-secs .um-sec{border-top:none;padding:4px 0 0;font-size:13px;font-weight:400}' + /* 20261203 主題 */
    '.cr .hd .hd-loc{display:flex;align-items:center;gap:5px;margin-top:2px}.cr .hd .hd-loc svg{width:14px;height:14px;flex:none;color:var(--cc)}' +
    '.cr .blk .pj-file{border-top:none;padding:6px 0}' + /* 20261216 使用者指示：同一段（課前準備、上課教材等）裡的素材不用實線分隔，只留段與段之間的線 */
    '.cr .blk{border-top:1px solid var(--c-border);margin-top:14px;padding-top:12px}.cr .blk>h4{margin:0 0 4px;font-size:12.5px;color:var(--c-muted);font-weight:700}.cr .blk .um-sec{font-size:13.5px}' + /* 20261203 本堂內容（單欄） */
    '.cr .status{text-align:center}.cr .cd-num{font-size:26px;font-weight:700;margin:6px 0 4px}.cr .st-loc{display:inline-flex;align-items:center;gap:6px;margin-top:8px;background:var(--cc-bg);color:var(--c-text);border-radius:20px;padding:5px 14px;font-size:13px;font-weight:700}.cr .st-loc svg{width:15px;height:15px;color:var(--cc)}' +
    '.cr .cols{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:0 18px}@media(max-width:900px){.cr .cols{grid-template-columns:1fr}}' +
    '.cr .stage-line{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:13px;margin-bottom:6px}.cr .stage-line b{font-size:15px}' +
    '.cr .pbar{position:relative;height:10px;border-radius:5px;background:var(--c-border);margin:2px 0 4px}.cr .pbar i{position:absolute;left:0;top:0;bottom:0;background:var(--cc);border-radius:5px;opacity:.35}.cr .pbar em{position:absolute;top:-4px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--cc);border:3px solid #fff;box-shadow:0 0 0 1px var(--cc)}' +
    '.cr .pbar-lbl{display:flex;justify-content:space-between;font-size:11px;color:var(--c-muted);margin-bottom:10px}' +
    '.cr .ol{list-style:none;margin:0;padding:0;max-height:440px;overflow-y:auto;border-top:1px solid var(--c-border)}.cr .ol li{display:grid;grid-template-columns:24px 82px minmax(0,1fr);gap:8px;align-items:center;padding:6px 6px;cursor:pointer;border-bottom:1px solid var(--c-border);font-size:13px}' +
    '.cr .ol .ic{width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;background:var(--c-bg);color:var(--c-muted);border:1px solid var(--c-border)}.cr .ol li.done .ic{background:#E4F5F0;color:#0B6B52;border-color:#BFE5D8}' +
    '.cr .ol li.cur{background:var(--cc-bg);border-radius:8px}.cr .ol li.cur .ic{background:var(--cc);color:#fff;border-color:var(--cc)}.cr .ol li.off{color:var(--c-muted)}.cr .ol li.off .ttl{text-decoration:line-through}.cr .ol .dt{font-size:12.5px;color:var(--c-muted);white-space:nowrap}.cr .ol li:not(.cur):hover{background:var(--c-bg)}.cr .ol .tg{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;min-width:0}.cr .ol .cur-tag{margin-left:0}.cr .ol .ttl{font-weight:700}' +
    '.cr .ol a{display:contents;color:inherit}.cr .ol .cur-tag{display:inline-block;margin-left:6px;font-size:10.5px;font-weight:700;padding:0 7px;border-radius:8px;background:var(--cc);color:#fff;vertical-align:1px}' +
    '.content.cr-wide{max-width:1080px}.cr .prep-row{display:block;padding:10px 0;border-top:1px solid var(--c-border);font-size:13px}.cr .prep-row:first-child{border-top:none;padding-top:0}.cr .prep-row h4{margin:0 0 2px;font-size:12px;color:var(--c-muted);font-weight:600}.cr .prep-row p{margin:0}.cr .prep-ttl{font-weight:700;font-size:14px;margin-bottom:2px}' +
    '.cr .pts{margin:0;padding-left:18px;font-size:13px;line-height:1.85}.cr #crPrep .pj-file:first-of-type{border-top:none}.cr .note{font-size:12px;color:var(--c-muted);margin:8px 2px 0}' +
    '.cr .badge-danger{background:#FDE8E8;color:#B42318}.cr .uq-box{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:10px;padding:9px 12px;border-radius:8px;background:#F1F8F5;border:1px solid #CDE9DF;font-size:13.5px;}.cr .uq-btns{display:flex;gap:8px;flex-wrap:wrap;flex:none}.cr .uq-l{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;}.cr .badge-uq{background:#E4F5F0;color:#0B6B52;}.cr-qov{position:fixed;inset:0;z-index:2147483000;background:#F5F7FA;display:flex;flex-direction:column}.cr-qov iframe{flex:1;width:100%;border:0;background:#F5F7FA}.cr .badge-test{background:#F1ECFA;color:#5B34A8}.cr .test-box{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px;padding:9px 12px;border-radius:8px;background:#F7F3FD;border:1px solid #E2D6F7;font-size:13.5px}.cr .plan-meta{font-size:12px;color:var(--c-muted);margin:-2px 0 6px}.cr .plan-goal{font-size:13px;margin-bottom:8px}.cr .plan-goal ol,.cr .plan-goal ul{margin:2px 0;padding-left:22px}.cr .plan-sub{font-size:12px;color:var(--c-muted);font-weight:600;margin-bottom:2px}.cr .test-next{margin-top:10px;font-size:12.5px;color:var(--c-muted)}.cr .test-next b{color:var(--c-text)}.cr .warn{background:#FFF4E5;border:1px solid #F5D3A6;color:#8A4B0F;border-radius:8px;padding:9px 12px;font-size:13px;margin-top:10px}';
  function slash(d) { return d.replace(/-/g, '/'); }
  function dLabel(d) { return PL.wd(d) + ' ' + slash(d); }
  function hm2m(s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; }
  function utcOf(date, hm) { var p = date.split('-'), h = hm.split(':'); return Date.UTC(+p[0], +p[1] - 1, +p[2], +h[0] - TZ, +h[1]); }
  function tpe(date, hm) { var d = new Date(utcOf(date, hm) + 8 * 3600000); return { date: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()), hm: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) }; }
  function fmtWait(m) {
    var d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mi = m % 60;
    if (d) { return T(d + ' 天 ' + h + ' 小時', d + ' d ' + h + ' h'); }
    if (h) { return T(h + ' 小時 ' + mi + ' 分', h + ' h ' + mi + ' min'); }
    return T(mi + ' 分', mi + ' min');
  }
  function toast(msg) { var t = document.getElementById('pjToast'); if (!t) { t = document.createElement('div'); t.id = 'pjToast'; t.className = 'pj-toast'; document.body.appendChild(t); } t.textContent = msg; t.style.display = 'block'; clearTimeout(g._crTt); g._crTt = setTimeout(function () { t.style.display = 'none'; }, 2200); }
  var ICO_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>';

  function mount(main) {
    var U = PL.me(), all = PL.classSessions(U.classId);
    if (!all.length) { main.innerHTML = '<div class="card">' + T('找不到班級課程。', 'Class not found.') + '</div>'; return; }
    var S = all.filter(function (x) { return x.id === PL.qs('sess'); })[0] || all.filter(function (x) { return !x.off && x.date >= PL.today; })[0] || all[0];
    var MIN_TO = Math.round((utcOf(S.date, S.start) - PL.nowUtc) / 60000), DUR = hm2m(S.end) - hm2m(S.start);
    function stateByMin(m) { return m > (S.mode === 'online' ? 15 : 0) ? 'before' : (m > -DUR ? 'open' : 'ended'); } /* 20261203：本堂線上時同 Lounge／教師端，開課前 15 分鐘開放進入 */
    var STATE = ['before', 'open', 'ended'].indexOf(PL.qs('state')) >= 0 ? PL.qs('state') : stateByMin(MIN_TO);
    var TOOL = PL.toolName(U.tool), PLACE = PL.partner().name + ' ' + S.room;
    main.classList.add('cr-wide'); /* m16 原本內容寬 640px；班級課兩欄版面放寬（同教師端 t16 1080px） */
    if (!document.getElementById('crCss')) { var st = document.createElement('style'); st.id = 'crCss'; st.textContent = CSS; document.head.appendChild(st); }
    /* 20261211 使用者指示：實體課頁標題「進入教室」改「課堂資訊」（Lounge 教室頁不變） */
    document.title = 'TLI Connect ' + T('會員區－課堂資訊', 'Member area – Class info');
    var _tbt = document.querySelector('.topbar-title'); if (_tbt) { _tbt.removeAttribute('data-i18n'); _tbt.textContent = T('課堂資訊', 'Class info'); }

    /* 上課狀態（20261203 使用者指示：併入上方課程資訊卡、簡化，不重複出現地點等資訊；本堂線上才出現進入教室按鈕）
       左邊：狀態（距上課時間／上課中／已結束）＋一行說明；右邊：實體課＝實體教室位置，線上＝開啟教室按鈕（可進入時） */
    function stL(t, sub) { return '<div><div class="st-t">' + t + '</div>' + (sub ? '<div class="st-s">' + sub + '</div>' : '') + '</div>'; }
    function statusHtml() {
      if (S.off) {
        var lv = S.leave;
        return stL(T('本堂老師請假，停課', 'Teacher on leave — this session is cancelled'), lv && lv.mode === 'makeup' ? T('補課：', 'Make-up: ') + dLabel(lv.mdate) + ' ' + lv.mstart + '–' + lv.mend + T('（同教室）', ' (same room)') : T('補課安排請留意老師通知。', 'Watch for your teacher\'s notice about a make-up session.'));
      }
      if (STATE === 'ended') { return stL(T('本堂已結束', 'This session has ended'), T('可回顧本堂課綱與教材。', 'You can review this session\'s outline and materials.')); }
      if (S.mode === 'online') {
        /* 20261214 使用者指示：不倒數，只說能不能進；未開放時寫出開放時刻（開課前 15 分鐘，學員當地時間） */
        if (STATE === 'before') { var od = new Date(utcOf(S.date, S.start) - 15 * 60000 + U.tzOffset * 3600000), oDate = od.getUTCFullYear() + '-' + pad(od.getUTCMonth() + 1) + '-' + pad(od.getUTCDate()), oHm = pad(od.getUTCHours()) + ':' + pad(od.getUTCMinutes());
          return stL(T('尚未開放進入', 'Not open yet'), T('本堂線上上課，' + dLabel(oDate) + ' ' + oHm + ' 開放進入', 'Online this time · opens ' + dLabel(oDate) + ' ' + oHm)); }
        return stL('<span class="badge badge-ok">' + T('可進入', 'Ready to join') + '</span>', '') + '<button type="button" class="btn btn-primary" id="crEnter">' + T('開啟 ' + TOOL + ' 教室', 'Open ' + TOOL + ' classroom') + '</button>';
      }
      var loc = '<div class="st-loc">' + ICO_PIN + esc(T('實體教室：', 'Classroom: ') + PLACE) + '</div>';
      if (STATE === 'before') { return stL(T('距上課 ', 'Starts in ') + fmtWait(Math.max(1, MIN_TO)), T('請準時到實體教室上課', 'Please arrive at the classroom on time')) + loc; }
      return stL('<span class="badge badge-ok">' + T('上課中', 'In session') + '</span>', '') + loc;
    }
    function demoHtml() {
      if (S.off) { return ''; }
      return '<span>' + T('示範狀態切換（原型用）', 'Demo state (prototype only)') + '</span>' + [['before', S.mode === 'online' ? T('開課前', 'Before class') : T('上課前', 'Before class')], ['open', S.mode === 'online' ? T('可進入', 'Ready to join') : T('上課中', 'In session')], ['ended', T('已結束', 'Ended')]] /* 20261203：本堂線上時同狀態文字 */.map(function (o) {
        return '<button type="button" class="' + (STATE === o[0] ? 'on' : '') + '" data-st="' + o[0] + '">' + o[1] + '</button>'; }).join('');
    }
    /* 本堂課綱（20261126 使用者指示：移到左欄最上方，包含課程設定的測驗；與教師端 t16 同一份示意資料） */
    var SHOW_NEXT_TEST = false;
    function testHtml() {
      var tk = PL.classTestOf(S.n);
      if (tk) { /* 20261215 使用者指示：期初／階段／期末測驗由老師開始或設定區間；學員到「線上測驗 › 階段考」作答 */
        var tc = PL.classTestCtrl(U.classId, tk), ts = PL.classTestState(U.rid, tk) || { done: false }, to = tc.state === 'open';
        var stx = ts.done ? T('已作答・' + ts.score + ' 分', 'Taken · ' + ts.score) : (to ? T('作答中・作答至 ' + PL.uqcFmt(tc.end).slice(5), 'Open until ' + PL.uqcFmt(tc.end).slice(5)) : (tc.state === 'sched' ? T(PL.uqcFmt(tc.start).slice(5) + ' 開放作答', 'Opens ' + PL.uqcFmt(tc.start).slice(5)) : (tc.state === 'closed' ? T('測驗已結束', 'Test closed') : T('老師開始後才能作答', 'Opens when the teacher starts it'))));
        return '<div class="test-box"><span class="badge badge-test">' + T('本堂測驗', 'Test in this session') + '</span><b>' + esc(PL.classTestName(tk)) + '</b><span class="small muted">' + stx + '</span>' + /* 20261216 使用者指示：拿掉「課程設定的測驗」；按鈕依狀態——已作答「查看成績」、開放作答中「前往作答」，都到線上測驗 › 階段考 */
          ((to || ts.done) ? '<a class="btn btn-outline btn-sm" style="margin-left:auto;" href="m11_quiz.html?tab=stage">' + (ts.done ? T('查看成績', 'View score') : T('前往作答', 'Take the test')) + '</a>' : '') + '</div>'; }
      if (!SHOW_NEXT_TEST) { return ''; } /* 20261203 使用者指示：「下一次測驗」（下一堂的資訊）不顯示；程式保留 */
      var nx = Object.keys(PL.CLASS_TESTS).map(function (k) { return { k: k, n: PL.CLASS_TESTS[k], d: PL.classTestDate(U.classId, k) }; }).filter(function (x) { return x.n > S.n && x.d; }).sort(function (a, b) { return a.n - b.n; })[0];
      return nx ? '<div class="test-next">' + T('下一次測驗：', 'Next test: ') + '<b>' + esc(PL.classTestName(nx.k)) + '</b>・' + T('第 ' + nx.n + ' 堂', 'session ' + nx.n) + '（' + slash(nx.d).slice(5) + '）</div>' : '';
    }
    /* 有後台課綱的堂次（第 1、2 堂，a02 實體課 W01／W02）：週次・級別・主題、學習目標、各節 */
    function planMeta() {
      var p = PL.classPlan(S.n); if (!p) { return ''; }
      return (p.goal ? TLI_MASTERS.goalHtml('plan-goal', T('核心目標', 'Core goal'), TLI_MASTERS.richHtml(T(p.goal, p.goalEn || p.goal))) : ''); /* 20261214 使用者指示：核心目標統一「圖示＋文字」 */ /* 20261214 使用者指示：本頁核心目標補回文字標籤（其他頁維持靶心圖示）；原：「核心目標」文字改成靶心圖示（文字留在 title／aria-label，滑鼠移上去與讀屏看得到），學員課程頁、學員教室頁、教師教室頁一致 */ /* 20261203：各節標題改由「本堂內容」各節＋教材列出（PL.classUnitMatHtml all） */ /* 20261130 使用者指示：另列各節標題； */ /* 20261130 使用者指示移除「主要句型」；改讀新課程第 n 單元；標題已是單元標題（週次 課次 主題），不再重複列 */
    }
    /* 單元測驗（20261126 使用者指示 W02、W03 先上；學員在教室頁線上作答 → m11 線上測驗頁）。作答狀況為示意（PL.unitQuizState） */
    function quizHtml() {
      var q = PL.classUnitQuiz(S.n); if (!q) { return ''; }
      var st = PL.unitQuizState(U.rid, S.n) || { done: false }, url = 'm11_quiz.html?type=course&course=' + encodeURIComponent(q.id), rt = q.retake !== false;
      /* 20261215 使用者指示：老師在教室頁按「開始」後才能作答，按「立即結束」或到結束時間就關閉（已作答的仍可查看結果） */
      var qc = PL.unitQuizCtrl(S.cid, S.n), qo = qc.state === 'open';
      var qcTxt = qo ? '・' + PL.quizCdHtml(qc.end) /* 20261215 使用者指示：作答中改顯示倒數 */ : (qc.state === 'closed' ? T('・測驗已結束', ' · test closed') : (qc.state === 'sched' ? T('・' + PL.uqcFmt(qc.start).slice(5) + ' 開放作答', ' · opens ' + PL.uqcFmt(qc.start).slice(5)) : T('・老師開始後才能作答', ' · opens when the teacher starts it')));
      return '<div class="uq-box" data-uq-box><div class="uq-l"><span class="badge badge-uq">' + T('單元測驗', 'Unit test') + '</span><b>' + esc(q.name) + '</b><span class="small muted">' + (st.done ? (st.score < 60 ? T('未達標・', 'Below pass mark · ') : T('已完成・', 'Completed · ')) + (st.attempts > 1 ? T('最佳 ', 'best ') : '') + st.score + T(' 分', '') + (st.attempts > 1 ? T('・已作答 ' + st.attempts + ' 次', ' · ' + st.attempts + ' attempts') : '') : T('線上作答・尚未作答', 'Online · not taken yet')) + (rt ? T('・可重複刷題', ' · unlimited practice') : T('・只能作答一次', ' · one attempt')) + qcTxt + '</span></div>' +
        '<div class="uq-btns">' + (!st.done && !qo ? '<span class="btn btn-outline btn-sm" aria-disabled="true" style="opacity:.55;cursor:not-allowed;">' + (qc.state === 'closed' ? T('已結束', 'Closed') : T('尚未開放', 'Not open yet')) + '</span>' : '<a class="btn ' + (st.done ? 'btn-outline' : 'btn-primary') + ' btn-sm" href="' + url + (st.done ? '&view=result' : '') + '" data-quiz="' + esc(q.name) + '"' + (st.done ? '' : ' data-uq-go') + '>' + (st.done ? T('查看結果', 'View result') : T('開始測驗', 'Start test')) + '</a>') +
        (st.done && rt && qo ? '<a class="btn btn-primary btn-sm" href="' + url + '&drill=1" data-quiz="' + esc(q.name) + '" data-uq-go>' + T('重新測驗', 'Retake test') + '</a>' : '') + '</div></div>'; /* 20261126 使用者指示按鈕文字「重新測驗」；兩顆按鈕放一起 */
    }
    /* 20261216 依 1215 會議：學期班與影音學習底層各自建立，前端用相同章節（第 n 堂＝W0n＝影音課程同一週次的節）串接，上完課可直接連回影音學習看補充影片。
       影音課程（skuC05）每節記錄對應週次 wk；學員沒有這門影音課程、或該週沒有對應節時不顯示 */
    function videoHtml() {
      var hit = PL.classVid(S.n); /* 20261216：對應邏輯移到 PL.classVid，與我的課程「課程大綱」共用 */
      if (!hit) { return ''; }
      return PL.classVidRowHtml(T('影音學習・', 'Video learning · ') + T(hit.s.zh, hit.s.en), hit.href); /* 20261216 使用者指示（方案 A）：改成「補充教材」段的一列；原寫法見 .bak_20261216 */
    }
    /* 20261203 使用者指示：本堂課綱、課前準備、本堂教材併成一張「本堂內容」（單欄）：課綱（標題、核心目標、測驗）→ 課前準備 → 各節與該節教材（課前準備的教材另標）；課程教材（整門課共用）另一張卡 */
    function planHtml() {
      /* 20261216 使用者指示（方案 A）：依時間分三段——課前準備 → 上課教材 → 測驗與補充，每個素材只列一次；節名稱只在「主題」列一次（大標是單元名稱，這裡列節名稱）。
         原本各節底下列教材、課前準備另列一次、影音學習另一塊，見 .bak_20261216 */
      var secs = PL.classSecNames(S.n), tq = quizHtml() + testHtml(), vd = videoHtml();
      return '<div class="sec-t">' + T('本堂內容', 'This session') + '</div><div class="card c-cls">' + planMeta() +
        (secs.length ? '<div class="plan-goal plan-topic"><b>' + T('主題：', 'Topic: ') + '</b><div>' + esc(secs.join('、')) + '</div></div>' : '') +
        (PL.classPrepItems(S).length ? '<div class="blk cr-prep-blk"><h4>' + T('課前準備', 'Before class') + '</h4><div id="crPrep"></div></div>' : '') /* 20261214 使用者指示：沒有課前準備資料就不顯示這一塊 */ +
        (PL.classLessonItems(S).length ? '<div class="blk cr-les-blk"><h4>' + T('上課教材', 'Class materials') + '</h4><div id="crLesson"></div></div>' : '') +
        /* 20261216 使用者指示：測驗與補充教材分成兩段，沒有測驗就不顯示「測驗」段；沒有補充影片就不顯示「補充教材」段 */
        (tq ? '<div class="blk cr-tq-blk"><h4>' + T('測驗', 'Tests') + '</h4>' + tq + '</div>' : '') +
        (vd ? '<div class="blk cr-vid-blk"><h4>' + T('補充教材', 'Extra materials') + '</h4>' + vd + '</div>' : '') + '</div>';
    }
    /* 課程進度（20261126 使用者指示簡化）：每堂一行（堂次、日期、標記：本堂、已上、停課與補課日、線上、測驗）；點任一堂切換到該堂教室 */
    /* 20261130：課程進度每堂展開的測驗（同本堂課綱的單元測驗：開始測驗／查看結果，在教室頁滿版作答） */
    var RES_OPTS = { quiz: function (q, n) {
      var mq = PL.classUnitQuiz(n); if (!mq || mq.id !== q.id) { return { sub: T('線上作答', 'Online') }; }
      var st = PL.unitQuizState(U.rid, n) || { done: false }, url = 'm11_quiz.html?type=course&course=' + encodeURIComponent(q.id);
      return { sub: st.done ? T('已完成・' + st.score + ' 分', 'Completed · ' + st.score) : T('線上作答・尚未作答', 'Online · not taken yet'),
        btn: '<a class="btn ' + (st.done ? 'btn-outline' : 'btn-primary') + ' btn-sm" href="' + url + (st.done ? '&view=result' : '') + '" data-quiz="' + esc(q.name) + '">' + (st.done ? T('查看結果', 'View result') : T('開始測驗', 'Start test')) + '</a>' };
    } };
    /* 20261203 使用者指示：「課程進度」移除，教室只呈現該堂需要的資訊（程式保留，要恢復時把 SHOW_OUTLINE 改 true） */
    var SHOW_OUTLINE = false;
    function outlineHtml() {
      var list = all.filter(function (x) { return !x.makeup; }), tot = list.length;
      var curId = S.makeup ? S.orig.id : S.id, pos = list.map(function (x) { return x.id; }).indexOf(curId), pp = tot > 1 ? pos / (tot - 1) * 100 : 0;
      return '<div class="sec-t">' + T('課程進度', 'Course progress') + '</div><div class="card c-cls">' +
        '<div class="stage-line"><span>' + T('本堂位於', 'This session is') + ' <b>' + T('第 ' + (pos + 1) + ' 堂／共 ' + tot + ' 堂', '#' + (pos + 1) + ' of ' + tot) + '</b></span><span class="muted">' + T('已完成 ' + Math.round(pos / tot * 100) + '%', 'Completed ' + Math.round(pos / tot * 100) + '%') + '</span></div>' +
        '<div class="pbar"><i style="width:' + pp + '%"></i><em style="left:' + pp + '%"></em></div><div class="pbar-lbl"><span>' + slash(list[0].date) + '</span><span>' + slash(list[tot - 1].date) + '</span></div>' +
        '<ol class="ol">' + list.map(function (x) {
          var isCur = x.id === curId, done = !x.off && x.date < PL.today, cls = isCur ? 'cur' : (x.off ? 'off' : (done ? 'done' : '')), tk = PL.classTestOf(x.n), tags = [];
          if (isCur) { tags.push('<span class="cur-tag">' + T('本堂', 'Now') + '</span>'); }
          if (tk) { tags.push('<span class="badge badge-test">' + esc(PL.classTestName(tk)) + '</span>'); }
          if (PL.classUnitQuiz(x.n)) { tags.push('<span class="badge badge-uq">' + T('單元測驗', 'Unit test') + '</span>'); }
          if (x.off) { tags.push('<span class="badge badge-danger">' + T('停課', 'Cancelled') + '</span>' + (x.leave && x.leave.mode === 'makeup' ? ' <span class="small muted">' + T('補課 ', 'Make-up ') + x.leave.mdate.slice(5).replace('-', '/') + '</span>' : '')); }
          if (x.mode === 'online') { tags.push('<span class="badge badge-info">' + T('線上', 'Online') + '</span>'); }
          var go = x.off && x.leave && x.leave.mode === 'makeup' ? x.id + 'm' : x.id;
          return '<li class="' + cls + '" data-go="' + go + '" tabindex="0"' + (isCur ? ' aria-current="true"' : '') + '><span class="ic">' + (done && !isCur ? '✓' : x.n) + '</span><span class="dt">' + x.date.slice(5).replace('-', '/') + ' ' + PL.wd(x.date) + '</span><span class="tg">' + (PL.classPlan(x.n) ? '<span class="ttl">' + esc(PL.classPlanTitle(x.n)) + '</span>' : '') + tags.join('') + PL.classResToggle(x, isCur) + '</span></li>' + PL.classResPanel(x, isCur, RES_OPTS); /* 20261130：每堂可展開後台設定的資源 */
        }).join('') + '</ol><p class="note">' + T('點任一堂可查看該堂的課綱與預習資料；點「資源」可展開該堂的教材與測驗。', 'Click a session to see its outline and preview materials; click “Resources” to expand its materials and tests.') + '</p></div>';
    }
    /* 本堂教材（20261203 使用者指示：課程進度移除後，本堂資源改列「本堂教材」；放左欄本堂課綱下方，與本堂資訊放一起） */
    function unitHtml() {
      return '<div class="sec-t">' + T('本堂教材', 'Materials for this session') + '</div><div class="card c-cls" id="crUnit">' + PL.classUnitMatHtml(S) + '</div><p class="note">' + T('後台課程管理本堂單元的教材（與老師端同一份）；標「課前準備」的也列在「課前準備」。', 'Materials in this session\'s unit in course management (same as the teacher\'s view); items marked “Before class” also appear under Before class.') + '</p>';
    }
    /* 課前準備（20261126 起只放課前預習資料；本堂課綱移到左欄） */
    function prepHtml() {
      return '<div class="sec-t">' + T('課程教材' /* 20261203：課前準備併入「本堂內容」，這裡只留課程教材 */, 'Course materials') + '</div><div id="crMat"></div><p class="note">' + T('教材為示範資料。', 'Materials are sample data.') + '</p>';
    }
    /* 滿版測驗視窗（20261126 使用者指示）：在教室頁上蓋一層作答，交卷或關閉後回到教室頁，不跳到「線上測驗」頁。內容沿用 m11（嵌入模式）
       20261130 使用者指示線上測驗頁與教室頁共用同一個滿版版面：上方列（測驗名稱、關閉、作答中關閉確認）改由 m11 提供，這裡只負責蓋滿畫面與收尾 */
    function openQuiz(url, name) {
      var ov = document.createElement('div'); ov.className = 'cr-qov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', name);
      ov.innerHTML = '<iframe src="' + url + '&embed=1" title="' + esc(name) + '"></iframe>';
      document.body.appendChild(ov); document.body.style.overflow = 'hidden';
      var answering = false;
      function close(force) {
        if (!force && answering && !g.confirm(T('測驗還沒交卷，關閉後本次作答不會保留。確定要關閉嗎？', 'You have not submitted. Your answers will be lost. Close anyway?'))) { return; }
        g.removeEventListener('message', onMsg); document.removeEventListener('keydown', onKey); ov.remove(); document.body.style.overflow = ''; render();
      }
      function onMsg(e) { var d = e.data || {}; if (!d.tliQuiz) { return; } if (d.type === 'answering') { answering = true; } if (d.type === 'done') { answering = false; } if (d.type === 'close') { close(true); } }
      function onKey(e) { if (e.key === 'Escape') { close(false); } }
      g.addEventListener('message', onMsg); document.addEventListener('keydown', onKey);
      var fr = ov.querySelector('iframe'); fr.onload = function () { try { fr.focus(); } catch (e) {} };
    }
    function render() {
      var badges = [];
      /* 20261203 使用者指示：實體排課不需要上課狀態（距上課時間、上課中、已結束與示範切換）；本堂線上（要有進入教室按鈕）與停課（補課資訊）才顯示 */
      var SHOW_ST = S.off || S.mode === 'online';
      if (S.off) { badges.push('<span class="badge badge-danger">' + T('老師請假・停課', 'Teacher leave – cancelled') + '</span>'); }
      if (S.makeup) { badges.push('<span class="badge badge-warn">' + T('補課', 'Make-up') + '</span>'); }
      /* 20261203：「本堂線上」標籤與小標「班級課（本堂線上）」重複，移除 */
      var h = '<div class="cr"><div style="margin-bottom:12px;"><a class="btn btn-outline btn-sm" href="' + (PL.qs('from') === 'list' ? 'm03_schedule.html?view=list&lf=cls' : 'm03_schedule.html?view=week&d=' + S.date) /* 20261203 使用者指示：從列表進來回列表 */ + '" style="display:inline-flex;align-items:center;gap:6px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><path d="M15 18l-6-6 6-6"/></svg>' + T('回學習行事曆', 'Back to Learning Schedule') + '</a></div>' +
        '<div class="card hd c-cls"><div class="kind">' + (S.mode === 'online' ? T('學期班（本堂線上）', 'Semester class (online this time)') : T('學期班', 'Semester class')) /* 20261215 使用者指示：「班級課」改稱「學期班」 */ /* 20261203 使用者指示：「實體課」改「班級課」，同學習行事曆 */ + '・' + esc(COURSE_NAME()) + '</div><h1>' + esc(String(PL.classPlanTitle(S.n)).replace(/^W\d+\s*/, '')) /* 20261214 使用者指示：大標改本堂主題、課名移到小標；W07 是週次，不顯示 */ + '</h1><div class="sub">' + esc(U.teacherName) + T(' 老師', '') + '</div>' + /* 20261214 使用者指示：比照 Lounge 頁簡化，副標只留班級老師（堂次、日期時間在行事曆已有） */
        /* 20261214 使用者指示：地點也不顯示 */
        (badges.length ? '<div class="badges">' + badges.join('') + '</div>' : '') +
        (S.makeup ? '<div class="warn">' + T('本堂為 ' + dLabel(S.orig.date) + ' 第 ' + S.n + ' 堂的補課。', 'Make-up for session ' + S.n + ' on ' + dLabel(S.orig.date) + '.') + '</div>' : '') +
        (SHOW_ST ? '<div class="hd-st">' + statusHtml() + '</div>' : '') + '</div>' + /* 20261203 使用者指示：當地時間／台北時間／地點／班級老師資訊格移除；上課狀態併入這張卡 */
        (SHOW_ST ? '<div class="demo-state" id="crDemo">' + demoHtml() + '</div>' : '') +
        '<div class="cr-one">' + planHtml() + (SHOW_OUTLINE ? outlineHtml() : '') + prepHtml() + '</div></div>'; /* 20261203 使用者指示：改單欄（本堂內容 → 課程教材） */ /* 20261126：本堂課綱移到左欄 */
      main.innerHTML = h;
      if (document.getElementById('crPrep')) { PL.materialsMount(document.getElementById('crPrep'), null, PL.classPrepItems(S), { bare: true, note: '', empty: T('本堂沒有課前準備資料。', 'No pre-class materials for this session.'), back: T('返回課前準備', 'Back to before class'), fullscreen: true }); goPrep(); } /* 20261202：從學習行事曆列表「課前準備」進來時捲到課前準備 */ /* 20261130：讀後台勾選；電子書閱讀同課程教材用全螢幕 */
      PL.classResMount(main.querySelector('.ol')); /* 20261130 */ PL.classUnitMatMount(document.getElementById('crUnit')); /* 20261203 */ PL.materialsMount(document.getElementById('crLesson'), null, PL.classLessonItems(S), { bare: true, note: '', fullscreen: true }); /* 20261216 上課教材 */
      PL.materialsMount(document.getElementById('crMat'), PL.CLASS_MAT_CID, [], { note: '' /* 20261214 使用者指示：拿掉說明句（每份教材已標示電子書／線上閱讀，按鈕分閱讀與下載） */, fullscreen: true });
      main.querySelectorAll('#crDemo [data-st]').forEach(function (btn) { btn.onclick = function () { STATE = btn.getAttribute('data-st'); try { var u = new URL(location.href); u.searchParams.set('state', STATE); history.replaceState(null, '', u); } catch (e) {} render(); }; });
      main.querySelectorAll('.ol [data-go]').forEach(function (li) { var go = function () { var id = li.getAttribute('data-go'); if (id === S.id) { return; } location.href = 'm16_classroom.html?type=class&sess=' + encodeURIComponent(id); }; li.onclick = go; li.onkeydown = function (e) { if (e.key === 'Enter') { go(); } }; });
      var ce = document.getElementById('crEnter'); if (ce) { ce.onclick = function () { toast(T('示意：正式版會開啟 ' + TOOL + ' 教室（學員進入方式待確認）', 'Sample: opens the ' + TOOL + ' classroom (how learners join is to be confirmed)')); }; }
      PL.quizCdMount(); /* 20261215 單元測驗倒數 */
      main.querySelectorAll('[data-quiz]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); openQuiz(a.getAttribute('href'), a.getAttribute('data-quiz')); }; });
      var cur = main.querySelector('.ol li.cur'); if (cur) { var ol = cur.parentNode, p1 = cur.previousElementSibling, top = (p1 && p1.previousElementSibling) || p1 || cur; ol.scrollTop = Math.max(0, top.offsetTop - ol.offsetTop); }
      PL.xl(main);
    }
    render();
    if (g.TLI_I18N) { g.TLI_I18N.onRefresh(render); }
  }
  /* ================= Mandarin Lounge 團體場次教室（m16_classroom.html?lesson=<預約 id>&type=chat） =================
     20261130 使用者指示：學員版進入 Mandarin Lounge 教室，畫面跟教師端 t16 一樣用滿版方式呈現（原本是 640px 單欄）。
     版面同 t16：課程資訊 → 上課狀態（開課前 15 分鐘開放進入、三態示範切換）→ 左欄「本場課綱」＋場次清單｜右欄「課前準備」＋「上課提醒」。
     本場課綱、課前預習資料與教師端同一份示意（PL.loungePlanPoints／loungePrepItems）。
     學員是逐場預約，沒有教師端「本時段場次與主題」的每週系列，左欄下方改列自己的場次：已參加（PL.seedHistory，示意）與已預約（PL.myBookings），點已預約的場次可切換教室。
     學生版不顯示報名人數、學生名單與出席勾選（教師端才有）。
     info：{id, topic, topicEn, teacher, utc, date, time（學員當地）, tpDate, tpTime（台北）, tool, badge}
     hooks：{openRoom(), feedbackUrl, reminders()→[字串], back:{href,label}} */
  function mountLounge(main, info, hooks) {
    var U = PL.me(), MIN_TO = Math.round((info.utc - PL.nowUtc) / 60000);
    function stateByMin(m) { return m > 15 ? 'before' : (m > -30 ? 'open' : 'ended'); }
    var STATE = ['before', 'open', 'ended'].indexOf(PL.qs('state')) >= 0 ? PL.qs('state') : stateByMin(MIN_TO);
    main.classList.add('cr-wide');
    if (!document.getElementById('crCss')) { var st = document.createElement('style'); st.id = 'crCss'; st.textContent = CSS; document.head.appendChild(st); }
    document.title = 'TLI Connect ' + T('會員區－進入教室', 'Member area – Classroom');
    function end30(t) { var m = hm2m(t) + 30; return pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60); }
    function topic() { return T(info.topic, info.topicEn || info.topic); }
    function TOOL() { return PL.toolName(info.tool); }
    function stL(t, sub) { return '<div><div class="st-t">' + t + '</div>' + (sub ? '<div class="st-s">' + sub + '</div>' : '') + '</div>'; }
    function statusHtml() { /* 20261203 使用者指示：上課狀態併入上方資訊卡、簡化；線上教室在可進入時出現按鈕 */
      /* 20261214 使用者指示：不倒數計時，只說能不能進；未開放時寫出開放的時刻（開課前 15 分鐘，學員當地時間） */
      if (STATE === 'before') { var od = new Date(info.utc - 15 * 60000 + U.tzOffset * 3600000), oDate = od.getUTCFullYear() + '-' + pad(od.getUTCMonth() + 1) + '-' + pad(od.getUTCDate()), oHm = pad(od.getUTCHours()) + ':' + pad(od.getUTCMinutes());
        return stL(T('尚未開放進入', 'Not open yet'), T(dLabel(oDate) + ' ' + oHm + ' 開放進入', 'Opens ' + dLabel(oDate) + ' ' + oHm)); }
      if (STATE === 'open') { return stL('<span class="badge badge-ok">' + T('可進入', 'Ready to join') + '</span>', '') + '<button type="button" class="btn btn-primary" id="lrEnter">' + T('開啟 ' + TOOL() + ' 教室', 'Open ' + TOOL() + ' classroom') + '</button>'; }
      return stL(T('本場已結束', 'This session has ended'), '') + '<a class="btn btn-outline" href="' + hooks.feedbackUrl + '">' + T('填寫課後回饋', 'Give class feedback') + '</a>';
    }
    function demoHtml() {
      return '<span>' + T('示範狀態切換（原型用）', 'Demo state (prototype only)') + '</span>' + [['before', T('開課前', 'Before class')], ['open', T('可進入', 'Ready to join')], ['ended', T('已結束', 'Ended')]].map(function (o) {
        return '<button type="button" class="' + (STATE === o[0] ? 'on' : '') + '" data-st="' + o[0] + '">' + o[1] + '</button>'; }).join('');
    }
    function planHtml() {
      /* 20261203：同班級課，本場課綱與課前準備併成一張「本場內容」（單欄） */
      return '<div class="sec-t">' + T('本場內容', 'This session') + '</div><div class="card c-lng"><p class="prep-ttl">' + esc(topic()) + '</p><ul class="pts">' + PL.loungePlanPoints().map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<div class="blk cr-prep-blk"><h4>' + T('課前準備', 'Before class') + '</h4><div id="crPrep"></div></div></div>'; /* 20261203 使用者指示：卡片下方說明不顯示（同班級課） */
    }
    var SHOW_MINE = false;
    function mineHtml() {
      var list = PL.seedHistory(U.rid).map(function (x) { return { id: x.id, date: x.date, time: x.time, topic: x.topic, topicEn: x.topicEn, done: true }; })
        .concat(PL.myBookings(U.rid).filter(function (b) { return b.status === 'booked'; }).map(function (b) { return { id: b.id, date: b.date, time: b.time, topic: b.topic, topicEn: b.topicEn, booked: true }; }));
      if (!list.some(function (x) { return x.id === info.id; })) { list.push({ id: info.id, date: info.date, time: info.time, topic: info.topic, topicEn: info.topicEn }); }
      list.sort(function (a, b) { var x = a.date + a.time, y = b.date + b.time; return x < y ? -1 : (x > y ? 1 : 0); });
      var nDone = list.filter(function (x) { return x.done; }).length, nBk = list.filter(function (x) { return x.booked; }).length;
      return '<div class="sec-t">' + T('我的 Mandarin Lounge 場次', 'My Mandarin Lounge sessions') + '<span class="small muted">' + T('已參加 ' + nDone + ' 場・已預約 ' + nBk + ' 場', nDone + ' attended · ' + nBk + ' booked') + '</span></div><div class="card c-lng">' +
        '<ol class="ol lr">' + list.map(function (x, i) {
          var isCur = x.id === info.id, cls = isCur ? 'cur' : (x.done ? 'done' : ''), tags = [];
          if (isCur) { tags.push('<span class="cur-tag">' + T('本場', 'Now') + '</span>'); }
          else if (x.done) { tags.push('<span class="badge badge-ok">' + T('已參加', 'Attended') + '</span>'); }
          else if (x.booked) { tags.push('<span class="badge badge-info">' + T('已預約', 'Booked') + '</span>'); }
          var go = x.booked && !isCur;
          return '<li class="' + cls + '"' + (go ? ' data-go="' + esc(x.id) + '" tabindex="0"' : '') + (isCur ? ' aria-current="true"' : '') + '><span class="ic">' + (x.done && !isCur ? '✓' : (i + 1)) + '</span><span class="dt">' + x.date.slice(5).replace('-', '/') + ' ' + PL.wd(x.date) + ' ' + x.time + '</span><span class="tg"><span class="ttl">' + esc(T(x.topic, x.topicEn || x.topic)) + '</span>' + tags.join('') + '</span></li>';
        }).join('') + '</ol><p class="note">' + T('每場一個主題；點已預約的場次可切換到該場教室。已參加的場次為示意。', 'Each session has one topic. Click a booked session to switch classrooms. Attended sessions are samples.') + '</p></div>';
    }
    function prepHtml() {
      return '' + /* 20261203：課前準備併入「本場內容」，這裡只留上課提醒 */
        '<div class="sec-t">' + T('上課提醒', 'Reminders') + '</div><div class="card"><ul class="pts">' + hooks.reminders().map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul></div>';
    }
    function render() {
      var local = U.tzOffset !== 8;
      var h = '<div class="cr"><div style="margin-bottom:12px;"><a class="btn btn-outline btn-sm" href="' + hooks.back.href + '" style="display:inline-flex;align-items:center;gap:6px;"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px;"><path d="M15 18l-6-6 6-6"/></svg>' + hooks.back.label + '</a></div>' +
        '<div class="card hd c-lng"><div class="kind">' + T('Mandarin Lounge 團體場次', 'Mandarin Lounge group session') + '</div><h1>' + esc(topic()) + '</h1>' +
        /* 20261214 使用者指示：以學生進教室的角度簡化——時間（行事曆已有）、30 分鐘說明、來源標籤、台北時間都拿掉，只留帶領老師；取消預約不放在這頁 */
        '<div class="sub">' + esc(info.teacher) + T(' 老師', '') + '</div>' +
        '<div class="hd-st">' + statusHtml() + '</div></div>' + /* 20261203 使用者指示：時間／地點／帶領老師資訊格移除；上課狀態併入這張卡 */
        '<div class="demo-state" id="crDemo">' + demoHtml() + '</div>' +
        '<div class="cr-one">' + planHtml() + (SHOW_MINE ? mineHtml() : '') /* 20261203 使用者指示：教室只呈現該場需要的資訊，「我的 Mandarin Lounge 場次」移除（程式保留，SHOW_MINE 改 true 可恢復） */ + prepHtml() + '</div></div>'; /* 20261203 單欄 */
      main.innerHTML = h;
      PL.materialsMount(document.getElementById('crPrep'), null, PL.loungePrepItems(info.id, info.topic, info.topicEn), { bare: true, note: '', back: T('返回課前準備', 'Back to before class') }); goPrep();
      main.querySelectorAll('#crDemo [data-st]').forEach(function (btn) { btn.onclick = function () { STATE = btn.getAttribute('data-st'); try { var u = new URL(location.href); u.searchParams.set('state', STATE); history.replaceState(null, '', u); } catch (e) {} render(); }; });
      main.querySelectorAll('.ol [data-go]').forEach(function (li) { var go = function () { location.href = 'm16_classroom.html?lesson=' + encodeURIComponent(li.getAttribute('data-go')) + '&type=chat'; }; li.onclick = go; li.onkeydown = function (e) { if (e.key === 'Enter') { go(); } }; });
      var en = document.getElementById('lrEnter'); if (en) { en.onclick = hooks.openRoom; }
      var cur = main.querySelector('.ol li.cur'); if (cur) { var ol = cur.parentNode, p1 = cur.previousElementSibling, top = (p1 && p1.previousElementSibling) || p1 || cur; ol.scrollTop = Math.max(0, top.offsetTop - ol.offsetTop); }
      PL.xl(main);
    }
    render();
    if (g.TLI_I18N) { g.TLI_I18N.onRefresh(render); }
  }
  g.TLI_CR = { mount: mount, mountLounge: mountLounge };
})(window);
