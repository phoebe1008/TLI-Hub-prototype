/* 專案合作（Gateway）學習資料層：會員區、教師端、開通頁共用。
 * 依賴：assets/_shared_masters.js（TLI_MASTERS：partners p02、projectClasses、projectRoster、teachers、videoTools）。
 * 班級、名單、教師一律讀主檔；本檔只補「學習進度、Mandarin Lounge 場次與預約」這兩類主檔沒有的運作資料，
 * 進度由名單 id 決定性推算，預約存 localStorage（key：tliLoungeBookings_v1）。
 * 登入身分只存在目前分頁（sessionStorage），關掉分頁即回到一般會員畫面。 */
(function (g) {
  'use strict';
  var M = g.TLI_MASTERS;
  if (!M) { return; }

  var TODAY = '2027-03-15';                       /* 合作期間內的「今天」（2027-02-01～05-31） */
  var NOW_UTC = Date.UTC(2027, 2, 15, 16, 0);     /* 2027-03-15 09:00 亞利桑那時間（UTC-7） */
  var BK_KEY = 'tliLoungeBookings_v1';
  var OPEN_KEY = 'tliLoungeOpened_v1';             /* 中心教師開設的團體場次（直營）；專案合作場次由 TLI 中心教師帶，一階段 A 由新達於資料庫設定 */
  var FRESH_KEY = 'tliPLFreshActivated_v1';       /* 由開通頁剛啟用、尚無學習紀錄的名單 id */
  var SS_KEY = 'tliPLSession_v1';
  var LS_KEY = 'tliPLItems_v1';                    /* 專案合作學員項目完成紀錄（20261110 改為章節四層）：{ 名單id: { 項目id: { done, at, hm, minutes } } }；進度以項目為最小單位（客戶規格 4.4 §2-3） */
  var PASS_SCORE = 60;
  /* 單元測驗（課內作答）先隱藏：false 時課程頁不顯示測驗與達標條件，看完影片即完成本課。待確認出現階段後再開（docs/05 R31、R43、R98；m11_quiz 隨堂考／單元考為 1B） */
  var SHOW_UNIT_QUIZ = false;
  var EXISTING_MEMBERS = ['m.lopez@students.sample-u.example']; /* 已有 TLI 帳號的 Email（Email 全系統唯一，不能再開通專案合作帳號） */

  function T(zh, en) { return g.TLI_I18N ? g.TLI_I18N.t(zh, en) : zh; }

  /* ---------- 小工具 ---------- */
  function hash(s) { var x = 7; for (var i = 0; i < s.length; i++) { x = (x * 31 + s.charCodeAt(i)) >>> 0; } return x; }
  function rnd(s) { return (hash(s) % 1000) / 1000; }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(str, n) { var p = str.split('-'); var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)); return ymd(d); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; }); }
  var WD_ZH = ['日', '一', '二', '三', '四', '五', '六'];
  var WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function wd(str) { var p = str.split('-'); var i = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); return T('週' + WD_ZH[i], WD_EN[i]); }
  function mdLabel(str) { return str.slice(5).replace('-', '/'); }
  function jget(k, d) { try { var v = JSON.parse(g.localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { g.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

  /* ---------- 主檔讀取 ---------- */
  function partner() { return M.partners.filter(function (p) { return p.id === 'p02'; })[0]; }
  function quotaCfg() { var q = (partner() || {}).loungeQuota || {}; return { perWeek: q.perStudentPerWeek || 3, groupCap: q.groupCap || 8 }; }
  function toolName(id) { var v = (M.videoTools || []).filter(function (t) { return t.id === id; })[0]; return v ? v.name : (id === 'zoom' ? 'Zoom' : 'Microsoft Teams'); }
  function project() { return (M.projects || []).filter(function (p) { return p.id === 'PRJ-EDU-AZU'; })[0]; }
  function projectName() { var p = project(); return p ? p.name : 'Gateway 專案合作．美國 範例州立大學'; }
  function classes() { return M.projectClasses.filter(function (c) { return c.partnerId === 'p02'; }); }
  function classById(id) { return M.projectClasses.filter(function (c) { return c.id === id; })[0]; }
  function teacherById(id) { return M.teachers.filter(function (t) { return t.id === id; })[0]; }
  /* 班級老師＝名單中 role 為老師的成員；班級的 teacherRid 指向名單成員 id */
  function teacherRosters() { return M.projectRoster.filter(function (r) { return r.role === '老師'; }); }
  function rosterById(id) { return M.projectRoster.filter(function (r) { return r.id === id; })[0]; }
  function students(classId) { return M.projectRoster.filter(function (r) { return r.role === '學生' && (!classId || r.classId === classId); }); }
  function rosterByEmail(em) { em = String(em || '').toLowerCase(); return M.projectRoster.filter(function (r) { return r.email.toLowerCase() === em; })[0]; }
  function teacherOfClass(cid) { var c = classById(cid); return c ? (rosterById(c.teacherRid) || null) : null; }
  function teacherForRoster(r) { return r && r.role === '老師' ? r : null; }
  function isExistingMember(email) { return EXISTING_MEMBERS.indexOf(String(email).toLowerCase()) >= 0; }
  function centerTeachers() { return M.teachers.filter(function (t) { return t.type === 'center' && t.status === '在職'; }).slice(0, 4); }

  /* ---------- 自學課程：課程 › 章 › 節 › 項目（20261110 改版） ----------
     結構讀主檔 TLI_MASTERS.selfPacedOutlines（與後台 a03「課程內容」同一份），前後台章節用詞一致：
     「第 N 章」「N-N」為系統標示；進度以項目為最小單位，往上彙總節 → 章 → 課程（客戶規格 4.4 §2-1～2-3）。
     第二門課 demo2 是示範「多門課程」列表用的佔位課程（名稱與內容待定，專案主檔目前只賣 skuC05，使用者 2026-11-10 同意先佔位）。 */
  function placeholderOutline() {
    return [1, 2].map(function (n) {
      return { id: 'demo2-c' + n, zh: '單元標題待定', en: 'Unit title TBD', status: '已發布', sections: [1, 2].map(function (m) {
        var base = 'demo2-' + n + '-' + m;
        return { id: base, zh: '節標題待定', en: 'Section title TBD', items: [
          { id: base + '-v', type: 'video', zh: '教學影片', en: 'Teaching video', durSec: 330 + n * 20 + m * 15 },
          { id: base + '-m', type: 'material', zh: '學習講義', en: 'Study handout', pages: 2 }
        ] };
      }) };
    });
  }
  function publishedOnly(chs) { return (chs || []).filter(function (c) { return c.status !== '草稿'; }); }
  var COURSES = [
    { id: 'skuC05', chapters: publishedOnly((M.selfPacedOutlines || {}).skuC05) },
    { id: 'demo2', zh: '示範課程（名稱待定）', en: 'Sample course (name TBD)', chapters: placeholderOutline(), placeholder: true }
  ];
  function courseById(id) { return COURSES.filter(function (c) { return c.id === id; })[0] || COURSES[0]; }
  function flatItems(C) {
    var out = [];
    C.chapters.forEach(function (ch, ci) { ch.sections.forEach(function (s, si) { s.items.forEach(function (it, ii) { out.push({ ci: ci, si: si, ii: ii, id: it.id, it: it }); }); }); });
    return out;
  }
  var TOTAL_ITEMS = flatItems(COURSES[0]).length;
  /* 20261201 使用者指示：課程名稱顯示產品主檔的分語系名稱（繁中 name、英文 nameEn、簡中 nameZhCN、日文 nameJa）；
     目前語系後台沒有設定時顯示英文版（同 Connect 2.0 規格 2.1 語系規則：資料回退語系＝英文）；英文也沒有才退回繁中，不開天窗。 */
  function dataName(zh, o) {
    var L = (g.TLI_I18N && g.TLI_I18N.currentLang) ? g.TLI_I18N.currentLang() : 'zh-TW';
    var v = { 'zh-TW': zh, 'zh-CN': o.zhCN, en: o.en, ja: o.ja }[L];
    return v || o.en || zh || '';
  }
  function prodName(p) { return dataName(p.name, { en: p.nameEn, zhCN: p.nameZhCN, ja: p.nameJa }); }
  /* 班級課程名稱（學習報告、教學行事曆、教室頁共用；原本三處各寫一份）。
     繁中原為「職場與生活華語 1」（使用者 20261124 指示），20261201 使用者指示統一為後台名稱「職場與生活華語（一）」；英文「Mandarin for Work & Life I」：20261201 使用者指示要有英文版，取後台同一門課 AP-0038「職場與生活華語（一）」的英文名稱（a02_products.html）。
     語系規則同 prodName：沒設定的語系顯示英文版。 */
  var CLASS_COURSE = { zh: '職場與生活華語（一）', en: 'Mandarin for Work & Life I' };
  function classCourseName() { return dataName(CLASS_COURSE.zh, CLASS_COURSE); }
  function courseName(cid) {
    var C = courseById(cid || 'skuC05');
    if (C.id === 'skuC05') { var p = (M.products || []).filter(function (x) { return x.id === 'skuC05'; })[0]; return p ? prodName(p) : '職場與生活華語（一）'; }
    return T(C.zh, C.en);
  }
  /* 20261216 使用者同意（1215 會議「第一單元」改「第一課」後續，方案 A）：前台各處改直接顯示章名（章名自帶代號），本函式與 secNo 不再用於畫面，保留給舊呼叫端相容 */
  function chapterLabel(ci) { return T('第 ' + (ci + 1) + ' 單元', { en: 'Unit ' + (ci + 1), ja: '第' + (ci + 1) + '単元' }); } /* 20261202 使用者指示：前台「章」統一改「單元」（後台 a03 用詞未改） */
  function secNo(ci, si) { return (ci + 1) + '-' + (si + 1); }
  function unitName(u) { return T(u.zh, u.en); }
  function typeName(t) { var x = (M.selfPacedItemTypes || []).filter(function (y) { return y.id === t; })[0]; return x ? T(x.zh, x.en) : t; }
  function courseDurSec(C) { return flatItems(C).reduce(function (a, x) { return a + (x.it.durSec || 0); }, 0); }
  function durLabel(sec) { var m = Math.round(sec / 60), h = Math.floor(m / 60); return h ? T(h + ' 小時 ' + (m % 60) + ' 分', { en: h + ' h ' + (m % 60) + ' min', ja: h + '時間' + (m % 60) + '分' }) : T(m + ' 分鐘', { en: m + ' min', ja: m + '分' }); }

  /* ---------- 身分（目前分頁） ---------- */
  function getSS() { try { return JSON.parse(g.sessionStorage.getItem(SS_KEY)) || {}; } catch (e) { return {}; } }
  function setSS(o) { try { g.sessionStorage.setItem(SS_KEY, JSON.stringify(o)); } catch (e) {} }
  function qs(name) { try { return new URLSearchParams(g.location.search).get(name); } catch (e) { return null; } }

  function firstActiveStudent() { return students().filter(function (r) { return r.status === '已啟用' && !isFresh(r.id); })[0] || students()[0]; }
  /* 回傳目前會員：project（專案合作學員）或 general（一般學生 Emma） */
  function me() {
    var ss = getSS();
    var sid = qs('sid');
    var mode = qs('mode');
    if (mode === 'general' || qs('new') === '1') { ss = {}; setSS(ss); }
    if (sid && rosterById(sid)) { ss.mode = 'project'; ss.rid = sid; setSS(ss); }
    var act = qs('activated');
    if ((act === 'project' || act === 'university') && ss.mode !== 'project') { ss.mode = 'project'; ss.rid = (firstActiveStudent() || {}).id; setSS(ss); }
    if (ss.mode === 'project' && ss.rid && rosterById(ss.rid)) {
      var r = rosterById(ss.rid), c = classById(r.classId), t = c ? rosterById(c.teacherRid) : null, q = quotaCfg();
      return { mode: 'project', rid: r.id, name: r.name, email: r.email, classId: r.classId, className: c ? c.name : '', teacherName: t ? t.name : '', teacherId: t ? t.id : '',
        partnerName: partner().name, projectName: projectName(), planName: '科技華語' /* 20261214 使用者指示：我的方案標題用方案名稱（示意「科技華語」）；後台尚無此欄位，見 docs/04 I9 */, perWeek: q.perWeek, groupCap: q.groupCap, tool: partner().videoTool, tzOffset: -7, from: partner().from, to: partner().to };
    }
    return { mode: 'general', rid: 'gen', name: 'Emma Johnson', email: 'emma.johnson@example.com', classId: '', className: '', teacherName: '', partnerName: '', projectName: '',
      perWeek: 3, groupCap: quotaCfg().groupCap, tool: 'zoom', tzOffset: 8 };
  }
  function signInStudent(rid) { setSS({ mode: 'project', rid: rid }); }
  function signInTeacher(rid) { var s = getSS(); s.trid = rid; setSS(s); }
  function isFresh(rid) { return jget(FRESH_KEY, []).indexOf(rid) >= 0; }

  /* 開通：寫回名單狀態（與後台 a20 共用 localStorage），學生記為剛啟用 */
  function activate(rid) {
    var r = rosterById(rid); if (!r) { return false; }
    var was = r.status;
    r.status = '已啟用'; r.activatedAt = TODAY + ' ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
    if (typeof M.saveProjectData === 'function') { M.saveProjectData(); }
    if (r.role === '學生' && was !== '已啟用') { var f = jget(FRESH_KEY, []); if (f.indexOf(rid) < 0) { f.push(rid); jset(FRESH_KEY, f); } }
    return true;
  }

  /* ---------- 學習進度（名單 id 決定性推算） ---------- */
  /* 回傳某學員某課程的進度：chapters（＝units，向下相容舊欄位 lessons＝該章項目數）含各節完成數；itemsDone 以項目 id 為 key */
  function progress(rid, cid) {
    var C = courseById(cid || 'skuC05'), items = flatItems(C), TOT = items.length + chQuizCount(C); /* 20261216：章末單元測驗算該章一個項目 */
    var r = rosterById(rid);
    var general = rid === 'gen';
    function rollup(doneMap, qrid) {
      return C.chapters.map(function (ch, ci) {
        var secs = ch.sections.map(function (s, si) {
          var d = s.items.filter(function (it) { return doneMap[it.id]; }).length;
          return { id: s.id, zh: s.zh, en: s.en, no: secNo(ci, si), total: s.items.length, done: d };
        });
        var t = secs.reduce(function (a, x) { return a + x.total; }, 0), d2 = secs.reduce(function (a, x) { return a + x.done; }, 0);
        var cq = chQuiz(ch, qrid); if (cq) { t += 1; if (cq.passed) { d2 += 1; } } /* 20261216：章末單元測驗及格才算完成 */
        return { id: ch.id, zh: ch.zh, en: ch.en, total: t, lessons: t, done: d2, pct: t ? Math.round(d2 / t * 100) : 0, sections: secs, quiz: cq };
      });
    }
    if (!general && (!r || r.status !== '已啟用')) { var z = rollup({}); return { rid: rid, cid: C.id, active: false, started: false, done: 0, total: TOT, pct: 0, minutes: 0, hours: '0.0', last: null, units: z, chapters: z, recent: [], itemsDone: {}, lessonsDone: {} }; }
    var fresh = !general && isFresh(rid);
    var baseDone = C.placeholder ? 0 : (general ? 21 : (fresh ? 0 : Math.round(TOT * (0.15 + 0.75 * rnd(rid + ':p')))));
    /* 逐項目完成旗標：先放示範底稿（前 baseDone 個項目），再疊上學生實際完成的項目（localStorage），合併後才彙總各節、各章進度 */
    var flags = [], exList = [], ex = general ? {} : (jget(LS_KEY, {})[rid] || {});
    items.forEach(function (x, i) {
      flags.push(i < baseDone);
      var e = ex[x.id];
      if (e && e.done && !flags[i]) { flags[i] = true; exList.push({ i: i, minutes: e.minutes || 6, at: e.at || '', hm: e.hm || '09:00' }); }
    });
    exList.sort(function (a, b) { return a.at < b.at ? 1 : (a.at > b.at ? -1 : 0); });
    var itemsDone = {};
    items.forEach(function (x, i) { if (flags[i]) { itemsDone[x.id] = true; } });
    var chapters = rollup(itemsDone, rid);
    var done = chapters.reduce(function (a, x) { return a + x.done; }, 0);
    var exMin = exList.reduce(function (a, x) { return a + x.minutes; }, 0);
    /* 20261111：自學時數的算法規格未定義（R44／R54／R56 只寫「自學時數」），畫面上已先拿掉；以下 minutes／hours 為示範值，暫不顯示 */
    var minutes = done === 0 ? 0 : baseDone * 7 + (baseDone ? Math.round(rnd(rid + ':m') * 45) : 0) + exMin;
    var lastGap = exList.length ? 0 : (general ? 1 : Math.floor(rnd(rid + ':d') * 12));
    var last = done === 0 ? null : (exList.length ? { date: TODAY, time: exList[0].hm } : { date: addDays(TODAY, -lastGap), time: pad(8 + Math.floor(rnd(rid + ':t') * 14)) + ':' + pad(Math.floor(rnd(rid + ':t2') * 6) * 10) });
    function rec(i, date, mins) {
      var x = items[i], ch = C.chapters[x.ci], s = ch.sections[x.si];
      return { date: date, unitId: ch.id, ci: x.ci, zh: ch.zh, en: ch.en, sec: secNo(x.ci, x.si), secZh: s.zh, secEn: s.en, type: x.it.type, itemZh: x.it.zh, itemEn: x.it.en, minutes: mins };
    }
    var recent = exList.slice(0, 5).map(function (x) { return rec(x.i, TODAY, x.minutes); });
    var idx = baseDone, gap = general ? 1 : Math.floor(rnd(rid + ':d') * 12);
    if (exList.length) { gap = Math.max(1, gap); }
    while (recent.length < 5 && idx > 0 && baseDone > 0) {
      recent.push(rec(idx - 1, addDays(TODAY, -gap), 4 + Math.floor(rnd(rid + ':r' + idx) * 6)));
      idx--; gap += 1 + Math.floor(rnd(rid + ':g' + idx) * 3);
    }
    return { rid: rid, cid: C.id, active: true, started: done > 0, done: done, total: TOT, pct: TOT ? Math.round(done / TOT * 100) : 0, minutes: minutes, hours: (minutes / 60).toFixed(1), last: last, lastGap: lastGap, units: chapters, chapters: chapters, recent: recent, itemsDone: itemsDone, lessonsDone: itemsDone };
  }
  /* 下一個未完成項目（繼續學習用）；全部完成時回傳第一節 */
  function nextOpenItem(rid, cid) {
    var C = courseById(cid || 'skuC05'), P = progress(rid, C.id), items = flatItems(C);
    for (var i = 0; i < items.length; i++) {
      if (!P.itemsDone[items[i].id]) { return items[i]; }
      var x = items[i], nx = items[i + 1], pq = P.chapters[x.ci].quiz;
      if (pq && !pq.passed && (!nx || nx.ci !== x.ci)) { return { ci: x.ci, si: x.si, ii: -1, id: pq.id, quiz: true }; } /* 20261216：章末單元測驗未及格時，繼續學習停在該章最後一節（節頁下方有單元測驗） */
    }
    return items[0] || null;
  }
  /* 20261216 使用者指示：影音課程補一份單元測驗範例——L0 禮貌問候的章末單元測驗（後台 a03 章層「單元測驗」qz_u1，通過條件「影片看完＋測驗及格」）。
     單元測驗算該章一個學習項目，60 分以上才算完成；滿版作答、可重複作答，保留最佳一次；同時列在「線上測驗」。及格分數、限時沿用 a22 測驗管理 qz_u1 的設定（60 分、5 分鐘）。
     作答紀錄與學期班單元測驗同一份（localStorage tli_unitquiz_v1）。題目尚未提供，線上測驗頁沿用示範題。 */
  var VOD_QUIZ_PASS = 60, VOD_QUIZ_MIN = 5;
  function chQuiz(ch, rid) {
    var id = ch && ch.quizId; if (!id) { return null; }
    var q = (M.quizzes || []).filter(function (x) { return x.id === id; })[0] || { name: id, en: id };
    var rec = rid ? (unitQuizStore()[rid] || {})[id] : null;
    return { id: id, zh: q.name, en: q.en || q.name, passScore: VOD_QUIZ_PASS, timeLimit: VOD_QUIZ_MIN, done: !!rec, score: rec ? rec.score : null, date: rec ? rec.date : null, spent: rec ? rec.spent : null, attempts: rec ? (rec.attempts || 1) : 0, passed: !!(rec && rec.score >= VOD_QUIZ_PASS) };
  }
  function chQuizCount(C) { return C.chapters.filter(function (ch) { return !!ch.quizId; }).length; }
  function vodQuizzes(rid) { var out = []; COURSES.forEach(function (C) { C.chapters.forEach(function (ch, ci) { var q = chQuiz(ch, rid); if (q) { q.cid = C.id; q.ci = ci; q.course = courseName(C.id); q.chapter = T(ch.zh, ch.en); out.push(q); } }); }); return out; }
  function cqMeta(q) { return q.done ? T('最佳 ' + q.score + ' 分', { en: 'Best: ' + q.score, ja: '最高 ' + q.score + ' 点' }) + (q.passed ? '' : T('・未及格', { en: ' · not passed', ja: '・不合格' })) : T(q.passScore + ' 分及格', { en: 'Pass mark: ' + q.passScore, ja: q.passScore + ' 点で合格' }); }
  function cqRowHtml(q) { return '<div class="pj-item" data-pj="cquiz" data-q="' + q.id + '"' + (q.passed ? ' data-v="result"' : '') + '><span class="pj-ic">' + ICT.quiz + '</span><span class="pj-it">' + typeName('quiz') + '・' + esc(T(q.zh, q.en)) + '</span><span class="small muted">' + cqMeta(q) + '</span>' + (q.passed ? '<span class="pj-dn" title="' + T('已完成', 'Completed') + '">' + IC.ok + '</span>' : '<span class="pj-td" title="' + T('未完成', 'To do') + '">' + IC.circ + '</span>') + '</div>'; }
  function behind(p) { return p.active && p.started && (p.pct < 25 || p.lastGap >= 7); }

  /* ---------- Mandarin Lounge 場次與預約 ---------- */
  /* 示範預約：專案合作學員第一次開啟時，依名單 id 決定性放 1–2 筆已預約的班級場次（寫入同一份 localStorage，m03 與 m14 讀同一份） */
  var _seeding = false;
  function seedBookings() {
    var out = [];
    _seeding = true;
    try {
      var all = allSessions(8);
      students().filter(function (r) { return r.status === '已啟用' && !isFresh(r.id); }).forEach(function (r) {
        var mine = all.filter(function (s) { return s.audience === 'project' && s.classId === r.classId; });
        if (!mine.length) { return; }
        var n = Math.max(1, Math.min(1 + hash(r.id + ':bk') % 2, 3 - seedUsed(r.id)));
        for (var k = 0; k < n; k++) {
          var s = mine[(hash(r.id + ':bs') % 3 + k * 4) % mine.length], L = fmtLocal(s.utc, -7);
          out.push({ id: 'LB-seed-' + r.id + '-' + k, rid: r.id, mode: 'project', classId: r.classId, sessionId: s.id, type: 'group', utc: s.utc, date: L.date, time: L.time,
            tpDate: s.tpDate, tpTime: s.tpTime, teacher: s.teacher, topic: s.topic || '', topicEn: s.topicEn || '', tool: s.tool, name: r.name, status: 'booked', createdAt: '2027-03-10T00:00:00.000Z' });
        }
      });
    } catch (e) { out = []; }
    _seeding = false;
    return out;
  }
  function bookings() {
    var st = jget(BK_KEY, null);
    if (st === null && !_seeding) { st = seedBookings(); jset(BK_KEY, st); }
    return (st || []).map(function (b) { b.type = 'group'; return b; });
  }
  function openedSessions() { return jget(OPEN_KEY, []); }
  function saveOpened(a) { jset(OPEN_KEY, a); }
  function saveBookings(a) { jset(BK_KEY, a); }
  function seedUsed(rid) { if (rid === 'gen') { return 1; } var r = rosterById(rid); if (!r || r.status !== '已啟用' || isFresh(rid)) { return 0; } return Math.floor(rnd(rid + ':l') * 3); }
  function seedTerm(rid) { if (rid === 'gen') { return 3; } var r = rosterById(rid); if (!r || r.status !== '已啟用' || isFresh(rid)) { return 0; } return Math.max(2, seedUsed(rid) + Math.floor(rnd(rid + ':f') * 4)); }
  function myBookings(rid) { return bookings().filter(function (b) { return b.rid === rid; }); }
  /* 週以週一為首日、週日為末日；回傳該日所在週的週一日期（YYYY-MM-DD） */
  function weekStart(str) { var p = str.split('-'); var dow = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); return addDays(str, -((dow + 6) % 7)); }
  var WEEK = weekStart(TODAY);
  /* 額度以週計：只算該週內仍有效的預約；種子歷史場次（seedHistory）都在本週之前，不計入本週 */
  function usedInWeek(rid, wk) {
    return myBookings(rid).filter(function (b) { return b.status === 'booked' && weekStart(b.date) === wk; }).length;
  }
  function lounge(rid, perWeek, wk) {
    wk = wk || WEEK;
    var used = usedInWeek(rid, wk);
    return { week: wk, weekEnd: addDays(wk, 6), quota: perWeek, used: used, remaining: Math.max(0, perWeek - used), term: seedTerm(rid) + myBookings(rid).filter(function (b) { return b.status === 'booked'; }).length };
  }
  /* 已上過的場次（示範）：數量＝累計參加場次 seedTerm（已開通學員至少 2 場，20261110 調整，原本可能為 0 場），都在本週之前、不計入本週額度 */
  function seedHistory(rid) {
    var n = Math.min(6, seedTerm(rid)), out = [];
    for (var i = 0; i < n; i++) {
      var tp = TOPICS[(hash(rid + ':h' + i) + i) % TOPICS.length];
      out.push({ id: 'LH-' + rid + '-' + i, rid: rid, type: 'group', date: addDays(TODAY, -(2 + i * 4)), time: i % 2 ? '18:30' : '19:30', status: 'done', teacher: (function(){ return (centerTeachers()[i % 3] || { name: '林俊傑' }).name; })(), tool: partner().videoTool, topic: tp[0], topicEn: tp[1] });
    }
    return out;
  }

  /* 場次以台北時間排定；依使用者所在時區顯示（專案合作學員：亞利桑那 UTC-7） */
  var TOPICS = [['日常對話：自我介紹', 'Everyday Talk: Self-introduction'], ['點餐與購物', 'Ordering Food and Shopping'], ['週末計畫', 'Weekend Plans'], ['交通與問路', 'Transport and Directions'], ['校園生活', 'Campus Life'], ['天氣與季節', 'Weather and Seasons'], ['節慶與習俗', 'Festivals and Customs']];
  /* 20261214 使用者指示（BugSmash #101、#102）：Mandarin Lounge 場次與學習行事曆可依「方案」「等級」篩選。
     20261214 使用者指示：等級統一用課程管理「課程程度」（零基礎、CEFR A1–C2，共用主檔 M.courseLevels）；場次另可設「不限」（代碼 any）。
     場次等級為示意（教師開設的場次用老師選的等級，其餘依場次 id 分配在不限～CEFR B1）。篩選某一等級時，「不限」的場次也一起列出。
     方案：專案合作學員只有一個方案，場次全部屬於這個方案；場次與方案的對應規則待確認（docs/04） */
  function lvList() { return (M && M.courseLevels) || []; }
  var LEVELS = lvList().map(function (x) { return x[0]; });
  function levelName(lv) { if (!lv || lv === 'any') { return T('不分級', 'All levels') /* 20261214 使用者指示：「不限等級」改「不分級」 */; } var x = lvList().filter(function (y) { return y[0] === lv; })[0]; return x ? T(x[1], x[2]) : lv; }
  function sessLevel(id) { var o = openedSessions().filter(function (x) { return x.id === id; })[0]; if (o && (o.level === 'any' || LEVELS.indexOf(o.level) >= 0)) { return o.level; } var a = ['any', 'pre', 'A1', 'A2', 'B1']; return a[hash(String(id) + 'lv') % a.length]; }
  function levelMatch(lv, f) { return !f || f === 'all' || lv === f || lv === 'any'; }
  function classLevel() { return 'pre'; } /* 班級課「職場與生活華語（一）」的課程程度＝零基礎（同後台 a02 該課程 courseLv:'pre'） */
  function loungePlans(u) { return u && u.mode === 'project' ? [{ id: 'pj', name: u.planName || u.projectName }] : []; }
  function fmtLocal(utcMs, off) { var d = new Date(utcMs + off * 3600000); return { date: ymd(d), time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()), hm: d.getUTCHours() * 60 + d.getUTCMinutes() }; }
  /* 全部團體場次（與使用者無關）。off：顯示時區偏移。每場 30 分鐘、名額 6–10、視訊工具由場次設定 */
  function allSessions(off) {
    var tchs = centerTeachers(), out = [];
    for (var i = 0; i < 24; i++) {
      var tp = addDays('2027-03-15', i);      /* 台北日期 */
      var p = tp.split('-'), dow = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
      var defs = [];
      if (dow >= 1 && dow <= 5) { defs.push('09:30'); defs.push('10:30'); }
      if (dow === 2 || dow === 4) { defs.push('20:00'); }
      if (dow === 6) { defs.push('09:00'); defs.push('10:00'); }
      defs.forEach(function (t) {
        var hm = t.split(':');
        var utc = Date.UTC(+p[0], +p[1] - 1, +p[2], +hm[0] - 8, +hm[1]);
        if (utc <= NOW_UTC) { return; }
        var id = 'LS-' + tp.replace(/-/g, '') + '-' + t.replace(':', '') + 'g';
        var th = tchs.length ? tchs[hash(id) % tchs.length] : { id: 'tc1', name: '林俊傑' };
        var ti = TOPICS[hash(id) % TOPICS.length];
        var cap = 6 + hash(id + 'c') % 5;
        out.push({ id: id, type: 'group', utc: utc, tpDate: tp, tpTime: t, minutes: 30, teacher: th.name, teacherId: th.id, topic: ti[0], topicEn: ti[1], cap: cap,
          tool: ((hash(id + 't') >>> 5) % 2) ? 'zoom' : 'teams', audience: 'direct', baseTaken: (hash(id) % 7 === 0) ? cap : 2 + (hash(id) % 4), opened: false, level: sessLevel(id) });
        /* 專案合作場次：由 TLI 中心教師帶領，只給該班學生；與直營場次共用同一套場次機制 */
        classes().forEach(function (c) {
          var ct = tchs.length ? tchs[hash(id + c.id) % tchs.length] : { id: 'tc1', name: '林俊傑' }, pid = id.replace(/g$/, 'p') + '-' + c.id;
          if (hash(pid) % 2 !== 0) { return; }
          var pcap = 6 + hash(pid + 'c') % 5, pti = TOPICS[hash(pid) % TOPICS.length];
          out.push({ id: pid, type: 'group', utc: utc, tpDate: tp, tpTime: t, minutes: 30, teacher: ct.name, teacherId: ct.id, topic: pti[0], topicEn: pti[1], cap: pcap,
            tool: partner().videoTool || 'teams', audience: 'project', classId: c.id, baseTaken: hash(pid) % 4 === 0 ? 0 : 1 + (hash(pid) % 3), opened: false, level: sessLevel(pid) });
        });
      });
    }
    openedSessions().forEach(function (o) {
      var hm = o.tpTime.split(':'), p = o.tpDate.split('-');
      var utc = Date.UTC(+p[0], +p[1] - 1, +p[2], +hm[0] - 8, +hm[1]);
      if (utc <= NOW_UTC) { return; }
      out.push({ id: o.id, type: 'group', utc: utc, tpDate: o.tpDate, tpTime: o.tpTime, minutes: 30, teacher: o.teacher, teacherId: o.teacherId, topic: o.topic, topicEn: o.topicEn || o.topic, cap: o.cap, tool: o.tool, audience: 'direct', baseTaken: o.baseTaken || 0, opened: true, level: o.level || sessLevel(o.id) });
    });
    out.sort(function (a, b) { return a.utc - b.utc; });
    var bs = bookings();
    out.forEach(function (s) {
      var L = fmtLocal(s.utc, off);
      s.date = L.date; s.time = L.time;
      s.live = bs.filter(function (b) { return b.sessionId === s.id && b.status === 'booked'; });
      s.taken = s.baseTaken + s.live.length;
      s.left = Math.max(0, s.cap - s.taken);
    });
    return out;
  }
  function sessionsFor(user) {
    var out = allSessions(user.tzOffset).filter(function (s) {
      return (s.audience === 'project' && user.mode === 'project' && s.classId === user.classId) || ((s.audience === 'direct' || s.audience === 'all') && user.mode !== 'project');
    });
    out.forEach(function (s) {
      var TP = fmtLocal(s.utc, 8); s.tpDate = TP.date; s.tpTime = TP.time;
      s.mineBooking = s.live.filter(function (b) { return b.rid === user.rid; })[0] || null;
      s.full = s.left === 0 && !s.mineBooking;
    });
    return out;
  }
  /* 教師端：全部場次（台北時間）。teacherId 有值時只回該老師的場次 */
  function teacherSessions(teacherId) {
    return allSessions(8).filter(function (s) { return !teacherId || s.teacherId === teacherId; });
  }
  function openSession(o) {
    var a = openedSessions(); o.id = 'LS-OP-' + Date.now().toString(36) + Math.floor(Math.random() * 99); a.push(o); saveOpened(a); return o;
  }
  /* 教師端整批同步：換掉 id 以 prefix 開頭的場次 */
  function replaceOpened(prefix, list) { saveOpened(openedSessions().filter(function (o) { return o.id.indexOf(prefix) !== 0; }).concat(list)); }
  function closeOpened(id) { saveOpened(openedSessions().filter(function (o) { return o.id !== id; })); }
  /* 預約團體場次，視訊工具由場次設定 */
  function book(user, session, opts) {
    opts = opts || {};
    var lg = lounge(user.rid, user.perWeek, weekStart(session.date));
    if (lg.remaining <= 0) { return { ok: false, code: 'quota' }; }
    if (session.mineBooking) { return { ok: false, code: 'dup' }; }
    if (session.full) { return { ok: false, code: 'full' }; }
    var clash = myBookings(user.rid).filter(function (b) { return b.status === 'booked' && b.utc === session.utc; })[0];
    if (clash) { return { ok: false, code: 'clash' }; }
    var b = { id: 'LB-' + Date.now().toString(36) + Math.floor(Math.random() * 99), rid: user.rid, mode: user.mode, classId: user.classId, sessionId: session.id, type: 'group',
      utc: session.utc, date: session.date, time: session.time, tpDate: session.tpDate, tpTime: session.tpTime, teacher: session.teacher, topic: session.topic || '', topicEn: session.topicEn || '',
      tool: session.tool, name: user.name, status: 'booked', createdAt: new Date().toISOString() };
    var all = bookings(); all.push(b); saveBookings(all);
    return { ok: true, booking: b };
  }
  function cancel(id) {
    var all = bookings(), hit = null;
    all.forEach(function (b) { if (b.id === id && b.status === 'booked') { b.status = 'cancelled'; hit = b; } });
    if (hit) { saveBookings(all); }
    return !!hit;
  }
  function cancellable(b) { return b.status === 'booked' && (b.utc - NOW_UTC) >= 2 * 3600000; }

  /* ---------- 匯出 ---------- */
  function csv(rows) { return '﻿' + rows.map(function (r) { return r.map(function (c) { c = String(c == null ? '' : c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- 教師身分 ---------- */
  function teacherMe() {
    var rid = qs('rid'), tid = qs('tid'), s = getSS();
    /* ?rid=名單老師 id；?tid= 為舊參數，仍相容（舊 tl 編號無對應就忽略） */
    var cand = rid || tid;
    if (cand && rosterById(cand) && rosterById(cand).role === '老師') { s.trid = cand; setSS(s); }
    var r = rosterById(s.trid);
    if (!r || r.role !== '老師') { r = rosterById('pr18') || teacherRosters()[0]; }
    return { id: r.id, name: r.name, email: r.email, certified: true, classes: M.projectClasses.filter(function (c) { return c.teacherRid === r.id || (c.id === r.classId && !c.teacherRid); }) };
  }

  /* ---------- 英文／簡中：標了 data-en 的元素依語言換字 ---------- */
  /* 2026-11-19（回應 BugSmash #35 語系檢查）：data-ja 有值時日文用它，沒有才退回英文 */
  function xl(root) {
    hookXl();
    (root || document).querySelectorAll('[data-en]').forEach(function (el) {
      if (el.dataset.zh === undefined) { el.dataset.zh = el.textContent; }
      var ja = el.getAttribute('data-ja'), en = el.getAttribute('data-en');
      el.textContent = T(el.dataset.zh, ja ? { en: en, ja: ja } : en);
    });
    (root || document).querySelectorAll('[data-en-ph]').forEach(function (el) {
      if (el.dataset.zhPh === undefined) { el.dataset.zhPh = el.getAttribute('placeholder') || ''; }
      el.setAttribute('placeholder', T(el.dataset.zhPh, el.getAttribute('data-en-ph')));
    });
  }
  /* 語系切換時重套 data-en／data-ja。本檔在 _i18n.js 之前載入，載入當下 TLI_I18N 還不存在，
     所以改在第一次 xl()／DOMContentLoaded 時才掛（2026-11-19 修正：切換語系後側欄等文字停在中文） */
  var xlHooked = false;
  function hookXl() {
    if (xlHooked || !g.TLI_I18N || !g.TLI_I18N.onRefresh) { return; }
    xlHooked = true; g.TLI_I18N.onRefresh(function () { pjIdentity(); xl(document); });
  }

  /* 會員區各頁：側欄身分列帶入專案合作學員姓名 */
  /* 專案合作學員的身分列：姓名｜學員＋學校。共用主檔的 renderAccountChrome 會依一般會員帳號重畫這一列（每次切語系也會），
     所以專案模式在它之後重畫一次（2026-11-19 修正：原本只換姓名，學校仍顯示一般會員的「TLI 直營」，切語系後連姓名也被換掉） */
  function pjIdentity() {
    var u = me(); if (u.mode !== 'project') { return; }
    Array.prototype.forEach.call(document.querySelectorAll('.side-identity'), function (el) {
      el.innerHTML = esc(u.name) + '｜' + esc(T('學員', { en: 'Student', ja: '受講生' })) + '<div style="font-size:12px;font-weight:400;opacity:.75;margin-top:2px">' + esc(u.partnerName) + '</div>';
    });
  }
  function decorateMember() {
    pjIdentity();
    projectMember();
    xl(document);
  }
  document.addEventListener('DOMContentLoaded', function () { hookXl(); if (document.querySelector('.side-nav .side-identity')) { decorateMember(); } else { xl(document); } });

  /* ---------- 專案合作學員：會員區各頁改讀本人資料（無付費入口） ---------- */
  var PJ_CSS = '[data-pj-hidden]{display:none!important}' +
    '.pj-qov{position:fixed;inset:0;z-index:2147483000;background:#F5F7FA;display:flex;flex-direction:column}.pj-qov iframe{flex:1;width:100%;border:0;background:#F5F7FA}.pj-cq{margin-top:10px}.pj-cq .pj-item{background:#F1F8F5}.pj-file .pj-qbtns{display:flex;gap:8px;flex-wrap:wrap;flex:none;min-width:0}' + /* 20261216 影音課程單元測驗：滿版作答、章末測驗列 */
    '.pj-row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid var(--c-border);font-size:13.5px;flex-wrap:wrap}.pj-row:first-child{border-top:none}.pj-row span{color:var(--c-muted)}.pj-row b{text-align:right}' +
    '.pj-unit{border-top:1px solid var(--c-border);padding:12px 0}.pj-unit:first-child{border-top:none}.pj-top{display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;font-size:14px;font-weight:700}' +
    '.pj-meta{display:flex;justify-content:space-between;font-size:12px;color:var(--c-muted);margin-top:6px}.pj-les{display:none;margin-top:8px}.pj-unit.open .pj-les{display:block}' +
    '.pj-lesson{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;font-size:13px;background:var(--c-bg);margin-top:6px;cursor:pointer}' +
    '.pj-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}.pj-kpis div{background:var(--c-bg);border-radius:10px;padding:10px 12px}.pj-kpis small{display:block;font-size:11.5px;color:var(--c-muted)}.pj-kpis b{font-size:20px}' +
    '.pj-form label{display:block;font-size:12.5px;font-weight:700;margin:12px 0 4px}.pj-form input,.pj-form select{width:100%;border:1px solid var(--c-border);border-radius:8px;padding:10px 12px;font-size:14px;font-family:inherit;background:#fff;box-sizing:border-box}.pj-form input[readonly]{background:var(--c-bg);color:var(--c-muted)}' +
    '.pj-bk{margin-bottom:12px}.pj-ls-h{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin:10px 0 4px}.pj-ls-h h2{margin:0;font-size:19px}.pj-ls-h small{color:var(--c-muted);font-size:12.5px}' +
    '.pj-conds{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 14px}.pj-cond{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;padding:5px 10px;border-radius:14px;background:var(--c-bg);color:var(--c-muted)}.pj-cond.ok{background:#ECFDF3;color:#067647}.pj-cond svg{width:14px;height:14px}' +
    '.pj-st{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:700;margin:0 0 10px}.pj-st svg{width:18px;height:18px;flex:none}' +
    '.pj-vid{background:#1D2939;border-radius:12px;overflow:hidden;color:#fff}.pj-vscreen{position:relative;aspect-ratio:16/9;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:12px}.pj-vscreen b{font-size:clamp(16px,3.4vw,24px)}.pj-vscreen small{color:#D0D5DD;font-size:12.5px}' +
    '.pj-playbtn{width:56px;height:56px;border-radius:50%;border:2px solid #fff;background:transparent;color:#fff;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.pj-playbtn svg{width:24px;height:24px}' +
    '.pj-vbar{display:flex;align-items:center;gap:10px;padding:8px 12px;background:#101828}.pj-vbtn{background:none;border:0;color:#fff;cursor:pointer;padding:4px;display:inline-flex}.pj-vbtn svg{width:18px;height:18px}.pj-vbar input[type=range]{flex:1;min-width:0;accent-color:#fff}.pj-vbar span{font-size:12px;color:#D0D5DD;white-space:nowrap}' +
    '.pj-file{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--c-border)}.pj-file:first-of-type{border-top:none}.pj-file>svg{width:22px;height:22px;flex:none;color:var(--c-muted)}.pj-file div{flex:1;min-width:0}.pj-file b{display:block;font-size:13.5px;overflow-wrap:anywhere}.pj-file small{color:var(--c-muted);font-size:12px}' +
    '.pj-q{border-top:1px solid var(--c-border);padding:12px 0}.pj-q:first-of-type{border-top:none}.pj-q p{margin:0 0 8px;font-size:14px;font-weight:700}.pj-opt{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--c-border);border-radius:8px;margin-top:6px;font-size:14px;cursor:pointer;background:#fff}.pj-opt input{margin:0;flex:none}.pj-opt.sel{border-color:#1570EF;background:#EFF8FF}.pj-opt.good{border-color:#12B76A;background:#ECFDF3}.pj-opt.bad{border-color:#F04438;background:#FEF3F2}.pj-opt.dis{cursor:default}' +
    '.pj-score{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:6px}.pj-score b{font-size:30px}.pj-foot{display:flex;justify-content:space-between;gap:10px;margin-top:16px;flex-wrap:wrap}.pj-foot .btn{flex:1 1 140px;display:inline-flex;align-items:center;justify-content:center;gap:6px}.pj-foot svg,.pj-bk svg,.pj-file .btn svg{width:16px;height:16px}' +
    '.pj-course{cursor:pointer;margin-bottom:12px;display:flex;gap:18px;align-items:flex-start}.pj-course:hover{border-color:var(--c-primary)}' +
    '.pj-cv{flex:none;width:220px}.pj-cv img{display:block;width:100%;border-radius:10px}.pj-cv .m{display:none}.pj-cb{flex:1;min-width:0}' +
    '@media(max-width:639px){.pj-course{gap:12px}.pj-cv{width:84px}.pj-cv .d{display:none}.pj-cv .m{display:block}}' +
    /* 20261202 我的學習計劃：課程卡片、課程頁 */
    '.pj-pgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}.pj-pc{padding:0;overflow:hidden;cursor:pointer;display:flex;flex-direction:column;margin:0!important;transition:border-color .15s,box-shadow .15s}.pj-pc:hover,.pj-pc:focus-visible{border-color:var(--c-primary);box-shadow:0 4px 14px rgba(15,47,87,.10);outline:none}' +
    '.pj-pc>img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:var(--c-bg)}.pj-pc-b{padding:12px 14px 14px;display:flex;flex-direction:column;gap:4px;flex:1}.pj-pc-b>b{font-size:15px;line-height:1.4}.pj-pc-b>small{font-size:12.5px;color:var(--c-muted)}.pj-pc-f{margin-top:auto;padding-top:8px}' +
    /* 20261211 我的課程：一列一門課 */
    '.pj-fbar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px}.pj-fsel{border:1px solid var(--c-border);border-radius:8px;padding:7px 10px;font-size:13px;font-family:inherit;background:#fff;min-height:36px;color:var(--c-text)}@media(max-width:560px){.pj-fbar{display:grid;grid-template-columns:1fr 1fr}.pj-fsel{min-width:0;width:100%}}' + /* 20261215 我的課程篩選列（同學習行事曆下拉樣式） */
    '.pj-grp{padding:16px 18px!important;margin:0 0 14px!important}.pj-grp-h{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px;margin-bottom:12px}.pj-grp-h h2{margin:0;font-size:17px;font-weight:700}.pj-grp-h span{font-size:12.5px;color:var(--c-muted)}@media(max-width:600px){.pj-grp{padding:12px!important}}.pj-plist{display:flex;flex-direction:column;gap:10px}.pj-pr{display:flex;align-items:center;gap:14px;padding:12px 14px;margin:0!important;cursor:pointer;transition:border-color .15s,box-shadow .15s}.pj-pr:hover,.pj-pr:focus-visible{border-color:var(--c-primary);box-shadow:0 4px 14px rgba(15,47,87,.10);outline:none}.pj-pr>img{flex:none;width:112px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:var(--c-bg)}.pj-pr-b{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.pj-pr-t{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.pj-pr-t .pj-pk{margin:0}.pj-pr-t b{font-size:15px}.pj-pr-b>small{font-size:12.5px;color:var(--c-muted)}.pj-pr-b>.pj-pr-exp{color:#9A5B00}.pj-pr-b .pj-pc-f{padding-top:4px;max-width:360px}.pj-pr-a{flex:none}.pj-pr.ended{background:var(--c-bg)}' +
    '@media(max-width:639px){.pj-pr{flex-wrap:wrap;gap:10px}.pj-pr>img{width:72px}.pj-pr-b{flex-basis:calc(100% - 90px)}.pj-pr-a{width:100%}.pj-pr-a .btn{width:100%;justify-content:center}}' +
    '.pj-inc{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:2px 12px;align-items:center;padding:12px 14px;border:1px solid var(--c-border);border-radius:10px;margin-top:8px;color:inherit;text-decoration:none}.pj-inc:hover{border-color:var(--c-primary)}.pj-inc .pj-pk{grid-row:1/3;margin:0}.pj-inc b{font-size:14px}.pj-inc small{grid-column:2;color:var(--c-muted);font-size:12px}.pj-inc i{grid-row:1/3;grid-column:3;font-style:normal;color:var(--c-primary);font-size:13px;font-weight:700}.pj-vsw{margin:0 0 14px}.pj-plan>h2{margin:6px 0 0;font-size:19px;line-height:1.35}.pj-pk-plan{background:#FFF3DF;color:#9A5B00}.pj-pc-plan{font-size:12px;color:var(--c-muted)}' +
    '.pj-plan-info{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0 4px}.pj-plan-info div{background:var(--c-bg);border-radius:8px;padding:8px 11px;font-size:11.5px;color:var(--c-muted);min-width:0}.pj-plan-info b{display:block;font-size:13.5px;color:var(--c-text);margin-top:1px;overflow-wrap:anywhere}' +
    '.pj-plan{max-width:980px}.pj-plan-main{display:grid;grid-template-columns:minmax(180px,240px) minmax(0,1fr);gap:20px 28px;align-items:start}.pj-plan-r .pj-plan-sub{margin-top:0}@media(max-width:760px){.pj-plan-main{grid-template-columns:1fr}.pj-plan-r .pj-plan-sub{margin-top:18px}}.pj-plan-bar{margin-top:10px;max-width:320px}.pj-plan-hd{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px}.pj-plan-hd h2{margin:0;font-size:16px;line-height:1.4}.pj-plan-per{margin:4px 0 0;font-size:13px;color:var(--c-muted)}.pj-plan-per .pj-warn{color:var(--c-danger,#b45309);font-weight:700}' +
    '.pj-incs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}@media(max-width:520px){.pj-incs{grid-template-columns:1fr}}.pj-plan .pj-inc{grid-template-columns:104px minmax(0,1fr);grid-template-rows:auto 1fr auto;align-items:start;margin-top:0;gap:2px 12px}.pj-plan .pj-inc>img{grid-row:1/4;grid-column:1;width:104px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:var(--c-bg)}.pj-plan .pj-inc b,.pj-plan .pj-inc small{grid-column:2}.pj-plan .pj-inc i{grid-row:3;grid-column:2;margin-top:10px;text-align:right;align-self:end}' + /* 20261214 使用者指示：方案內課程改橫向並排（課程一、課程二） */
    '.pj-plan-info b.pj-warn{color:var(--c-danger,#b45309)}.pj-plan-note{margin-top:14px;font-size:12.5px;color:var(--c-muted)}.pj-plan-intro{margin:12px 0 0;font-size:13px;line-height:1.6;color:var(--c-text);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pj-plan-more{background:none;border:0;padding:0;margin-top:4px;font:inherit;font-size:13px;font-weight:700;color:var(--c-primary);cursor:pointer}.pj-plan-more:hover{text-decoration:underline}.pj-pi-bd{padding:2px 20px 20px;font-size:14px;line-height:1.7;color:var(--c-text)}.pj-pi-bd h3{font-size:14px;margin:16px 0 4px}.pj-pi-bd h3:first-child{margin-top:4px}.pj-pi-bd p{margin:0}.pj-pi-bd ul{margin:0;padding-left:20px}.pj-plan-note b{color:var(--c-text)}.pj-plan-ct{padding-top:12px;border-top:1px solid var(--c-border)}' +
    '@media(max-width:900px){.pj-plan-info{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:520px){.pj-plan-info{grid-template-columns:1fr}}.pj-plan-sub{font-size:14px;font-weight:700;margin:18px 0 10px}.pj-plan .pj-pgrid{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}' +
    '.pj-pk{align-self:flex-start;display:inline-block;font-size:11px;font-weight:700;padding:1px 9px;border-radius:10px}.pj-pk-cls{background:#EAF1FA;color:#2F6DB5}.pj-pk-vid{background:#E4F5F0;color:#0B6B52}.pj-pk-lng{background:#FBEAF1;color:#B8336A}' +
    '.pj-ph{display:flex;gap:22px;align-items:flex-start}.pj-ph-img{flex:none;width:120px}.pj-ph-img img{display:block;width:100%;border-radius:10px}.pj-ph-b{flex:1;min-width:0}.pj-ph-b h2{margin:6px 0 6px;font-size:20px;line-height:1.35}.pj-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}' +
    '@media(max-width:760px){.pj-ph{flex-direction:column;gap:14px}.pj-ph-img{width:96px}}' +
    '.pj-desc{font-size:14px;line-height:1.75}.pj-desc p{margin:0 0 6px}.pj-desc h4{margin:14px 0 2px;font-size:13px;color:var(--c-muted)}.pj-desc ul,.pj-desc ol{margin:0;padding-left:20px}' +
    '.pj-pu{border-top:1px solid var(--c-border);padding:12px 0}.pj-pu:first-child{border-top:none;padding-top:0}.pj-pu:last-child{padding-bottom:0}.pj-pu-h{display:flex;justify-content:space-between;align-items:center;gap:8px;cursor:pointer;font-size:14px;font-weight:700}.pj-pu-h:focus-visible{outline:2px solid var(--c-primary);outline-offset:2px;border-radius:4px}' +
    '.pj-pu.open>.pj-pu-h .pj-car svg{transform:rotate(90deg)}.pj-pu-m{font-size:12px;color:var(--c-muted);margin:4px 0 0 22px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.pj-pu-act{display:none}.pj-pu.open .pj-pu-act{display:inline-flex}.pj-pu-b{display:none;margin:10px 0 0 22px}.pj-pu.open>.pj-pu-b{display:block}' +
    '.pj-goal{font-size:13px;line-height:1.7;margin-bottom:8px}.pj-goal>b{display:block;font-size:12px;color:var(--c-muted)}.pj-goal ul,.pj-goal ol{margin:0;padding-left:20px}' +
    '.pj-pn{background:var(--c-bg);border-radius:8px;padding:9px 12px;margin-top:8px}.pj-pn-t{font-weight:700;font-size:13.5px}.pj-pn-t i{font-style:normal;color:var(--c-muted);margin-right:8px}.pj-pi{display:flex;align-items:center;gap:8px;font-size:13px;margin-top:6px;min-width:0}.pj-pi svg{width:16px;height:16px;flex:none;color:var(--c-muted)}.pj-pi span{flex:1;min-width:0;overflow-wrap:anywhere}.pj-pi small{color:var(--c-muted);white-space:nowrap}' +
    '.pj-ch{border-top:1px solid var(--c-border);padding:12px 0}.pj-ch:first-child{border-top:none}.pj-secs{display:none;margin-top:8px}.pj-ch.open .pj-secs{display:block}' +
    '.pj-sec{margin-top:8px;border:1px solid var(--c-border);border-radius:8px}.pj-sec-h{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 10px;cursor:pointer;font-size:13.5px;font-weight:700}' +
    '.pj-items{display:none;padding:0 10px 10px}.pj-sec.open .pj-items{display:block}' +
    '.pj-item{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:var(--c-bg);margin-top:6px;cursor:pointer;font-size:13px}.pj-item:hover{outline:1px solid var(--c-primary)}.pj-it{flex:1;min-width:0}' +
    '.pj-ic,.pj-dn,.pj-td{display:inline-flex;flex:none}.pj-ic svg,.pj-dn svg,.pj-td svg{width:16px;height:16px}.pj-ic{color:var(--c-primary)}.pj-dn{color:#067647}.pj-td{color:var(--c-muted)}' +
    '.pj-tt{display:inline-flex;align-items:center;gap:6px;min-width:0}.pj-car{display:inline-flex;flex:none}.pj-car svg{width:14px;height:14px;transition:transform .15s}.pj-ch.open>.pj-top .pj-car svg,.pj-sec.open>.pj-sec-h .pj-car svg{transform:rotate(90deg)}' +
    '.pj-oh{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:22px 0 10px}.pj-oh-b{display:flex;gap:6px}' +
    '.pj-bkhead{display:flex;gap:20px;align-items:flex-start;flex-wrap:wrap}.pj-bcover{flex:none;width:130px;aspect-ratio:3/4;border-radius:6px;background:linear-gradient(170deg,#fff 0 70%,#2E7D5B 70%);border:1px solid var(--c-border);display:flex;flex-direction:column;justify-content:flex-start;gap:6px;padding:14px 12px;box-sizing:border-box;box-shadow:0 2px 6px rgba(16,24,40,.12)}.pj-bcover span{font-size:10px;color:var(--c-muted)}.pj-bcover b{font-size:15px;line-height:1.3}.pj-bcover small{font-size:9.5px;color:var(--c-muted)}' +
    '.pj-binfo{flex:1;min-width:220px}.pj-binfo h2{margin:0 0 10px;font-size:20px}.pj-brow2{display:flex;align-items:center;gap:12px;margin-top:8px;font-size:13.5px}.pj-brow2>span{color:var(--c-muted);min-width:64px}.pj-seg{display:inline-flex;background:var(--c-bg);border-radius:8px;padding:3px}.pj-seg button{border:0;background:none;padding:5px 12px;border-radius:6px;font:inherit;font-size:13px;cursor:pointer;color:var(--c-muted)}.pj-seg button.on{background:#fff;color:var(--c-primary);font-weight:700;box-shadow:0 1px 2px rgba(16,24,40,.12)}' +
    '.pj-btabs{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap;border-bottom:1px solid var(--c-primary);margin:20px 0 10px}.pj-btabs span{padding:8px 16px;font-weight:700;color:var(--c-primary);border-bottom:2px solid var(--c-primary);margin-bottom:-1px}.pj-btabs .btn{margin-bottom:6px}.pj-btabs .btn svg,.pj-ebrow .btn svg{width:16px;height:16px;flex:none}' +
    '.pj-eblist{padding:0;overflow:hidden}.pj-ebrow{display:flex;align-items:center;gap:14px;padding:14px 16px;border-top:1px solid var(--c-border);flex-wrap:wrap}.pj-ebrow:first-child{border-top:none}.pj-ebrow:nth-child(odd){background:var(--c-bg)}.pj-eb-l{min-width:110px;font-weight:700}.pj-eb-f{flex:1;min-width:140px;color:var(--c-muted);font-size:13px}' +
    '.pj-reader{display:flex;gap:10px;background:#3A3A3A;border-radius:10px;padding:10px;height:520px}.pj-thumbs{flex:none;width:96px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px}.pj-th{border:2px solid transparent;background:#fff;border-radius:3px;aspect-ratio:3/4;cursor:pointer;display:flex;align-items:flex-end;justify-content:center;padding:4px;font-size:11px;color:var(--c-muted);flex:none}.pj-th.on{border-color:#F2C94C}' +
    '.pj-pagewrap{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}.pj-page{flex:1;background:#fff;border-radius:4px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:16px}.pj-page small{color:var(--c-muted)}.pj-page b{font-size:56px;color:#D0D5DD}.pj-page em{font-style:normal;font-size:12px;color:var(--c-muted)}.pj-pg-au{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--c-primary);font-weight:700}.pj-pg-au svg{width:16px;height:16px}.pj-pnav{display:flex;justify-content:space-between}' +
    '.pj-abar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:12px;background:#fff;border:1px solid var(--c-border);border-radius:10px;padding:10px 12px}.pj-aud{border:1px solid var(--c-border);border-radius:8px;padding:7px 8px;font:inherit;font-size:13px;background:#fff;max-width:260px}.pj-abtn{background:none;border:0;cursor:pointer;display:inline-flex;padding:4px;color:var(--c-text)}.pj-abtn svg{width:20px;height:20px}.pj-abar input[type=range]{flex:1;min-width:120px;accent-color:var(--c-primary)}#pjAtime{font-size:12px;color:var(--c-muted);white-space:nowrap}' +
    '@media(max-width:639px){.pj-reader{height:420px}.pj-thumbs{width:60px}}' +
    '.pj-ver{border:1px solid var(--c-border);border-radius:8px;padding:6px 8px;font-size:12.5px;font-family:inherit;background:#fff;max-width:150px}' +
    '.pj-mk{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px}.pj-lesson.cur{background:#EFF8FF;outline:1px solid #B2DDFF}' +
    /* 章節索引（BugSmash #8，2026-11-18）：桌面版在學習頁右側固定，點選直接跳到該節；手機版不顯示（頁面下方仍有本章各節） */
    /* 20261214 使用者指示：桌面版（右側已有單元索引）拿掉頁面下方的「第 n 單元 各節」重複清單；手機版仍保留 */ '.pj-toc{display:none}@media(min-width:1100px){.pj-sv-secs{display:none}.pj-sv{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:20px;align-items:start}.pj-toc{display:block;position:sticky;top:76px;max-height:calc(100vh - 96px);overflow:auto;background:#fff;border:1px solid var(--c-border);border-radius:12px;padding:12px}}' +
    '.pj-toc h3{margin:0 0 8px;font-size:13px;color:var(--c-muted);font-weight:700}.pj-toc-ch{font-size:12.5px;font-weight:700;margin:10px 0 4px;color:var(--c-text)}.pj-toc-ch:first-of-type{margin-top:0}' +
    '.pj-toc-s{display:flex;align-items:flex-start;gap:6px;padding:6px 8px;border-radius:6px;font-size:12.5px;color:var(--c-text);cursor:pointer;line-height:1.4}.pj-toc-s:hover{background:var(--c-bg)}.pj-toc-s.cur{background:#EFF8FF;color:var(--c-primary);font-weight:700}' +
    '.pj-toc-s i{flex:none;width:14px;height:14px;margin-top:2px;display:inline-flex}.pj-toc-s i svg{width:14px;height:14px}.pj-toc-s.fin i{color:#079455}.pj-toc-s.fin:not(.cur){color:var(--c-muted)}.pj-toc-s b{font-weight:inherit;flex:none}' +
    '.pj-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-start}' +
    '.pj-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#101828;color:#fff;padding:10px 20px;border-radius:20px;font-size:13px;font-weight:700;z-index:300}';
  function pjToast(msg) {
    var t = document.getElementById('pjToast');
    if (!t) { t = document.createElement('div'); t.id = 'pjToast'; t.className = 'pj-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.style.display = 'block'; clearTimeout(g._pjTt); g._pjTt = setTimeout(function () { t.style.display = 'none'; }, 2200);
  }
  function pjToastHide() { var t = document.getElementById('pjToast'); if (t) { t.style.display = 'none'; } clearTimeout(g._pjTt); }
  function pjSessLine(b) { return mdLabel(b.date) + ' ' + wd(b.date) + ' ' + b.time; /* 20261216 使用者指示：時間只留學生所在時區看到的時間，拿掉「（亞利桑那時間）」與後面的台北時間（我的課程列表、Lounge 課程頁共用）。原寫法見 .bak_20261216 */ }
  /* 加入日曆（使用者 2026-11-19 決定，回應 BugSmash #42「課表連結個人 Google Calendar」；一階段 A 先做「加入日曆」按鈕，不做自動同步）：
     同日使用者指示「只要先有 Google 的就好」：按鈕直接開新分頁到 Google 日曆帶入場次，不提供 Outlook／Apple（.ics）。
     時間以 UTC 寫入，日曆會依使用者所在時區顯示 */
  function calStamp(ms) { return new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  function calInfo(b) {
    var title = 'Mandarin Lounge' + (b.topic ? '：' + T(b.topic, b.topicEn || b.topic) : '');
    var desc = T('團體場次・', 'Group session · ') + b.teacher + T(' 老師・', ' · ') + toolName(b.tool) + '\n' + T('進入教室：TLI Connect「學習行事曆」', 'Join from TLI Connect > Learning Schedule');
    return { title: title, desc: desc, loc: toolName(b.tool), s: calStamp(b.utc), e: calStamp(b.utc + 30 * 60000) };
  }
  function gcalUrl(b) {
    var c = calInfo(b);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(c.title) + '&dates=' + c.s + '/' + c.e + '&details=' + encodeURIComponent(c.desc) + '&location=' + encodeURIComponent(c.loc);
  }
  function calBtnHtml(b) {
    return '<a class="btn btn-outline btn-sm" href="' + esc(gcalUrl(b)) + '" target="_blank" rel="noopener">' + T('加入 Google 日曆', 'Add to Google Calendar') + '</a>';
  }
  /* 同步課程（BugSmash #103，使用者 2026-12-14 指示照做；同日改成「按鈕手動同步」，不是開關）：按「立即同步」把班級課與已預約的 Mandarin Lounge 同步到 Google 日曆，取代每堂「加入 Google 日曆」按鈕。
     放在學習行事曆上方；預約頁、設定（我的）也放同一個按鈕，「上次同步」時間共用（localStorage tliCalSyncAt）。連結 Google 帳號的授權、同步哪些場次、同步後如何更新為示意，待確認 */
  function calSyncAt() { try { return localStorage.getItem('tliCalSyncAt') || ''; } catch (e) { return ''; } }
  function calSyncRun() { var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; }; try { localStorage.setItem('tliCalSyncAt', String(TODAY).replace(/-/g, '/') + ' ' + z(d.getHours()) + ':' + z(d.getMinutes())); } catch (e) {} }
  function calSyncHtml() {
    /* 20261214 使用者指示：同步區塊不放標題與說明文字，只留「同步到 Google 日曆」按鈕（同步後在按鈕旁顯示上次同步時間，示意） */
    var at = calSyncAt();
    return '<div data-calsync style="display:flex;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
      (at ? '<span class="small muted">' + T('上次同步：', 'Last synced: ') + at + T('（示意）', ' (demo)') + '</span>' : '') +
      '<button type="button" class="btn btn-outline btn-sm" data-pj="calsync">' + T('同步到 Google 日曆', 'Sync to Google Calendar') + '</button></div>';
  }
  function calSyncMount(id) {
    var box = document.getElementById(id); if (!box) { return; }
    function draw() { box.innerHTML = calSyncHtml(); }
    box.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-pj="calsync"]')) { calSyncRun(); draw(); } });
    draw();
  }
  function pjTypeLbl(t) { return T('團體場次', 'Group session'); }
  function pjUpcoming(rid) { return myBookings(rid).filter(function (b) { return b.status === 'booked' && b.utc > NOW_UTC; }).sort(function (a, b) { return a.utc - b.utc; }); }
  function pjHead(title, sub) { return '<p class="page-h">' + esc(title) + '</p>' + (sub ? '<p class="page-sub">' + esc(sub) + '</p>' : ''); }

  /* ---------- 單元學習：測驗題庫、教材、完成條件 ---------- */
  /* 題庫每單元 5 題；格式 [關鍵詞, 正確選項, [錯誤選項…], 自訂題幹中文, 自訂題幹英文]；選項「英文|中文」，無 | 者兩語相同 */
  var QBANK = [
    [['mǎ', 'third tone|第三聲', ['first tone|第一聲', 'second tone|第二聲', 'fourth tone|第四聲'], '「mǎ」是第幾聲？', 'Which tone is "mǎ"?'],
     ['妈 mā', 'first tone|第一聲', ['second tone|第二聲', 'third tone|第三聲', 'fourth tone|第四聲'], '「妈 mā」是第幾聲？', 'Which tone is "妈 mā"?'],
     ['四 sì', 'fourth tone|第四聲', ['first tone|第一聲', 'second tone|第二聲', 'third tone|第三聲'], '「四 sì」是第幾聲？', 'Which tone is "四 sì"?'],
     ['你好 nǐ hǎo', 'second tone|第二聲', ['first tone|第一聲', 'third tone|第三聲', 'fourth tone|第四聲'], '兩個第三聲相連時，第一個字通常會變成哪一聲？', 'When two third tones come together, the first one is usually pronounced as which tone?'],
     ['聲調', '4|4 個', ['3|3 個', '5|5 個', '6|6 個'], '普通話有幾個聲調（不含輕聲）？', 'How many tones does Mandarin have (not counting the neutral tone)?']],
    [['你好', 'Hello|哈囉，你好', ['Thank you|謝謝', 'Goodbye|再見', 'Sorry|對不起']],
     ['我叫 Anna', 'My name is Anna|我的名字是 Anna', ['I am 3 years old|我三歲', 'I live in Taipei|我住在台北', 'I am fine|我很好']],
     ['很高興認識你', 'Nice to meet you|很高興認識你', ['See you tomorrow|明天見', 'I am sorry|對不起', 'Please sit down|請坐']],
     ['你是哪國人？', 'Where are you from?|你來自哪裡？', ['How old are you?|你幾歲？', 'What do you do?|你做什麼工作？', 'What is your name?|你叫什麼名字？']],
     ['我是學生', 'I am a student|我是學生', ['I am a teacher|我是老師', 'I am a doctor|我是醫生', 'I am hungry|我餓了']]],
    [['十二', '12|12', ['2|2', '20|20', '102|102']],
     ['星期三', 'Wednesday|星期三', ['Tuesday|星期二', 'Thursday|星期四', 'Friday|星期五']],
     ['三點半', '3:30|3:30', ['3:15|3:15', '5:30|5:30', '3:50|3:50']],
     ['三月十五日', 'March 15|3 月 15 日', ['May 13|5 月 13 日', 'June 15|6 月 15 日', 'January 3|1 月 3 日']],
     ['二十五', '25|25', ['52|52', '205|205', '15|15']]],
    [['媽媽', 'mother|媽媽', ['father|爸爸', 'older sister|姊姊', 'grandmother|奶奶']],
     ['我有一個哥哥', 'I have an older brother|我有一個哥哥', ['I have a younger brother|我有一個弟弟', 'I have an older sister|我有一個姊姊', 'I have a twin|我有一個雙胞胎']],
     ['朋友', 'friend|朋友', ['family|家人', 'teacher|老師', 'neighbor|鄰居']],
     ['這是我的奶奶', 'This is my grandmother|這是我的奶奶', ['This is my aunt|這是我的阿姨', 'This is my mother|這是我的媽媽', 'This is my sister|這是我的姊妹']],
     ['你有兄弟姐妹嗎？', 'Do you have siblings?|你有兄弟姊妹嗎？', ['Do you have friends?|你有朋友嗎？', 'Do you have a pet?|你有寵物嗎？', 'Do you have children?|你有小孩嗎？']]],
    [['我要一碗牛肉麵', 'I would like a bowl of beef noodles|我要一碗牛肉麵', ['I want a plate of rice|我要一盤飯', 'I want a cup of tea|我要一杯茶', 'I want the bill|我要結帳']],
     ['可以結帳嗎？', 'Can I pay the bill?|我可以結帳嗎？', ['Where is the restroom?|洗手間在哪裡？', 'Is there a table?|有位子嗎？', 'Is it cheap?|便宜嗎？']],
     ['不要辣', 'No spicy food, please|請不要辣', ['Extra spicy, please|請多辣一點', 'No salt, please|請不要鹽', 'No sugar, please|請不要糖']],
     ['水', 'water|水', ['tea|茶', 'coffee|咖啡', 'milk|牛奶']],
     ['請給我菜單', 'Please give me the menu|請給我菜單', ['Please give me a bag|請給我袋子', 'Please give me a receipt|請給我收據', 'Please give me a seat|請給我位子']]],
    [['捷運站在哪裡？', 'Where is the MRT station?|捷運站在哪裡？', ['What time is the train?|火車幾點？', 'How far is the airport?|機場有多遠？', 'Where is the bus stop?|公車站在哪裡？']],
     ['左轉', 'turn left|向左轉', ['turn right|向右轉', 'go straight|直走', 'make a U-turn|迴轉']],
     ['直走', 'go straight|直走', ['turn left|向左轉', 'turn right|向右轉', 'stop here|在這裡停']],
     ['我要搭公車', 'I will take the bus|我要搭公車', ['I will take a taxi|我要搭計程車', 'I will walk|我要走路', 'I will ride a bike|我要騎腳踏車']],
     ['離這裡很遠', 'It is far from here|離這裡很遠', ['It is near here|離這裡很近', 'It is next to here|在這裡隔壁', 'It is across the street|在對面']]],
    [['這個多少錢？', 'How much is this?|這個多少錢？', ['Where is this?|這個在哪裡？', 'Who is this?|這是誰？', 'When is this?|這是什麼時候？']],
     ['太貴了', 'Too expensive|太貴了', ['Too cheap|太便宜了', 'Too big|太大了', 'Too small|太小了']],
     ['可以便宜一點嗎？', 'Can it be a bit cheaper?|可以算便宜一點嗎？', ['Can I pay by card?|可以刷卡嗎？', 'Can I have a bag?|可以給我袋子嗎？', 'Can I return it?|可以退貨嗎？']],
     ['一百二十元', '120 dollars|120 元', ['102 dollars|102 元', '1,200 dollars|1,200 元', '12 dollars|12 元']],
     ['我想試穿', 'I would like to try it on|我想試穿', ['I would like to buy two|我想買兩件', 'I would like a refund|我想退費', 'I would like a gift box|我想要禮盒']]],
    [['這個週末你有什麼計畫？', 'What are your plans this weekend?|這個週末你有什麼計畫？', ['What did you do last weekend?|上個週末你做了什麼？', 'What time is it now?|現在幾點？', 'Where do you live?|你住在哪裡？']],
     ['我打算去爬山', 'I plan to go hiking|我打算去爬山', ['I plan to go swimming|我打算去游泳', 'I plan to stay up late|我打算熬夜', 'I plan to cook|我打算煮飯']],
     ['下個星期', 'next week|下個星期', ['last week|上個星期', 'this week|這個星期', 'every week|每個星期']],
     ['你想不想一起去？', 'Do you want to go together?|你想不想一起去？', ['Do you know the way?|你知道路嗎？', 'Do you have time?|你有時間嗎？', 'Do you like it?|你喜歡嗎？']],
     ['我週末要在家休息', 'I will rest at home on the weekend|我週末要在家休息', ['I will work on the weekend|我週末要工作', 'I will travel on the weekend|我週末要旅行', 'I will study on the weekend|我週末要讀書']]]
  ];
  function pair(str) { var a = String(str).split('|'); return { en: a[0], zh: a.length > 1 ? a[1] : a[0] }; }
  /* 取某一課的測驗：同單元題庫，依課次調整正確選項位置（決定性，不隨機） */
  function lessonQuiz(ui, k) {
    return QBANK[ui].map(function (e, qi) {
      var opts = [e[1]].concat(e[2]), off = (ui * 3 + qi + k) % 4, arr = new Array(4), rest = opts.slice(1), r = 0;
      for (var j = 0; j < 4; j++) { arr[j] = j === off ? opts[0] : rest[r++]; }
      return { key: e[0], zh: e[3] || ('「' + e[0] + '」的意思是？'), en: e[4] || ('What does "' + e[0] + '" mean?'), opts: arr.map(pair), a: off, ans: pair(e[1]) };
    });
  }
  function mmss(sec) { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + pad(sec % 60); }
  function fmtSize(n) { return n < 1024 ? n + ' B' : (n / 1024).toFixed(1) + ' KB'; }
  /* 「教材」項目的示範下載檔：本節學習重點，下載為 PDF（使用者 2026-11-11 要求，原為 TXT）。
     中文基礎課取題庫詞句；佔位課程只放標題。頁數＝項目設定的頁數，第 1 頁放學習重點，其餘為示範頁。 */
  function materialFile(C, ci, si) {
    var ch = C.chapters[ci], s = ch.sections[si], nm = C.id === 'skuC05' ? 'Work_Life_I_' + (s.wk || (ci + 1) + '-' + (si + 1)) : 'Sample_Lesson' + (ci + 1) + '_Section' + (ci + 1) + '-' + (si + 1);
    var mi = s.items.filter(function (x) { return x.type === 'material'; })[0];
    /* 20261216：影音課程改照學期班，講義學習重點改取學期班同一週的課綱重點（共用主檔 onsiteSyllabus.secs，與教室頁同一份） */
    var syl = (C.id === 'skuC05' && s.wk && M.onsiteSyllabus) ? M.onsiteSyllabus.filter(function (w) { return w.wk === s.wk; })[0] : null;
    var lines = (syl && syl.secs && syl.secs.length) ? syl.secs.map(function (x, i) { return (i + 1) + '. ' + x; }) : [T('（示範課程，內容待定）', '(Sample course — content TBD)')];
    return { name: nm + '_handout.pdf', fmt: 'PDF', pages: (mi && mi.pages) || 1, course: courseName(C.id), chapter: T(ch.zh, ch.en),
      section: T(s.zh, s.en), heading: T('學習重點', 'Key points'), lines: lines };
  }
  /* 產生講義 PDF：每頁先用 canvas 繪製（可顯示中文），轉 JPEG 後包成 PDF（A4，DCTDecode 影像），不需外部套件 */
  function handoutPageJpeg(f, p, total) {
    var w = 1240, h = 1754, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var c = cv.getContext('2d'), font = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif', y;
    function wrap(t, x, y0, maxW, lh) { var line = '', yy = y0; String(t).split('').forEach(function (ch) { if (c.measureText(line + ch).width > maxW && line) { c.fillText(line, x, yy); line = ch; yy += lh; } else { line += ch; } }); if (line) { c.fillText(line, x, yy); } return yy + lh; }
    c.fillStyle = '#fff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1B4E8C'; c.fillRect(0, 0, w, 16);
    c.fillStyle = '#667085'; c.font = '28px ' + font; c.fillText(f.course, 100, 120);
    c.fillStyle = '#101828'; c.font = 'bold 40px ' + font; c.fillText(f.chapter, 100, 190);
    c.font = 'bold 54px ' + font; c.fillText(f.section, 100, 270);
    c.fillStyle = '#1B4E8C'; c.font = 'bold 34px ' + font; c.fillText(f.heading, 100, 360);
    c.strokeStyle = '#E4E7EC'; c.lineWidth = 2; c.beginPath(); c.moveTo(100, 390); c.lineTo(w - 100, 390); c.stroke();
    c.font = '32px ' + font; y = 460;
    if (p === 1) { c.fillStyle = '#101828'; f.lines.forEach(function (t) { y = wrap(t, 100, y, w - 200, 50) + 16; }); }
    else { c.fillStyle = '#98A2B3'; c.fillText(T('（示範頁面）', '(Sample page)'), 100, y); }
    c.fillStyle = '#98A2B3'; c.font = '24px ' + font; c.fillText('TLI Connect', 100, h - 80); c.textAlign = 'right'; c.fillText(p + ' / ' + total, w - 100, h - 80);
    var bin = atob(cv.toDataURL('image/jpeg', 0.85).split(',')[1]), u = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) { u[i] = bin.charCodeAt(i); }
    return { data: u, w: w, h: h };
  }
  function pdfFromJpegs(pages) {
    var chunks = [], len = 0, offs = [], n = pages.length, W = '595.28', H = '841.89', total = 2 + 3 * n;
    function bytes(s) { var u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) { u[i] = s.charCodeAt(i) & 255; } return u; }
    function put(x) { var u = typeof x === 'string' ? bytes(x) : x; chunks.push(u); len += u.length; }
    function obj(num, body) { offs[num] = len; put(num + ' 0 obj\n'); body(); put('\nendobj\n'); }
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    obj(1, function () { put('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { put('<< /Type /Pages /Kids [' + pages.map(function (_, k) { return (3 + 3 * k) + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>'); });
    pages.forEach(function (pg, k) {
      var pn = 3 + 3 * k, cn = 4 + 3 * k, im = 5 + 3 * k, cs = 'q ' + W + ' 0 0 ' + H + ' 0 0 cm /Im' + k + ' Do Q';
      obj(pn, function () { put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /XObject << /Im' + k + ' ' + im + ' 0 R >> >> /Contents ' + cn + ' 0 R >>'); });
      obj(cn, function () { put('<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream'); });
      obj(im, function () { put('<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.data.length + ' >>\nstream\n'); put(pg.data); put('\nendstream'); });
    });
    var xref = len, i;
    put('xref\n0 ' + (total + 1) + '\n0000000000 65535 f \n');
    for (i = 1; i <= total; i++) { put(('0000000000' + offs[i]).slice(-10) + ' 00000 n \n'); }
    put('trailer\n<< /Size ' + (total + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(chunks, { type: 'application/pdf' });
  }
  function handoutPdf(f) { var pgs = []; for (var p = 1; p <= f.pages; p++) { pgs.push(handoutPageJpeg(f, p, f.pages)); } return pdfFromJpegs(pgs); }
  /* 20261215：教材線上閱讀彈窗（置中；Esc／關閉鈕／點背景關閉） */
  function openHandout(f) {
    var url = URL.createObjectURL(handoutPdf(f)), last = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'pj-vov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', f.name);
    ov.innerHTML = '<div class="pj-vov-in" style="width:min(960px,100%);height:min(90vh,100%);display:flex;flex-direction:column"><div class="pj-vov-hd"><b>' + esc(f.name) + '</b><button type="button" class="btn btn-outline btn-sm" data-v="x">✕ ' + T('關閉', 'Close') + '</button></div>' +
      '<iframe src="' + url + '#toolbar=0" title="' + esc(f.name) + '" style="flex:1;width:100%;border:0;border-top:1px solid var(--c-border,#E4E7EC)"></iframe></div>';
    if (!document.getElementById('pjVovCss')) { var st = document.createElement('style'); st.id = 'pjVovCss'; st.textContent = VOV_CSS; document.head.appendChild(st); }
    function close() { document.removeEventListener('keydown', onKey); ov.remove(); URL.revokeObjectURL(url); document.body.style.overflow = ''; if (last && last.focus) { try { last.focus(); } catch (e) {} } }
    function onKey(e) { if (e.key === 'Escape') { close(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest && e.target.closest('[data-v="x"]'))) { close(); } });
    document.addEventListener('keydown', onKey); document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    ov.querySelector('[data-v="x"]').focus();
  }
  function downloadBlob(name, blob) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function itemState(rid, id) { var a = jget(LS_KEY, {}); return (a[rid] && a[rid][id]) || {}; }
  function saveItemState(rid, id, st) { var a = jget(LS_KEY, {}); if (!a[rid]) { a[rid] = {}; } a[rid][id] = st; jset(LS_KEY, a); }
  /* 項目完成：影片播完自動完成；教材以「標記完成」手動完成（4.4 §2-3 完課條件依素材類型為「自動（播放至結束）／手動標記」） */
  function markItemDone(rid, it) {
    var st = itemState(rid, it.id); if (st.done) { return false; }
    var d = new Date(); st.done = true; st.minutes = it.durSec ? Math.round(it.durSec / 60) : 4;
    st.at = TODAY + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); st.hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    saveItemState(rid, it.id, st); return true;
  }
  var IC = {
    play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4.5v15l12-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5v14M16 5v14"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>',
    circ: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
  };
  IC.book = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 014 4v13a3 3 0 00-3-3H2z"/><path d="M22 4h-6a4 4 0 00-4 4v13a3 3 0 013-3h7z"/></svg>';
  IC.audio = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';
  IC.car = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  IC.eye = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'; /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */
  /* 項目類型圖示（4.1 素材六類） */
  var ICT = {
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.5v5l4.5-2.5z" fill="currentColor" stroke="none"/></svg>',
    material: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>',
    audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/></svg>',
    homework: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
    quiz: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 9l2 2 4-4M8 16h8"/></svg>'
  };
  /* 課程層「教材資源」（客戶 4.4 §2-5）：整門課共用、不計入學習進度。
     20261111 使用者說明：教材分兩種——「資源教材」（資源庫素材，可下載）與「教材（電子書，4.8 教材）」：
     電子書不能下載，點「閱讀」開電子書頁（漢字版本＋各輔助語言版本），選輔助語言後開閱讀畫面（上方電子書、下方可選附屬音檔）。
     音檔清單依書本課次排序（4.8 TM-7）；選音檔後跳到該音檔在「目前版本」的起始頁（TM-8：頁碼是音檔 × 版本）。
     示範限制：教材主檔沒有封面圖與總頁數 → 封面用暫代圖、總頁數用「最後一個音檔起始頁＋8（至少 24 頁）」示意；音檔時長亦為示範值。 */
  /* 20261118 教材主語系新增注音、台語＋白話字，輔助語系可關閉（鍵為「主語系-none」）：名稱改讀共用主檔的教材語系 */
  function mlang(code) { return (M.materialLangs || []).filter(function (l) { return l.code === code; })[0]; }
  function verLabel(k) { var p = k.split('-'); return scriptName(p[0]) + (p[1] === 'none' ? '' : ' · ' + auxName(p[1])); }
  function courseResources(C) { return C.placeholder ? [] : ((M.selfPacedResources || {})[C.id] || []); }
  function bookById(id) { return (M.materialBooks || []).filter(function (x) { return x.id === id; })[0]; }
  function scriptName(s) { if (s === 'tc') { return T('繁體中文', 'Traditional Chinese'); } if (s === 'sc') { return T('簡體中文', 'Simplified Chinese'); } var l = mlang(s); return l ? T(l.name, l.nameEn || l.name) : s; }
  function auxName(a) { if (a === 'none') { return T('無輔助語言', 'No support language'); } if (a === 'en') { return T('英語 English', 'English'); } if (a === 'ja') { return T('日語 Japanese', 'Japanese'); } var l = mlang(a); return l ? T(l.name, l.nameEn || l.name) : a; }
  function bookScripts(b) { var out = []; Object.keys(b.versions || {}).forEach(function (k) { var s = k.split('-')[0]; if (out.indexOf(s) < 0) { out.push(s); } }); var ord = function (c) { var i = (M.materialLangs || []).map(function (l) { return l.code; }).indexOf(c); return i < 0 ? 999 : i; }; return out.sort(function (x, y) { return ord(x) - ord(y); }); }
  function bookAudios(b) { return (b.audios || []).map(function (a, i) { return { a: a, i: i }; }).sort(function (x, y) { return ((x.a.lesson || 999) - (y.a.lesson || 999)) || (x.i - y.i); }).map(function (x) { return x.a; }); }
  function bookPages(b, ver) { var m = 0; (b.audios || []).forEach(function (a) { var p = (a.pages || {})[ver]; if (p > m) { m = p; } }); return Math.max(24, m + 8); }
  function audioLen(a) { return 60 + (hash(a.id) % 60); }
  function bookCoverHtml(b) { return '<div class="pj-bcover"><span>TLI</span><b>' + esc(b.titleZh) + '</b>' + (b.titleEn ? '<small>' + esc(b.titleEn) + '</small>' : '') + '</div>'; }
  function resourcesHtml(C) {
    var list = courseResources(C), h = '<div class="section-title">' + T('教材資源', 'Course resources') + '</div><div class="card"><p class="small muted" style="margin:0 0 6px">' + T('整門課共用的教材與素材，不列入學習進度計算。', 'Materials shared by the whole course. They do not count toward progress.') + '</p>';
    if (!list.length) { return h + '<p class="small muted" style="margin:0">' + T('這門課目前沒有教材資源。', 'This course has no resources yet.') + '</p></div>'; }
    list.forEach(function (r) {
      if (r.kind === 'book') {
        var b = bookById(r.bookId); if (!b || b.status === '停用') { return; }
        var auds = (b.audios || []).length;
        h += '<div class="pj-file">' + IC.book + '<div><b>' + esc(T(b.titleZh, b.titleEn || b.titleZh)) + '</b><small>' + T('電子書・線上閱讀', 'E-book · read online') + (auds ? T('・附 ' + auds + ' 個音檔', { en: ' · ' + auds + ' audio tracks', ja: '・音声' + auds + '件' }) : '') + '</small></div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-pj="book" data-r="' + r.id + '" style="display:inline-flex;align-items:center;gap:6px">' + T('閱讀', 'Read') + '</button></div>';
      } else {
        h += '<div class="pj-file">' + (ICT[r.type] || IC.file) + '<div><b>' + esc(T(r.zh, r.en || r.zh)) + '</b><small>' + typeName(r.type) + '</small></div>' +
          resBtn(r) + '</div>'; /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */
      }
    });
    return h + '</div>';
  }
  /* u._ex：materialsMount 的額外項目（20261130：課前準備可勾選電子書，閱讀時也要找得到） */
  function resOf(u, rid) { return (u._ex || []).concat(courseResources(courseById(u._cid))).filter(function (x) { return x.id === rid; })[0] || null; }
  /* 電子書頁：漢字版本切換＋各輔助語言版本列（閱讀）；不提供電子書下載 */
  function bookHtml(u) {
    var B = u._book, r = resOf(u, B.rid), b = r && bookById(r.bookId); if (!b) { return ''; }
    var scs = bookScripts(b), sc = (B.script && scs.indexOf(B.script) >= 0) ? B.script : scs[0], auds = bookAudios(b);
    var keys = Object.keys(b.versions || {}).filter(function (k) { return k.split('-')[0] === sc; });
    var h = '<div class="pj-bk"><button type="button" class="btn btn-outline btn-sm" data-pj="bookback" style="display:inline-flex;align-items:center;gap:6px">' + IC.back + T('返回課程內容', 'Back to course') + '</button></div>';
    h += '<div class="card pj-bkhead">' + bookCoverHtml(b) + '<div class="pj-binfo"><h2>' + esc(T(b.titleZh, b.titleEn || b.titleZh)) + '</h2>' +
      '<div class="pj-brow2"><span>' + T('漢字版本', 'Script') + '</span><div class="pj-seg">' + scs.map(function (s) { return '<button type="button" class="' + (s === sc ? 'on' : '') + '" data-pj="bscript" data-s="' + s + '">' + scriptName(s) + '</button>'; }).join('') + '</div></div>' +
      '<div class="pj-brow2"><span>' + T('附屬音檔', 'Audio tracks') + '</span><b>' + auds.length + T(' 個', '') + '</b></div>' +
      (u._cid ? '<div class="pj-brow2"><span>' + T('使用課程', 'Used in') + '</span><b>' + esc(courseName(u._cid)) + '</b></div>' : '') + '</div></div>'; /* 20261130：課前準備（無所屬課程 id）不顯示使用課程 */
    h += '<div class="pj-btabs"><span class="on">' + T('電子書版', 'E-book') + '</span>' + (auds.length ? '<button type="button" class="btn btn-outline btn-sm" data-pj="mp3all" style="display:inline-flex;align-items:center;gap:6px">' + IC.dl + T('下載所有 MP3 錄音檔', 'Download all MP3 audio') + '</button>' : '') + '</div>';
    h += '<div class="card pj-eblist">' + (keys.length ? keys.map(function (k) {
      return '<div class="pj-ebrow"><span class="pj-eb-l">' + auxName(k.split('-')[1]) + '</span><span class="pj-eb-f">' + esc(b.versions[k]) + '</span><span class="small muted">P.1–' + bookPages(b, k) + '</span><button type="button" class="btn btn-primary btn-sm" data-pj="read" data-v="' + k + '">' + T('閱讀', 'Read') + '</button></div>';
    }).join('') : '<p class="small muted" style="margin:0;padding:14px">' + T('這個漢字版本尚無電子書檔案。', 'No e-book file for this script yet.') + '</p>') + '</div>';
    h += '<p class="small muted" style="margin:8px 2px 0">' + T('電子書僅提供線上閱讀，無法下載。選擇輔助語言版本後開始閱讀。', 'E-books are read online only and cannot be downloaded. Choose a support-language version to start reading.') + '</p>';
    return h;
  }
  /* 閱讀畫面：上方電子書（左縮圖、右頁面），下方附屬音檔選單＋播放器 */
  function readerHtml(u) {
    var R = u._reader, r = resOf(u, R.rid), b = r && bookById(r.bookId); if (!b) { return ''; }
    var ver = R.ver, p = ver.split('-'), auds = bookAudios(b), N = bookPages(b, ver), cur = auds[R.ai] || null, thumbs = '', i;
    for (i = 1; i <= N; i++) { thumbs += '<button type="button" class="pj-th' + (i === R.page ? ' on' : '') + '" data-pj="pg" data-p="' + i + '"><span>' + i + '</span></button>'; }
    var onPage = auds.filter(function (a) { return (a.pages || {})[ver] === R.page; });
    var h = '<div class="pj-bk"><button type="button" class="btn btn-outline btn-sm" data-pj="readerback" style="display:inline-flex;align-items:center;gap:6px">' + IC.back + T('返回教材', 'Back to book') + '</button></div>';
    h += '<div class="pj-ls-h"><div><h2>' + esc(T(b.titleZh, b.titleEn || b.titleZh)) + '</h2><small>' + scriptName(p[0]) + '・' + auxName(p[1]) + '</small></div><span class="badge badge-muted">' + T('第 ' + R.page + '／' + N + ' 頁', { en: 'Page ' + R.page + ' of ' + N, ja: R.page + '／' + N + 'ページ' }) + '</span></div>';
    h += '<div class="pj-reader"><div class="pj-thumbs">' + thumbs + '</div><div class="pj-pagewrap"><div class="pj-page"><small>' + esc(b.titleZh) + '・' + esc(b.versions[ver]) + '</small><b>' + R.page + '</b>' +
      (onPage.length ? '<span class="pj-pg-au">' + IC.audio + onPage.map(function (a) { return esc(T(a.titleZh, a.titleEn || a.titleZh)); }).join('、') + '</span>' : '') + '<em>' + T('示範頁面', 'Sample page') + '</em></div>' +
      '<div class="pj-pnav"><button type="button" class="btn btn-outline btn-sm" data-pj="pgprev"' + (R.page <= 1 ? ' disabled' : '') + '>' + T('‹ 上一頁', '‹ Prev') + '</button><button type="button" class="btn btn-outline btn-sm" data-pj="pgnext"' + (R.page >= N ? ' disabled' : '') + '>' + T('下一頁 ›', 'Next ›') + '</button></div></div></div>';
    h += '<div class="pj-abar">' + (auds.length ? '<select class="pj-aud" aria-label="' + T('選擇音檔', 'Choose audio') + '">' + auds.map(function (a, k) {
      var pg = (a.pages || {})[ver];
      return '<option value="' + k + '"' + (k === R.ai ? ' selected' : '') + '>' + (a.lesson ? 'L' + a.lesson + ' ' : '') + esc(T(a.titleZh, a.titleEn || a.titleZh)) + (pg ? '（P.' + pg + '）' : '') + '</option>';
    }).join('') + '</select><button type="button" class="pj-abtn" data-pj="aplay" aria-label="' + T('播放', 'Play') + '">' + IC.play + '</button><input type="range" id="pjAseek" min="0" max="100" value="' + R.apct + '" aria-label="' + T('播放進度', 'Seek') + '"><span id="pjAtime"></span>' : '<span class="small muted">' + T('這本教材沒有附屬音檔。', 'This book has no audio tracks.') + '</span>') + '</div>';
    if (cur && !(cur.pages || {})[ver]) { h += '<p class="small muted" style="margin:6px 2px 0">' + T('這個音檔在此版本沒有設定起始頁。', 'This track has no start page in this version.') + '</p>'; }
    else if (auds.length) { h += '<p class="small muted" style="margin:6px 2px 0">' + T('選擇音檔後，會跳到該音檔在此版本的起始頁。', 'Choosing a track jumps to its start page in this version.') + '</p>'; }
    return h;
  }
  function itemMeta(it) { return it.durSec ? mmss(it.durSec) : (it.pages ? T(it.pages + ' 頁', { en: it.pages + ' pages', ja: it.pages + 'ページ' }) : ''); }
  /* ---------- 我的學習計劃（m04） ----------
     20261202 使用者指示：「我的學習計劃」改用多門課程的卡片呈現（課程圖片＋課程名稱）；點選進入課程頁，看課程說明與課程大綱（顯示「單元」與「節」），並有「進入教室」按鈕導到教室頁。
     列出的課程（使用者 2026-12-02 選擇「班級課＋影音＋Lounge」）：
       班級課＝職場與生活華語（一）（與教室頁同一門，第 n 堂＝第 n 單元；說明讀共用主檔 onsiteWl1Info，同後台 a02 該課程的描述、學習特色、學習目標）；
       影音課程＝COURSES（大綱沿用「我的課程」的單元／節；20261202 使用者指示前台「章」統一改「單元」）；
       Mandarin Lounge＝場次制，沒有單元／節，改列場次安排與即將開始的預約。
     課程圖片：產品沒有自己的封面時用「產品類型預設封面」（共用主檔 productCover／productTypeCover）。 */
  function planNextSess(u) { return classSessions(u.classId).filter(function (x) { return !x.off && x.date >= TODAY; })[0] || null; }
  function planCourses(u) {
    var out = [], nU = (M.onsiteWl1Rows || []).length;
    if (CLASS_SCHED[u.classId]) { out.push({ key: 'cls', kind: 'cls', name: classCourseName(), cover: M.productTypeCover ? M.productTypeCover('c_group', 'desktop') : '', coverM: M.productTypeCover ? M.productTypeCover('c_group', 'mobile') : '', nU: nU }); }
    /* 20261202 使用者指示（第三次）：影音課程（自學影音課程包、示範課程）先拿掉，方案只列班級課＋Mandarin Lounge；影音課程的卡片／課程頁程式保留，要恢復時把下一行取消註解 */
    // COURSES.forEach(function (C) { out.push({ key: C.id, kind: 'vid', name: courseName(C.id), cover: M.productCover ? M.productCover(C.id, 'desktop') : '', C: C }); });
    out.push({ key: 'lng', kind: 'lng', name: 'Mandarin Lounge', cover: M.productCover ? M.productCover('skuC10', 'desktop') : '', coverM: M.productCover ? M.productCover('skuC10', 'mobile') : '' }); /* 20261214 coverM：我的方案頁用手機版封面（4:5）；20261215 使用者指示改回電腦版封面（16:9，同其他畫面），coverM 暫不使用 */
    return out;
  }
  function planKind(k) { return { cls: T('學期班', 'Semester class') /* 20261215 使用者指示：「班級課」改稱「學期班」 */, vid: T('影音課程', 'Video course'), lng: 'Mandarin Lounge' }[k]; }
  function planTime(u) { var s = CLASS_SCHED[u.classId]; return T('每', 'Every ') + wd(s.first) + ' ' + s.start + '–' + s.end; }
  function planClsDone(u) { return classSessions(u.classId).filter(function (x) { return !x.off && x.date < TODAY; }).length; }
  function planItemTypeName(t) { var x = (M.selfPacedItemTypes || []).filter(function (y) { return y.id === t; })[0]; return x ? T(x.zh, x.en) : t; }
  /* 20261211 使用者指示：我的課程卡片改成一列一門課——小圖、課名、下一步、主要按鈕；專案名稱不顯示（學生看的是自己的課，專案放在「我的方案」），接近到期（30 天內）才標使用期限。
     「接近到期 30 天」是 AI 推論，待確認（docs/04 I7）。 */
  function planEnded(u, c) { return TODAY > u.to || (c.kind === 'cls' && planClsDone(u) >= CLASS_N); }
  function planDaysLeft(u) { return Math.round((new Date(u.to) - new Date(TODAY)) / 86400000); }
  function planSortKey(u, c) {
    if (c.kind === 'cls') { var nx = planNextSess(u); return nx ? nx.date : '9999'; }
    var nb = pjUpcoming(u.rid)[0]; return nb ? nb.date : '9998';
  }
  function planCardHtml(u, c, LG) {
    var ended = planEnded(u, c), nxt = '', foot = '', btn = '', exp = '';
    if (c.kind === 'cls') {
      var dn = planClsDone(u), nx = planNextSess(u);
      nxt = ended ? T('共 ' + CLASS_N + ' 堂，已全部上完', 'All ' + CLASS_N + ' sessions held') : (nx ? T('下一堂　第 ' + nx.n + ' 堂・', { en: 'Next: session ' + nx.n + ' · ', ja: '次回　第' + nx.n + '回・' }) + mdLabel(nx.date) + ' ' + wd(nx.date) + ' ' + nx.start + '–' + nx.end : planTime(u));
      foot = '<div class="progress"><div style="width:' + Math.round(dn / CLASS_N * 100) + '%"></div></div><div class="pj-meta"><span>' + T('已上課 ', 'Attended ') + dn + '／' + CLASS_N + T(' 堂', ' sessions') + '</span></div>';
      btn = ''; /* 20261214 使用者指示：我的課程卡片的「課堂資訊」按鈕移除（點卡片進課程頁） */
    } else {
      var nb = pjUpcoming(u.rid)[0] || null;
      nxt = nb ? T('下一場　', 'Next: ') + pjSessLine(nb) : T('本週還可預約 ', 'You can book ') + LG.remaining + T(' 次', ' more this week');
      foot = '<div class="progress"><div style="width:' + Math.round(LG.used / Math.max(1, LG.quota) * 100) + '%"></div></div><div class="pj-meta"><span>' + T('本週剩餘 ', 'Left this week ') + LG.remaining + '／' + LG.quota + T(' 次', '') + '</span></div>';
      btn = ''; /* 20261214 使用者指示：「預約 Lounge」按鈕移除 */
    }
    if (ended) { btn = '<button type="button" class="btn btn-outline btn-sm" data-pj="plan" data-k="' + c.key + '">' + T('回顧', 'Review') + '</button>'; foot = ''; }
    else if (planDaysLeft(u) <= 30) { exp = '<small class="pj-pr-exp">' + T('使用至 ', 'Available until ') + String(u.to).replace(/-/g, '/') + '</small>'; }
    return '<div class="card pj-pr' + (ended ? ' ended' : '') + '" role="button" tabindex="0" data-pj="plan" data-k="' + c.key + '"><img src="' + c.cover + '" alt="">' +
      '<div class="pj-pr-b"><div class="pj-pr-t"><span class="pj-pk pj-pk-' + c.kind + '">' + planKind(c.kind) + '</span><b>' + esc(c.name) + '</b></div><small>' + nxt + '</small>' + exp + (foot ? '<div class="pj-pc-f">' + foot + '</div>' : '') + '</div>' +
      (btn ? '<div class="pj-pr-a">' + btn + '</div>' : '') + '</div>';
  }
  /* 20261211 使用者指示（與客戶討論後）：原「我的學習計劃」拆成兩頁——
     「我的方案」（m04）只放專案層級的基本資訊（專案名稱、合作學校、學習期間、狀態、包含哪些課程），不放上課細節；
     「我的課程」（新頁 m23，側欄新增）＝原本的課程卡片與課程頁（課程說明、課程大綱、學習入口），以單一課程為單位。
     方案頁欄位參考後台專案設定（a21：專案名稱、合作夥伴、有效期間、狀態、銷售內容）；學校安排的班級與老師仍只在班級課的課程頁。 */
  function planStatus(u) { return TODAY < u.from ? ['badge-muted', T('尚未開始', 'Not started')] : (TODAY > u.to ? ['badge-muted', T('已結束', 'Ended')] : ['badge-ok', T('進行中', 'In progress')]); }
  function planOverviewHtml(u, LG) {
    var cs = planCourses(u), st = planStatus(u), fd = function (d) { return String(d).replace(/-/g, '/'); }, dl = planDaysLeft(u), ds = Math.round((new Date(u.from) - new Date(TODAY)) / 86400000), pct = Math.max(0, Math.min(100, Math.round((new Date(TODAY) - new Date(u.from)) / (new Date(u.to) - new Date(u.from)) * 100)));
    /* 20261214 使用者指示：「合作學校」與標題、側欄重複，改成剩餘天數；剩 30 天內標色（30 天為推論，同 m23 卡片的「使用至」提示） */
    var left = TODAY < u.from ? { txt: T(ds + ' 天後開始', { en: 'Starts in ' + ds + ' days', ja: ds + '日後に開始' }), warn: false } : (TODAY > u.to ? { txt: '', warn: false } : { txt: T('剩 ' + dl + ' 天', { en: dl + ' days left', ja: '残り' + dl + '日' }), warn: dl <= 30 });
    var h = pjHead(T('我的方案', 'My Program'), ''); /* 20261214 使用者指示：拿掉副標「學校為你安排的專案，以及專案內含的課程。」 */
    /* 20261214 使用者指示：拿掉「專案」標籤（只有一張卡，且與頁名「我的方案」用語不一致，見 docs/04 I4）；狀態移到標題旁；
       學習期間與剩餘天數併成標題下一行，取代原本三格資訊列（「剩 N 天」已表示進行中，三格重複）。已結束時只顯示期間，狀態徽章已寫「已結束」 */
    h += '<div class="card pj-plan"><div class="pj-plan-main"><div class="pj-plan-l"><div class="pj-plan-hd"><h2>' + esc(u.planName || u.projectName) + '</h2><span class="badge ' + st[0] + '">' + st[1] + '</span></div>' +
      '<p class="pj-plan-per">' + fd(u.from) + ' – ' + fd(u.to) + (left.txt ? '・<span' + (left.warn ? ' class="pj-warn"' : '') + '>' + left.txt + '</span>' : '') + '</p>' +
      /* 20261214 使用者選擇：卡片縮窄（最寬 720px）＋期間進度條（已過天數／總天數，由起訖日算出） */
      '<div class="progress pj-plan-bar" title="' + T('學習期間已過 ' + pct + '%', 'Period elapsed ' + pct + '%') + '"><div style="width:' + pct + '%"></div></div>' + planIntroHtml() + '</div>' + /* 20261214 使用者指示：左邊放方案資訊、右邊放課程 */
      '<div class="pj-plan-r"><div class="pj-plan-sub">' + T('包含課程（' + cs.length + '）', { en: 'Courses in this program (' + cs.length + ')', ja: '含まれるコース（' + cs.length + '）' }) + '</div>' +
      '<div class="pj-incs">' + cs.map(function (c) {
        /* 20261214 使用者指示：類型標籤一個有一個沒有不一致，方案頁統一不顯示標籤；班級課改在副標寫「班級課」，Lounge 名稱本身即類型。班級課不放固定上課時間（時段可能不固定、易混淆），上課時間看學習行事曆；「共 N 個單元」屬課程內容，留在我的課程 */
        var meta = c.kind === 'cls' ? planKind('cls') : T('每週 ' + u.perWeek + ' 次・團體場次', { en: u.perWeek + ' group sessions per week', ja: '毎週' + u.perWeek + '回・グループ' });
        return '<a class="pj-inc" href="m23_my_courses.html?plan=' + encodeURIComponent(c.key) + '"><img src="' + (c.cover || c.coverM) + '" alt=""><b>' + esc(c.name) + '</b>' + (meta ? '<small>' + meta + '</small>' : '') + '<i>' + T('查看課程 ›', 'View course ›') + '</i></a>';
      }).join('') + '</div></div></div>' + planNoteHtml(u) + '</div>';
    return h;
  }
  /* 20261215 使用者指示：我的方案加「方案介紹」（版面 B：左欄放 2 行摘要＋「看完整介紹」，點了開置中彈窗，內容為介紹、學習目標、學習特色）。
     內容取自後台「產品管理」的產品。專案方案與產品目前沒有關聯欄位（後台專案設定 a21 只有可售課程 sell.productIds），原型先固定讀 PG-0001（示意），對應方式待確認（docs/04） */
  /* 20261215 使用者指示：彈窗拿掉「介紹」小標（標題已是「方案介紹」），介紹文字直接放最上面 */
  function planProgram() { return M && M.programById ? M.programById('pg1') : null; }
  function planLoc() { return M && M.programLocKey ? M.programLocKey(g.TLI_I18N && g.TLI_I18N.currentLang ? g.TLI_I18N.currentLang() : 'zh-TW') : 'zh'; }
  function planIntroHtml() {
    var pg = planProgram(), tx = pg ? String(M.programText(pg.intro, planLoc())).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    if (!tx) { return ''; }
    return '<p class="pj-plan-intro">' + esc(tx) + '</p><button type="button" class="pj-plan-more" data-pj="pintro">' + T('看完整介紹 ›', 'Read full introduction ›') + '</button>';
  }
  function openPlanIntro() {
    var pg = planProgram(); if (!pg) { return; }
    if (!document.getElementById('pjVovCss')) { var st = document.createElement('style'); st.id = 'pjVovCss'; st.textContent = VOV_CSS; document.head.appendChild(st); }
    var l = planLoc(), last = document.activeElement, title = T('方案介紹', 'Program introduction');
    var sec = function (hd, html) { return html ? '<h3>' + hd + '</h3>' + html : ''; };
    var ov = document.createElement('div'); ov.className = 'pj-vov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', title);
    ov.innerHTML = '<div class="pj-vov-in" style="width:min(640px,100%)"><div class="pj-vov-hd"><b>' + title + '</b><button type="button" class="btn btn-outline btn-sm" data-v="x">✕ ' + T('關閉', 'Close') + '</button></div>' +
      '<div class="pj-pi-bd">' + M.programText(pg.intro, l) + sec(T('學習目標', 'Learning outcomes'), M.programText(pg.goal, l)) + sec(T('學習特色', 'Learning approach'), M.programText(pg.feat, l)) + '</div></div>';
    function close() { document.removeEventListener('keydown', onKey); ov.remove(); document.body.style.overflow = ''; if (last && last.focus) { try { last.focus(); } catch (e) {} } }
    function onKey(e) { if (e.key === 'Escape') { close(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest && e.target.closest('[data-v="x"]'))) { close(); } });
    document.addEventListener('keydown', onKey); document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    var xb = ov.querySelector('[data-v="x"]'); if (xb) { xb.focus(); }
  }
  if (typeof document !== 'undefined') { document.addEventListener('click', function (e) { var el = e.target && e.target.closest ? e.target.closest('[data-pj="pintro"]') : null; if (el) { e.preventDefault(); openPlanIntro(); } }); }
  /* 20261214 使用者指示：我的方案補聯絡窗口與尚未開始／已結束的說明。窗口取專案合作夥伴主檔的聯絡人（示意）；學員該找學校窗口還是 TLI 客服，待確認（docs/04 I8） */
  function planNoteHtml(u) {
    var note = TODAY < u.from ? T('專案將於 ' + String(u.from).replace(/-/g, '/') + ' 開始。', { en: 'This program starts on ' + String(u.from).replace(/-/g, '/') + '.', ja: 'このプログラムは' + String(u.from).replace(/-/g, '/') + 'に始まります。' }) : (TODAY > u.to ? T('專案已結束。已結束的課程可在「我的課程」的「過去的課程」查看。', 'This program has ended. Finished courses are under "Past courses" in My Courses.') : '');
    var ct = (partner() || {}).contact;
    return (note ? '<div class="pj-plan-note">' + note + '</div>' : '') + (ct ? '<div class="pj-plan-note pj-plan-ct">' + T('方案有問題，請聯絡學校窗口：', 'Questions about your program? Contact your school: ') + '<b>' + esc(ct) + '</b></div>' : '');
  }
  /* 20261215：方案下拉（我的課程、影音學習共用）；key＝data-pf 的值 */
  function planSelHtml(pls, cur, key) {
    if (!pls.length) { return ''; }
    return '<select class="pj-fsel" data-pf="' + key + '" aria-label="' + T('方案', 'Plan') + '"><option value="all"' + (cur === 'all' ? ' selected' : '') + '>' + T('方案：全部', 'Plan: All') + '</option>' + pls.map(function (p) { return '<option value="' + p.id + '"' + (cur === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select>'; /* 20261216 使用者指示：下拉選項不重複顯示「方案：」等欄位名稱，只留在「全部」那一項 */
  }
  function planListHtml(u, LG) {
    /* 我的課程（m23）：一列一門課。進行中的課依「最近要用到」排序，結束的課放「過去的課程」（預設收合）。不分類型標題，類型用卡片上的標籤。 */
    var cs = planCourses(u), cur = cs.filter(function (c) { return !planEnded(u, c); }).sort(function (a, b) { var x = planSortKey(u, a), y = planSortKey(u, b); return x < y ? -1 : (x > y ? 1 : 0); }), past = cs.filter(function (c) { return planEnded(u, c); });
    var h = pjHead(T('我的課程', 'My Courses'), T('進行中的課程在前面，點課程可看課程內容與學習資源。', 'Courses in progress come first. Open a course to see its content and learning resources.'));
    /* 20261215 使用者指示：我的課程加篩選，第一個選「預約」「排課」，第二個選等級。
       預約／排課取課程管理的大類（_shared_masters.js productCategoryGroups：預約＝Mandarin Lounge，排課＝一對一、學期班、小組班）；下拉的名稱「類別」是 AI 暫定，待確認。
       等級用課程程度（同 m14／m03 的等級下拉）：班級課＝零基礎（classLevel），Mandarin Lounge 產品為不分級，篩選任何等級都會列出（同場次規則 levelMatch）。 */
    /* 20261215 使用者指示：再加「方案」篩選（放在等級後面）。方案清單同學習行事曆（loungePlans）；專案合作學員只有一個方案，課程都屬於這個方案 */
    var fg = u._pgrp || 'all', fl = u._plv || 'all', fp = u._ppl || 'all', pls = loungePlans(u);
    var fOk = function (c) { var grp = c.kind === 'lng' ? 'book' : (c.kind === 'cls' ? 'appt' : 'course'), lv = c.kind === 'cls' ? classLevel() : 'any'; return (fg === 'all' || fg === grp) && levelMatch(lv, fl) && (fp === 'all' || pls.some(function (p) { return p.id === fp; })); };
    var fil = fg !== 'all' || fl !== 'all' || fp !== 'all'; cur = cur.filter(fOk); past = past.filter(fOk);
    var fo = function (v, cur0, txt) { return '<option value="' + v + '"' + (cur0 === v ? ' selected' : '') + '>' + txt + '</option>'; };
    /* 20261215 使用者指示：方案下拉改放最前面（方案 → 類別 → 等級） */
    h += '<div class="pj-fbar">' + planSelHtml(pls, fp, 'pl') + '<select class="pj-fsel" data-pf="grp" aria-label="' + T('類別', 'Type') + '">' + fo('all', fg, T('類別：全部', 'Type: All')) + fo('book', fg, T('預約', 'Booking')) + fo('appt', fg, T('排課', 'Scheduled')) + '</select>' +
      '<select class="pj-fsel" data-pf="lv" aria-label="' + T('等級', 'Level') + '">' + fo('all', fl, T('等級：全部', 'Level: All')) + LEVELS.map(function (l) { return fo(l, fl, levelName(l)); }).join('') + '</select></div>'; /* 20261216 使用者指示：下拉選項不重複顯示「方案：」等欄位名稱，只留在「全部」那一項 */
    /* 20261216 使用者指示：我的課程像「我的方案」一樣用外框包成一組，一組＝學員買的一個產品（課程組合包，例：學期班＋Mandarin Lounge）。
       標題用方案名稱（示意「科技華語」，使用者 12/16 指定），旁邊列課程數與期間，不放「看介紹」。單一門課程也會包成產品販售，所以每門課都在某一組裡，沒有「其他課程」。
       不同產品裡的 Mandarin Lounge 是不同課程、額度分開計（使用者 12/16）；專案合作學員目前只有一個方案，所以只有一組。專案方案對應哪個產品的資料欄位待確認（docs/04）。原寫法見 .bak_20261216 */
    var fd2 = function (d) { return String(d || '').replace(/-/g, '/'); };
    var grps = (pls.length ? pls : [{ id: 'pj', name: u.planName || u.projectName || '' }]).filter(function (p) { return fp === 'all' || fp === p.id; }).map(function (p) { return { p: p, all: cs, rows: cur }; }).filter(function (g) { return g.rows.length; });
    h += grps.length ? grps.map(function (g) { return '<section class="card pj-grp" aria-label="' + esc(g.p.name) + '"><div class="pj-grp-h"><h2>' + esc(g.p.name) + '</h2><span>' + T(g.all.length + ' 門課程', { en: g.all.length + ' courses', ja: g.all.length + 'コース' }) + (u.from && u.to ? '・' + fd2(u.from) + ' – ' + fd2(u.to) : '') + '</span></div><div class="pj-plist">' + g.rows.map(function (c) { return planCardHtml(u, c, LG); }).join('') + '</div></section>'; }).join('') : (fil ? '<div class="card muted" style="text-align:center;padding:28px 16px">' + T('沒有符合條件的課程', 'No courses match these filters') + '</div>' : '');
    if (past.length) {
      var op = u._ppast != null ? u._ppast : false;
      h += '<div class="pj-pu' + (op ? ' open' : '') + '" style="margin-top:22px"><div class="pj-pu-h" data-pj="ppast" role="button" tabindex="0" aria-expanded="' + op + '"><span class="pj-tt"><span class="pj-car">' + IC.car + '</span>' + T('過去的課程（' + past.length + '）', { en: 'Past courses (' + past.length + ')', ja: '過去のコース（' + past.length + '）' }) + '</span></div><div class="pj-pu-b"><div class="pj-plist">' + past.map(function (c) { return planCardHtml(u, c, LG); }).join('') + '</div></div></div>';
    }
    return h;
  }
  /* 20261214 使用者指示：act（課堂資訊按鈕）放在日期列右邊，單元展開才顯示 */
  function planUnitHtml(u, id, open, head, badge, meta, body, act) {
    return '<div class="pj-pu' + (open ? ' open' : '') + '" data-id="' + id + '"><div class="pj-pu-h" data-pj="ptog" role="button" tabindex="0" aria-expanded="' + open + '"><span class="pj-tt"><span class="pj-car">' + IC.car + '</span>' + head + '</span>' + badge + '</div>' +
      (meta ? '<div class="pj-pu-m"><span>' + meta + '</span>' + (act ? '<span class="pj-pu-act">' + act + '</span>' : '') + '</div>' : '') + '<div class="pj-pu-b">' + body + '</div></div>';
  }
  function planItemHtml(type, name, extra) { return '<div class="pj-pi">' + (ICT[type] || IC.file) + '<span>' + planItemTypeName(type) + '・' + esc(name) + '</span>' + (extra ? '<small>' + extra + '</small>' : '') + '</div>'; }
  function planOutlineCls(u) {
    var nx = planNextSess(u), ss = classSessions(u.classId), op = u._popen || (u._popen = {}), h = '';
    for (var n = 1; n <= (M.onsiteWl1Rows || []).length; n++) {
      var p = M.onsiteUnit ? M.onsiteUnit(n) : null; if (!p) { continue; }
      var s = ss.filter(function (x) { return x.n === n && !x.off; })[0] || null, id = 'cls-u' + n;
      var isNext = !!(s && nx && s.id === nx.id), open = op[id] != null ? op[id] : isNext;
      var badge = !s ? '<span class="badge badge-muted">' + T('停課', 'Cancelled') + '</span>' : (s.date < TODAY ? '<span class="badge badge-ok">' + T('已上課', 'Held') + '</span>' : (isNext ? '<span class="badge badge-info">' + T('下一堂', 'Next') + '</span>' : ''));
      /* 20261214 使用者指示（m23 課綱）：「第 n 單元」「第 n 堂」文字先拿掉 */ var meta = s ? mdLabel(s.date) + ' ' + wd(s.date) + ' ' + s.start + '–' + s.end + (s.makeup ? T('（補課）', ' (make-up)') : '') + (s.mode === 'online' ? T('・線上', ' · Online') : '') : '';
      var act = s ? '<a class="btn ' + (isNext ? 'btn-primary' : 'btn-outline') + ' btn-sm" href="m16_classroom.html?type=class&sess=' + encodeURIComponent(s.id) + '">' + T('課堂資訊', 'Class info') + '</a>' : ''; /* 20261214 使用者指示：課堂資訊從單元內容上方移到日期列右邊（A＋①） */
      var body =  /* 20261214 使用者指示：課堂資訊放到課綱各單元（已結束的也放，停課的堂次不放） */ (p.goal ? M.goalHtml('pj-goal', T('核心目標', 'Core goal'), M.richHtml(T(p.goal, p.goalEn || p.goal))) : ''); /* 20261214 使用者指示：「核心目標」文字改成靶心圖示（文字留在 title／aria-label，滑鼠移上去與讀屏看得到），學員課程頁、學員教室頁、教師教室頁一致 */
      (p.groups || []).forEach(function (gp) {
        /* 20261203 使用者指示：課程大綱只列到「節」，節底下的項目不列；單元層標題「單元教材」改「單元測驗」，只列單元測驗 */
        if (!gp.no) {
          var qz = gp.items.filter(function (it) { return it.type === 'quiz'; }).map(function (it) { /* 20261214 使用者指示：單元測驗連到線上測驗（同教室頁的連結） */ return '<a class="pj-pi" href="m11_quiz.html' + (it.quiz && it.quiz.id ? '?type=course&course=' + encodeURIComponent(it.quiz.id) : '') + '" style="text-decoration:none;color:inherit">' + ICT.quiz + '<span>' + esc(T(it.zh, it.en || it.zh)) + '</span></a>'; }).join('');
          if (qz) { body += '<div class="pj-pn"><div class="pj-pn-t">' + T('單元測驗', { en: 'Unit quiz', ja: '単元テスト' }) + '</div>' + qz + '</div>'; } return;
        }
        /* 20261214：測驗也可以掛在節下面（W03 的測驗放在 3-1 下），列在該節標題下方 */
        var sq = gp.items.filter(function (it) { return it.type === 'quiz'; }).map(function (it) { return '<a class="pj-pi" href="m11_quiz.html' + (it.quiz && it.quiz.id ? '?type=course&course=' + encodeURIComponent(it.quiz.id) : '') + '" style="text-decoration:none;color:inherit">' + ICT.quiz + '<span>' + esc(T(it.zh, it.en || it.zh)) + '</span></a>'; }).join('');
        body += '<div class="pj-pn"><div class="pj-pn-t"><i>' + gp.no + '</i>' + esc(T(gp.zh, gp.en || gp.zh)) + '</div>' + sq + '</div>';
      });
      /* 20261216 使用者指示：課程大綱也列補充教材（同教室頁「補充教材」段：影音學習對應週次的補充影片），點了開影音學習該節 */
      var vh = classVid(n);
      if (vh) { body += '<div class="pj-pn pj-pn-vid"><div class="pj-pn-t">' + T('補充教材', { en: 'Extra materials', ja: '補足教材' }) + '</div><a class="pj-pi" href="' + vh.href + '" style="text-decoration:none;color:inherit">' + ICT.video + '<span>' + esc(T(vh.s.zh, vh.s.en || vh.s.zh)) + T('・補充影片', { en: ' · Supplementary video', ja: '・補足動画' }) + '</span></a></div>'; }
      h += planUnitHtml(u, id, open, esc(T(p.title, p.titleEn || p.title)), badge, meta, body, act);
    }
    return h;
  }
  function planOutlineVid(u, C) {
    var P = progress(u.rid, C.id), nxt = P.started && P.pct < 100 ? nextOpenItem(u.rid, C.id) : null, op = u._popen || (u._popen = {}), h = '';
    C.chapters.forEach(function (ch, ci) {
      var pc = P.chapters[ci], id = C.id + '-' + ch.id, open = op[id] != null ? op[id] : (nxt ? nxt.ci === ci : ci === 0);
      var badge = pc.pct >= 100 ? '<span class="badge badge-ok">' + T('已完成', 'Completed') + '</span>' : (pc.done > 0 ? '<span class="badge badge-info">' + T('進行中', 'In progress') + '</span>' : '<span class="badge badge-muted">' + T('未開始', 'Not started') + '</span>');
      var body = ch.sections.map(function (s, si) {
        return '<div class="pj-pn"><div class="pj-pn-t">' + esc(T(s.zh, s.en)) + '</div></div>'; /* 20261203 只列到節；20261216 拿掉節編號 */
      }).join('');
      h += planUnitHtml(u, id, open, esc(T(ch.zh, ch.en)), badge, T(ch.sections.length + ' 節・已完成 ', { en: ch.sections.length + ' sections · Done ', ja: ch.sections.length + '節・完了 ' }) + pc.done + '／' + pc.total + T(' 個項目', ' items'), body);
    });
    return h;
  }
  function planDetailHtml(u, k, LG) {
    var c = planCourses(u).filter(function (x) { return x.key === k; })[0]; if (!c) { return planListHtml(u, LG); }
    var h = '<div class="pj-bk"><button type="button" class="btn btn-outline btn-sm" data-pj="plans" style="display:inline-flex;align-items:center;gap:6px">' + IC.back + T('返回我的課程', 'Back to My Courses') + '</button></div>';
    var rows = '', act = '', desc = '', outline = '';
    if (c.kind === 'cls') {
      var nx = planNextSess(u), info = M.onsiteWl1Info || {};
      rows = '<div class="pj-row"><span>' + T('班級', 'Class') + '</span><b>' + esc(u.className) + '</b></div>' +
        '<div class="pj-row"><span>' + T('班級老師', 'Class teacher') + '</span><b>' + esc(u.teacherName) + T(' 老師', '') + '</b></div>' + /* 20261214 使用者指示：班級與老師分開兩列 */
        '<div class="pj-row"><span>' + T('上課時間', 'Schedule') + '</span><b><a class="btn btn-outline btn-sm" href="m03_schedule.html">' + T('查看學習行事曆', 'View Learning Schedule') + '</a></b></div>' + /* 20261214 使用者指示：上課時間只留按鈕，連到學習行事曆 */
        '<div class="pj-row"><span>' + T('課程進度', 'Progress') + '</span><b>' + T('已上課 ', 'Attended ') + planClsDone(u) + '／' + CLASS_N + T(' 堂', ' sessions') + '</b></div>' +
        (nx ? '<div class="pj-row"><span>' + T('下一堂', 'Next session') + '</span><b>' + T('第 ' + nx.n + ' 堂・', { en: 'Session ' + nx.n + ' · ', ja: '第' + nx.n + '回・' }) + mdLabel(nx.date) + ' ' + wd(nx.date) + ' ' + nx.start + '–' + nx.end + (nx.mode === 'online' ? T('・線上', ' · Online') : (nx.room ? '・' + esc(nx.room) : '')) + '</b></div>' : '');
      act = /* 20261214 使用者指示：上方「課堂資訊」按鈕移到課綱每個單元內 */ '<a class="btn btn-outline" href="m11_quiz.html">' + T('線上測驗', 'Online Tests') + '</a>';
      desc = (info.desc ? M.richHtml(T(info.desc.zh, info.desc.en)) : '') +
        (info.feat ? '<h4>' + T('學習特色', 'Learning approach') + '</h4>' + M.richHtml(T(info.feat.zh, info.feat.en)) : '') +
        (info.goal ? '<h4>' + T('學習目標', 'Learning outcomes') + '</h4>' + M.richHtml(T(info.goal.zh, info.goal.en)) : '');
      desc += '<h4>' + T('課程教材', 'Course materials') + '</h4><div id="pjCourseMat"></div>'; /* 20261214 使用者指示：課程教材放在課程說明、學習目標下方（教室頁的課程教材保留）；由 draw() 掛上教材清單 */
      outline = planOutlineCls(u);
    } else if (c.kind === 'vid') {
      var C = c.C, Pc = progress(u.rid, C.id), nSec = C.chapters.reduce(function (a, ch) { return a + ch.sections.length; }, 0);
      var pr = C.id === 'skuC05' ? (M.products || []).filter(function (x) { return x.id === 'skuC05'; })[0] : null;
      rows = '<div class="pj-row"><span>' + T('課程內容', 'Content') + '</span><b>' + T(C.chapters.length + ' 個單元・' + nSec + ' 節・' + Pc.total + ' 個項目', { en: C.chapters.length + ' units · ' + nSec + ' sections · ' + Pc.total + ' items', ja: '全' + C.chapters.length + '単元・' + nSec + '節・' + Pc.total + '項目' }) + '</b></div>' +
        '<div class="pj-row"><span>' + T('總時長', 'Total length') + '</span><b>' + durLabel(courseDurSec(C)) + '</b></div>' +
        '<div class="pj-row"><span>' + T('學習進度', 'Progress') + '</span><b>' + Pc.done + '／' + Pc.total + T(' 個項目', ' items') + '（' + Pc.pct + '%）</b></div>';
      act = '<a class="btn btn-primary" href="m08_self_paced.html?course=' + encodeURIComponent(C.id) + '">' + T('前往影音課程', 'Go to video course') + '</a>';
      desc = '<p>' + (pr ? esc(T(pr.desc, 'On-demand self-paced video course pack for Chinese basics.')) : T('示範多門課程用的佔位課程，名稱與內容待定。', 'Placeholder to show multiple courses; name and content TBD.')) + '</p>';
      outline = planOutlineVid(u, C);
    } else {
      var up = pjUpcoming(u.rid), nb = up[0] || null;
      rows = '<div class="pj-row"><span>' + T('場次', 'Sessions') + '</span><b>' + T('每週 ', '') + u.perWeek + T(' 次，團體場次', ' group sessions per week') + '</b></div>' +
        '<div class="pj-row"><span>' + T('本週剩餘', 'Left this week') + '</span><b>' + LG.remaining + '／' + LG.quota + T(' 次', '') + '</b></div>' +
        (nb ? '<div class="pj-row"><span>' + T('下一場', 'Next session') + '</span><b>' + esc(pjSessLine(nb)) + '</b></div>' : '');
      act = (nb ? '<a class="btn btn-primary" href="m16_classroom.html?lesson=' + encodeURIComponent(nb.id) + '&type=chat">' + T('進入教室', 'Enter classroom') + '</a>' : '') +
        '<a class="btn ' + (nb ? 'btn-outline' : 'btn-primary') + '" href="m14_chat_booking.html">' + T('預約 Lounge', 'Book Lounge') + '</a>';
      desc = '<p>' + T('每週可預約的口說練習場次，由 TLI 中心教師帶領。', 'Weekly speaking practice sessions led by TLI center teachers.') + '</p>';
      outline = up.length ? up.map(function (b) { return '<div class="pj-row"><span>' + esc(pjSessLine(b)) + '</span><b>' + pjTypeLbl(b.type) + '・' + esc(b.teacher) + T(' 老師', '') + '</b></div>'; }).join('') : '<p class="small muted" style="margin:0">' + T('目前沒有預約。', 'No bookings yet.') + '</p>';
    }
    rows = '<div class="pj-row"><span>' + T('所屬專案', 'Project') + '</span><b>' + esc(u.projectName) + '</b></div>' + rows; /* 20261202：課程頁標出所屬方案 */
    h += '<div class="card pj-ph"><div class="pj-ph-img"><img src="' + c.cover + '" alt="' + esc(c.name) + T(' 課程圖片', ' course image') + '"></div><div class="pj-ph-b"><span class="pj-pk pj-pk-' + c.kind + '">' + planKind(c.kind) + '</span><h2>' + esc(c.name) + '</h2>' + rows + '<div class="pj-act">' + act + '</div></div></div>';
    h += '<div class="section-title">' + T('課程說明', 'Course overview') + '</div><div class="card pj-desc">' + desc + '</div>';
    if (c.kind === 'lng') { h += '<div class="section-title">' + T('即將開始的預約', 'Upcoming bookings') + '</div><div class="card">' + outline + '</div>'; }
    else {
      h += '<div class="pj-oh"><div class="section-title" style="margin:0">' + T('課程大綱', 'Course outline') + '</div><div class="pj-oh-b"><button type="button" class="btn btn-outline btn-sm" data-pj="pall" data-on="1">' + T('全部展開', 'Expand all') + '</button><button type="button" class="btn btn-outline btn-sm" data-pj="pall" data-on="0">' + T('全部收合', 'Collapse all') + '</button></div></div>' +
        '<div class="card" id="pjPlanOutline">' + outline + '</div>';
    }
    return h;
  }
  function pjBuild(kind, u) {
    var P = progress(u.rid), LG = lounge(u.rid, u.perWeek), h = '';
    if (kind === 'm08') {
      if (!u._cid) {
        /* 我的課程：一門課一張卡；只有一門課時仍顯示列表，選單「課程」的行為固定（使用者 2026-11-10 同意） */
        h += pjHead(T('影音學習', 'Video Learning'),  /* 20261125 使用者指示：專案合作學員端「自學課程」改稱「影音課程」 */  /* BugSmash #33 */ T('學校為你的班級安排的影音課程，點選課程查看單元與節的內容。', 'Video courses arranged for your class. Select a course to see its units and sections.'));
        /* 20261215 使用者指示：影音學習也加篩選：方案（同我的課程）、學習狀態（進行中／未開始／已完成，同卡片右上角標籤） */
        var vp = u._vpl || 'all', vs = u._vst || 'all', vpls = loungePlans(u);
        var vfo = function (v, txt) { return '<option value="' + v + '"' + (vs === v ? ' selected' : '') + '>' + txt + '</option>'; };
        h += '<div class="pj-fbar">' + planSelHtml(vpls, vp, 'vpl') + '<select class="pj-fsel" data-pf="vst" aria-label="' + T('學習狀態', 'Status') + '">' + vfo('all', T('狀態：全部', 'Status: All')) + vfo('ing', T('進行中', 'In progress')) + vfo('new', T('未開始', 'Not started')) + vfo('done', T('已完成', 'Completed')) + '</select></div>';
        var vlist = COURSES.filter(function (C) { var Pc = progress(u.rid, C.id), stv = Pc.pct >= 100 ? 'done' : (Pc.started ? 'ing' : 'new'); return (vs === 'all' || vs === stv) && (vp === 'all' || vpls.some(function (p) { return p.id === vp; })); });
        if (!vlist.length) { h += '<div class="card muted" style="text-align:center;padding:28px 16px">' + T('沒有符合條件的課程', 'No courses match these filters') + '</div>'; }
        vlist.forEach(function (C) {
          var Pc = progress(u.rid, C.id), nSec = C.chapters.reduce(function (a, ch) { return a + ch.sections.length; }, 0), nx = Pc.started && Pc.pct < 100 ? nextOpenItem(u.rid, C.id) : null;
          var stB = Pc.pct >= 100 ? ['badge-ok', T('已完成', 'Completed')] : (Pc.started ? ['badge-info', T('進行中', 'In progress')] : ['badge-muted', T('未開始', 'Not started')]);
          var nxSec = nx ? C.chapters[nx.ci].sections[nx.si] : null;
          var cvD = M.productCover ? M.productCover(C.id, 'desktop') : '', cvM = M.productCover ? M.productCover(C.id, 'mobile') : '';
          h += '<div class="card pj-course" data-pj="course" data-c="' + C.id + '"><div class="pj-cv"><img class="d" src="' + cvD + '" alt="' + esc(courseName(C.id)) + T(' 封面', ' cover') + '"><img class="m" src="' + cvM + '" alt=""></div><div class="pj-cb"><div class="pj-top"><span>' + esc(courseName(C.id)) + '</span><span class="badge ' + stB[0] + '">' + stB[1] + '</span></div>' +
            '<p class="small muted" style="margin:6px 0 0">' + T(C.chapters.length + ' 個單元・' + nSec + ' 節・' + Pc.total + ' 個項目・總時長 ', { en: C.chapters.length + ' units · ' + nSec + ' sections · ' + Pc.total + ' items · ', ja: '全' + C.chapters.length + '単元・' + nSec + '節・' + Pc.total + '項目・合計 ' }) + durLabel(courseDurSec(C)) + '</p>' +
            (C.placeholder ? '<p class="small muted" style="margin:4px 0 0">' + T('示範多門課程用的佔位課程，名稱與內容待定。', 'Placeholder to show multiple courses; name and content TBD.') + '</p>' : '') +
            '<div class="progress" style="margin-top:12px"><div style="width:' + Pc.pct + '%"></div></div>' +
            '<div class="pj-meta"><span>' + T('已完成 ', 'Done ') + Pc.done + '／' + Pc.total + T(' 個項目', ' items') + (nxSec ? T('・接下來：', ' · Up next: ') + esc(T(nxSec.zh, nxSec.en)) : '') + '</span><span>' + Pc.pct + '%</span></div>' +
            '<div style="margin-top:12px"><button type="button" class="btn btn-primary btn-sm" data-pj="resume" data-c="' + C.id + '">' + (Pc.pct >= 100 ? T('複習', 'Review') : (Pc.started ? T('繼續學習', 'Continue') : T('開始學習', 'Start'))) + '</button></div></div></div>';
        });
      } else {
        /* 課程內容：章 › 節 › 項目，與後台 a03「課程內容」同結構；章、節各自可收合，另有全部展開／全部收合（4.4 §2-2） */
        var C = courseById(u._cid), Pc = progress(u.rid, C.id), nxt = Pc.pct < 100 ? nextOpenItem(u.rid, C.id) : null, op = u._open || (u._open = {});
        h += '<div class="pj-bk"><button type="button" class="btn btn-outline btn-sm" data-pj="courses" style="display:inline-flex;align-items:center;gap:6px">' + IC.back + T('返回影音課程', 'Back to video courses') + '</button></div>';
        h += pjHead(courseName(C.id)); /* 20261214 使用者指示：以學生角度簡化——拿掉說明句 */
        /* 20261214 使用者指示：學習進度簡化成一張小卡：進度數字（已完成／總數・完成率）＋進度條＋一顆主要按鈕；拿掉來源標籤、兩格 KPI（數字重複）、「尚未開始」提示與學習儀表板按鈕（側欄已有） */
        h += '<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><b>' + T('學習進度', 'Progress') + '</b> <span class="muted" style="margin-left:8px">' + Pc.done + '／' + Pc.total + T(' 項', ' items') + '・' + Pc.pct + '%</span></div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-pj="resume" data-c="' + C.id + '">' + (Pc.pct >= 100 ? T('複習', 'Review') : (Pc.started ? T('繼續學習', 'Continue') : T('開始學習', 'Start'))) + '</button></div>' +
          '<div class="progress" style="margin-top:12px"><div style="width:' + Pc.pct + '%"></div></div></div>';
        h += '<div class="pj-oh"><div class="section-title" style="margin:0">' + T('課程內容', 'Course content') + '</div><div class="pj-oh-b"><button type="button" class="btn btn-outline btn-sm" data-pj="expandall">' + T('全部展開', 'Expand all') + '</button><button type="button" class="btn btn-outline btn-sm" data-pj="collapseall">' + T('全部收合', 'Collapse all') + '</button></div></div><div class="card" id="pjOutline">';
        C.chapters.forEach(function (ch, ci) {
          var pc = Pc.chapters[ci], chOpen = op[ch.id] != null ? op[ch.id] : !!(nxt && nxt.ci === ci);
          var stc = pc.pct >= 100 ? '<span class="badge badge-ok">' + T('已完成', 'Completed') + '</span>' : (pc.done > 0 ? '<span class="badge badge-info">' + T('進行中', 'In progress') + '</span>' : '<span class="badge badge-muted">' + T('未開始', 'Not started') + '</span>');
          h += '<div class="pj-ch' + (chOpen ? ' open' : '') + '"><div class="pj-top" data-pj="tog" data-id="' + ch.id + '"><span class="pj-tt"><span class="pj-car">' + IC.car + '</span>' + esc(T(ch.zh, ch.en)) + '</span>' + stc + '</div>' +
            '<div class="progress" style="margin-top:8px"><div style="width:' + pc.pct + '%"></div></div><div class="pj-meta"><span>' + T('已完成 ', 'Done ') + pc.done + '／' + pc.total + T(' 個項目', ' items') + '</span><span>' + pc.pct + '%</span></div><div class="pj-secs">';
          ch.sections.forEach(function (s, si) {
            var ps = pc.sections[si], sOpen = op[s.id] != null ? op[s.id] : !!(nxt && nxt.ci === ci && nxt.si === si);
            h += '<div class="pj-sec' + (sOpen ? ' open' : '') + '"><div class="pj-sec-h" data-pj="tog" data-id="' + s.id + '"><span class="pj-tt"><span class="pj-car">' + IC.car + '</span>' + esc(T(s.zh, s.en)) + '</span><span class="small muted">' + ps.done + '／' + ps.total + '</span></div><div class="pj-items">';
            s.items.forEach(function (it) {
              var dn = !!Pc.itemsDone[it.id];
              h += '<div class="pj-item" data-pj="sec" data-ci="' + ci + '" data-si="' + si + '"><span class="pj-ic">' + (ICT[it.type] || IC.file) + '</span><span class="pj-it">' + typeName(it.type) + '・' + esc(T(it.zh, it.en)) + '</span><span class="small muted">' + itemMeta(it) + '</span>' + (dn ? '<span class="pj-dn" title="' + T('已完成', 'Completed') + '">' + IC.ok + '</span>' : '<span class="pj-td" title="' + T('未完成', 'To do') + '">' + IC.circ + '</span>') + '</div>';
            });
            h += '</div></div>';
          });
          if (pc.quiz) { h += '<div class="pj-cq">' + cqRowHtml(pc.quiz) + '</div>'; } /* 20261216 使用者指示：L0 章末單元測驗（範例） */
          h += '</div></div>';
        });
        h += '</div>';
        h += resourcesHtml(C);
      }
    } else if (kind === 'm02') {
      h += pjHead(T('預約 Mandarin Lounge', 'Book Mandarin Lounge'), T('每週可預約的口說練習場次，由 TLI 中心教師帶領。', 'Weekly speaking practice sessions led by TLI center teachers.'));
      h += calSyncHtml();
      h += '<div class="card"><div class="pj-row"><span>' + T('本週剩餘', 'Left this week') + '</span><b>' + LG.remaining + '／' + LG.quota + T(' 次', '') + '</b></div>' +
        '<div class="progress" style="margin:4px 0 12px"><div style="width:' + Math.round(LG.used / Math.max(1, LG.quota) * 100) + '%"></div></div>' +
        '<a class="btn btn-primary" href="m14_chat_booking.html">' + T('預約場次', 'Book a session') + '</a></div>';
      var up = pjUpcoming(u.rid);
      h += '<div class="section-title">' + T('即將開始的預約', 'Upcoming bookings') + '</div><div class="card">' + (up.length ? up.map(function (b) { return '<div class="pj-row"><span>' + esc(pjSessLine(b)) + '</span><b>' + pjTypeLbl(b.type) + '・' + esc(b.teacher) + T(' 老師', '') + '</b></div>'; }).join('') : '<p class="small muted" style="margin:0">' + T('目前沒有預約。', 'No bookings yet.') + '</p>') + '</div>';
    } else if (kind === 'm03') {
      /* 20261125 使用者指示：「我的課表」改為「學習行事曆」，以日曆呈現（參考教師端教學行事曆，去掉點名等學生用不到的功能）；畫面由 _learning_cal.js 繪製 */
      /* 20261215 使用者指示：同步按鈕（含上次同步時間）移到標題同一行右邊 */
      h += '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px 12px;flex-wrap:wrap;margin-bottom:12px"><div>' + pjHead(T('學習行事曆', 'Learning Schedule')) + '</div>' + calSyncHtml().replace('margin-bottom:12px', 'margin-bottom:0') + '</div>';
      h += g.TLI_LCAL ? '<div id="lcRoot"></div>' : '<p class="small muted">' + T('行事曆載入失敗。', 'Calendar failed to load.') + '</p>';
    } else if (kind === 'm04') {
      /* 20261202 使用者指示：改為課程卡片 → 課程頁（課程說明＋課程大綱＋進入教室），見上方 planListHtml／planDetailHtml */
      h += planOverviewHtml(u, LG);
    } else if (kind === 'm23') {
      h += u._plan ? planDetailHtml(u, u._plan, LG) : planListHtml(u, LG);
    } else if (kind === 'm07') {
      h += pjHead(T('我的', 'Me'), T('基本資料由學校名單帶入，如需更正請洽班級老師。', 'Basic details come from your school roster. Contact your teacher to correct them.'));
      h += '<div class="card pj-form"><label>' + T('姓名', 'Name') + '</label><input readonly value="' + esc(u.name) + '"><label>Email</label><input readonly value="' + esc(u.email) + '">' +
        '<label>' + T('學校', 'School') + '</label><input readonly value="' + esc(u.partnerName) + '"><label>' + T('班級', 'Class') + '</label><input readonly value="' + esc(u.className) + '">' +
        '<label>' + T('班級老師', 'Class teacher') + '</label><input readonly value="' + esc(u.teacherName) + '"><label>' + T('時區', 'Time zone') + '</label><input readonly value="' + T('亞利桑那（UTC-7）', 'Arizona (UTC-7)') + '"></div>';
      h += '<div class="section-title">' + T('偏好設定', 'Preferences') + '</div><div class="card pj-form"><label>' + T('介面語言', 'Interface language') + '</label><select id="pjLang"><option>English</option><option>繁體中文</option><option>简体中文</option><option>日本語</option></select>' +
        '<label style="display:flex;gap:8px;align-items:center;font-weight:600"><input type="checkbox" id="pjMail" checked style="width:auto"> ' + T('場次開始前寄 Email 提醒', 'Email me before a session starts') + '</label>' +
        '<div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-primary btn-sm" data-pj="save">' + T('儲存', 'Save') + '</button><button type="button" class="btn btn-outline btn-sm" data-pj="logout">' + T('登出', 'Sign out') + '</button></div></div>';
      h += '<div class="section-title">' + T('行事曆同步', 'Calendar sync') + '</div>' + calSyncHtml(); /* 20261214 #103 設定頁也有同一個開關 */
    }
    return h;
  }
  function pjMount(kind, u) {
    var main = document.querySelector('main.content'); if (!main) { return; }
    var st = document.createElement('style'); st.textContent = PJ_CSS; document.head.appendChild(st);
    Array.prototype.forEach.call(main.children, function (c) { c.setAttribute('data-pj-hidden', '1'); });
    var box = document.createElement('div'); box.id = 'pjMain'; main.appendChild(box);
    var titles = { m08: ['影音學習', 'Video Learning', '動画学習'], m23: ['我的課程', 'My Courses', 'マイコース'], m02: ['預約 Mandarin Lounge', 'Book Mandarin Lounge', 'Mandarin Lounge の予約'], m03: ['學習行事曆', 'Learning Schedule', '学習カレンダー'], m04: ['我的方案', 'My Program', 'マイプラン'], m07: ['我的', 'Me', 'マイページ'] };
    var V = null, vt = null;   /* V：目前開啟的節 {cid,ci,si,pct,playing}；vt：影片播放計時器 */
    function curC() { return courseById(V.cid); }
    function curSec() { return curC().chapters[V.ci].sections[V.si]; }
    function vidItem() { return curSec().items.filter(function (it) { return it.type === 'video'; })[0] || null; }
    function stopVid() { if (vt) { clearInterval(vt); vt = null; } if (V) { V.playing = false; } }
    /* 前後一節（跨章連續） */
    function stepSec(C, ci, si, d) {
      var all = []; C.chapters.forEach(function (ch, a) { ch.sections.forEach(function (s, b) { all.push({ ci: a, si: b }); }); });
      for (var i = 0; i < all.length; i++) { if (all[i].ci === ci && all[i].si === si) { return all[i + d] || null; } }
      return null;
    }
    function openSection(cid, ci, si) {
      stopVid(); var C = courseById(cid), s = C.chapters[ci].sections[si], vi = s.items.filter(function (it) { return it.type === 'video'; })[0], P = progress(u.rid, cid);
      V = { cid: cid, ci: ci, si: si, pct: (vi && P.itemsDone[vi.id]) ? 100 : 0, playing: false };
      u._cid = cid; draw(); window.scrollTo(0, 0);
    }
    function closeSection() {
      stopVid();
      if (V) { u._open = u._open || {}; u._open[curC().chapters[V.ci].id] = true; u._open[curSec().id] = true; }
      V = null; draw(); window.scrollTo(0, 0);
    }
    function doneItem(it) { var d = markItemDone(u.rid, it); draw(); if (d) { pjToast(T('已完成：', 'Completed: ') + typeName(it.type) + '・' + T(it.zh, it.en)); } }
    function vidUpdate() {
      var vi = vidItem(); if (!vi) { return; }
      var tot = vi.durSec || 300, sk = box.querySelector('#pjSeek'), tm = box.querySelector('#pjTime'), btn = box.querySelectorAll('[data-pj="play"]'), lb = box.querySelector('#pjVlabel');
      if (sk) { sk.value = V.pct; } if (tm) { tm.textContent = mmss(tot * V.pct / 100) + ' / ' + mmss(tot); }
      btn.forEach(function (b) { b.innerHTML = V.playing ? IC.pause : IC.play; b.setAttribute('aria-label', V.playing ? T('暫停', 'Pause') : T('播放', 'Play')); });
      if (lb) { lb.textContent = V.playing ? T('播放中', 'Playing') : (V.pct >= 100 ? T('已播完', 'Finished') : (V.pct > 0 ? T('已暫停', 'Paused') : T('點擊播放', 'Select play to start'))); }
    }
    function playToggle() {
      if (V.playing) { stopVid(); vidUpdate(); return; }
      if (V.pct >= 100) { V.pct = 0; }
      V.playing = true; vidUpdate();
      vt = setInterval(function () {
        V.pct = Math.min(100, V.pct + 2);
        if (V.pct >= 100) { stopVid(); doneItem(vidItem()); } else { vidUpdate(); }
      }, 250);
    }
    /* 節的學習頁：依序列出本節所有項目；下方是本章各節目錄與上一節／下一節 */
    function sectionHtml() {
      var C = curC(), ch = C.chapters[V.ci], s = curSec(), P = progress(u.rid, C.id), pch = P.chapters[V.ci], ps = pch.sections[V.si], allDone = ps.done >= ps.total, vi = vidItem(), h = '';
      var prev = stepSec(C, V.ci, V.si, -1), nx = stepSec(C, V.ci, V.si, 1);
      h += '<div class="pj-bk"><button type="button" class="btn btn-outline btn-sm" data-pj="back" style="display:inline-flex;align-items:center;gap:6px">' + IC.back + T('返回課程內容', 'Back to course') + '</button></div>';
      /* 20261214 使用者指示：節頁標題下的小字（課程名稱・第 n 單元）與右上角「已完成 n／m 個項目」都拿掉；位置與進度看右側單元索引 */
      h += '<div class="pj-ls-h"><div><h2>' + esc(T(s.zh, s.en)) + '</h2></div></div>'; /* 20261216 使用者同意（方案 A）：不自動加「第 n 單元」「n-n」，直接顯示後台填的章名／節名（章名自帶 Lesson 代號，例：L2 請給我會議連結） */ 
      /* 20261214 使用者指示（影音學習節頁，以學生角度）：拿掉標題下的項目小標籤排（右上角已有「已完成 n／m 個項目」）、影片上方的區塊標題、影片畫面中的重複文字；完成條件改短；影片看完後直接給下一步按鈕；單元索引已完成的節文字淡化 */
      s.items.forEach(function (it, ii) {
        var dn = !!P.itemsDone[it.id];
        if (it !== vi) h += '<div class="section-title"' + (it.type === 'material' ? ' id="pjMat"' : '') + '>' + (it.type === 'material' ? T('課程教材', 'Course materials') /* 20261214 使用者指示：教材項目的標題統一寫「課程教材」 */ : typeName(it.type) + '・' + esc(T(it.zh, it.en))) + '</div>';
        if (it === vi) {
          h += '<div class="card"><div class="pj-vid"><div class="pj-vscreen">' +
            '<button type="button" class="pj-playbtn" data-pj="play" aria-label="' + T('播放', 'Play') + '">' + IC.play + '</button><small id="pjVlabel"></small></div>' +
            '<div class="pj-vbar"><button type="button" class="pj-vbtn" data-pj="play" aria-label="' + T('播放', 'Play') + '">' + IC.play + '</button><input type="range" id="pjSeek" min="0" max="100" value="' + V.pct + '" aria-label="' + T('播放進度', 'Seek') + '"><span id="pjTime"></span></div></div>' +
            (dn ? '<div class="pj-mk"><span class="pj-cond ok">' + IC.ok + T('已完成', 'Completed') + '</span>' + (s.items.some(function (x) { return x !== it && x.type === 'material' && !P.itemsDone[x.id]; }) ? '<a class="btn btn-primary btn-sm" href="#pjMat">' + T('前往課程教材', 'Go to course materials') + '</a>' : '' /* 20261216 使用者指示：影片看完後下方的「下一節」不需要出現（頁尾的上一節／下一節保留）；原寫法見 .bak_20261216 */) + '</div>' : '<p class="small muted" style="margin:10px 0 0">' + T('看完影片即完成。', 'Finish the video to complete this item.') + '</p>') + '</div>';
        } else if (it.type === 'material') {
          var f = materialFile(C, V.ci, V.si);
          h += '<div class="card"><div class="pj-file">' + IC.file + '<div><b>' + esc(f.name) + '</b><small>' + f.fmt + T('・' + f.pages + ' 頁', { en: ' · ' + f.pages + ' pages', ja: '・' + f.pages + 'ページ' }) + '</small></div><button type="button" class="btn btn-outline btn-sm" data-pj="hread" style="display:inline-flex;align-items:center;gap:6px">' + IC.book + T('閱讀', 'Read') + '</button></div>' +
            '<div class="pj-mk">' + (dn ? '<span class="pj-cond ok">' + IC.ok + T('已完成', 'Completed') + '</span>' : '<button type="button" class="btn btn-outline btn-sm" data-pj="mark" data-it="' + ii + '">' + T('標記為已完成', 'Mark as completed') + '</button>') +
            '<span class="small muted">' + T('教材讀完後請自行標記完成。', 'Mark the handout as completed after you read it.') + '</span></div></div>';
        } else {
          h += '<div class="card"><div class="pj-mk" style="margin-top:0">' + (dn ? '<span class="pj-cond ok">' + IC.ok + T('已完成', 'Completed') + '</span>' : '<button type="button" class="btn btn-outline btn-sm" data-pj="mark" data-it="' + ii + '">' + T('標記為已完成', 'Mark as completed') + '</button>') + '</div></div>';
        }
      });
      if (pch.quiz && V.si === ch.sections.length - 1) { h += cqCardHtml(pch.quiz); } /* 20261216 使用者指示：章末單元測驗放在該章最後一節的教材下方 */
      h += '<div class="pj-sv-secs"><div class="section-title">' + esc(T(ch.zh, ch.en)) + T('・各節', ' · Sections') + '</div><div class="card">' + ch.sections.map(function (x, si) {
        var p2 = pch.sections[si], fin = p2.done >= p2.total, cur = si === V.si;
        return '<div class="pj-lesson' + (cur ? ' cur' : '') + '" data-pj="sec" data-ci="' + V.ci + '" data-si="' + si + '"><span>' + esc(T(x.zh, x.en)) + '</span><span class="badge ' + (fin ? 'badge-ok' : (cur ? 'badge-info' : 'badge-muted')) + '">' + (fin ? T('已完成', 'Done') : (cur ? T('目前這節', 'Current') : p2.done + '／' + p2.total)) + '</span></div>';
      }).join('') + '</div></div>';
      h += '<div class="pj-foot">' + (prev ? '<button type="button" class="btn btn-outline" data-pj="go" data-ci="' + prev.ci + '" data-si="' + prev.si + '">' + IC.back + T('上一節', 'Previous section') + '</button>' : '<button type="button" class="btn btn-outline" data-pj="back">' + IC.back + T('返回課程內容', 'Back to course') + '</button>') +
        (nx ? '<button type="button" class="btn btn-primary" data-pj="go" data-ci="' + nx.ci + '" data-si="' + nx.si + '">' + T('下一節', 'Next section') + IC.next + '</button>' : '<button type="button" class="btn btn-primary" disabled>' + T('已是最後一節', 'Last section') + '</button>') + '</div>';
      return '<div class="pj-sv"><div>' + h + '</div>' + tocHtml(C, P) + '</div>';
    }
    /* 20261216 使用者指示：影音課程章末單元測驗（範例 L0）。課程內容列一行、該章最後一節下方放測驗卡；點了開滿版作答（同教室頁單元測驗，內容沿用線上測驗頁嵌入模式），交卷或關閉後回到原畫面並更新進度 */
    function cqCardHtml(q) {
      var btn = q.passed ? '<button type="button" class="btn btn-outline btn-sm" data-pj="cquiz" data-q="' + q.id + '" data-v="result">' + T('查看成績', 'View score') + '</button><button type="button" class="btn btn-outline btn-sm" data-pj="cquiz" data-q="' + q.id + '" data-v="drill">' + T('再考一次', 'Retake') + '</button>'
        : '<button type="button" class="btn btn-primary btn-sm" data-pj="cquiz" data-q="' + q.id + '">' + (q.done ? T('再考一次', 'Retake') : T('開始測驗', 'Start quiz')) + '</button>';
      return '<div class="section-title" id="pjQuiz">' + T('單元測驗', 'Unit quiz') + '</div><div class="card"><div class="pj-file">' + ICT.quiz + '<div><b>' + esc(T(q.zh, q.en)) + '</b><small>' + T('限時 ' + q.timeLimit + ' 分鐘・' + q.passScore + ' 分及格・可重複作答', { en: q.timeLimit + '-minute limit · pass mark ' + q.passScore + ' · retakes allowed', ja: '制限時間 ' + q.timeLimit + ' 分・' + q.passScore + ' 点で合格・再受験可' }) + '</small></div><div class="pj-qbtns">' + btn + '</div></div>' +
        '<div class="pj-mk">' + (q.passed ? '<span class="pj-cond ok">' + IC.ok + T('已完成', 'Completed') + '</span><span class="small muted">' + cqMeta(q) + '</span>' : '<span class="small muted">' + (q.done ? T('最佳 ' + q.score + ' 分，未達 ' + q.passScore + ' 分，可再考一次。', { en: 'Best score ' + q.score + ' — below the pass mark of ' + q.passScore + '. You can retake it.', ja: '最高 ' + q.score + ' 点で ' + q.passScore + ' 点に届いていません。再受験できます。' }) : T('測驗達 ' + q.passScore + ' 分才算完成。', { en: 'Score ' + q.passScore + ' or higher to complete this item.', ja: q.passScore + ' 点以上で完了になります。' })) + '</span>') + '</div></div>';
    }
    function openVodQuiz(qid, v) {
      var q = vodQuizzes(u.rid).filter(function (x) { return x.id === qid; })[0]; if (!q) { return; }
      var nm = T(q.zh, q.en), was = q.passed, ov = document.createElement('div'); ov.className = 'pj-qov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', nm);
      ov.innerHTML = '<iframe src="m11_quiz.html?type=course&course=' + encodeURIComponent(qid) + (v === 'result' ? '&view=result' : (v === 'drill' ? '&drill=1' : '')) + '&from=vod&embed=1" title="' + esc(nm) + '"></iframe>';
      document.body.appendChild(ov); document.body.style.overflow = 'hidden';
      var answering = false;
      function close(force) {
        if (!force && answering && !g.confirm(T('測驗還沒交卷，關閉後本次作答不會保留。確定要關閉嗎？', 'You have not submitted. Your answers will be lost. Close anyway?'))) { return; }
        g.removeEventListener('message', onMsg); document.removeEventListener('keydown', onKey); ov.remove(); document.body.style.overflow = ''; draw();
        var nq = vodQuizzes(u.rid).filter(function (x) { return x.id === qid; })[0]; if (!was && nq && nq.passed) { pjToast(T('已完成：', 'Completed: ') + nm); }
      }
      function onMsg(e) { var d = e.data || {}; if (!d.tliQuiz) { return; } if (d.type === 'answering') { answering = true; } if (d.type === 'done') { answering = false; } if (d.type === 'close') { close(true); } }
      function onKey(e) { if (e.key === 'Escape') { close(false); } }
      g.addEventListener('message', onMsg); document.addEventListener('keydown', onKey);
      var fr = ov.querySelector('iframe'); fr.onload = function () { try { fr.focus(); } catch (e) {} };
    }
    /* 右側章節索引：整門課的章 › 節，標示目前這節與已完成的節（BugSmash #8） */
    function tocHtml(C, P) {
      return '<nav class="pj-toc" aria-label="' + T('單元索引', 'Course outline') + '"><h3>' + T('單元索引', 'Course outline') + '</h3>' + C.chapters.map(function (ch, ci) {
        return '<div class="pj-toc-ch">' + esc(T(ch.zh, ch.en)) + '</div>' + ch.sections.map(function (x, si) {
          var p2 = P.chapters[ci].sections[si], fin = p2.done >= p2.total, cur = ci === V.ci && si === V.si;
          return '<div class="pj-toc-s' + (cur ? ' cur' : '') + (fin ? ' fin' : '') + '" data-pj="sec" data-ci="' + ci + '" data-si="' + si + '"' + (cur ? ' aria-current="true"' : '') + '><i>' + (fin ? IC.ok : IC.circ) + '</i><span>' + esc(T(x.zh, x.en)) + '</span></div>';
        }).join('') + (P.chapters[ci].quiz ? (function (q) { return '<div class="pj-toc-s' + (q.passed ? ' fin' : '') + '" data-pj="cquiz" data-q="' + q.id + '"' + (q.passed ? ' data-v="result"' : '') + '><i>' + (q.passed ? IC.ok : IC.circ) + '</i><span>' + T('單元測驗', 'Unit quiz') + '</span></div>'; })(P.chapters[ci].quiz) : ''); /* 20261216：章末單元測驗 */
      }).join('') + '</nav>';
    }
    /* 電子書閱讀畫面的音檔播放（示範：計時器推進進度，時長為示範值） */
    var at = null;
    function readerAudio() { var R = u._reader, r = R && resOf(u, R.rid), b = r && bookById(r.bookId); return b ? (bookAudios(b)[R.ai] || null) : null; }
    function stopAud() { if (at) { clearInterval(at); at = null; } if (u._reader) { u._reader.playing = false; } }
    function aUpdate() {
      var R = u._reader, a = readerAudio(); if (!R || !a) { return; }
      var tot = audioLen(a), sk = box.querySelector('#pjAseek'), tm = box.querySelector('#pjAtime'), bt = box.querySelector('[data-pj="aplay"]');
      if (sk) { sk.value = R.apct; } if (tm) { tm.textContent = mmss(tot * R.apct / 100) + ' / ' + mmss(tot); }
      if (bt) { bt.innerHTML = R.playing ? IC.pause : IC.play; bt.setAttribute('aria-label', R.playing ? T('暫停', 'Pause') : T('播放', 'Play')); }
    }
    function aToggle() {
      var R = u._reader; if (!R || !readerAudio()) { return; }
      if (R.playing) { stopAud(); aUpdate(); return; }
      if (R.apct >= 100) { R.apct = 0; }
      R.playing = true; aUpdate();
      at = setInterval(function () { R.apct = Math.min(100, R.apct + 2); if (R.apct >= 100) { stopAud(); } aUpdate(); }, 300);
    }
    function draw() {
      if (V) { stopVid(); box.innerHTML = sectionHtml(); vidUpdate(); }
      else if (u._reader) { box.innerHTML = readerHtml(u); aUpdate(); var th = box.querySelector('.pj-th.on'); if (th && th.scrollIntoView) { th.parentNode.scrollTop = th.offsetTop - th.parentNode.offsetTop - 60; } }
      else if (u._book) { box.innerHTML = bookHtml(u); }
      else { box.innerHTML = pjBuild(kind, u); if (box.querySelector('#pjCourseMat')) { materialsMount(box.querySelector('#pjCourseMat'), CLASS_MAT_CID, [], { bare: true, note: T('整門課共用的上課教材；電子書線上閱讀，其他素材線上播放或查看，不提供下載。', 'Course-wide class materials. E-books are read online; other materials are played or viewed online. Downloads are not available.') /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */, fullscreen: true }); } if (kind === 'm03' && g.TLI_LCAL) { g.TLI_LCAL.mount(box.querySelector('#lcRoot'), u); } }
      var tt = document.querySelector('.topbar-title'); if (tt) { tt.removeAttribute('data-i18n'); tt.removeAttribute('data-en'); tt.textContent = T(titles[kind][0], { en: titles[kind][1], ja: titles[kind][2] }); }
    }
    function setAllOpen(on) {
      var C = courseById(u._cid); u._open = {};
      C.chapters.forEach(function (ch) { u._open[ch.id] = on; ch.sections.forEach(function (s) { u._open[s.id] = on; }); });
      draw();
    }
    /* 深連結：?course=<課程id> 直接開該課程內容（學習儀表板「繼續學習」使用） */
    if (kind === 'm23') { var qpl = qs('plan'); if (qpl && planCourses(u).some(function (c) { return c.key === qpl; })) { u._plan = qpl; } } /* 20261211：我的方案點課程直接開課程頁 */
    if (kind === 'm08') { var qc = qs('course'); if (qc && COURSES.some(function (c) { return c.id === qc; })) { u._cid = qc; } }
    /* 20261216 依 1215 會議：學期班課堂頁「觀看補充影片」帶 ?wk=W0n，直接開影音課程對應週次的那一節 */
    if (kind === 'm08' && u._cid && qs('wk')) { var qwk = qs('wk'), qC = courseById(u._cid), qhit = null; qC.chapters.forEach(function (ch, a) { ch.sections.forEach(function (s, b) { if (s.wk === qwk) { qhit = [a, b]; } }); }); if (qhit) { V = { cid: u._cid, ci: qhit[0], si: qhit[1], pct: 0, playing: false }; var qvi = qC.chapters[qhit[0]].sections[qhit[1]].items.filter(function (it) { return it.type === 'video'; })[0]; if (qvi && progress(u.rid, u._cid).itemsDone[qvi.id]) { V.pct = 100; } } }
    draw();
    if (g.TLI_I18N && g.TLI_I18N.onRefresh) { g.TLI_I18N.onRefresh(draw); }
    box.addEventListener('input', function (e) { if (u._reader && e.target && e.target.id === 'pjAseek') { u._reader.apct = +e.target.value; aUpdate(); } });
    box.addEventListener('change', function (e) { /* 20261215 我的課程篩選（類別、等級） */
      var pf = e.target && e.target.getAttribute && e.target.getAttribute('data-pf'); if (!pf) { return; }
      var PF_KEY = { grp: '_pgrp', lv: '_plv', pl: '_ppl', vpl: '_vpl', vst: '_vst' }; /* 20261215：加方案（我的課程）、方案與狀態（影音學習） */
      if (PF_KEY[pf]) { u[PF_KEY[pf]] = e.target.value; draw(); }
    });
    /* 選音檔：跳到該音檔在目前版本的起始頁（4.8 TM-8），播放從頭開始 */
    box.addEventListener('change', function (e) {
      if (!u._reader || !e.target || !e.target.classList.contains('pj-aud')) { return; }
      stopAud(); var R = u._reader; R.ai = +e.target.value; R.apct = 0;
      var a = readerAudio(), pg = a && (a.pages || {})[R.ver]; if (pg) { R.page = pg; }
      draw();
    });
    box.addEventListener('input', function (e) { if (V && e.target && e.target.id === 'pjSeek') { V.pct = +e.target.value; if (V.pct >= 95 && V.pct < 100) { V.pct = 100; } if (V.pct >= 100) { stopVid(); doneItem(vidItem()); } else { vidUpdate(); } } });
    box.addEventListener('keydown', function (e) { /* 20261202：課程卡片、單元標題用鍵盤操作 */
      if (e.key !== 'Enter' && e.key !== ' ') { return; }
      var el = e.target && e.target.closest ? e.target.closest('[data-pj="plan"],[data-pj="ptog"],[data-pj="ppast"]') : null; if (!el || el !== e.target) { return; }
      e.preventDefault(); el.click();
    });
    box.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-pj]') : null; if (!el) { return; }
      if ((e.composedPath ? e.composedPath() : []).some(function (n) { return n.id === 'pjCourseMat'; })) { return; } /* 課程教材區由 materialsMount 自己處理點擊 */
      var a = el.getAttribute('data-pj');
      if (a === 'course') { u._cid = el.getAttribute('data-c'); u._open = {}; u._book = null; u._reader = null; draw(); window.scrollTo(0, 0); }
      else if (a === 'resume') { var cid = el.getAttribute('data-c'), it = nextOpenItem(u.rid, cid); if (it) { openSection(cid, it.ci, it.si); } }
      else if (a === 'calsync') { calSyncRun(); draw(); } /* 20261214 #103 */
      else if (a === 'courses') { u._cid = null; u._book = null; u._reader = null; draw(); window.scrollTo(0, 0); }
      /* 電子書：教材資源「閱讀」→ 電子書頁 →（選輔助語言）閱讀畫面 */
      else if (a === 'book') { u._book = { rid: el.getAttribute('data-r'), script: null }; u._reader = null; draw(); window.scrollTo(0, 0); }
      else if (a === 'bookback') { u._book = null; draw(); var rt = [].filter.call(box.querySelectorAll('.section-title'), function (x) { return x.textContent === T('教材資源', 'Course resources'); })[0]; if (rt) { rt.scrollIntoView(); } }
      else if (a === 'bscript') { u._book.script = el.getAttribute('data-s'); draw(); }
      else if (a === 'mp3all') { var bb = bookById((resOf(u, u._book.rid) || {}).bookId); pjToast(T('示範：下載全部 ' + (bb.audios || []).length + ' 個 MP3 錄音檔', { en: 'Demo: downloading all ' + (bb.audios || []).length + ' MP3 files', ja: 'デモ：MP3音声' + (bb.audios || []).length + '件をすべてダウンロード中' })); }
      else if (a === 'read') { u._reader = { rid: u._book.rid, ver: el.getAttribute('data-v'), page: 1, ai: 0, apct: 0, playing: false }; draw(); window.scrollTo(0, 0); }
      else if (a === 'readerback') { stopAud(); u._reader = null; draw(); window.scrollTo(0, 0); }
      else if (a === 'pg') { u._reader.page = +el.getAttribute('data-p'); draw(); }
      else if (a === 'pgprev') { u._reader.page = Math.max(1, u._reader.page - 1); draw(); }
      else if (a === 'pgnext') { u._reader.page += 1; draw(); }
      else if (a === 'aplay') { aToggle(); }
      /* 20261202 我的學習計劃：課程卡片 → 課程頁；課程大綱單元收合 */
      else if (a === 'ppast') { var pp = el.parentNode, on3 = pp.classList.toggle('open'); el.setAttribute('aria-expanded', on3); u._ppast = on3; }
      else if (a === 'plan') { if (e.target.closest('a')) { return; } u._plan = el.getAttribute('data-k'); u._popen = {}; draw(); window.scrollTo(0, 0); }
      else if (a === 'pview') { u._pview = el.getAttribute('data-v'); draw(); }
      else if (a === 'plans') { u._plan = null; draw(); window.scrollTo(0, 0); }
      else if (a === 'ptog') { var pu = el.parentNode, on = pu.classList.toggle('open'); el.setAttribute('aria-expanded', on); u._popen = u._popen || {}; u._popen[pu.getAttribute('data-id')] = on; }
      else if (a === 'pall') { var on2 = el.getAttribute('data-on') === '1'; u._popen = u._popen || {}; box.querySelectorAll('.pj-pu').forEach(function (x) { x.classList.toggle('open', on2); x.querySelector('.pj-pu-h').setAttribute('aria-expanded', on2); u._popen[x.getAttribute('data-id')] = on2; }); }
      else if (a === 'tog') { var p = el.parentNode; p.classList.toggle('open'); u._open = u._open || {}; u._open[el.getAttribute('data-id')] = p.classList.contains('open'); }
      else if (a === 'expandall') { setAllOpen(true); }
      else if (a === 'collapseall') { setAllOpen(false); }
      else if (a === 'sec' || a === 'go') { openSection(V ? V.cid : u._cid, +el.getAttribute('data-ci'), +el.getAttribute('data-si')); }
      else if (a === 'cquiz') { openVodQuiz(el.getAttribute('data-q'), el.getAttribute('data-v')); } /* 20261216 影音課程單元測驗 */
      else if (a === 'back') { closeSection(); }
      else if (a === 'play') { playToggle(); }
      else if (a === 'dl') { var fl = materialFile(curC(), V.ci, V.si); downloadBlob(fl.name, handoutPdf(fl)); pjToast(T('已下載 ', 'Downloaded ') + fl.name); }
      /* 20261215 使用者指示：大部分教材不能下載，節頁的課程教材按鈕改「閱讀」：置中彈窗內線上開啟教材（示意 PDF） */
      else if (a === 'hread') { openHandout(materialFile(curC(), V.ci, V.si)); }
      else if (a === 'resdl' || a === 'resplay' || a === 'resview') { /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */
        var rid = el.getAttribute('data-r'), rr = courseResources(courseById(u._cid)).filter(function (x) { return x.id === rid; })[0]; if (!rr) { return; }
        if (a === 'resdl') { pjToast(T('示範：下載 ', 'Demo: downloading ') + T(rr.zh, rr.en || rr.zh)); } else { resOpen(rr); } /* 可下載的素材才有下載鈕 */
      }
      else if (a === 'mark') { doneItem(curSec().items[+el.getAttribute('data-it')]); }
      else if (a === 'save') { pjToast(T('已儲存', 'Saved')); }
      else if (a === 'logout') { setSS({}); location.href = '../公開網站/p01_home.html'; }
    });
  }
  function pjNav(u) {
    /* [改連到的頁, 繁中, 英文, 日文]；文字交給 xl() 依語系切換（2026-11-19：原本寫死，切換語系後停在中文） */
    /* 20261125 使用者指示：選單「Mandarin Lounge」改為「預約與報名」（同 1B 一般學員），頁內分頁一階段只顯示 Mandarin Lounge（m14） */
    var map = { 'm02_booking.html': ['m14_chat_booking.html', '預約與報名', 'Book & Enroll', '予約・申込'], 'm03_schedule.html': [null, '學習行事曆', 'Learning Schedule', '学習カレンダー'], 'm04_course_detail.html': [null, '我的方案', 'My Program', 'マイプラン'], 'm08_self_paced.html': [null, '影音學習', 'Video Learning', '動画学習'], 'm18_learning_dashboard.html': [null, '學習儀表板', 'Learning Dashboard', '学習ダッシュボード'] };
    document.querySelectorAll('.side-nav a.side-link, .bottom-nav a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      /* 成績單、證書、我的（個人資料）屬一階段 B，1A 專案合作學員不顯示 */
      if (/m06_renew|m13_checkout|m19_certificates|m20_transcripts|m07_profile/.test(href)) { a.style.display = 'none'; return; }
      Object.keys(map).forEach(function (k) {
        if (href.indexOf(k) < 0) { return; }
        var sp = a.querySelector('span'); if (sp) { sp.removeAttribute('data-i18n'); sp.setAttribute('data-en', map[k][2]); sp.setAttribute('data-ja', map[k][3]); sp.dataset.zh = map[k][1]; sp.textContent = T(map[k][1], { en: map[k][2], ja: map[k][3] }); }
        if (map[k][0]) { a.setAttribute('href', map[k][0]); }
      });
    });
    /* 20261126 使用者指示：側欄「我的課程」下方新增「線上測驗」（獨立選單，內容＝原本「我的課程 › 線上測驗」m11）。手機下方選單格數有限，未加 */
    var mc = document.querySelector('.side-nav a.side-link[href*="m08_self_paced"]');
    if (mc && !document.querySelector('.side-nav a[data-pj-quiz]')) {
      var qa = document.createElement('a'); qa.className = 'side-link'; qa.href = 'm11_quiz.html'; qa.setAttribute('data-pj-quiz', '1');
      qa.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6"/><path d="M9 12l2 2 4-4"/></svg><span data-i18n="m11.title">' + T('線上測驗', { en: 'Online Tests', ja: 'オンラインテスト' }) + '</span>';
      mc.parentNode.insertBefore(qa, mc.nextSibling);
      /* 20261211 使用者指示（與客戶討論後）：側欄、手機底部選單新增「我的課程」（m23），放在「影音學習」前面；原「我的課程」（影音）改名「影音學習」，圖示改播放符號與課程區分 */
      var PLAY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg>';
      document.querySelectorAll('.side-nav a.side-link[href*="m08_self_paced"], .bottom-nav a[href*="m08_self_paced"]').forEach(function (vl) {
        if (vl.parentNode.querySelector('a[data-pj-courses]')) { return; }
        var ca = vl.cloneNode(true); ca.setAttribute('href', 'm23_my_courses.html'); ca.setAttribute('data-pj-courses', '1'); ca.classList.remove('active');
        var cs2 = ca.querySelector('span'); if (cs2) { cs2.removeAttribute('data-i18n'); cs2.setAttribute('data-en', 'My Courses'); cs2.setAttribute('data-ja', 'マイコース'); cs2.dataset.zh = '我的課程'; cs2.textContent = T('我的課程', { en: 'My Courses', ja: 'マイコース' }); }
        if (/m23_my_courses\.html/.test(g.location.pathname)) { ca.classList.add('active'); }
        vl.parentNode.insertBefore(ca, vl);
        var sv = vl.querySelector('svg'); if (sv) { sv.outerHTML = PLAY; }
      });
      if (/m11_quiz\.html/.test(g.location.pathname)) { mc.classList.remove('active'); qa.classList.add('active'); var seg = document.querySelector('.nav-segment'); if (seg) { seg.style.display = 'none'; } }
    }
    /* 20261211 使用者指示：依學生使用情境調整選單順序＝首頁、我的課程、學習行事曆、預約與報名、影音學習、線上測驗、學習儀表板、我的方案。
       做法：把這幾個連結依新順序放回它們原本佔的位置，其他（隱藏的成績單、證書等）不動；側欄與手機底部選單都套用 */
    /* 20261215 使用者指示（BugSmash #5，選 A 方案）：學習儀表板移到上一區＝首頁、我的課程、學習行事曆、學習儀表板；下一區＝預約與報名、影音學習、線上測驗；我的方案、回官網在最下面 */
    var ORDER = ['m01_home', 'm23_my_courses', 'm03_schedule', 'm18_learning_dashboard', 'm14_chat_booking|m02_booking', 'm08_self_paced', 'm11_quiz', 'm04_course_detail'];
    ['.side-nav', '.bottom-nav'].forEach(function (sel) {
      var box = document.querySelector(sel); if (!box) { return; }
      var links = Array.prototype.slice.call(box.querySelectorAll(':scope > a')), slots = [], items = [];
      links.forEach(function (a) {
        var h = a.getAttribute('href') || '';
        for (var i = 0; i < ORDER.length; i++) { if (new RegExp(ORDER[i]).test(h)) { items.push({ a: a, k: i }); return; } }
      });
      items.forEach(function (it) { var ph = document.createComment('s'); it.a.parentNode.insertBefore(ph, it.a); slots.push(ph); });
      items.slice().sort(function (x, y) { return x.k - y.k; }).forEach(function (it, i) { slots[i].parentNode.insertBefore(it.a, slots[i]); });
      slots.forEach(function (ph) { ph.parentNode.removeChild(ph); });
    });
    pjNavSections();
  }
  /* 20261215 使用者指示（BugSmash #5，選 A 方案，Audrey：首頁、我的課程、學習行事曆、學習儀表板一區，預約、測驗、影音、活動依學習方式另一區）：
     側欄加分區標題「學習總覽」「學習方式」，我的方案前加分隔線。標題只是文字，選單維持全部展開、不做收合。手機底部選單不加標題。英文、日文標題為暫譯（待確認）
     20261215 使用者指示：「學習方式」改名「學習活動」；首頁移到標題外面（放最上面、不屬於任何分區），「學習總覽」標題改放在我的課程上方 */
  function pjNavSections() {
    var nav = document.querySelector('.side-nav'); if (!nav || nav.querySelector('[data-pj-sec]')) { return; }
    if (!document.getElementById('pjNavSecCss')) { var st = document.createElement('style'); st.id = 'pjNavSecCss'; st.textContent = '.pj-nav-sec{font-size:12px;font-weight:600;color:#667085;letter-spacing:.04em;padding:14px 12px 4px;}.pj-nav-hr{border:0;border-top:1px solid #E4E7EC;margin:10px 12px;}'; document.head.appendChild(st); }
    function lab(zh, en, ja) { var d = document.createElement('div'); d.className = 'pj-nav-sec'; d.setAttribute('data-pj-sec', '1'); d.setAttribute('data-en', en); d.setAttribute('data-ja', ja); d.dataset.zh = zh; d.textContent = T(zh, { en: en, ja: ja }); return d; }
    var first = nav.querySelector('a.side-link[href*="m23_my_courses"]'), book = nav.querySelector('a.side-link[href*="m14_chat_booking"], a.side-link[href*="m02_booking"]'), plan = nav.querySelector('a.side-link[href*="m04_course_detail"]');
    if (first) { first.parentNode.insertBefore(lab('學習總覽', 'Learning Overview', '学習の概要'), first); }
    if (book) { book.parentNode.insertBefore(lab('學習活動', 'Learning Activities', '学習活動'), book); }
    if (plan) { var hr = document.createElement('hr'); hr.className = 'pj-nav-hr'; hr.setAttribute('data-pj-sec', '1'); plan.parentNode.insertBefore(hr, plan); }
  }
  /* 側欄拿掉「我的」後，登出改放右上帳號選單（選單會隨語系重繪，故在開啟時補上） */
  function pjAcctLogout() {
    document.addEventListener('click', function (e) {
      if (!e.target.closest || !e.target.closest('#acctBtn')) { return; }
      setTimeout(function () {
        var p = document.getElementById('acctPanel'); if (!p || p.querySelector('[data-pj-logout]')) { return; }
        var a = document.createElement('a'); a.href = 'javascript:void(0)'; a.setAttribute('data-pj-logout', '1'); a.textContent = T('登出', 'Sign out');
        a.style.cssText = 'display:block;padding:7px 14px;color:#101828;text-decoration:none;border-top:1px solid #E4E7EC';
        a.onclick = function () { setSS({}); location.href = '../公開網站/p01_home.html'; };
        p.appendChild(a);
      }, 0);
    }, true);
  }
  function projectMember() {
    var u = me(); if (u.mode !== 'project') { return; }
    pjNav(u); pjAcctLogout();
    var m = /(m0[2-478]|m23)_[^\/]*\.html/.exec(g.location.pathname);
    if (m && /^m(02|03|04|07|08|23)$/.test(m[1])) { pjMount(m[1], u); }
  }

  /* 20261125：班級上課課表（示意）。原在教師端 _teaching_cal.js，學員首頁「學習資源」與「我的課表」也要顯示實體課（使用者 2026-11-25），改放這裡共用。
     依據：使用者 20261125 指示 Section B 每週三 09:00–12:00、一堂 3 小時、共 20 週（2/3 起）；Section A、Chinese 201 的時間與教室為示意；
     第 5、13 堂改線上為教師端示意（地點依堂次設定）。專案主檔沒有班級上課時間欄位（待確認）。時間為學校當地時間（亞利桑那 UTC-7）。
     老師請假：示意一筆（Section B 第 10 堂停課，4/9 補課），另讀教師端行事曆存的請假（localStorage tli_t15_cal_v1 的 tl），兩端一致。 */
  var CLASS_N = 20;
  /* 20261217 使用者指示：一階段 A 學期班沒有線上堂次——1A 檢視 Section B 第 5、13 堂維持實體，Chinese 201 也改實體上課（教室沿用 Language Hall 204，示意）；
     一階段 B 以後仍保留原本的線上示意（第 5、13 堂、Chinese 201 線上班），是否有線上堂次未定。 */
  var CLASS_ONLINE_ON = !g.TLI_PHASE || g.TLI_PHASE.atLeast('1B');
  var CLASS_SCHED = {
    pcl2: { first: '2027-02-03', start: '09:00', end: '12:00', mode: 'onsite', room: 'Language Hall 204', online: CLASS_ONLINE_ON ? [5, 13] : [] },
    pcl1: { first: '2027-02-01', start: '09:00', end: '12:00', mode: 'onsite', room: 'Language Hall 108', online: [] },
    pcl3: { first: '2027-02-04', start: '13:00', end: '16:00', mode: CLASS_ONLINE_ON ? 'online' : 'onsite', room: CLASS_ONLINE_ON ? '' : 'Language Hall 204', online: [] }
  };
  /* 20261130 使用者指示：老師請假放在一階段 B（SA 功能清單 R49）；1A 檢視不套用任何老師請假——示意停課（第 10 堂、04/09 補課）與教師端行事曆存的請假都不顯示，教師端、學員端一致 */
  var TLEAVE_ON = !g.TLI_PHASE || g.TLI_PHASE.atLeast('1B');
  var CLASS_SEED_TLEAVE = TLEAVE_ON ? { 'pcl2-10': { reason: '（示意）參加校內教學研習', mode: 'makeup', mdate: '2027-04-09', mstart: '09:00', mend: '12:00', at: '2027-03-01', seed: true } } : {};
  function classLeave(id) {
    if (!TLEAVE_ON) { return null; }
    var tl = null; try { tl = (JSON.parse(localStorage.getItem('tli_t15_cal_v1')) || {}).tl || null; } catch (e) { tl = null; }
    return tl && Object.prototype.hasOwnProperty.call(tl, id) ? tl[id] : (CLASS_SEED_TLEAVE[id] || null);
  }
  /* 班級堂次：{id,cid,n,date,start,end,mode,room,makeup,off,leave,orig}；leaveFn 省略＝classLeave */
  function classSessions(cid, leaveFn) {
    var s = CLASS_SCHED[cid], out = [], lf = leaveFn || classLeave; if (!s) { return out; }
    for (var n = 1; n <= CLASS_N; n++) {
      var id = cid + '-' + n, mode = s.online.indexOf(n) >= 0 ? 'online' : s.mode;
      var o = { id: id, cid: cid, n: n, date: addDays(s.first, 7 * (n - 1)), start: s.start, end: s.end, mode: mode, room: mode === 'onsite' ? s.room : '', makeup: false, off: false };
      var lv = lf(id);
      if (lv) { o.off = true; o.leave = lv; if (lv.mode === 'makeup') { out.push({ id: id + 'm', cid: cid, n: n, date: lv.mdate, start: lv.mstart, end: lv.mend, mode: mode, room: o.room, makeup: true, off: false, orig: o }); } }
      out.push(o);
    }
    return out.sort(function (a, b) { var x = a.date + a.start, y = b.date + b.start; return x < y ? -1 : (x > y ? 1 : 0); });
  }

  /* 20261125：班級點名示意（原在教師端 _teaching_cal.js 的 seedAtt）。學員學習儀表板「學習成果」的期中出席也要用（使用者 2026-11-25 選「沿用教師端示意資料」），改放這裡共用。
     已過的堂次預設已點名（示意值）；老師在教學行事曆改過的點名存在 localStorage tli_t15_cal_v1 的 att，兩端都先讀它。
     注意：docs/06 R32 專案合作「不做實體點名、出缺席」，與 11/23 會議報告範本的出席時數衝突，待確認（docs/04）。 */
  var CLASS_ORDER = ['pcl2', 'pcl1', 'pcl3'];
  /* 示意：學生已登記請假的堂次（請假資料從哪裡來尚待確認） */
  var CLASS_SEED_SLEAVE = { 'pcl1-7': ['pr03'], 'pcl2-7': ['pr13'], 'pcl3-7': ['pr24'], 'pcl2-8': ['pr15'] };
  /* P 出席／L 請假／A 缺席；n＝堂次、i＝學員在名單中的順序、ci＝班級在 CLASS_ORDER 的位置（Lounge 傳 -1、lng＝true 時不出現請假） */
  function rollSeedMark(n, i, ci, onLeave, lng) { var h = (n * 7 + i * 5 + ci * 3) % 19; return onLeave ? 'L' : (h === 0 ? 'A' : (h <= 2 ? (lng ? 'P' : 'L') : 'P')); }
  function hm2min(x) { var p = x.split(':'); return +p[0] * 60 + +p[1]; }
  /* 學員在班級實體課的出席統計（同教師端公式：出席率＝出席 ÷ 已點名堂數；出席時數＝出席堂次的時數） */
  function classAttendance(rid) {
    var r = rosterById(rid); if (!r || !CLASS_SCHED[r.classId]) { return null; }
    var cid = r.classId, ci = CLASS_ORDER.indexOf(cid), idx = students(cid).map(function (x) { return x.id; }).indexOf(rid), db = {};
    try { db = (JSON.parse(localStorage.getItem('tli_t15_cal_v1')) || {}).att || {}; } catch (e) { db = {}; }
    var c = { P: 0, L: 0, A: 0 }, hrs = 0, held = 0, sched = 0, ss = classSessions(cid).filter(function (s) { return !s.off; });
    ss.forEach(function (s) {
      var h = (hm2min(s.end) - hm2min(s.start)) / 60; sched += h;
      var v = db[s.id] ? (db[s.id][rid] || null) : ((s.makeup || s.date >= TODAY) ? null : rollSeedMark(s.n, idx, ci, (CLASS_SEED_SLEAVE[s.id] || []).indexOf(rid) >= 0, false));
      if (s.date < TODAY) { held++; }
      if (v) { c[v]++; if (v === 'P') { hrs += h; } }
    });
    var tot = c.P + c.L + c.A;
    return { c: c, tot: tot, rate: tot ? c.P / tot * 100 : null, hrs: hrs, held: held, total: ss.length, sched: sched };
  }

  /* 20261125：班級課的課綱、課前預習資料、課程教材（示意）。原在教師端 t16；學員端「進入教室」（m16 班級課模式，使用者 2026-11-25 指示實體課也要有課綱、課前準備與教材）共用同一份。
     大綱內容、預習檔名為示意，由誰設定待確認；課程教材沿用自學課程 skuC05 的教材資源，實際掛哪些教材待確認。 */
  var CLASS_MAT_CID = 'skuC05';
  /* 20261126 使用者指示：班級課第 1–20 堂依序參照後台「課程管理 › 預約 › 實體課」的 20 門課（W01–W20；共用主檔 TLI_MASTERS.onsiteSyllabus，a02 同一份）。
     超出課綱的堂次才顯示示意。英文名稱未提供，英文介面顯示同一中文。 */
  function classPlan(n) { return M.onsiteUnit ? M.onsiteUnit(n) : null; } /* 20261130 使用者指示：改接實體課「職場與生活華語（一）」第 n 單元（共用主檔 onsiteUnit） */
  /* 同一單元分上下兩堂（L2（上）／L2（下））時，標題帶出（上）（下）以便區分 */
  /* 20261130 使用者指示：前台標題＝後台單元標題（例：W01 L0 發音），不用節名稱 */
  function classPlanTitle(n) { var p = classPlan(n); return p ? T(p.title, p.titleEn || p.title) : T('（示意）第 ' + n + ' 堂課程大綱', '(Sample) Session ' + n + ' outline'); }
  function classPlanPoints(n) { var p = classPlan(n); if (p) { return (p.secs || []).slice(); } return [T('（示意）生詞與句型', '(Sample) Vocabulary & sentence patterns'), T('（示意）課文會話練習', '(Sample) Dialogue practice'), T('（示意）課堂活動與回家作業說明', '(Sample) Class activity & homework')]; }
  /* 課程設定的測驗（20261126 使用者指示：本堂課綱要包含課程設定的測驗）。測驗項目沿用學習報告（期初、階段 1、階段 2、期末）；
     期初固定第 1 堂（使用者 2026-11-26）；其餘排在第幾堂為示意：第 8、13、17 堂（期末排在 05/31 學習期間內）。學習報告的測驗日期也由此推算（同一份）。 */
  var CLASS_TESTS = { pre: 1, s1: 8, s2: 13, fin: 17 }; /* 期初＝第 1 堂（使用者 2026-11-26：期初預設為第一堂課的測驗） */
  function classTestName(k) { return { pre: T('期初測驗', 'Pre-course test'), s1: T('階段測驗 1', 'Stage test 1'), s2: T('階段測驗 2', 'Stage test 2'), fin: T('期末測驗', 'Final test') }[k]; }
  function classTestOf(n) { var k = null; Object.keys(CLASS_TESTS).forEach(function (x) { if (CLASS_TESTS[x] === n) { k = x; } }); return k; }
  /* 測驗日期＝該堂日期；該堂停課有補課時用補課日期 */
  function classTestDate(cid, k) { var n = CLASS_TESTS[k], ss = classSessions(cid).filter(function (x) { return x.n === n && !x.off; }); return ss.length ? ss[0].date : null; }
  /* 單元測驗（20261126 使用者指示 W02、W03 先上單元測驗；課綱 onsiteSyllabus[n-1].quiz）。
     作答狀況為示意：依學員在班上的順序與堂次決定已作答／未作答與分數（Ethan Walker 第 2 堂未作答、第 3 堂已作答）。 */
  function classUnitQuiz(n) { var p = classPlan(n); return p && p.quiz ? p.quiz : null; }
  /* 學員實際作答的結果（20261126：教室頁滿版視窗或線上測驗頁交卷後寫入；原型存 localStorage tli_unitquiz_v1，教師端作答人數也讀這裡） */
  var UQ_KEY = 'tli_unitquiz_v1';
  function unitQuizStore() { try { return JSON.parse(localStorage.getItem(UQ_KEY)) || {}; } catch (e) { return {}; } }
  /* 可重複作答時保留最佳一次（同 m11 刷題規則），並累計作答次數 */
  function saveUnitQuiz(rid, qid, score, spent) { var s = unitQuizStore(); s[rid] = s[rid] || {}; var o = s[rid][qid], n = (o && o.attempts || 0) + 1; s[rid][qid] = (o && o.score > score) ? { score: o.score, date: o.date, spent: o.spent, attempts: n } : { score: score, date: TODAY, spent: spent == null ? null : spent, attempts: n }; try { localStorage.setItem(UQ_KEY, JSON.stringify(s)); } catch (e) {} }
  function unitQuizState(rid, n) {
    var r = rosterById(rid); if (!r || !classUnitQuiz(n)) { return null; }
    var rec = (unitQuizStore()[rid] || {})[classUnitQuiz(n).id]; if (rec) { return { done: true, score: rec.score, date: rec.date, spent: rec.spent, attempts: rec.attempts || 1, real: true }; }
    var idx = students(r.classId).map(function (x) { return x.id; }).indexOf(rid), ss = classSessions(r.classId).filter(function (x) { return x.n === n && !x.off; })[0];
    if (!ss || ss.date >= TODAY || (idx + n) % 4 === 3 || n === 6) { return { done: false, date: ss ? ss.date : null }; } /* 20261215：第 6 堂示範測驗今天才開始，示範資料沒有作答紀錄 */
    return { done: true, score: 62 + (idx * 7 + n * 5) % 35, date: ss.date, spent: 95 + (idx * 37 + n * 23) % 150 }; /* spent＝作答秒數（示意） */
  }
  /* 20261215 使用者指示：單元測驗由老師在教室頁按「開始」開放作答，按開始時填結束時間（年月日時分，必填、沒有預設）；按「立即結束」或到了結束時間就關閉。
     學員端（教室頁、線上測驗頁）跟著連動（使用者選擇）：未開始＝不能作答；進行中＝可作答；已結束＝只能查看結果。時間為學校當地時間（亞利桑那 UTC-7）。
     原型存 localStorage tli_uqctrl_v1（key＝班級id_堂次）。示意資料：第 2 堂已結束（該堂下課時結束）、第 3 堂進行中（結束時間為今天後兩天 23:59），其他未開始。 */
  var UQC_KEY = 'tli_uqctrl_v1';
  function uqcStore() { try { return JSON.parse(localStorage.getItem(UQC_KEY)) || {}; } catch (e) { return {}; } }
  function nowLocalStr() { var d = new Date(NOW_UTC - 7 * 3600000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()); }
  function uqcSeed(cid, n) {
    var ss = classSessions(cid).filter(function (x) { return x.n === n && !x.off; })[0];
    if (n === 2 && ss) { return { state: 'closed', start: ss.date + 'T' + ss.start, end: ss.date + 'T' + ss.end }; }
    if (n === 3 && ss) { return { state: 'open', start: ss.date + 'T' + ss.start, end: addDays(TODAY, 2) + 'T23:59' }; }
    if (n === 6 && ss) { return { state: 'open', start: TODAY + 'T08:50', end: TODAY + 'T09:20', mins: 30 }; } /* 20261215 使用者指示：倒數範例＝老師今天 08:50 按開始、30 分鐘後結束 */
    return { state: 'none' };
  }
  /* 20261215 使用者再指示：未開始時有「開始」「區間設定」兩個按鈕。開始＝立即開放，結束方式選「幾分鐘後結束」（老師輸入分鐘數，是開放作答的期間，與測驗的每次作答限時分開）或指定結束時間；
     區間設定＝預先排定開始與結束時間（state 'sched'），到了開始時間自動開放、到了結束時間自動關閉，開放前可修改或取消。 */
  function ctrlCalc(r) {
    r = JSON.parse(JSON.stringify(r || { state: 'none' })); var now = nowLocalStr();
    if (r.state === 'sched' && r.start && r.start <= now) { r.state = 'open'; r.auto = true; } /* 區間開始時間到了自動開放 */
    if (r.state === 'open' && r.end && r.end <= now) { r.state = 'closed'; r.auto = true; } /* 到了結束時間自動結束 */
    return r;
  }
  function ctrlSet(key, rec) { var s = uqcStore(); s[key] = rec; try { localStorage.setItem(UQC_KEY, JSON.stringify(s)); } catch (e) {} }
  function unitQuizCtrl(cid, n) { var k = cid + '_' + n, s = uqcStore(); return ctrlCalc(Object.prototype.hasOwnProperty.call(s, k) ? s[k] : uqcSeed(cid, n)); }
  function setUnitQuizCtrl(cid, n, rec) { ctrlSet(cid + '_' + n, rec); }
  /* 期初／階段／期末測驗（使用者 20261215：也要老師開始；學員在「線上測驗 › 階段考」線上作答）。開放控制同單元測驗，key＝班級id_t_測驗代號。
     示意：期初測驗（第 1 堂）已結束（該堂下課時結束）、已有作答成績，其他未開始。題目資料尚未提供，學員作答用示範題。 */
  function classTestCtrl(cid, k) {
    var key = cid + '_t_' + k, s = uqcStore(); if (Object.prototype.hasOwnProperty.call(s, key)) { return ctrlCalc(s[key]); }
    var ss = classSessions(cid).filter(function (x) { return x.n === CLASS_TESTS[k] && !x.off; })[0];
    return ctrlCalc(k === 'pre' && ss && ss.date < TODAY ? { state: 'closed', start: ss.date + 'T' + ss.start, end: ss.date + 'T' + ss.end } : { state: 'none' });
  }
  function setClassTestCtrl(cid, k, rec) { ctrlSet(cid + '_t_' + k, rec); }
  /* 學員的期初／階段／期末測驗結果：交卷後存在 tli_unitquiz_v1（id＝ct_測驗代號，與單元測驗同一份紀錄）；期初測驗的示範成績依學員順序產生（示意） */
  function classTestState(rid, k) {
    var r = rosterById(rid); if (!r || !CLASS_TESTS[k]) { return null; }
    var rec = (unitQuizStore()[rid] || {})['ct_' + k]; if (rec) { return { done: true, score: rec.score, date: rec.date, spent: rec.spent, attempts: rec.attempts || 1, real: true }; }
    var n = CLASS_TESTS[k], ss = classSessions(r.classId).filter(function (x) { return x.n === n && !x.off; })[0];
    if (k !== 'pre' || !ss || ss.date >= TODAY) { return { done: false }; }
    var idx = students(r.classId).map(function (x) { return x.id; }).indexOf(rid);
    if ((idx + n) % 4 === 3) { return { done: false }; }
    return { done: true, score: 62 + (idx * 7 + n * 5) % 35, date: ss.date, spent: 300 + (idx * 37) % 400 };
  }
  function uqcFmt(v) { return v ? v.replace('T', ' ').replace(/-/g, '/') : ''; }
  /* 20261215 使用者指示：學員端單元測驗作答中顯示距離關閉還剩多久，每秒倒數，歸零時停用作答按鈕。
     原型的「現在」固定在 2027-03-15 09:00，倒數從開頁起算（重新整理會從頭算）。標記：[data-uq-cd]＝倒數文字，[data-uq-box] 內的 [data-uq-go]＝歸零時停用的按鈕 */
  var CD_T0 = Date.now(), cdTimer = null;
  function localUtc(s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13) + 7, +s.slice(14, 16)); }
  function quizLeftSec(end) { return Math.max(0, Math.floor((localUtc(end) - (NOW_UTC + Date.now() - CD_T0)) / 1000)); }
  function cdFmt(sec) { var d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (d ? T(d + ' 天 ', d + 'd ') : '') + (d || h ? pad(h) + ':' : '') + pad(m) + ':' + pad(s); }
  function quizCdHtml(end) { return '<span class="uq-cd" data-uq-cd="' + end + '">' + T('還剩 ', '') + '<b style="color:#B42318;font-variant-numeric:tabular-nums;">' + cdFmt(quizLeftSec(end)) + '</b>' + T(' 結束作答', ' left to answer') + '</span>'; }
  function quizCdMount() {
    if (cdTimer) { return; }
    cdTimer = setInterval(function () {
      document.querySelectorAll('[data-uq-cd]').forEach(function (el) {
        if (el.getAttribute('data-done')) { return; }
        var left = quizLeftSec(el.getAttribute('data-uq-cd')), b = el.querySelector('b'); if (b) { b.textContent = cdFmt(left); }
        if (left > 0) { return; }
        el.setAttribute('data-done', '1'); el.textContent = T('測驗已結束', 'Test closed');
        var box = el.closest('[data-uq-box]'); if (box) { box.querySelectorAll('[data-uq-go]').forEach(function (a) { var sp = document.createElement('span'); sp.className = a.className.replace('btn-primary', 'btn-outline').replace('btn-accent', 'btn-outline'); sp.setAttribute('aria-disabled', 'true'); sp.style.cssText = 'opacity:.55;cursor:not-allowed;'; sp.textContent = T('已結束', 'Closed'); a.parentNode.replaceChild(sp, a); }); }
      });
    }, 1000);
  }
  /* Mandarin Lounge 本場課綱與課前預習資料（示意）。原寫在教師端 t16；20261130 學員端 Lounge 教室改成同教師端的滿版版面（使用者指示），兩端改讀這裡同一份。內容由誰設定待確認。 */
  function loungePlanPoints() {
    return [T('（示意）暖身：主題相關的生活經驗分享', '(Sample) Warm-up: share everyday experiences on the topic'), T('（示意）主題討論：依討論題綱輪流發言', '(Sample) Discussion: take turns using the discussion guide'), T('（示意）延伸對話：小組情境練習', '(Sample) Extension: small-group role-play')];
  }
  function loungePrepItems(id, zh, en) {
    var e = en || zh;
    return [['「' + zh + '」討論題綱', '“' + e + '” discussion guide'], ['「' + zh + '」主題生詞表', '“' + e + '” topic word list']].map(function (x, i) {
      return { id: 'pre-' + id + '-' + i, type: 'material', zh: x[0], en: x[1], note: T('預習・', 'Preview · ') + typeName('material') }; });
  }
  /* 課前預習資料（20261130 使用者指示）：改讀後台「課程管理」實體課第 n 門（W0n，a02 seed_wNN）勾選「課前準備」的課程內容項目與教材資源（M.onsitePrepItems）。
     原本的「第 n 堂預習講義／生詞音檔」示意檔移除；沒有勾選任何教材的堂次顯示「本堂沒有課前準備資料」。電子書（教材）顯示「閱讀」，其他素材「下載」。 */
  function classPrepItems(s) {
    var list = M.onsitePrepItems ? M.onsitePrepItems(M.ONSITE_WL1 || 'seed_wl1', s.n) /* 20261130 改接新課程第 n 單元 */ : [];
    return list.map(function (x) {
      if (x.kind === 'book') { return { id: 'pre-' + s.id + '-' + x.id, kind: 'book', bookId: x.bookId }; }
      var sec = classItemSec(s.n, x.id); /* 20261216 使用者指示（本堂內容方案 A）：已分在「課前準備」段，副標不再寫「預習」，只留類型；一堂有兩節以上時加節名稱 */
      return { id: 'pre-' + s.id + '-' + x.id, type: x.type, zh: x.zh, en: x.en || x.zh, dl: x.dl /* 20261216 */, note: typeName(x.type) + (sec ? '・' + sec : '') }; });
  }
  /* 20261216 使用者指示（方案 A）：教室頁「本堂內容」依時間分三段——課前準備 → 上課教材 → 測驗與補充，每個素材只列一次。學員端 m16、教師端 t16 共用。
     上課教材＝本堂單元（含各節）沒勾課前準備的素材；節名稱只在「主題」列出一次，一堂有兩節以上時才在素材副標加節名稱 */
  function classSecNames(n) { return classUnitGroups(n).filter(function (g) { return g.no; }).map(function (g) { return T(g.zh, g.en || g.zh); }); }
  function classItemSec(n, id) {
    var gs = classUnitGroups(n).filter(function (g) { return g.no; }); if (gs.length < 2) { return ''; }
    var hit = gs.filter(function (g) { return g.items.some(function (it) { return it.id === id; }); })[0]; return hit ? T(hit.zh, hit.en || hit.zh) : '';
  }
  function classLessonItems(s) {
    return classUnitItems(s.n).filter(function (it) { return it.kind !== 'quiz' && !it.prep; }).map(function (it) { var sec = classItemSec(s.n, it.id); return { id: 'ls-' + s.id + '-' + it.id, type: it.type, zh: it.zh, en: it.en || it.zh, note: typeName(it.type) + (sec ? '・' + sec : '') }; });
  }
  /* 「測驗與補充」段的補充影片列（影音學習），版面同素材列 */
  /* 20261216 使用者指示：學期班第 n 堂的補充影片（影音課程 skuC05 中週次 wk＝W0n 的節）。教室頁「補充教材」段與我的課程「課程大綱」共用；沒有對應節回 null */
  function classVid(n) {
    var wk = 'W' + ('0' + n).slice(-2), C = COURSES.filter(function (c) { return c.id === 'skuC05'; })[0], hit = null;
    if (!C) { return null; }
    C.chapters.forEach(function (ch) { ch.sections.forEach(function (s) { if (s.wk === wk) { hit = { wk: wk, ch: ch, s: s, href: 'm08_self_paced.html?course=skuC05&amp;wk=' + wk }; } }); });
    return hit;
  }
  /* 20261217 使用者指示：教師端的補充教材——列影音學習對應的節名稱，底下列這一節後台的全部教材（之後加了其他類型也會跟著列）；影片可「播放」、講義等素材可「查看」；
     該章最後一節有章末單元測驗時只列名稱（老師端的「查看題目」接的是學期班測驗，影音課程測驗接不上）；不顯示全班完成人數。
     教師教室頁（t16）「本堂內容」與我的班級（t08）「課程大綱」共用。學員端維持「補充影片」一列（使用者 2026-12-17：學員端先不動） */
  var CV_CSS = '.cv-sec{font-size:12.5px;color:var(--c-muted);margin-top:4px}.cv-blk .pj-file{padding:8px 0}.cv-sec+.pj-file{border-top:none}.cv-blk .pj-file>svg{width:18px;height:18px}.cv-blk .pj-file small{display:block;font-size:12px;color:var(--c-muted)}';
  function classVidTeacherHtml(n) {
    var hit = classVid(n); if (!hit) { return ''; }
    var C = courseById('skuC05'), ci = C.chapters.indexOf(hit.ch), si = hit.ch.sections.indexOf(hit.s), secNm = T(hit.s.zh, hit.s.en || hit.s.zh);
    var rows = (hit.s.items || []).map(function (it, ii) {
      var nm = T(it.zh, it.en || it.zh), tn = typeName(it.type), play = it.type === 'video' || it.type === 'audio';
      return '<div class="pj-file">' + (ICT[it.type] || IC.file) + '<div><b>' + esc(nm) + '</b>' + (tn && tn !== nm ? '<small>' + esc(tn) + '</small>' : '') + '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-cv="' + (play ? 'play' : 'view') + '" data-ci="' + ci + '" data-si="' + si + '" data-ii="' + ii + '" style="display:inline-flex;align-items:center;gap:6px;flex:none">' + (play ? IC.play + T('播放', 'Play') : IC.eye + T('查看', 'View')) + '</button></div>';
    }).join('');
    var q = si === hit.ch.sections.length - 1 ? chQuiz(hit.ch) : null;
    if (q) { rows += '<div class="pj-file">' + ICT.quiz + '<div><b>' + esc(T(q.zh, q.en)) + '</b><small>' + T('單元測驗', 'Unit quiz') + '</small></div>' +
      '<button type="button" class="btn btn-outline btn-sm" data-cv="quiz" data-ci="' + ci + '" style="flex:none">' + T('查看題目', 'View questions') + '</button></div>'; } /* 20261217 使用者指示：老師也要能看測驗內容，照教室頁 W03 的做法（題目尚未提供時顯示說明） */
    return '<div class="cv-blk" data-cvn="' + n + '"><div class="cv-sec">' + T('影音學習・', 'Video learning · ') + esc(secNm) + '</div>' + rows + '</div>';
  }
  /* 20261217：教師端「查看題目」滿版視窗（版面與說明同教室頁 t16 openQuizQs；目前用在補充教材的章末單元測驗）。題目讀共用主檔 onsiteQuizQuestions，沒有題目時顯示說明 */
  var QQ_CSS = '.qq-ov{position:fixed;inset:0;z-index:2147483000;background:#F5F7FA;display:flex;flex-direction:column}.qq-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;background:#fff;border-bottom:1px solid var(--c-border)}.qq-hd b{display:block;font-size:15px}.qq-hd span{font-size:12px;color:var(--c-muted)}.qq-bd{flex:1;overflow:auto;padding:18px 16px 40px;width:100%;max-width:860px;margin:0 auto}.qq{background:#fff;border:1px solid var(--c-border);border-radius:12px;padding:14px 16px;margin-bottom:12px}.qq-t b{font-size:15px}.qq-py{font-size:13.5px;color:var(--c-muted);margin-top:2px}.qq-opts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 8px}.qq-o{border:1px solid var(--c-border);border-radius:8px;padding:6px 12px;font-size:13.5px}.qq-o.ok{border-color:#86CDB4;background:#E4F5F0;color:#0B6B52;font-weight:700}.qq-a{font-size:13px}.qq-en{margin-left:14px;color:var(--c-muted)}.qq-empty{background:#fff;border:1px dashed var(--c-border);border-radius:12px;padding:24px;text-align:center;color:var(--c-muted);font-size:13.5px}.qq-bd .note{font-size:12.5px;color:var(--c-muted)}@media(max-width:600px){.qq-en{display:block;margin:4px 0 0}}';
  function quizQsOpen(q) {
    if (!q) { return; }
    if (!document.getElementById('qqCss')) { var s0 = document.createElement('style'); s0.id = 'qqCss'; s0.textContent = QQ_CSS; document.head.appendChild(s0); }
    var qs = (M.onsiteQuizQuestions || {})[q.id] || [], L = 'ABCDEFGH', last = document.activeElement;
    var body = qs.length ? qs.map(function (x, i) {
      return '<div class="qq"><div class="qq-t"><b>' + (i + 1) + '. ' + esc(x.text) + '</b><div class="qq-py">' + esc(x.pinyin) + '</div></div>' +
        '<div class="qq-opts">' + x.options.map(function (o, j) { var ok = j === x.answer; return '<span class="qq-o' + (ok ? ' ok' : '') + '">' + L[j] + '. ' + esc(o) + (ok ? ' ✓' : '') + '</span>'; }).join('') + '</div>' +
        '<div class="qq-a"><b>' + T('答案：', 'Answer: ') + '</b>' + esc(x.options[x.answer]) + (x.en ? '<span class="qq-en">' + T('英文：', 'English: ') + esc(x.en) + '</span>' : '') + '</div></div>';
    }).join('') : '<div class="qq-empty">' + T('這份測驗的題目尚未提供；目前學員作答使用示範題。', 'Questions for this test have not been provided yet; learners currently see sample questions.') + '</div>';
    var ov = document.createElement('div'); ov.className = 'qq-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', q.name);
    ov.innerHTML = '<div class="qq-hd"><div><b>' + esc(q.name) + '</b><span>' + (qs.length ? T('共 ' + qs.length + ' 題・單選題', 'Total ' + qs.length + ' · single choice') + '・' : '') + T('限時 ' + (q.timeLimit || 5) + ' 分鐘・及格 ' + (q.passScore || 60) + ' 分', 'Time limit ' + (q.timeLimit || 5) + ' min · pass ' + (q.passScore || 60)) + '・' + (q.retake !== false ? T('可重複作答', 'Retakes allowed') : T('只能作答一次', 'One attempt')) + '</span></div><button type="button" class="btn btn-outline btn-sm" data-x>✕ ' + T('關閉', 'Close') + '</button></div>' +
      '<div class="qq-bd">' + body + '<p class="note">' + T('題目由 TLI 於「測驗管理」建立，老師端僅供檢視。', 'Questions are set up by TLI in Quiz Management; view only for teachers.') + '</p></div>';
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    function close() { document.removeEventListener('keydown', onKey); ov.remove(); document.body.style.overflow = ''; if (last && last.focus) { try { last.focus(); } catch (e) {} } }
    function onKey(e) { if (e.key === 'Escape') { close(); } }
    document.addEventListener('keydown', onKey); ov.querySelector('[data-x]').onclick = close; ov.querySelector('[data-x]').focus();
  }
  function classVidTeacherMount(root) {
    if (!root || root._cvOn) { return; } root._cvOn = true;
    if (!document.getElementById('pjCssShared')) { var s0 = document.createElement('style'); s0.id = 'pjCssShared'; s0.textContent = PJ_CSS + FS_CSS; document.head.appendChild(s0); }
    if (!document.getElementById('cvCss')) { var s1 = document.createElement('style'); s1.id = 'cvCss'; s1.textContent = CV_CSS; document.head.appendChild(s1); }
    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-cv]') : null; if (!b) { return; }
      var C = courseById('skuC05'), ci = +b.getAttribute('data-ci'), si = +b.getAttribute('data-si'), ch = C.chapters[ci], s = ch && ch.sections[si], it = s && s.items[+b.getAttribute('data-ii')];
      if (b.getAttribute('data-cv') === 'quiz') { var cq = chQuiz(ch); if (cq) { quizQsOpen({ id: cq.id, name: T(cq.zh, cq.en), timeLimit: cq.timeLimit, passScore: cq.passScore, retake: true }); } return; }
      if (!it) { return; }
      var nm = T(it.zh, it.en || it.zh), sub = T('影音學習・', 'Video learning · ') + T(s.zh, s.en || s.zh);
      if (b.getAttribute('data-cv') === 'play') { openVideo(nm, sub, it.durSec, it.type === 'audio'); }
      else if (it.type === 'material') { openHandout(materialFile(C, ci, si)); } /* 同學員端影音學習節頁的講義（示意） */
      else { resOpen({ type: it.type, zh: it.zh, en: it.en, note: sub }); }
    });
  }
  /* 20261217 使用者指示：教師端我的班級加「課程大綱」分頁（1A：學生 → 課程大綱；1B 接在「學生」後面），版面照學員端我的課程（m23）課程大綱；三個班都顯示（示範資料只有一份課綱）。
     單元測驗只列名稱（老師端不連學員的線上測驗）；日期列右邊「進入教室」連教師教室頁；每單元最後列補充教材（classVidTeacherHtml） */
  function teacherOutlineMount(box, cid) {
    if (!box) { return; }
    if (box._cid !== cid) { box._op = {}; box._cid = cid; }
    var op = box._op, ss = classSessions(cid), nx = ss.filter(function (x) { return !x.off && x.date >= TODAY; })[0] || null, h = '';
    var qrow = function (it) { return '<div class="pj-pi">' + ICT.quiz + '<span>' + esc(T(it.zh, it.en || it.zh)) + '</span></div>'; };
    for (var n = 1; n <= (M.onsiteWl1Rows || []).length; n++) {
      var p = M.onsiteUnit ? M.onsiteUnit(n) : null; if (!p) { continue; }
      var s = ss.filter(function (x) { return x.n === n && !x.off; })[0] || null, id = 'cls-u' + n;
      var isNext = !!(s && nx && s.id === nx.id), open = op[id] != null ? op[id] : isNext;
      var badge = !s ? '<span class="badge badge-muted">' + T('停課', 'Cancelled') + '</span>' : (s.date < TODAY ? '<span class="badge badge-ok">' + T('已上課', 'Held') + '</span>' : (isNext ? '<span class="badge badge-info">' + T('下一堂', 'Next') + '</span>' : ''));
      var meta = s ? mdLabel(s.date) + ' ' + wd(s.date) + ' ' + s.start + '–' + s.end + (s.makeup ? T('（補課）', ' (make-up)') : '') + (s.mode === 'online' ? T('・線上', ' · Online') : '') : '';
      var act = s ? '<a class="btn ' + (isNext ? 'btn-primary' : 'btn-outline') + ' btn-sm" href="t16_classroom.html?sid=' + encodeURIComponent(s.id) + '&amp;from=t08">' + T('進入教室', 'Open classroom') + '</a>' : '';
      var body = p.goal ? M.goalHtml('pj-goal', T('核心目標', 'Core goal'), M.richHtml(T(p.goal, p.goalEn || p.goal))) : '';
      (p.groups || []).forEach(function (gp) {
        var qz = gp.items.filter(function (it) { return it.type === 'quiz'; }).map(qrow).join('');
        if (!gp.no) { if (qz) { body += '<div class="pj-pn"><div class="pj-pn-t">' + T('單元測驗', 'Unit quiz') + '</div>' + qz + '</div>'; } return; }
        body += '<div class="pj-pn"><div class="pj-pn-t"><i>' + gp.no + '</i>' + esc(T(gp.zh, gp.en || gp.zh)) + '</div>' + qz + '</div>';
      });
      var vt = classVidTeacherHtml(n);
      if (vt) { body += '<div class="pj-pn pj-pn-vid"><div class="pj-pn-t">' + T('補充教材', 'Extra materials') + '</div>' + vt + '</div>'; }
      h += planUnitHtml(null, id, open, esc(T(p.title, p.titleEn || p.title)), badge, meta, body, act);
    }
    box.innerHTML = /* 20261217 使用者指示：分頁內標題改成這門課程的名稱（例：職場與生活華語（一）），依語系顯示（同學員端 classCourseName） */ '<div class="pj-oh" style="margin-top:0"><div class="section-title" style="margin:0">' + esc(classCourseName()) + '</div><div class="pj-oh-b"><button type="button" class="btn btn-outline btn-sm" data-pj="pall" data-on="1">' + T('全部展開', 'Expand all') + '</button><button type="button" class="btn btn-outline btn-sm" data-pj="pall" data-on="0">' + T('全部收合', 'Collapse all') + '</button></div></div>' +
      '<div class="card">' + (h || '<div class="muted">' + T('尚未設定課綱', 'No outline yet') + '</div>') + '</div>';
    classVidTeacherMount(box);
    if (box._otOn) { return; } box._otOn = true;
    box.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-pj]') : null; if (!el) { return; }
      var a = el.getAttribute('data-pj');
      if (a === 'ptog') { var pu = el.parentNode, on = pu.classList.toggle('open'); el.setAttribute('aria-expanded', on); box._op[pu.getAttribute('data-id')] = on; }
      else if (a === 'pall') { var on2 = el.getAttribute('data-on') === '1'; box.querySelectorAll('.pj-pu').forEach(function (x) { x.classList.toggle('open', on2); x.querySelector('.pj-pu-h').setAttribute('aria-expanded', on2); box._op[x.getAttribute('data-id')] = on2; }); }
    });
    box.addEventListener('keydown', function (e) { if (e.key !== 'Enter' && e.key !== ' ') { return; } var el = e.target && e.target.closest ? e.target.closest('[data-pj="ptog"]') : null; if (!el || el !== e.target) { return; } e.preventDefault(); el.click(); });
  }
  function classVidRowHtml(sub, href) { return '<div class="pj-file cr-vid" style="border-top:none;margin-top:6px">' + ICT.video + '<div><b>' + T('補充影片', 'Supplementary video') + '</b><small>' + esc(sub) + '</small></div><a class="btn btn-outline btn-sm" style="display:inline-flex;align-items:center;gap:6px;flex:none" href="' + href + '">' + IC.play + T('觀看', 'Watch') + '</a></div>'; }

  /* 20261130 使用者指示：教室頁「課程進度」每堂下方可展開，列出後台該單元的資源（影片、音頻、圖片、教材、測驗），與後台課程內容同一份（M.onsiteUnit）。
     學員端 m16、教師端 t16 共用；本堂預設展開，其他堂點「資源」展開。測驗那一列的說明與按鈕由頁面提供（opts.quiz(q, n) → {sub, btn}）。
     未上的堂次是否也開放看資源、作答，待確認（目前都顯示）。 */
  function classUnitItems(n) { var p = classPlan(n); return p && p.items ? p.items : []; }
  /* 20261130 使用者指示（前台少了一層）：展開後依後台結構分組——單元層項目在最上方，接著各節（節號＋節名稱）與該節項目，同後台「單元 → 節 → 項目」；沒有項目的節不列 */
  function classUnitGroups(n) { var p = classPlan(n); return p && p.groups ? p.groups : []; }
  /* 20261130 使用者指示：本堂課綱也顯示該單元各節的標題（例：1-1 禮貌問候），同後台；學員端 m16、教師端 t16 共用 */
  function classPlanSecsHtml(n) {
    var gs = classUnitGroups(n).filter(function (g) { return g.no; }); if (!gs.length) { return ''; }
    return '<ul class="plan-secs" style="list-style:none;margin:0 0 8px;padding:0;font-size:13.5px;line-height:1.7">' + gs.map(function (g) { return '<li><span style="color:var(--c-muted);font-weight:600;margin-right:8px">' + g.no + '</span>' + esc(T(g.zh, g.en || g.zh)) + '</li>'; }).join('') + '</ul>';
  }
  var RS_CSS = '.ol li.rs.rs{display:block;cursor:default;padding:0 8px 4px 38px;background:#FAFBFC;border-radius:0}.ol li.rs.rs:hover{background:#FAFBFC}.ol li.rs.rs-off{display:none}.ol li.rs .pj-file{padding:8px 0}.ol li.rs .rs-mat .pj-file:first-child{border-top:none}.ol li.rs .rs-mat:empty+.pj-file{border-top:none}' +
    '.ol li.rs .rs-sec{display:flex;gap:8px;align-items:baseline;padding:10px 0 2px;font-size:13px;font-weight:700;border-top:1px solid var(--c-border)}.ol li.rs .rs-sec:first-child{border-top:none}.ol li.rs .rs-sec span{color:var(--c-muted);font-weight:600;flex:none}.ol li.rs .rs-in{padding-left:18px}.ol li.rs .rs-g>.pj-file:first-child{border-top:none}.ol li.rs .rs-g>.pj-file+.rs-mat .pj-file:first-child{border-top:1px solid var(--c-border)}.ol li.rs a.btn{display:inline-flex;flex:none}.ol li.rs a.btn-primary{color:#fff}.ol li.rs a.btn-outline{color:var(--c-text)}' + /* 教室頁 .ol a 為 display:contents，資源列的按鈕要還原 */
    '.ol .rs-tg{margin-left:auto;display:inline-flex;align-items:center;gap:3px;border:1px solid var(--c-border);background:#fff;border-radius:999px;padding:1px 6px 1px 9px;font:inherit;font-size:11.5px;font-weight:700;color:var(--c-muted);cursor:pointer;white-space:nowrap}.ol .rs-tg svg{width:13px;height:13px;transition:transform .15s}.ol .rs-tg[aria-expanded="true"]{color:var(--cc,#2F6DB5);border-color:currentColor}.ol .rs-tg[aria-expanded="true"] svg{transform:rotate(180deg)}';
  function classResToggle(x, open) { var k = classUnitItems(x.n).length; if (!k) { return ''; } return '<button type="button" class="rs-tg" data-tg="' + x.id + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-label="' + T('第 ' + x.n + ' 堂資源', 'Session ' + x.n + ' resources') + '">' + T('資源 ' + k, k + ' resources') + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>'; }
  function classResPanel(x, open, opts) {
    if (!classUnitItems(x.n).length) { return ''; }
    function qrow(it) {
      var r = (opts && opts.quiz && it.quiz) ? opts.quiz(it.quiz, x.n) : null;
      return '<div class="pj-file">' + ICT.quiz + '<div><b>' + esc(T(it.zh, it.en || it.zh)) + '</b><small>' + typeName('quiz') + (r && r.sub ? '・' + r.sub : '') + '</small></div>' + (r && r.btn ? r.btn : '') + '</div>';
    }
    var html = classUnitGroups(x.n).filter(function (g) { return g.items.length; }).map(function (g) {
      var out = '', run = [];
      function flush() { if (run.length) { out += '<div class="rs-mat" data-ids="' + esc(run.join(',')) + '"></div>'; run = []; } }
      g.items.forEach(function (it) { if (it.kind === 'quiz') { flush(); out += qrow(it); } else { run.push(it.id); } }); flush();
      return (g.no ? '<div class="rs-sec"><span>' + g.no + '</span>' + esc(T(g.zh, g.en || g.zh)) + '</div>' : '') + '<div class="rs-g' + (g.no ? ' rs-in' : '') + '">' + out + '</div>';
    }).join('');
    return '<li class="rs' + (open ? '' : ' rs-off') + '" data-rs="' + x.id + '" data-n="' + x.n + '">' + html + '</li>';
  }
  /* 本堂教材（20261203 使用者指示）：教室頁移除「課程進度」後，原本每堂展開的「資源」改在教室頁右欄「本堂教材」列出本堂單元的教材（後台「單元 → 節 → 項目」，與後台課程內容同一份）。
     學員端 m16、教師端 t16 共用。測驗不列（本堂課綱已有單元測驗）；勾選課前準備的項目同時出現在「課前準備」，這裡另標「課前準備」。版面放在本堂課綱下方。 */
  var UM_CSS = '.um-sec{display:flex;gap:8px;align-items:baseline;padding:10px 0 2px;font-size:13px;font-weight:700;border-top:1px solid var(--c-border)}.um-sec:first-child{border-top:none;padding-top:0}.um-sec span{color:var(--c-muted);font-weight:600;flex:none}.um-g.um-in{padding-left:18px}.um-g .pj-file{padding:8px 0}.um-g .pj-file:first-child{border-top:none}.um-empty{font-size:13px;color:var(--c-muted)}';
  /* opts.all（20261203 學員端「本堂內容」）：列出所有節，沒有教材的節只列節標題（取代課綱的各節清單）；沒有後台單元時回傳空字串 */
  function classUnitMatHtml(x, opts) {
    var all = opts && opts.all;
    var gs = classUnitGroups(x.n).map(function (g) { return { g: g, its: g.items.filter(function (it) { return it.kind !== 'quiz'; }) }; }).filter(function (o) { return o.its.length || (all && o.g.no); });
    if (!gs.length) { return all ? '' : '<div class="um-empty">' + T('本堂沒有教材。', 'No materials for this session.') + '</div>'; }
    return gs.map(function (o) { return (o.g.no ? '<div class="um-sec"><span>•</span>' + esc(T(o.g.zh, o.g.en || o.g.zh)) + '</div>' : '') + (o.its.length ? '<div class="um-g' + (o.g.no ? ' um-in' : '') + '" data-um="' + x.n + '" data-sid="' + esc(x.id) + '" data-ids="' + esc(o.its.map(function (it) { return it.id; }).join(',')) + '"></div>' : ''); }).join('');
  }
  function classUnitMatMount(root) {
    if (!root) { return; }
    if (!document.getElementById('pjCssShared')) { var s2 = document.createElement('style'); s2.id = 'pjCssShared'; s2.textContent = PJ_CSS + FS_CSS; document.head.appendChild(s2); }
    if (!document.getElementById('umCss')) { var st = document.createElement('style'); st.id = 'umCss'; st.textContent = UM_CSS; document.head.appendChild(st); }
    root.querySelectorAll('.um-g[data-um]').forEach(function (box) {
      var ids = box.getAttribute('data-ids').split(','), sid = box.getAttribute('data-sid');
      var as = classUnitItems(+box.getAttribute('data-um')).filter(function (it) { return it.kind !== 'quiz' && ids.indexOf(it.id) >= 0; }).map(function (it) { return { id: 'um-' + sid + '-' + it.id, type: it.type, zh: it.zh, en: it.en || it.zh, note: typeName(it.type) + (it.prep ? T('・課前準備', ' · Before class') : '') }; });
      if (as.length) { materialsMount(box, null, as, { bare: true, note: '', fullscreen: true }); }
    });
  }
  function classResMount(root) {
    if (!root) { return; }
    if (!document.getElementById('pjCssShared')) { var s2 = document.createElement('style'); s2.id = 'pjCssShared'; s2.textContent = PJ_CSS + FS_CSS; document.head.appendChild(s2); }
    if (!document.getElementById('crResCss')) { var st = document.createElement('style'); st.id = 'crResCss'; st.textContent = RS_CSS; document.head.appendChild(st); }
    root.querySelectorAll('li.rs[data-n] .rs-mat[data-ids]').forEach(function (box) {
      var li = box.closest('li.rs'), ids = box.getAttribute('data-ids').split(',');
      var as = classUnitItems(+li.getAttribute('data-n')).filter(function (it) { return it.kind !== 'quiz' && ids.indexOf(it.id) >= 0; }).map(function (it) { return { id: 'rs-' + li.getAttribute('data-rs') + '-' + it.id, type: it.type, zh: it.zh, en: it.en || it.zh, note: typeName(it.type) + (it.prep ? T('・課前準備', ' · Before class') : '') }; });
      if (as.length) { materialsMount(box, null, as, { bare: true, note: '', fullscreen: true }); }
    });
    root.querySelectorAll('.rs-tg').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); var p = root.querySelector('li.rs[data-rs="' + b.getAttribute('data-tg') + '"]'); if (!p) { return; } var on = !p.classList.toggle('rs-off'); b.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      b.onkeydown = function (e) { e.stopPropagation(); };
    });
    root.querySelectorAll('li.rs').forEach(function (li) { li.onkeydown = function (e) { e.stopPropagation(); }; });
  }
  /* 20261125：教師端 t16「進入教室」的課程教材沿用 m08「教材資源」（使用者 2026-11-25 指示）：
     電子書「閱讀」→ 電子書頁（漢字版本、各輔助語言版本、下載全部 MP3）→ 閱讀畫面（縮圖、翻頁、附屬音檔）；素材「下載」。
     cid：教材資源所屬課程（selfPacedResources）；extra：本堂額外素材 [{id,type,zh,en,note}]，排在最前面。畫面與 m08 同一套樣式與流程。
     opts.note：清單上方說明（省略＝預設文字，'' ＝不顯示）；opts.bare：不包 card（嵌在其他卡片內，如 t16 課前準備）。
     opts.fullscreen（20261125，使用者指示閱讀畫面要大一點）：閱讀畫面改為全螢幕（蓋滿視窗；Esc／關閉鈕離開，← → 翻頁）。
     只是以 CSS 把同一個閱讀畫面固定鋪滿視窗，DOM 仍在 box 內，所以附屬音檔播放、進度、選音檔跳頁不受影響；關閉時音檔停止（同原「返回教材」）。目前只有 t16 開啟，m08 不變。 */
  var FS_CSS = '.pj-fs{position:fixed;inset:0;z-index:1000;background:#2B2B2B;display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto auto;gap:10px 14px;padding:12px 16px 14px;color:#fff}' +
    '.pj-fs>.pj-bk{grid-column:1;grid-row:1;margin:0;align-self:center}.pj-fs>.pj-ls-h{grid-column:2;grid-row:1;margin:0;align-items:center}.pj-fs>.pj-ls-h h2{color:#fff;font-size:18px;margin:0}.pj-fs>.pj-ls-h small{color:#C9CDD4}' +
    /* 參考 PDF 閱讀器（使用者 2026-11-25）：左側縮圖欄加寬、縮圖置中、頁碼在縮圖下方；頁面以直式比例置中 */
    '.pj-fs>.pj-reader{grid-column:1/-1;grid-row:2;height:auto;min-height:0;background:#3A3A3A;padding:0;gap:0;overflow:hidden}.pj-fs .pj-page b{font-size:96px}' +
    '.pj-fs .pj-thumbs{width:220px;height:100%;padding:18px 0 30px;align-items:center;gap:34px;background:#262626;border-right:1px solid #4A4A4A}' +
    '.pj-fs .pj-th{width:130px;position:relative;overflow:visible;padding:0;border-width:3px}.pj-fs .pj-th span{position:absolute;left:0;right:0;bottom:-26px;text-align:center;color:#E4E7EC;font-size:12.5px}.pj-fs .pj-th.on span{color:#F2C94C;font-weight:700}' +
    /* 縮放（使用者 2026-11-25「裡面的 pdf 是不是可以放大縮小」）：頁面放在可捲動的 .pj-zarea，寬高由 fsLayout() 依「符合頁面」×縮放比例計算；放大後可上下左右捲動 */
    '.pj-fs .pj-pagewrap{padding:10px 14px 12px;align-items:stretch}.pj-fs .pj-zarea{flex:1 1 0;min-height:0;overflow:auto;display:flex;padding:4px;scrollbar-color:#6A6A6A #3A3A3A}.pj-fs .pj-zarea>.pj-page{margin:auto;flex:none;padding:calc(16px*var(--z,1));font-size:calc(14px*var(--z,1))}' +
    '.pj-fs .pj-page small{font-size:.93em}.pj-fs .pj-page b{font-size:6.8em}.pj-fs .pj-page em{font-size:.86em}.pj-fs .pj-pg-au{font-size:.93em}' +
    '.pj-fs .pj-thumbs{scrollbar-color:#5A5A5A #262626}.pj-fs .pj-pnav{align-items:center;gap:8px}' +
    '.pj-zoom{display:inline-flex;align-items:center;gap:2px;background:#262626;border-radius:8px;padding:3px}.pj-zoom button{border:0;background:none;color:#fff;min-width:32px;height:30px;border-radius:6px;font:inherit;font-size:16px;cursor:pointer}.pj-zoom button:hover:not(:disabled){background:#4A4A4A}.pj-zoom button:disabled{opacity:.35;cursor:default}' +
    '.pj-zoom .pj-zfit{font-size:12.5px;padding:0 10px;border-left:1px solid #4A4A4A;border-radius:0 6px 6px 0}.pj-zoom output{min-width:52px;text-align:center;font-size:13px;font-weight:700;background:#fff;color:var(--c-text);border-radius:5px;padding:4px 0}' +
    '@media(max-width:639px){.pj-fs .pj-thumbs{width:80px;gap:28px;padding-top:12px}.pj-fs .pj-th{width:54px}.pj-fs .pj-pagewrap{padding:8px}.pj-zoom .pj-zfit{display:none}.pj-zoom button{min-width:28px}.pj-zoom output{min-width:44px}}' +
    '.pj-fs>.pj-abar{grid-column:1/-1;margin:0;color:var(--c-text)}.pj-fs>p{grid-column:1/-1;margin:0!important;color:#C9CDD4!important}' +
    '.pj-fs-hint{font-size:11.5px;color:#C9CDD4;margin-left:10px;white-space:nowrap}@media(max-width:639px){.pj-fs{padding:8px 8px 10px;gap:8px}.pj-fs-hint{display:none}.pj-fs>.pj-ls-h h2{font-size:15px}}';
  /* 影片播放器（20261203 使用者指示：影片不能下載，改為開啟影片播放器）。教材清單（課前準備、本堂教材、課程教材）的影片按「播放」開啟彈窗，
     樣式與操作同自學課程影片播放器（播放／暫停、進度條拖曳、時間），播放為示意；影片長度未提供時以 5 分鐘示意。 */
  var VOV_CSS = '.pj-vov{position:fixed;inset:0;z-index:2147483000;background:rgba(16,24,40,.72);display:flex;align-items:center;justify-content:center;padding:16px}.pj-vov-in{width:min(900px,100%);max-height:100%;overflow:auto;background:#fff;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.3)}' +
    '.pj-vov-hd{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px}.pj-vov-hd b{font-size:15px;overflow-wrap:anywhere;min-width:0}.pj-vov-hd .btn{flex:none}.pj-vov .pj-vid{border-radius:0}.pj-vov-nt{font-size:12px;color:var(--c-muted);padding:8px 14px 12px;margin:0}';
  function openVideo(name, sub, durSec, isAudio) { /* 20261216：音檔也用這個播放器（isAudio＝true 時說明改音檔） */
    if (!document.getElementById('pjCssShared')) { var s0 = document.createElement('style'); s0.id = 'pjCssShared'; s0.textContent = PJ_CSS + FS_CSS; document.head.appendChild(s0); }
    if (!document.getElementById('pjVovCss')) { var st = document.createElement('style'); st.id = 'pjVovCss'; st.textContent = VOV_CSS; document.head.appendChild(st); }
    var tot = durSec || 300, pct = 0, playing = false, tm = null, last = document.activeElement;
    var ov = document.createElement('div'); ov.className = 'pj-vov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', name);
    ov.innerHTML = '<div class="pj-vov-in"><div class="pj-vov-hd"><b>' + esc(name) + '</b><button type="button" class="btn btn-outline btn-sm" data-v="x">✕ ' + T('關閉', 'Close') + '</button></div>' +
      '<div class="pj-vid"><div class="pj-vscreen"><b>' + esc(name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '<button type="button" class="pj-playbtn" data-v="p" aria-label="' + T('播放', 'Play') + '">' + IC.play + '</button><small data-v="lb"></small></div>' +
      '<div class="pj-vbar"><button type="button" class="pj-vbtn" data-v="p" aria-label="' + T('播放', 'Play') + '">' + IC.play + '</button><input type="range" min="0" max="100" value="0" aria-label="' + T('播放進度', 'Seek') + '"><span data-v="t"></span></div></div>' +
      '<p class="pj-vov-nt">' + (isAudio ? T('示意播放；音檔僅提供線上收聽，不提供下載。', 'Sample playback. Audio can be played online only; download is not available.') : T('示意播放；影片僅提供線上觀看，不提供下載。', 'Sample playback. Videos can be watched online only; download is not available.')) + '</p></div>';
    var sk = ov.querySelector('input[type=range]');
    function upd() {
      sk.value = pct; ov.querySelector('[data-v="t"]').textContent = mmss(tot * pct / 100) + ' / ' + mmss(tot);
      ov.querySelectorAll('[data-v="p"]').forEach(function (b) { b.innerHTML = playing ? IC.pause : IC.play; b.setAttribute('aria-label', playing ? T('暫停', 'Pause') : T('播放', 'Play')); });
      ov.querySelector('[data-v="lb"]').textContent = playing ? T('播放中', 'Playing') : (pct >= 100 ? T('已播完', 'Finished') : (pct > 0 ? T('已暫停', 'Paused') : T('點擊播放', 'Select play to start')));
    }
    function stop() { if (tm) { clearInterval(tm); tm = null; } playing = false; }
    function toggle() {
      if (playing) { stop(); upd(); return; }
      if (pct >= 100) { pct = 0; }
      playing = true; upd();
      tm = setInterval(function () { pct = Math.min(100, pct + 2); if (pct >= 100) { stop(); } upd(); }, 400);
    }
    function close() { stop(); document.removeEventListener('keydown', onKey); ov.remove(); document.body.style.overflow = ''; if (last && last.focus) { try { last.focus(); } catch (e) {} } }
    function onKey(e) { if (e.key === 'Escape') { close(); } else if (e.key === ' ' && e.target === ov) { e.preventDefault(); toggle(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov) { close(); return; } var b = e.target.closest('[data-v]'); if (!b) { return; } var v = b.getAttribute('data-v'); if (v === 'x') { close(); } else if (v === 'p') { toggle(); } });
    sk.addEventListener('input', function () { pct = +sk.value; upd(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov); document.body.style.overflow = 'hidden'; upd();
    ov.querySelector('.pj-playbtn').focus();
  }
  /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟）。圖片：置中彈窗顯示示意圖；文件：用教材線上閱讀彈窗開示意 PDF */
  function openImage(name) {
    if (!document.getElementById('pjVovCss')) { var st = document.createElement('style'); st.id = 'pjVovCss'; st.textContent = VOV_CSS; document.head.appendChild(st); }
    var last = document.activeElement, ov = document.createElement('div'); ov.className = 'pj-vov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', name);
    ov.innerHTML = '<div class="pj-vov-in"><div class="pj-vov-hd"><b>' + esc(name) + '</b><button type="button" class="btn btn-outline btn-sm" data-v="x">✕ ' + T('關閉', 'Close') + '</button></div>' +
      '<div style="aspect-ratio:4/3;max-height:70vh;margin:0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:#F2F4F7;color:#667085;border-top:1px solid var(--c-border,#E4E7EC)"><span style="width:56px;height:56px;display:inline-flex">' + ICT.image + '</span><b style="font-size:15px;color:#344054">' + esc(name) + '</b></div>' +
      '<p class="pj-vov-nt">' + T('示意圖片；僅提供線上查看，不提供下載。', 'Sample image. It can be viewed online only; download is not available.') + '</p></div>';
    function close() { document.removeEventListener('keydown', onKey); ov.remove(); document.body.style.overflow = ''; if (last && last.focus) { try { last.focus(); } catch (e) {} } }
    function onKey(e) { if (e.key === 'Escape') { close(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov || (e.target.closest && e.target.closest('[data-v="x"]'))) { close(); } });
    document.addEventListener('keydown', onKey); document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    ov.querySelector('[data-v="x"]').focus();
  }
  function resOpen(r) {
    var nm = T(r.zh, r.en || r.zh);
    if (r.type === 'video' || r.type === 'audio') { openVideo(nm, r.note || typeName(r.type), r.durSec, r.type === 'audio'); }
    else if (r.type === 'image') { openImage(nm); }
    else { openHandout({ name: nm, fmt: 'PDF', pages: 1, course: '', chapter: '', section: nm, heading: T('示意內容', 'Sample content'), lines: [T('（示意）文件內容待 TLI 提供；僅提供線上查看，不提供下載。', '(Sample) Content to be provided by TLI. View online only; download is not available.')] }); }
  }
  /* 20261216 使用者指示：後台設為可下載的素材，學員端在「播放／查看」旁多一個「下載」按鈕：教室頁素材帶 dl；影音學習教材資源依素材名稱查共用主檔 */
  var LIB_OF_TYPE = { video: 'videos', audio: 'audio', image: 'images', material: 'materials' };
  function resCanDl(r) { return r.dl === true || !!(r.asset && M.libAssetDownloadable && M.libAssetDownloadable(LIB_OF_TYPE[r.type], r.asset)); }
  function resBtn(r) { /* 影片＝播放（開啟播放器）；20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */
    var main = (r.type === 'video' || r.type === 'audio')
      ? '<button type="button" class="btn btn-outline btn-sm" data-pj="resplay" data-r="' + r.id + '" style="display:inline-flex;align-items:center;gap:6px">' + IC.play + T('播放', 'Play') + '</button>'
      : '<button type="button" class="btn btn-outline btn-sm" data-pj="resview" data-r="' + r.id + '" style="display:inline-flex;align-items:center;gap:6px">' + IC.eye + T('查看', 'View') + '</button>';
    if (resCanDl(r)) { main = '<span style="display:inline-flex;gap:6px;flex:none">' + main + '<button type="button" class="btn btn-outline btn-sm" data-pj="resdl" data-r="' + r.id + '" style="display:inline-flex;align-items:center;gap:6px">' + IC.dl + T('下載', 'Download') + '</button></span>'; } /* 20261216 使用者指示：後台設為可下載的素材，學員端在「播放／查看」旁多一個「下載」按鈕 */
    return main;
  }
  function materialsMount(box, cid, extra, opts) {
    if (!box) { return; }
    if (!document.getElementById('pjCssShared')) { var st = document.createElement('style'); st.id = 'pjCssShared'; st.textContent = PJ_CSS + FS_CSS; document.head.appendChild(st); }
    var ex = extra || [], u = { _cid: cid, _ex: ex, _book: null, _reader: null, _zoom: 1 }, at = null, o = opts || {};
    /* 全螢幕縮放：100%＝符合頁面（整頁放進可視範圍）；翻頁、切換音檔時沿用目前比例 */
    var ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
    function fsLayout() {
      var A = box.querySelector('.pj-zarea'), pg = A && A.querySelector('.pj-page'); if (!pg) { return; }
      var H = A.clientHeight - 8, W = A.clientWidth - 8, fh = Math.max(200, Math.min(H, W * 4 / 3)), fw = fh * 3 / 4, z = u._zoom;
      pg.style.width = Math.round(fw * z) + 'px'; pg.style.height = Math.round(fh * z) + 'px'; pg.style.setProperty('--z', (fh / 640 * z).toFixed(3));
    }
    function setZoom(nz) {
      var A = box.querySelector('.pj-zarea'), cx = 0.5, cy = 0;
      if (A && A.scrollWidth > A.clientWidth) { cx = (A.scrollLeft + A.clientWidth / 2) / A.scrollWidth; }
      if (A && A.scrollHeight > A.clientHeight) { cy = A.scrollTop / A.scrollHeight; }
      u._zoom = nz; draw();
      A = box.querySelector('.pj-zarea'); if (!A) { return; }
      A.scrollLeft = Math.max(0, cx * A.scrollWidth - A.clientWidth / 2); A.scrollTop = cy * A.scrollHeight;
    }
    function zoomStep(d) { var i = ZOOMS.indexOf(u._zoom) + d; if (i >= 0 && i < ZOOMS.length) { setZoom(ZOOMS[i]); } }
    function listHtml() {
      var C = courseById(cid), list = cid ? courseResources(C) : [], h = '';
      ex.forEach(function (r) {
        if (r.kind === 'book') { /* 20261130：額外項目也可以是電子書（課前準備勾選教材） */
          var eb = bookById(r.bookId); if (!eb || eb.status === '停用') { return; }
          var en = (eb.audios || []).length;
          h += '<div class="pj-file">' + IC.book + '<div><b>' + esc(T(eb.titleZh, eb.titleEn || eb.titleZh)) + '</b><small>' + T('電子書・線上閱讀', 'E-book · read online') + (en ? T('・附 ' + en + ' 個音檔', ' · ' + en + ' audio tracks') : '') + '</small></div>' +
            '<button type="button" class="btn btn-primary btn-sm" data-pj="book" data-r="' + r.id + '" style="display:inline-flex;align-items:center;gap:6px">' + T('閱讀', 'Read') + '</button></div>';
          return;
        }
        h += '<div class="pj-file">' + (ICT[r.type] || IC.file) + '<div><b>' + esc(T(r.zh, r.en || r.zh)) + '</b><small>' + (r.note ? esc(r.note) : typeName(r.type)) + '</small></div>' +
          resBtn(r) + '</div>'; /* 20261203：影片改「播放」 */
      });
      list.forEach(function (r) {
        if (r.kind === 'book') {
          var b = bookById(r.bookId); if (!b || b.status === '停用') { return; }
          var auds = (b.audios || []).length;
          h += '<div class="pj-file">' + IC.book + '<div><b>' + esc(T(b.titleZh, b.titleEn || b.titleZh)) + '</b><small>' + T('電子書・線上閱讀', 'E-book · read online') + (auds ? T('・附 ' + auds + ' 個音檔', ' · ' + auds + ' audio tracks') : '') + '</small></div>' +
            '<button type="button" class="btn btn-primary btn-sm" data-pj="book" data-r="' + r.id + '" style="display:inline-flex;align-items:center;gap:6px">' + T('閱讀', 'Read') + '</button></div>';
        } else {
          h += '<div class="pj-file">' + (ICT[r.type] || IC.file) + '<div><b>' + esc(T(r.zh, r.en || r.zh)) + '</b><small>' + typeName(r.type) + '</small></div>' +
            resBtn(r) + '</div>'; /* 20261203：影片改「播放」 */
        }
      });
      var nt = o.note == null ? T('電子書線上閱讀，其他教材與素材線上播放或查看，不提供下載。', 'E-books are read online; other materials are played or viewed online. Downloads are not available.') : o.note; /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */
      var body = (nt ? '<p class="small muted" style="margin:0 0 6px">' + nt + '</p>' : '') + (h || '<p class="small muted" style="margin:0">' + (o.empty || T('目前沒有教材。', 'No materials yet.')) + '</p>'); /* opts.empty：自訂空狀態文字（20261130 課前準備） */
      return o.bare ? body : '<div class="card">' + body + '</div>';
    }
    function readerAudio() { var R = u._reader, r = R && resOf(u, R.rid), b = r && bookById(r.bookId); return b ? (bookAudios(b)[R.ai] || null) : null; }
    function stopAud() { if (at) { clearInterval(at); at = null; } if (u._reader) { u._reader.playing = false; } }
    function aUpdate() {
      var R = u._reader, a = readerAudio(); if (!R || !a) { return; }
      var tot = audioLen(a), sk = box.querySelector('#pjAseek'), tm = box.querySelector('#pjAtime'), bt = box.querySelector('[data-pj="aplay"]');
      if (sk) { sk.value = R.apct; } if (tm) { tm.textContent = mmss(tot * R.apct / 100) + ' / ' + mmss(tot); }
      if (bt) { bt.innerHTML = R.playing ? IC.pause : IC.play; bt.setAttribute('aria-label', R.playing ? T('暫停', 'Pause') : T('播放', 'Play')); }
    }
    function aToggle() {
      var R = u._reader; if (!R || !readerAudio()) { return; }
      if (R.playing) { stopAud(); aUpdate(); return; }
      if (R.apct >= 100) { R.apct = 0; }
      R.playing = true; aUpdate();
      at = setInterval(function () { R.apct = Math.min(100, R.apct + 2); if (R.apct >= 100) { stopAud(); } aUpdate(); }, 300);
    }
    function draw() {
      if (o.fullscreen) { document.body.style.overflow = u._reader ? 'hidden' : ''; }
      if (u._reader) {
        box.innerHTML = o.fullscreen ? '<div class="pj-fs" role="dialog" aria-modal="true" aria-label="' + T('電子書閱讀', 'E-book reader') + '">' + readerHtml(u) + '</div>' : readerHtml(u);
        if (o.fullscreen) {
          var rb = box.querySelector('[data-pj="readerback"]');
          if (rb) { rb.innerHTML = '✕ ' + T('關閉閱讀', 'Close reader'); rb.insertAdjacentHTML('afterend', '<span class="pj-fs-hint">' + T('Esc 關閉・← → 翻頁・＋／－ 縮放', 'Esc close · ← → pages · + / − zoom') + '</span>'); }
          /* 頁面包進可捲動區；上一頁、下一頁之間放縮放列 */
          var pg = box.querySelector('.pj-page'), za = document.createElement('div'); za.className = 'pj-zarea'; pg.parentNode.insertBefore(za, pg); za.appendChild(pg);
          var pv = box.querySelector('[data-pj="pgprev"]'), zi = ZOOMS.indexOf(u._zoom);
          if (pv) {
            pv.insertAdjacentHTML('afterend', '<div class="pj-zoom" role="group" aria-label="' + T('縮放', 'Zoom') + '">' +
              '<button type="button" data-pj="zout" aria-label="' + T('縮小', 'Zoom out') + '"' + (zi <= 0 ? ' disabled' : '') + '>－</button>' +
              '<output aria-live="polite">' + Math.round(u._zoom * 100) + '%</output>' +
              '<button type="button" data-pj="zin" aria-label="' + T('放大', 'Zoom in') + '"' + (zi >= ZOOMS.length - 1 ? ' disabled' : '') + '>＋</button>' +
              '<button type="button" class="pj-zfit" data-pj="zfit"' + (u._zoom === 1 ? ' disabled' : '') + '>' + T('符合頁面', 'Fit page') + '</button></div>');
          }
          fsLayout();
        }
        aUpdate(); var th = box.querySelector('.pj-th.on'); if (th) { th.parentNode.scrollTop = th.offsetTop - th.parentNode.offsetTop - 60; }
      }
      else if (u._book) {
        box.innerHTML = bookHtml(u);
        var bb = box.querySelector('[data-pj="bookback"]'); if (bb) { bb.innerHTML = IC.back + (o.back || T('返回課程教材', 'Back to materials')); } /* opts.back：返回按鈕文字（20261130 課前準備） */
      }
      else { box.innerHTML = listHtml(); }
    }
    function top() { var y = box.getBoundingClientRect().top + window.pageYOffset - 80; if (y < window.pageYOffset) { window.scrollTo(0, y); } }
    draw();
    if (o.fullscreen) {
      /* 全螢幕閱讀：Esc 關閉（同返回教材，音檔停止）；← → 翻頁（焦點在音檔選單／進度條時不攔截） */
      document.addEventListener('keydown', function (e) {
        if (!u._reader) { return; }
        var tg = e.target && e.target.tagName;
        if (e.key === 'Escape') { e.preventDefault(); stopAud(); u._reader = null; draw(); return; }
        if (tg === 'SELECT' || tg === 'INPUT') { return; }
        if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomStep(1); return; }
        if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomStep(-1); return; }
        if (e.key === '0') { e.preventDefault(); setZoom(1); return; }
        var b = box.querySelector(e.key === 'ArrowLeft' ? '[data-pj="pgprev"]' : (e.key === 'ArrowRight' ? '[data-pj="pgnext"]' : null));
        if (b && !b.disabled) { e.preventDefault(); b.click(); }
      });
      window.addEventListener('resize', function () { if (u._reader) { fsLayout(); } });
    }
    box.addEventListener('input', function (e) { if (u._reader && e.target && e.target.id === 'pjAseek') { u._reader.apct = +e.target.value; aUpdate(); } });
    box.addEventListener('change', function (e) {
      if (!u._reader || !e.target || !e.target.classList.contains('pj-aud')) { return; }
      stopAud(); var R = u._reader; R.ai = +e.target.value; R.apct = 0;
      var a = readerAudio(), pg = a && (a.pages || {})[R.ver]; if (pg) { R.page = pg; }
      draw();
    });
    box.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-pj]') : null; if (!el) { return; }
      var a = el.getAttribute('data-pj');
      if (a === 'book') { u._book = { rid: el.getAttribute('data-r'), script: null }; u._reader = null; draw(); top(); }
      else if (a === 'bookback') { u._book = null; draw(); top(); }
      else if (a === 'bscript') { u._book.script = el.getAttribute('data-s'); draw(); }
      else if (a === 'mp3all') { var bk = bookById((resOf(u, u._book.rid) || {}).bookId); pjToast(T('示範：下載全部 ' + (bk.audios || []).length + ' 個 MP3 錄音檔', 'Demo: downloading all ' + (bk.audios || []).length + ' MP3 files')); }
      else if (a === 'read') { u._reader = { rid: u._book.rid, ver: el.getAttribute('data-v'), page: 1, ai: 0, apct: 0, playing: false }; draw(); top(); }
      else if (a === 'readerback') { stopAud(); u._reader = null; draw(); top(); }
      else if (a === 'pg') { u._reader.page = +el.getAttribute('data-p'); draw(); }
      else if (a === 'pgprev') { u._reader.page = Math.max(1, u._reader.page - 1); draw(); }
      else if (a === 'pgnext') { u._reader.page += 1; draw(); }
      else if (a === 'aplay') { aToggle(); }
      else if (a === 'zin') { zoomStep(1); }
      else if (a === 'zout') { zoomStep(-1); }
      else if (a === 'zfit') { setZoom(1); }
      else if (a === 'resdl' || a === 'resview') { /* 20261216 使用者指示：素材預設不可下載，學員端不再有「下載」按鈕——影片、音檔「播放」，圖片、文件「查看」（線上開啟） */
        var rid = el.getAttribute('data-r'), rr = ex.concat(cid ? courseResources(courseById(cid)) : []).filter(function (x) { return x.id === rid; })[0]; if (!rr) { return; }
        if (a === 'resdl') { pjToast(T('示範：下載 ', 'Demo: downloading ') + T(rr.zh, rr.en || rr.zh)); } else { resOpen(rr); } /* 可下載的素材才有下載鈕 */
      }
      else if (a === 'resplay') { /* 20261203；20261216 音檔也走這裡 */
        var vid = el.getAttribute('data-r'), vr = ex.concat(cid ? courseResources(courseById(cid)) : []).filter(function (x) { return x.id === vid; })[0]; if (!vr) { return; }
        resOpen(vr);
      }
    });
    return { redraw: draw };
  }

  g.TLI_PL = {
    calSyncMount: calSyncMount, calSyncHtml: calSyncHtml, materialsMount: materialsMount, classUnitItems: classUnitItems, classResToggle: classResToggle, classResPanel: classResPanel, classResMount: classResMount, /* 20261130 */ classUnitMatHtml: classUnitMatHtml, classUnitMatMount: classUnitMatMount, /* 20261203 */ classSecNames: classSecNames, classLessonItems: classLessonItems, classVidRowHtml: classVidRowHtml, classVid: classVid, /* 20261216 */ classVidTeacherHtml: classVidTeacherHtml, classVidTeacherMount: classVidTeacherMount, teacherOutlineMount: teacherOutlineMount, quizQsOpen: quizQsOpen, /* 20261217 */ calBtnHtml: calBtnHtml, CLASS_ORDER: CLASS_ORDER, CLASS_SEED_SLEAVE: CLASS_SEED_SLEAVE, rollSeedMark: rollSeedMark, classAttendance: classAttendance, CLASS_TESTS: CLASS_TESTS, classTestName: classTestName, classTestOf: classTestOf, classTestDate: classTestDate, CLASS_MAT_CID: CLASS_MAT_CID, classPlan: classPlan, classUnitQuiz: classUnitQuiz, unitQuizState: unitQuizState, saveUnitQuiz: saveUnitQuiz, unitQuizCtrl: unitQuizCtrl, setUnitQuizCtrl: setUnitQuizCtrl, classTestCtrl: classTestCtrl, setClassTestCtrl: setClassTestCtrl, classTestState: classTestState, quizCdHtml: quizCdHtml, quizCdMount: quizCdMount, /* 20261215 倒數 */ uqcFmt: uqcFmt, nowLocalStr: nowLocalStr, /* 20261215 單元測驗開始／結束 */ classPlanTitle: classPlanTitle, classPlanSecsHtml: classPlanSecsHtml, classPlanPoints: classPlanPoints, classPrepItems: classPrepItems, loungePlanPoints: loungePlanPoints, loungePrepItems: loungePrepItems, SHOW_UNIT_QUIZ: SHOW_UNIT_QUIZ, vodQuizzes: vodQuizzes, /* 20261216 影音課程單元測驗 */ CLASS_N: CLASS_N, CLASS_SCHED: CLASS_SCHED, CLASS_SEED_TLEAVE: CLASS_SEED_TLEAVE, classSessions: classSessions,
    today: TODAY, week: WEEK, weekStart: weekStart, nowUtc: NOW_UTC, T: T, esc: esc, wd: wd, mdLabel: mdLabel, addDays: addDays, pad: pad, qs: qs, xl: xl,
    partner: partner, quotaCfg: quotaCfg, toolName: toolName, projectName: projectName, classes: classes, classById: classById, teacherById: teacherById, teacherRosters: teacherRosters, rosterById: rosterById,
    rosterByEmail: rosterByEmail, students: students, teacherOfClass: teacherOfClass, teacherForRoster: teacherForRoster, isExistingMember: isExistingMember,
    COURSES: COURSES, UNITS: COURSES[0].chapters, TOTAL_ITEMS: TOTAL_ITEMS, courseName: courseName, classCourseName: classCourseName, dataName: dataName, unitName: unitName, chapterLabel: chapterLabel, secNo: secNo, typeName: typeName, nextOpenItem: nextOpenItem,
    me: me, signInStudent: signInStudent, signInTeacher: signInTeacher, teacherMe: teacherMe, activate: activate, isFresh: isFresh,
    progress: progress, behind: behind, lounge: lounge, seedHistory: seedHistory, LEVELS: LEVELS, levelName: levelName, sessLevel: sessLevel, levelMatch: levelMatch, classLevel: classLevel, loungePlans: loungePlans, sessionsFor: sessionsFor, teacherSessions: teacherSessions, openSession: openSession, replaceOpened: replaceOpened, closeOpened: closeOpened, book: book, cancel: cancel, cancellable: cancellable,
    bookings: bookings, myBookings: myBookings, csv: csv, download: download
  };
})(window);
