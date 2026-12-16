/* 學員端「學習行事曆」（專案合作學員；m03_schedule.html 的專案合作視圖）
   20261125 使用者指示：「我的課表」改成「學習行事曆」，用日曆方式呈現；參考教師端 t15 教學行事曆改成學生用，學生不需要的功能（如點名）不放。
   內容：班級實體課（課表與教師端共用 _project_learning.js CLASS_SCHED，含老師請假的停課／補課）、已預約與已上過的 Mandarin Lounge 團體場次。
   與教師端相同：週／月檢視、上一頁／今天／下一頁、類別篩選、手機週檢視改清單、點選看詳細（彈窗）。
   學生版拿掉：點名、隨堂記錄、出席統計、老師請假／停課操作、學生名單。
   彈窗動作：Lounge 未開始 → 進入教室、取消預約（開始前 2 小時內不可取消，同 m14）、加入 Google 日曆；班級課 → 加入 Google 日曆、進入教室（20261125，m16 班級課模式）。
   時間以學校當地時間（亞利桑那 UTC-7）顯示，彈窗另列台北時間。
   依賴：_project_learning.js（TLI_PL）。由 pjMount('m03') 呼叫 TLI_LCAL.mount(root, u)。 */
(function (g) {
  'use strict';
  var PL = g.TLI_PL; if (!PL) { return; }
  var T = PL.T, esc = PL.esc, pad = PL.pad, TODAY = PL.today, TZ = -7;
  var st = { plan: '', lv: 'all' /* 20261214 BugSmash #102：方案、等級篩選 */, f: 'all', lf: PL.qs('lf') === 'lng' ? 'lng' : 'cls' /* 20261203：教室返回列表時帶回選中的課程 */, toNext: false, view: ['month', 'list'].indexOf(PL.qs('view')) >= 0 ? PL.qs('view') : 'week', d: PL.qs('d') || TODAY };
  var U = null, ROOT = null, MS = null;
  st.toNext = st.view === 'list';

  var CSS = '.lc-c-cls{--cc:#2F6DB5;--cc-bg:#EAF1FA}.lc-c-lng{--cc:#B8336A;--cc-bg:#FBEAF1}' +
    '.lc-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:10px}' +
    '.lc-chips{display:flex;gap:6px;flex-wrap:wrap}.lc-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:20px;border:1px solid var(--c-border);background:#fff;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;color:var(--c-text);min-height:36px}' +
    '.lc-chip .dot{width:10px;height:10px;border-radius:50%;background:var(--cc,#98A2B3);flex:none}.lc-chip.on{border-color:var(--cc,var(--c-primary));background:var(--cc-bg,#E6EEF8);box-shadow:inset 0 0 0 1px var(--cc,var(--c-primary))}.lc-chip.all.on{background:var(--c-primary);color:#fff;border-color:var(--c-primary);box-shadow:none}' +
    '.lc-seg{display:inline-flex;border:1px solid var(--c-border);border-radius:8px;overflow:hidden;background:#fff}.lc-seg button{border:none;background:none;padding:7px 16px;font-size:13px;font-weight:700;color:var(--c-muted);cursor:pointer;font-family:inherit;min-height:36px}.lc-seg button.on{background:var(--c-primary);color:#fff}' +
    '.lc-nav{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lc-nav .lbl{font-size:16px;font-weight:700;min-width:150px}.lc-ib{width:36px;height:36px;border-radius:8px;border:1px solid var(--c-border);background:#fff;cursor:pointer;font-size:16px;color:var(--c-text);display:inline-flex;align-items:center;justify-content:center}' +
    '.lc-tz{font-size:12px;color:var(--c-muted);margin:0 0 8px}' +
    '.lc-tzrow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin:0 0 8px}.lc-tzrow .lc-tz{margin:0}.lc-plg{margin-left:auto;font-size:12px;color:var(--c-muted);display:inline-flex;align-items:center}' + /* 20261216 使用者指示：日曆右上角註明課前準備圖示的意思；列表檢視有「課前準備」按鈕，不顯示 */
    /* 20261215 使用者指示：第二列＝‹ 今天 › 日期 … 週／月／列表；手機：篩選下拉同一行、課程按鈕一行可左右滑、日期移到按鈕下一行 */
    '.lc-bar2{justify-content:flex-start}.lc-bar2 .lbl{font-size:16px;font-weight:700}.lc-bar2 .lc-seg{margin-left:auto}' +
    /* 20261215 使用者同意：課程按鈕改下拉，三個下拉同一行；手機排兩欄（方案、課程第一行，等級第二行） */
    '@media(max-width:560px){.lc-bar1 .lc-left{width:100%;display:grid;grid-template-columns:1fr 1fr}.lc-bar1 .lc-sel{min-width:0;width:100%}' +
    '.lc-bar2{display:grid;grid-template-columns:auto 1fr;grid-template-areas:"nav seg" "lbl lbl";gap:8px}.lc-bar2 .lc-nav{grid-area:nav}.lc-bar2 .lc-seg{grid-area:seg;justify-self:end;margin-left:0}.lc-bar2 .lbl{grid-area:lbl}.lc-seg button{padding:7px 12px}}' +
    '.lc-left{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.lc-sel{border:1px solid var(--c-border);border-radius:8px;padding:7px 10px;font-size:13px;font-family:inherit;background:#fff;min-height:36px;color:var(--c-text)}' +
    '.lc-next{display:flex;gap:8px 14px;flex-wrap:wrap;align-items:center;justify-content:space-between;background:#fff;border:1px solid var(--c-border);border-radius:12px;padding:10px 14px;margin-bottom:10px;font-size:13px}.lc-next .l{display:flex;gap:6px 10px;flex-wrap:wrap;align-items:center;min-width:0}.lc-next .lnk{background:none;border:0;padding:0;font:inherit;color:var(--c-primary);font-weight:700;cursor:pointer;text-align:left}.lc-next .q{display:flex;gap:8px;align-items:center;color:var(--c-muted);font-size:12.5px}' +
    '.lc-wk{background:#fff;border:1px solid var(--c-border);border-radius:12px;overflow:hidden}.lc-wh{display:grid;grid-template-columns:52px repeat(7,1fr);border-bottom:1px solid var(--c-border);background:var(--c-bg)}.lc-wh div{padding:8px 4px;text-align:center;font-size:12px;color:var(--c-muted);font-weight:700}.lc-wh div b{display:block;font-size:16px;color:var(--c-text)}.lc-wh div.today b{color:#fff;background:var(--c-primary);border-radius:50%;width:30px;height:30px;line-height:30px;margin:2px auto 0}' +
    '.lc-wb{display:grid;grid-template-columns:52px repeat(7,1fr);position:relative}.lc-hrs div{height:44px;font-size:11px;color:var(--c-muted);text-align:right;padding:0 6px;transform:translateY(-7px)}.lc-col{position:relative;border-left:1px solid var(--c-border);background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 43px,#EEF0F3 43px,#EEF0F3 44px)}.lc-col.today{background-color:#FAFCFF}' +
        '.lc-ev{position:absolute;left:3px;right:3px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;border-radius:6px;background:var(--cc-bg);border:0;border-left:4px solid var(--cc);padding:4px 6px;font-size:11.5px;line-height:1.35;cursor:pointer;overflow:hidden;text-align:left;font-family:inherit;color:var(--c-text)}.lc-ev:hover{filter:brightness(.97)}.lc-ev b{display:block;font-size:12px}.lc-ev .m{color:var(--c-muted)}.lc-ev .tg{display:inline-block;margin-top:2px;font-size:10.5px;font-weight:700;padding:0 6px;border-radius:8px;background:#fff}' +
    '.lc-ev.short{padding:3px 6px;gap:0}.lc-ev.short b,.lc-ev.short .m{width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lc-ev.short b{font-size:11.5px}.lc-ev.short>span:last-child{display:none}' +
    '.lc-ev.off{background:repeating-linear-gradient(135deg,#F2F4F7 0,#F2F4F7 6px,#E9ECF0 6px,#E9ECF0 12px);border-left-color:#98A2B3;color:var(--c-muted)}.lc-ev.off b{text-decoration:line-through}.lc-ev.past{opacity:.72}' +
    '.lc-prep{display:inline-flex;vertical-align:-2px;margin-right:3px;color:#B54708}.lc-prep svg{width:12px;height:12px;stroke-width:2.2}.tg-off{color:#B42318}.tg-mk{color:#9A4A0F}.tg-ok{color:#0B6B52}.tg-on{color:var(--c-primary)}' +
    '.lc-ag{display:none}.lc-agd{background:#fff;border:1px solid var(--c-border);border-radius:12px;padding:10px 12px;margin-bottom:8px}.lc-agd h5{margin:0 0 6px;font-size:13px}.lc-agd.today h5{color:var(--c-primary)}.lc-agd .lc-ev{position:static;width:100%;margin-top:6px;padding:8px 10px}.lc-age{font-size:12px;color:#98A2B3}' +
    '@media(max-width:760px){.lc-wk{display:none}.lc-ag{display:block}}' +
    '.lc-mo{background:#fff;border:1px solid var(--c-border);border-radius:12px;overflow:hidden}.lc-mh,.lc-mg{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.lc-mh div{padding:8px 4px;text-align:center;font-size:12px;color:var(--c-muted);font-weight:700;background:var(--c-bg);border-bottom:1px solid var(--c-border)}' +
    '.lc-mc{min-height:96px;border-right:1px solid var(--c-border);border-bottom:1px solid var(--c-border);padding:4px;min-width:0}.lc-mc:nth-child(7n){border-right:none}.lc-mc .dn{font-size:12px;font-weight:700;display:inline-block;min-width:22px;height:22px;line-height:22px;text-align:center;border-radius:50%}.lc-mc.other .dn{color:#C0C6D0}.lc-mc.today .dn{background:var(--c-primary);color:#fff}' +
    '.lc-mchip{display:block;width:100%;margin-top:3px;border-radius:5px;background:var(--cc-bg);border:none;border-left:3px solid var(--cc);padding:2px 5px;font-size:11px;line-height:1.3;text-align:left;cursor:pointer;font-family:inherit;color:var(--c-text);overflow-wrap:anywhere}.lc-mchip.off{background:#F2F4F7;border-left-color:#98A2B3;color:var(--c-muted);text-decoration:line-through}' +
    '@media(max-width:760px){.lc-mc{min-height:66px;padding:2px}.lc-mchip{font-size:10px;padding:2px 3px}.lc-mchip .nm{display:none}}' +
    /* 20261202 列表檢視 */
    '.lc-lsh{margin:0 0 8px;font-size:13px;font-weight:700;color:var(--c-text)}.lc-ls{background:#fff;border:1px solid var(--c-border);border-radius:12px;overflow:hidden}.lc-lsd{display:grid;grid-template-columns:120px 1fr;border-bottom:1px solid var(--c-border)}.lc-lsd:last-child{border-bottom:none}.lc-lsd.today{background:#FAFCFF}' +
    '.lc-lsd h5{margin:0;padding:12px 14px;font-size:13px;font-weight:700;color:var(--c-text);border-right:1px solid var(--c-border)}.lc-lsd h5 small{display:block;font-size:12px;color:var(--c-muted);font-weight:700;margin-top:2px}.lc-lsd.today h5,.lc-lsd.today h5 small{color:var(--c-primary)}.lc-lsl{min-width:0}' +
    /* 20261202 使用者指示：列表不開彈窗，彈窗的資訊直接列在每一筆 */
    '.lc-li{display:grid;grid-template-columns:96px minmax(0,1fr);gap:6px 12px;padding:12px 14px;border-top:1px solid #EEF0F3}.lc-li:first-child{border-top:0}' +
    '.lc-li .t{font-weight:700;font-size:13px;font-variant-numeric:tabular-nums;display:flex;align-items:flex-start;gap:8px}.lc-li .t:before{content:"";width:4px;height:36px;border-radius:2px;background:var(--cc);flex:none}' +
    '.lc-li .c{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;align-items:start}.lc-li .hd{display:contents}.lc-li .hd>div:first-child{grid-column:1;grid-row:1}.lc-li .acts{grid-column:2;grid-row:1/4;justify-content:flex-end;max-width:300px}.lc-li .mt,.lc-li .nt{grid-column:1}.lc-li .hd b{display:block;font-size:14px;overflow-wrap:anywhere}.lc-li .hd .m{font-size:12px;color:var(--c-muted)}.lc-li .acts{display:flex;gap:6px;flex-wrap:wrap}' +
    '.lc-li .mt{display:flex;flex-wrap:wrap;gap:4px 18px;margin-top:6px;font-size:13px}.lc-li .mt>span{display:inline-flex;align-items:flex-start;gap:6px;min-width:0;overflow-wrap:anywhere}.lc-li .mt svg{width:16px;height:16px;flex:none;color:var(--c-muted);margin-top:1px}.lc-li .mt em{font-style:normal;color:var(--c-muted)}.lc-li .acts .btn svg{width:15px;height:15px;margin-right:5px;vertical-align:-3px;flex:none}.lc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '.lc-li .nt{margin-top:8px;font-size:12.5px;color:#9A4A0F;background:#FFF4ED;border-radius:8px;padding:6px 10px}.lc-li.off .hd b{text-decoration:line-through;color:var(--c-muted)}.lc-li.off .t:before{background:#98A2B3}.lc-lse{padding:28px 14px;text-align:center;font-size:13px;color:var(--c-muted)}' +
    '@media(max-width:760px){.lc-lsd{grid-template-columns:1fr}.lc-lsd h5{border-right:none;border-bottom:1px solid #EEF0F3;padding:10px 12px}.lc-lsd h5 small{display:inline;margin-left:6px}.lc-li{grid-template-columns:1fr;padding:10px 12px}.lc-li .mt{flex-direction:column;gap:4px}.lc-li .c{grid-template-columns:1fr}.lc-li .acts{grid-column:1;grid-row:auto;order:9;justify-content:flex-start;margin-top:8px;max-width:none}}' +
    '.lc-lg{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--c-muted);margin:8px 2px 0}.lc-lg span{display:inline-flex;align-items:center;gap:5px}.lc-lg i{width:12px;height:12px;border-radius:3px;display:inline-block;background:var(--cc-bg);border-left:3px solid var(--cc)}.lc-lg i.off{background:repeating-linear-gradient(135deg,#F2F4F7 0,#F2F4F7 3px,#E2E6EB 3px,#E2E6EB 6px);border-left-color:#98A2B3}' +
    '.lc-ov{position:fixed;inset:0;background:rgba(16,24,40,.45);z-index:200;display:flex;align-items:flex-start;justify-content:center;padding:40px 12px;overflow-y:auto}.lc-ov.hidden{display:none}.lc-md{background:#fff;border-radius:12px;box-shadow:0 8px 24px rgba(16,24,40,.16);width:100%;max-width:560px;position:relative}' +
    '.lc-md .hd{padding:16px 52px 12px 18px;border-bottom:1px solid var(--c-border);border-top:5px solid var(--cc);border-radius:12px 12px 0 0}.lc-md .hd .k{font-size:12px;color:var(--c-muted);font-weight:700}.lc-md .hd h3{margin:2px 0 6px;font-size:18px}.lc-md .x{position:absolute;right:10px;top:12px;width:36px;height:36px;border:none;background:none;font-size:22px;cursor:pointer;color:var(--c-muted);border-radius:8px}.lc-md .x:hover{background:var(--c-bg)}' +
    '.lc-md .bd{padding:14px 18px}.lc-md .ft{padding:12px 18px;border-top:1px solid var(--c-border);display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;align-items:center}.lc-md .ft .sp{margin-right:auto;font-size:12px;color:var(--c-muted)}' +
    '.lc-info{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}@media(max-width:560px){.lc-info{grid-template-columns:1fr}}.lc-info div{background:var(--c-bg);border-radius:8px;padding:8px 11px;font-size:11.5px;color:var(--c-muted);min-width:0}.lc-info b{display:block;font-size:13.5px;color:var(--c-text);margin-top:1px;overflow-wrap:anywhere}' +
    '.lc-warn{background:#FFF4ED;border:1px solid #F6D3B8;color:#9A4A0F;border-radius:8px;padding:9px 12px;font-size:12.5px;margin-bottom:10px}.lc-hint{background:#E6EEF8;color:var(--c-primary);border-radius:8px;padding:8px 12px;font-size:12.5px;margin-top:10px}';

  /* ---------- 事件 ---------- */
  function hm2m(s) { var p = s.split(':'); return +p[0] * 60 + +p[1]; }
  function m2hm(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function utcOf(date, hm) { var p = date.split('-'), h = hm.split(':'); return Date.UTC(+p[0], +p[1] - 1, +p[2], +h[0] - TZ, +h[1]); }
  function fmt(ms, off) { var d = new Date(ms + off * 3600000); return { date: d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()), hm: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) }; }
  function slash(d) { return d.replace(/-/g, '/'); }
  function dLabel(d) { return PL.wd(d) + ' ' + slash(d); }
  function monthOf(d) { return d.slice(0, 7); }
  var MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function events() {
    var out = [];
    PL.classSessions(U.classId).forEach(function (s) {
      out.push({ id: 'c-' + s.id, kind: 'cls', date: s.date, start: s.start, end: s.end, utc: utcOf(s.date, s.start), s: s });
    });
    var bk = PL.myBookings(U.rid).filter(function (b) { return b.status === 'booked'; });
    bk.forEach(function (b) { var e = m2hm(Math.min(hm2m(b.time) + 30, 1439)); out.push({ id: 'l-' + b.id, kind: 'lng', date: b.date, start: b.time, end: e, utc: b.utc, b: b, done: b.utc <= PL.nowUtc }); });
    PL.seedHistory(U.rid).forEach(function (b) { out.push({ id: 'l-' + b.id, kind: 'lng', date: b.date, start: b.time, end: m2hm(hm2m(b.time) + 30), utc: utcOf(b.date, b.time), b: b, done: true }); });
    return out.sort(function (a, b) { return a.utc - b.utc; });
  }
  /* 20261214 使用者指示（BugSmash #102）：等級篩選（班級課用課程等級，Lounge 用場次等級；選某一等級時「不限」也列出）。方案只有一個，全部屬於這個方案 */
  function lvOf(e) { return e.kind === 'cls' ? PL.classLevel() : PL.sessLevel(e.b.sessionId || e.b.id); }
  function lvOk(e) { return PL.levelMatch(lvOf(e), st.lv); }
  function shown() { return events().filter(function (e) { return (st.f === 'all' || st.f === e.kind) && lvOk(e); }); }
  function clsName() { return U.className; }
  function onsite() { var c = PL.CLASS_SCHED[U.classId]; return !c || c.mode === 'onsite'; }
  function clsKind() { return T('學期班', 'Semester class'); } /* 20261215 使用者指示：「班級課」改稱「學期班」；20261216 使用者指示：實體上課也寫「學期班」（同首頁即將到來） */
  /* 20261202 使用者指示：學生行事曆的班級課顯示課程名稱、班別、時間（課程名稱＝PL.classCourseName，與教室頁、教師端同一份） */
  function courseNm() { return PL.classCourseName(); }
  /* 20261202 使用者指示（第二次）：Mandarin Lounge 顯示主題＋時間（沒有主題時顯示 Mandarin Lounge） */
  function titleOf(e) { return e.kind === 'cls' ? courseNm() + ' ' + clsName() : (e.b.topic ? T(e.b.topic, e.b.topicEn || e.b.topic) : 'Mandarin Lounge'); }
  function locOf(e) { return e.kind === 'cls' ? (e.s.mode === 'onsite' ? e.s.room : PL.toolName(U.tool)) : PL.toolName(e.b.tool); }
  function tagsOf(e) {
    if (e.kind === 'cls') {
      if (e.s.off) { return '<span class="tg tg-off">' + T('老師請假・停課', 'Cancelled') + '</span>'; }
      return (e.s.makeup ? '<span class="tg tg-mk">' + T('補課', 'Make-up') + '</span> ' : '') + (e.s.mode === 'online' ? '<span class="tg tg-on">' + T('線上', 'Online') + '</span>' : '');
    }
    return e.done ? '<span class="tg tg-ok">✓ ' + T('已出席', 'Attended') + '</span>' : '<span class="tg tg-on">' + T('已預約', 'Booked') + '</span>';
  }
  /* 20261216 使用者指示（1215 會議：週／月版面空間有限，精簡次要資訊、以符號標示課前準備；教師端一起改）：週檢視格子只放課程名稱（Lounge＝主題）、時間、地點，拿掉班別；停課、補課標記保留，「線上」「已預約／已出席」標記拿掉（地點已寫線上、過去場次已淡化）。
     有課前準備的堂次在名稱前加課前準備圖示（判斷同列表的「課前準備」按鈕）；月檢視維持時間＋名稱，同樣加圖示 */
  function hasPrep(e) { return e.kind === 'cls' ? (!e.s.off && PL.classPrepItems(e.s).length > 0) : !!PL.loungePrepItems; }
  function prepIc(e) { return hasPrep(e) ? '<span class="lc-prep" title="' + T('有課前準備', 'Has pre-class prep') + '">' + LI.prep + '</span>' : ''; }
  function locShort(e) { var tl = e.kind === 'cls' ? (e.s.mode === 'onsite' ? '' : PL.toolName(U.tool)) : PL.toolName(e.b.tool); return e.kind === 'cls' && e.s.mode === 'onsite' ? (e.s.room || T('實體', 'In person')) : T('線上 ', 'Online · ') + tl; }
  function wkTags(e) { if (e.kind !== 'cls') { return ''; } if (e.s.off) { return '<span class="tg tg-off">' + T('老師請假・停課', 'Cancelled') + '</span>'; } return e.s.makeup ? '<span class="tg tg-mk">' + T('補課', 'Make-up') + '</span>' : ''; }
  function evHtml(e, style) {
    var nm = titleOf(e), short = style && (hm2m(e.end) - hm2m(e.start)) < 60, tm = e.start + '–' + e.end, lc = locShort(e), ax = hasPrep(e) ? T('，有課前準備', ', has pre-class prep') : '';
    return '<button type="button" class="lc-ev lc-c-' + e.kind + (e.kind === 'cls' && e.s.off ? ' off' : '') + (e.utc < PL.nowUtc && !(e.kind === 'cls' && e.s.off) ? ' past' : '') + (short ? ' short' : '') + '" data-eid="' + e.id + '"' + (style ? ' style="' + style + '"' : '') +
      ' title="' + esc(nm + ' ' + tm + ' ' + lc) + '" aria-label="' + esc(nm + ' ' + dLabel(e.date) + ' ' + tm + ' ' + lc + ax) + '">' + '<b>' + prepIc(e) + esc(e.kind === 'cls' ? courseNm() : nm) + '</b>' + (short ? '<span class="m">' + tm + '・' + esc(lc) + '</span>' : '<span class="m">' + tm + '</span><span class="m">' + esc(lc) + '</span>') /* 20261216 曾在地點前加圖示，使用者同日決定先拿掉 */ + '<span>' + wkTags(e) + '</span></button>';
  }

  /* ---------- 畫面 ---------- */
  function render() {
    if (!ROOT) { return; }
    var lg = PL.lounge(U.rid, U.perWeek);
    var chips = [['all', T('全部', 'All'), ''], ['cls', courseNm(), 'lc-c-cls'] /* 20261202 使用者指示：篩選改顯示課程名稱 */, ['lng', 'Mandarin Lounge', 'lc-c-lng']];
    var up = events().filter(function (e) { return e.utc > PL.nowUtc && !(e.kind === 'cls' && e.s.off); }).slice(0, 2);
    /* 20261202 使用者指示：列表依課程顯示，預設第一個課程，不一次顯示全部 → 列表檢視拿掉「全部」，選中的課程存在 st.lf */
    var isL = st.view === 'list', cur = isL ? st.lf : st.f; if (isL) { chips = chips.slice(1); }
    var plans = PL.loungePlans(U); if (!st.plan && plans.length) { st.plan = plans[0].id; }
    /* 20261215 使用者指示：篩選列依「方案 → 課程 → 等級」排（課程按鈕跟著方案走，放在方案右邊）；週／月／列表移到日期那一行最右邊 */
    var selPlan = (plans.length ? '<select class="lc-sel" data-sel="plan" aria-label="' + T('方案', 'Plan') + '">' + plans.map(function (p) { return '<option value="' + p.id + '"' + (st.plan === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>' : ''); /* 20261216 使用者指示：下拉選項不重複顯示「方案：」等欄位名稱，只留在「全部」那一項 */
    var selLv = '<select class="lc-sel" data-sel="lv" aria-label="' + T('等級', 'Level') + '"><option value="all">' + T('等級：全部', 'Level: All') + '</option>' + PL.LEVELS.map(function (l) { return '<option value="' + l + '"' + (st.lv === l ? ' selected' : '') + '>' + esc(PL.levelName(l)) + '</option>'; }).join('') + '</select>';
    var seg = '<div class="lc-seg" role="group" aria-label="' + T('檢視', 'View') + '"><button type="button" data-v="week" class="' + (st.view === 'week' ? 'on' : '') + '">' + T('週', 'Week') + '</button><button type="button" data-v="month" class="' + (st.view === 'month' ? 'on' : '') + '">' + T('月', 'Month') + '</button><button type="button" data-v="list" class="' + (st.view === 'list' ? 'on' : '') + '">' + T('列表', 'List') + '</button></div>'; /* 20261202 使用者指示：多一個列表呈現 */
    /* 20261215 使用者同意：課程按鈕改成下拉（同教學行事曆 t15），列表檢視一樣不列「全部」；原按鈕寫法見 .bak_20261215b */
    var selCrs = '<select class="lc-sel" data-sel="crs" aria-label="' + T('課程', 'Course') + '">' + chips.map(function (c) { return '<option value="' + c[0] + '"' + (cur === c[0] ? ' selected' : '') + '>' + (c[0] === 'all' ? T('課程：', 'Course: ') : '') + esc(c[1]) + '</option>'; }).join('') + '</select>'; /* 20261216 使用者指示：只有「全部」那一項帶「課程：」 */
    var h = '<div class="lc-bar lc-bar1"><div class="lc-left">' + selPlan + selCrs + selLv + '</div></div>';
    /* 20261202 使用者指示：「接下來」列（含 Mandarin Lounge 本週剩餘、預約場次）先移除；程式保留，SHOW_NEXT 改 true 即恢復 */
    var SHOW_NEXT = false;
    if (SHOW_NEXT) h += '<div class="lc-next"><div class="l"><b>' + T('接下來', 'Up next') + '</b>' + (up.length ? up.map(function (e) {
      return '<button type="button" class="lnk" data-eid="' + e.id + '">' + PL.mdLabel(e.date) + ' ' + PL.wd(e.date) + ' ' + e.start + '・' + esc(e.kind === 'cls' ? courseNm() : 'Mandarin Lounge') + '</button>'; /* 20261202 使用者指示：「接下來」改顯示課程名稱 */
    }).join('<span class="muted">、</span>') : '<span class="muted">' + T('目前沒有安排', 'Nothing scheduled') + '</span>') + '</div>' +
      '<div class="q">' + T('Mandarin Lounge 本週剩餘 ', 'Mandarin Lounge left this week: ') + '<b style="color:var(--c-text)">' + lg.remaining + '／' + lg.quota + '</b>' + T(' 次', '') + '<a class="btn btn-outline btn-sm" href="m14_chat_booking.html">' + T('預約場次', 'Book a session') + '</a></div></div>';
    h += '<div class="lc-bar lc-bar2">' + (st.view !== 'list' ? '<div class="lc-nav"><button type="button" class="lc-ib" data-nav="-1" aria-label="' + T('上一頁', 'Previous') + '">‹</button><button type="button" class="btn btn-outline btn-sm" data-nav="0">' + T('今天', 'Today') + '</button><button type="button" class="lc-ib" data-nav="1" aria-label="' + T('下一頁', 'Next') + '">›</button></div><span class="lbl" id="lcLbl"></span>' : '') + seg + '</div>';
    h += '<div class="lc-tzrow"><p class="lc-tz">' + (st.view === 'list' ? T('時間以學校當地時間顯示（亞利桑那 UTC-7）；每一堂下方列出地點與老師。', 'Times are in the school’s local time (Arizona, UTC-7). Location and teacher are listed under each session.') /* 20261215 BugSmash #93：拿掉台北時間 */ : T('時間以學校當地時間顯示（亞利桑那 UTC-7）。', 'Times are in the school’s local time (Arizona, UTC-7).') /* 20261214：課堂資訊與 Lounge 頁已不顯示台北時間，拿掉「點選可看台北時間」 */) + '</p>' + (st.view !== 'list' ? '<span class="lc-plg"><span class="lc-prep" aria-hidden="true">' + LI.prep + '</span>' + T('有課前準備', 'Has pre-class prep') + '</span>' : '') + '</div>'; /* 20261202：列表不開彈窗，說明改寫。20261216 使用者指示：日曆右上角註明課前準備圖示的意思；列表檢視有「課前準備」按鈕，不顯示 */
    h += '<div id="lcView">' + (st.view === 'week' ? weekHtml() : (st.view === 'list' ? listHtml() : monthHtml())) + '</div>';
    /* 20261215 使用者指示：拿掉頁尾課程與 Lounge 的顏色圖例（課程按鈕上已有同色圓點）。原圖例註明的「班級課表為示意資料」改記在此：班級課表為示意（CLASS_SCHED），Mandarin Lounge 團體場次 30 分鐘。老師請假圖例一階段 B 才有，保留 */
    if (!g.TLI_PHASE || g.TLI_PHASE.atLeast('1B')) { h += '<div class="lc-lg"><span><i class="off"></i>' + T('老師請假（停課）', 'Teacher leave (cancelled)') + '</span></div>'; } /* 20261130：老師請假一階段 B 才有，1A 不顯示圖例 */
    ROOT.innerHTML = h;
    var lb = ROOT.querySelector('#lcLbl'); if (lb) { lb.textContent = navLabel(); }
    if (st.view === 'list' && st.toNext) { st.toNext = false; var nx = ROOT.querySelector('.lc-lsd.nx'); if (nx) { setTimeout(function () { nx.scrollIntoView({ block: 'center' }); }, 0); } } /* 列表打開時捲到今天以後的第一堂 */
    syncUrl();
  }
  function navLabel() {
    if (st.view === 'week') { var ws = PL.weekStart(st.d); return slash(ws) + ' – ' + PL.addDays(ws, 6).slice(5).replace('-', '/'); }
    var y = +st.d.slice(0, 4), mo = +st.d.slice(5, 7); return T(y + ' 年 ' + mo + ' 月', MON_EN[mo - 1] + ' ' + y);
  }
  function syncUrl() { try { var u = new URL(location.href); u.searchParams.set('view', st.view); u.searchParams.set('d', st.d); history.replaceState(null, '', u); } catch (e) {} }

  var PX = 44;
  function hourRange(all) {
    var a = 8, b = 18;
    all.forEach(function (e) { a = Math.min(a, Math.floor(hm2m(e.start) / 60)); b = Math.max(b, Math.ceil((hm2m(e.end) + 15) / 60)); });   /* 結尾多留一點，30 分鐘短場次不會被切掉 */
    return [a, Math.min(24, b)];
  }
  function weekHtml() {
    var ws = PL.weekStart(st.d), days = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return PL.addDays(ws, i); }), all = shown(), R = hourRange(events()), H0 = R[0], H1 = R[1];
    var head = '<div></div>' + days.map(function (d) { return '<div class="' + (d === TODAY ? 'today' : '') + '">' + PL.wd(d) + '<b>' + (+d.slice(8)) + '</b></div>'; }).join('');
    var hours = ''; for (var hr = H0; hr < H1; hr++) { hours += '<div>' + pad(hr) + ':00</div>'; }
    var cols = days.map(function (d) {
      var evs = all.filter(function (e) { return e.date === d; }), lanes = [];
      evs.forEach(function (e) { var i = 0; while (lanes[i] && lanes[i].some(function (x) { return hm2m(x.start) < hm2m(e.end) && hm2m(e.start) < hm2m(x.end); })) { i++; } (lanes[i] = lanes[i] || []).push(e); e._lane = i; });
      var nl = Math.max(1, lanes.length);
      return '<div class="lc-col' + (d === TODAY ? ' today' : '') + '" style="height:' + ((H1 - H0) * PX) + 'px">' + evs.map(function (e) {
        var top = (hm2m(e.start) - H0 * 60) / 60 * PX, ht = Math.max(PX * 0.7, (hm2m(e.end) - hm2m(e.start)) / 60 * PX - 3), w = 100 / nl;
        return evHtml(e, 'top:' + top + 'px;height:' + ht + 'px;left:calc(' + (w * e._lane) + '% + 3px);right:auto;width:calc(' + w + '% - 6px);');
      }).join('') + '</div>';
    }).join('');
    var ag = days.map(function (d) {
      var evs = all.filter(function (e) { return e.date === d; });
      return '<div class="lc-agd' + (d === TODAY ? ' today' : '') + '"><h5>' + dLabel(d) + (d === TODAY ? T('（今天）', ' (today)') : '') + '</h5>' + (evs.length ? evs.map(function (e) { return evHtml(e); }).join('') : '<div class="lc-age">' + T('沒有課', 'No sessions') + '</div>') + '</div>';
    }).join('');
    return '<div class="lc-wk"><div class="lc-wh">' + head + '</div><div class="lc-wb"><div class="lc-hrs">' + hours + '</div>' + cols + '</div></div><div class="lc-ag">' + ag + '</div>';
  }
  function monthHtml() {
    var m = monthOf(st.d), gs = PL.weekStart(m + '-01'), all = shown(), cells = '';
    var head = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<div>' + PL.wd(PL.addDays(gs, i)).replace(/^週/, '') + '</div>'; }).join('');
    for (var i = 0; i < 42; i++) {
      var d = PL.addDays(gs, i), evs = all.filter(function (e) { return e.date === d; });
      cells += '<div class="lc-mc' + (monthOf(d) !== m ? ' other' : '') + (d === TODAY ? ' today' : '') + '"><span class="dn">' + (+d.slice(8)) + '</span>' + evs.map(function (e) {
        var off = e.kind === 'cls' && e.s.off;
        return '<button type="button" class="lc-mchip lc-c-' + e.kind + (off ? ' off' : '') + '" data-eid="' + e.id + '" title="' + esc(titleOf(e) + ' ' + e.start + '–' + e.end) + '"><b>' + e.start + '</b> <span class="nm">' + prepIc(e) + esc(e.kind === 'cls' ? courseNm() : titleOf(e)) + '</span>' /* 20261202 使用者指示：月檢視＝時間＋課程名稱（Lounge＝主題） */ + (e.kind === 'cls' && e.s.makeup ? T('（補課）', ' (make-up)') : '') + (off ? T('（停課）', ' (cancelled)') : '') + '</button>';
      }).join('') + '</div>';
    }
    return '<div class="lc-mo"><div class="lc-mh">' + head + '</div><div class="lc-mg">' + cells + '</div></div>';
  }

  /* 20261202 使用者指示：學習行事曆多一個列表呈現。以月為單位（上一頁／下一頁換月，同月檢視），只列有課的日期；
     每筆：時間、課程名稱（Lounge＝主題）、班別（Lounge＝Mandarin Lounge）、狀態標記；點選開同一個彈窗。 */
  var LI = {"clock":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3 2\"/></svg>","pin":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 21s-7-6.2-7-11.5A7 7 0 0119 9.5C19 14.8 12 21 12 21z\"/><circle cx=\"12\" cy=\"9.5\" r=\"2.5\"/></svg>","user":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21a8 8 0 0116 0\"/></svg>","users":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"9\" cy=\"8\" r=\"3.5\"/><path d=\"M2.5 20a6.5 6.5 0 0113 0\"/><path d=\"M16 4.5a3.5 3.5 0 010 7M18 14a6.5 6.5 0 013.5 6\"/></svg>","prep":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M2 4h6a4 4 0 014 4v13a3 3 0 00-3-3H2z\"/><path d=\"M22 4h-6a4 4 0 00-4 4v13a3 3 0 013-3h7z\"/></svg>","cal":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M16 3v4M8 3v4M3 10h18M12 13.5v5M9.5 16h5\"/></svg>","x":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M9 9l6 6M15 9l-6 6\"/></svg>","enter":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4\"/><path d=\"M10 16l4-4-4-4M14 12H4\"/></svg>","roll":"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"5\" y=\"4\" width=\"14\" height=\"17\" rx=\"2\"/><path d=\"M9 4V3h6v1M9 12l2 2 4-4M9 17h6\"/></svg>"}; /* 20261202 使用者指示：列表把部分文字改用小圖示（台北時間、地點、老師／學生；按鈕前加圖示） */
  function listHtml() {
    /* 20261202 使用者指示（列表依課程）：列出選中課程的全部堂次（班級課＝整個學習期間 20 堂；Lounge＝已預約與已上過的場次），不分月份；班級課副標加「第 n 堂」 */
    var all = events().filter(function (e) { return e.kind === st.lf && lvOk(e); }), days = [], nxd = null;
    all.forEach(function (e) { if (days.indexOf(e.date) < 0) { days.push(e.date); } if (!nxd && e.date >= TODAY) { nxd = e.date; } });
    if (!days.length) { return '<div class="lc-ls"><div class="lc-lse">' + T('目前沒有課程', 'No sessions yet') + '</div></div>'; }
    var nS = all.filter(function (e) { return !(e.kind === 'cls' && e.s.makeup); }).length;
    return '<p class="lc-lsh">' + esc(st.lf === 'cls' ? courseNm() + '・' + clsName() : 'Mandarin Lounge') + T('・共 ' + nS + (st.lf === 'cls' ? ' 堂' : ' 場'), ' · ' + nS + ' sessions') + '（' + slash(days[0]) + ' – ' + slash(days[days.length - 1]).slice(5) + '）</p><div class="lc-ls">' + days.map(function (d) {
      return '<div class="lc-lsd' + (d === TODAY ? ' today' : '') + (d === nxd ? ' nx' : '') + '"><h5>' + slash(d).slice(5) + '<small>' + PL.wd(d) + (d === TODAY ? T('・今天', ' · Today') : '') + '</small></h5><div class="lc-lsl">' +
        all.filter(function (e) { return e.date === d; }).map(function (e) {
          /* 20261202 使用者指示（列表調整）：不顯示狀態標記；已結束的課程照常列出、不淡化；有「課前準備」教材的課程多一個按鈕，連到教室頁的課前準備（已上過的也可看）。
             班級課：後台課程管理勾選「課前準備」的教材（PL.classPrepItems，與教室頁同一份），停課的堂次不顯示；Mandarin Lounge：教室頁的課前預習資料（PL.loungePrepItems，示意）。
             20261202 使用者指示：列表不用彈窗，彈窗的資訊直接列在每一筆——標題（課程名稱・單元主題／Lounge 主題）、班別・第 n 堂、台北時間、地點、老師、停課／補課說明，
             動作：課前準備、進入教室（條件同彈窗：班級課未停課；Lounge 未上過）。加入 Google 日曆、取消預約仍在週／月檢視的彈窗。 */
          var off = e.kind === 'cls' && e.s.off, prep = e.kind === 'cls' ? (!off && PL.classPrepItems(e.s).length > 0) : !!PL.loungePrepItems;
          var tp = fmt(e.utc, 8), tpE = fmt(e.utc + (hm2m(e.end) - hm2m(e.start)) * 60000, 8), ttl, sub, where, teacher, note = '', room, prepHref, more = '';
          /* 20261202 使用者指示：「加入 Google 日曆」與 Lounge「取消預約」也放進列表（條件同彈窗：班級課未停課且未結束；Lounge 已預約未上課；開始前 2 小時內不可取消） */
          if (e.kind === 'cls') {
            var c = e.s; ttl = courseNm() + T('・', ' · ') + PL.classPlanTitle(c.n); sub = clsName() + T('・第 ' + c.n + ' 堂', ' · Session ' + c.n) + (c.makeup ? T('（補課）', ' (make-up)') : '') + (c.mode === 'online' ? T('・本堂線上', ' · online this time') : '');
            where = c.mode === 'onsite' ? T('實體｜', 'In person | ') + PL.partner().name + ' ' + c.room : T('線上｜', 'Online | ') + PL.toolName(U.tool); teacher = U.teacherName + T(' 老師', '');
            if (c.off) { note = T('本堂老師請假，停課。', 'This session is cancelled because the teacher is on leave.') + (c.leave && c.leave.mode === 'makeup' ? T('補課：', ' Make-up: ') + dLabel(c.leave.mdate) + ' ' + c.leave.mstart + '–' + c.leave.mend + T('（同教室）', ' (same room)') : ''); }
            if (c.makeup) { note = T('本堂為 ' + dLabel(c.orig.date) + ' 第 ' + c.n + ' 堂的補課。', 'Make-up for session ' + c.n + ' on ' + dLabel(c.orig.date) + '.'); }
            /* 20261214 BugSmash #103（使用者指示照做）：「加入 Google 日曆」不放在每一堂，改成頁面上方的「開啟同步課程」開關（預約、設定頁也有同一個開關） */
            room = off ? '' : 'm16_classroom.html?type=class&sess=' + encodeURIComponent(c.id) + '&from=list'; prepHref = 'm16_classroom.html?type=class&sess=' + encodeURIComponent(c.id) + '&from=list#prep'; /* 20261203：from=list 讓教室的返回鍵回列表 */
          } else {
            var bk = e.b; ttl = titleOf(e); sub = T('Mandarin Lounge 團體場次（30 分鐘）', 'Mandarin Lounge group session (30 min)'); where = T('線上｜', 'Online | ') + PL.toolName(bk.tool); teacher = bk.teacher + T(' 老師', '');
            if (!e.done) { var can = PL.cancellable(bk); more = '<button type="button" class="btn btn-outline btn-sm" data-lcancel="' + esc(bk.id) + '"' + (can ? '' : ' disabled title="' + T('開始前 2 小時內不可取消', 'Cannot cancel within 2 hours of the start') + '"') + '>' + LI.x + T('取消預約', 'Cancel booking') + '</button>'; }
            room = e.done ? '' : 'm16_classroom.html?lesson=' + encodeURIComponent(bk.id) + '&type=chat&from=list'; prepHref = 'm16_classroom.html?lesson=' + encodeURIComponent(bk.id) + '&type=chat&from=list#prep';
          }
          return '<div class="lc-li lc-c-' + e.kind + (off ? ' off' : '') + '"><div class="t">' + e.start + '–' + e.end + '</div><div class="c">' +
            '<div class="hd"><div><b>' + esc(ttl) + '</b><span class="m">' + esc(sub) + '</span></div><div class="acts">' +
            (prep ? '<a class="btn btn-outline btn-sm" href="' + prepHref + '">' + LI.prep + T('課前準備', 'Before class') + '</a>' : '') + more + (room ? '<a class="btn btn-primary btn-sm" href="' + room + '">' + LI.enter + (e.kind === 'cls' ? T('課堂資訊', 'Class info') : T('進入教室', 'Enter classroom')) + '</a>' : '') /* 20261211 使用者指示：實體課按鈕改「課堂資訊」，避免誤以為是線上直播；Lounge 仍是進入教室 */ + '</div></div>' +
            '<div class="mt">' + /* 20261215 使用者指示（BugSmash #93）：拿掉台北時間 */ '<span title="' + T('地點', 'Location') + '">' + LI.pin + '<span class="lc-sr">' + T('地點', 'Location') + '</span>' + esc(where) + '</span><span title="' + (e.kind === 'cls' ? T('班級老師', 'Class teacher') : T('帶領老師', 'Host teacher')) + '">' + LI.user + '<span class="lc-sr">' + (e.kind === 'cls' ? T('班級老師', 'Class teacher') : T('帶領老師', 'Host teacher')) + '</span>' + esc(teacher) + '</span></div>' +
            (note ? '<div class="nt">' + esc(note) + '</div>' : '') + '</div></div>';
        }).join('') + '</div></div>';
    }).join('') + '</div>';
  }

  /* ---------- 彈窗（學生版：只有資訊與學生用得到的動作，不點名、不寫記錄） ---------- */
  function ov() {
    var o = document.getElementById('lcOv');
    if (!o) {
      o = document.createElement('div'); o.id = 'lcOv'; o.className = 'lc-ov hidden'; o.innerHTML = '<div class="lc-md" id="lcMd" role="dialog" aria-modal="true" aria-labelledby="lcMdT"></div>'; document.body.appendChild(o);
      o.addEventListener('click', function (ev) { if (ev.target === o) { closeM(); } });
      o.addEventListener('click', onModalClick);
    }
    return o;
  }
  function openM(eid) { var e = events().filter(function (x) { return x.id === eid; })[0]; if (!e) { return; }
    /* 20261214 使用者指示：一般班級課點了直接進課堂資訊（彈窗資訊與課堂資訊頁重複）；停課、補課、本堂改線上仍開彈窗，提示留在彈窗 */
    /* 20261214 使用者指示：Mandarin Lounge 場次也直接進場次頁（取消預約搬到場次頁） */
    if (e.kind === 'lng') { window.location.href = 'm16_classroom.html?lesson=' + encodeURIComponent(e.b.id) + '&type=chat' + (st.view === 'list' ? '&from=list' : ''); return; }
    if (e.kind === 'cls' && !e.s.off && !e.s.makeup && e.s.mode !== 'online') { window.location.href = 'm16_classroom.html?type=class&sess=' + encodeURIComponent(e.s.id); return; }
    MS = e; var o = ov(); drawM(); o.classList.remove('hidden'); var x = document.querySelector('#lcMd .x'); if (x) { x.focus(); } }
  function closeM() { ov().classList.add('hidden'); MS = null; }
  function gcal(title, desc, loc, s, e) {
    function stp(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(title) + '&dates=' + stp(s) + '/' + stp(e) + '&details=' + encodeURIComponent(desc) + '&location=' + encodeURIComponent(loc);
  }
  function drawM() {
    var e = MS, tp = fmt(e.utc, 8), tpE = fmt(e.utc + (hm2m(e.end) - hm2m(e.start)) * 60000, 8), past = e.utc + (hm2m(e.end) - hm2m(e.start)) * 60000 <= PL.nowUtc, h = '', badges = [], ft = '', note = '';
    var kind, ttl, teacher, where;
    if (e.kind === 'cls') {
      var s = e.s; kind = clsName() + T('・第 ' + s.n + ' 堂', ' · Session ' + s.n) + (s.mode === 'online' ? T('・本堂線上', ' · online this time') : ''); /* 20261202 使用者指示：拿掉「實體課」字樣 */ ttl = courseNm() + T('・', ' · ') + PL.classPlanTitle(s.n); /* 20261202 使用者指示：彈窗標題＝課程名稱＋單元主題（單元主題同教室頁 PL.classPlanTitle） */
      teacher = U.teacherName + T(' 老師', ''); where = s.mode === 'onsite' ? T('實體｜', 'In person | ') + PL.partner().name + ' ' + s.room : T('線上｜', 'Online | ') + PL.toolName(U.tool);
      if (s.off) { badges.push('<span class="badge badge-danger">' + T('老師請假・停課', 'Cancelled (teacher leave)') + '</span>'); note = '<div class="lc-warn">' + T('本堂老師請假，停課。', 'This session is cancelled because the teacher is on leave.') + (s.leave && s.leave.mode === 'makeup' ? T('補課：', ' Make-up: ') + dLabel(s.leave.mdate) + ' ' + s.leave.mstart + '–' + s.leave.mend + T('（同教室）', ' (same room)') : '') + '</div>'; }
      if (s.makeup) { badges.push('<span class="badge badge-warn">' + T('補課', 'Make-up') + '</span>'); note = '<div class="lc-warn">' + T('本堂為 ' + dLabel(s.orig.date) + ' 第 ' + s.n + ' 堂的補課。', 'Make-up for session ' + s.n + ' on ' + dLabel(s.orig.date) + '.') + '</div>'; }
      if (past && !s.off) { badges.push('<span class="badge badge-muted">' + T('已結束', 'Ended') + '</span>'); }
      /* 20261214 #103：彈窗不再放「加入 Google 日曆」，見頁面上方「開啟同步課程」 */
      /* 20261125：實體課也有「進入教室」（使用者指示）：課程資訊、上課狀態、課綱、課前準備、課程教材（m16 班級課模式）；停課的堂次不提供 */
      if (!s.off) { ft += '<a class="btn btn-primary btn-sm" href="m16_classroom.html?type=class&sess=' + encodeURIComponent(s.id) + '">' + T('課堂資訊', 'Class info') + '</a>'; } /* 20261211：實體課按鈕改「課堂資訊」 */
      if (s.mode === 'online' && !s.off) { note += '<div class="lc-hint">' + T('本堂改為線上上課（' + PL.toolName(U.tool) + '）；學員如何進入線上教室待確認。', 'This session is online (' + PL.toolName(U.tool) + '); how learners join is to be confirmed.') + '</div>'; }
    } else {
      var b = e.b; kind = T('Mandarin Lounge 團體場次（30 分鐘）', 'Mandarin Lounge group session (30 min)'); ttl = b.topic ? T(b.topic, b.topicEn || b.topic) : 'Mandarin Lounge';
      teacher = b.teacher + T(' 老師', ''); where = T('線上｜', 'Online | ') + PL.toolName(b.tool);
      if (e.done) { badges.push('<span class="badge badge-ok">' + T('已出席', 'Attended') + '</span>'); }
      else {
        badges.push('<span class="badge badge-info">' + T('已預約', 'Booked') + '</span>');
        var can = PL.cancellable(b);
        ft += '<button type="button" class="btn btn-outline btn-sm" data-m="cancel"' + (can ? '' : ' disabled title="' + T('開始前 2 小時內不可取消', 'Cannot cancel within 2 hours of the start') + '"') + '>' + T('取消預約', 'Cancel booking') + '</button>';
        ft += '<a class="btn btn-primary btn-sm" href="m16_classroom.html?lesson=' + encodeURIComponent(b.id) + '&type=chat">' + T('進入教室', 'Enter classroom') + '</a>';
        if (!can) { note = '<div class="lc-hint">' + T('開始前 2 小時內不可取消預約。', 'Bookings cannot be cancelled within 2 hours of the start.') + '</div>'; }
      }
    }
    h += '<div class="hd lc-c-' + e.kind + '"><div class="k">' + esc(kind) + '</div><h3 id="lcMdT">' + esc(ttl) + '</h3>' + (badges.length ? '<div style="display:flex;gap:6px;flex-wrap:wrap">' + badges.join('') + '</div>' : '') + '</div>';
    h += '<button type="button" class="x" data-m="close" aria-label="' + T('關閉', 'Close') + '">×</button>';
    h += '<div class="bd">' + note.replace(/lc-hint/, 'lc-hint" style="margin:0 0 10px') +
      '<div class="lc-info"><div>' + T('當地時間（亞利桑那 UTC-7）', 'Local time (Arizona, UTC-7)') + '<b>' + dLabel(e.date) + '　' + e.start + '–' + e.end + '</b></div>' +
      /* 20261215 使用者指示（BugSmash #93）：拿掉台北時間 */
      '<div>' + T('地點', 'Location') + '<b>' + esc(where) + '</b></div><div>' + (e.kind === 'cls' ? T('班級老師', 'Class teacher') : T('帶領老師', 'Host teacher')) + '<b>' + esc(teacher) + '</b></div></div></div>';
    h += '<div class="ft">' + (ft || '<span class="sp">' + (e.kind === 'lng' && e.done ? T('本場已出席。', 'You attended this session.') : (e.kind === 'cls' && e.s.off ? T('本堂停課。', 'This session is cancelled.') : T('本堂已結束。', 'This session has ended.'))) + '</span>') + '</div>';
    document.getElementById('lcMd').innerHTML = h;
  }
  function onModalClick(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-m]') : null; if (!t || !MS) { return; }
    var a = t.getAttribute('data-m');
    if (a === 'close') { closeM(); }
    else if (a === 'cancel') {
      if (!g.confirm(T('確定取消這場 Mandarin Lounge 預約？取消後額度會退回。', 'Cancel this Mandarin Lounge booking? Your quota will be returned.'))) { return; }
      if (PL.cancel(MS.b.id)) { closeM(); toast(T('已取消預約，額度已退回', 'Booking cancelled; quota returned')); render(); }
    }
  }
  function toast(msg) {
    var t = document.getElementById('pjToast');
    if (!t) { t = document.createElement('div'); t.id = 'pjToast'; t.className = 'pj-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.style.display = 'block'; clearTimeout(g._pjTt); g._pjTt = setTimeout(function () { t.style.display = 'none'; }, 2200);
  }

  function onClick(ev) {
    var cx = ev.target.closest ? ev.target.closest('[data-lcancel]') : null;
    if (cx) { /* 列表的取消預約（同彈窗） */ if (!g.confirm(T('確定取消這場 Mandarin Lounge 預約？取消後額度會退回。', 'Cancel this Mandarin Lounge booking? Your quota will be returned.'))) { return; } if (PL.cancel(cx.getAttribute('data-lcancel'))) { toast(T('已取消預約，額度已退回', 'Booking cancelled; quota returned')); render(); } return; }
    var el = ev.target.closest ? ev.target.closest('[data-f],[data-v],[data-nav],[data-eid]') : null; if (!el || el.tagName === 'SELECT') { return; }
    if (el.hasAttribute('data-f')) { if (st.view === 'list') { st.lf = el.getAttribute('data-f'); st.toNext = true; } else { st.f = el.getAttribute('data-f'); } render(); }
    else if (el.hasAttribute('data-v')) { st.view = el.getAttribute('data-v'); st.toNext = st.view === 'list'; if (st.toNext && st.f !== 'all') { st.lf = st.f; } /* 20261215：切到列表時接續目前選的課程 */ render(); }
    else if (el.hasAttribute('data-nav')) {
      var k = +el.getAttribute('data-nav');
      if (k === 0) { st.d = TODAY; }
      else if (st.view === 'week') { st.d = PL.addDays(PL.weekStart(st.d), 7 * k); }
      else { var y = +st.d.slice(0, 4), m = +st.d.slice(5, 7) - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; st.d = y + '-' + pad(m + 1) + '-01'; }
      render();
    }
    else if (el.hasAttribute('data-eid')) { var eid = el.getAttribute('data-eid'), e = events().filter(function (x) { return x.id === eid; })[0]; if (e && st.view === 'week' && el.classList.contains('lnk')) { st.d = e.date; render(); } openM(eid); }
  }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && MS) { closeM(); } });

  function mount(root, u) {
    if (!root) { return; }
    if (!document.getElementById('lcCss')) { var s = document.createElement('style'); s.id = 'lcCss'; s.textContent = CSS; document.head.appendChild(s); }
    U = u; ROOT = root; root.addEventListener('click', onClick);
    root.addEventListener('change', function (ev) { var s = ev.target.closest && ev.target.closest('[data-sel]'); if (!s) { return; } var k = s.getAttribute('data-sel'); if (k === 'plan') { st.plan = s.value; } else if (k === 'crs') { if (st.view === 'list') { st.lf = s.value; st.toNext = true; } else { st.f = s.value; } } else { st.lv = s.value; } render(); });
    render();
    if (MS) { var cur = MS.id; MS = events().filter(function (x) { return x.id === cur; })[0] || null; if (MS) { drawM(); } }
  }
  g.TLI_LCAL = { mount: mount };
})(window);
