/* 題目庫「新增／編輯題目」彈窗（測驗管理 a22、標準化語言能力測驗 a29 共用）
   2026-11-26 使用者要求：原右側抽屜改成彈窗，依兩份客戶文件完善：
   - 《TLI Connect 練習測驗系統 教學需求規格書_1A階段考題及功能》（下稱「規格書」，編號 Q-xx、C?-?）
   - 《TLI_Connect_測驗類型與名詞定義_1125》
   使用者決定（2026-11-26）：
   1. 題型＝規格書 7 種（聽力選擇、填空選擇、重組句子、圖文配對、翻譯、讀解、聽解）＋保留「問答」「錄音上傳」；
   2. Q-09 注音／拼音／簡體：每個文字欄另填；
   3. Q-08 是否顯示正解與解析：放「測驗層」（建立測驗），不在題目裡；
   4. 配分放「建立測驗」；「一頁多題」＝複合題型（一題含多個子題，子題可選不同題型）＝讀解、聽解。
   資料全部存在 q.detail（v:2）。
   2026-11-30 使用者指示：
   - 舊題型刪除：舊示意題目已在題目庫資料轉成新題型（a22、a29 QUESTION_BANK）；沒有作答內容的題目，載入時補示意選項（sampleQ），W02 題目帶入 _shared_masters.js onsiteQuizQuestions 的真實內容。
   - 每種題型的「題目」都可放文字、圖片、音檔；「答案」的每個項目（選項、詞卡、詞塊、配對項目）也都可放文字、圖片、音檔，三者不必都填，但至少要填一種。
   - 單選題、多選題、聽力選擇維持三個題型（不合併）。
   依賴頁面：TLI_I18N、TLI_MASTERS、QUESTION_BANK、QLEVELS、QTOPICS、topicLabel、qtypeShortLabel、findQuestion、addQuestionToBank、escHtml、escAttr、toast、renderBankList、qbUsage */
(function(){
var st = document.createElement('style');
st.textContent =
 '.qbm-mask{display:none;position:fixed;inset:0;background:rgba(16,24,40,.42);z-index:160;align-items:center;justify-content:center;}' +
 '.qbm-mask.open{display:flex;}' +
 '.qbm{background:#fff;border-radius:10px;width:860px;max-width:94vw;max-height:90vh;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(16,24,40,.25);}' +
 '.qbm-head{padding:16px 22px;border-bottom:1px solid var(--g200);display:flex;justify-content:space-between;align-items:flex-start;flex-shrink:0;}' +
 '.qbm-head h3{margin:0 0 4px;font-size:16px;}' +
 '.qbm-body{padding:14px 22px 6px;overflow-y:auto;flex:1;}' +
 '.qbm-foot{padding:12px 22px;border-top:1px solid var(--g200);text-align:right;flex-shrink:0;background:#fff;border-radius:0 0 10px 10px;}' +
 '.qbm .sec{font-weight:700;font-size:13.5px;margin:16px 0 8px;padding-top:12px;border-top:1px dashed var(--g200);}' +
 '.qbm .sec:first-child{border-top:none;margin-top:0;padding-top:0;}' +
 '.qbm .rt{display:block;flex:1;min-width:0;}' +
 '.qbm .rt>input[type=text],.qbm .rt>textarea{width:100%;border-top-left-radius:0;}' +
 '.qbm .ltabs{display:flex;gap:2px;margin-bottom:-1px;position:relative;}' +
 '.qbm .ltab{border:1px solid var(--g200);border-bottom:none;background:var(--g50);color:var(--g500);font:inherit;font-size:12px;padding:3px 12px;border-radius:7px 7px 0 0;cursor:pointer;}' +
 '.qbm .ltab.on{background:#fff;color:var(--g900,#101828);font-weight:600;}' +
 '.qbm .qblk{border-radius:10px;padding:10px 14px 12px;margin:14px 0;border:1px solid;}' +
 '.qbm .qblk.q{background:#EEF4FF;border-color:#C7D7FE;}' +
 '.qbm .qblk.a{background:#ECFDF3;border-color:#A6F4C5;}' +
 '.qbm .qblk-t{margin:0 0 8px;font-size:13.5px;font-weight:700;}' +
 '.qbm .qblk.q .qblk-t{color:#2F4FB8;}.qbm .qblk.a .qblk-t{color:#067647;}' +
 '.qbm .qblk>.sec:first-of-type{border-top:none;margin-top:0;padding-top:0;}' +
 /* 20261201 使用者指示：預覽參考前台學生平台的測驗作答畫面（會員區 m11_quiz.html 滿版作答）：滿版、上方列（測驗名稱＋關閉）、進度條＋計時、題號列、題目卡（標記稍後／上一題／下一題）、交卷鈕；顏色、尺寸沿用該頁。語系、版面、正解切換是後台預覽專用，放在上方列下方的「預覽設定」列 */
 '.pvm-mask{display:none;position:fixed;inset:0;background:#F5F7FA;z-index:2147483000;overflow-y:auto;color:#101828;font-size:15px;}' +
 '.pvm-mask.open{display:block;}body.pvm-on .toast{z-index:2147483001;}' +
 '.pvm-head{position:sticky;top:0;z-index:3;background:#fff;border-bottom:1px solid #E4E7EC;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;}' +
 '.pvm-head .t{display:flex;flex-direction:column;min-width:0;}.pvm-head .t b{font-size:15px;overflow-wrap:anywhere;}.pvm-head .t span{font-size:12px;color:#667085;}' +
 '.pvm-tools{background:#fff;border-bottom:1px solid #E4E7EC;padding:8px 16px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:12.5px;color:#667085;}' +
 '.pvm-tools>b{color:#101828;font-size:12.5px;}' +
 '.pvm-tools label{display:inline-flex;gap:5px;align-items:center;cursor:pointer;}.pvm-tools input{width:auto;margin:0;}' +
 '.pvm-tools .pill{display:inline-flex;gap:0;border:1px solid #E4E7EC;border-radius:999px;overflow:hidden;}' +
 '.pvm-tools .pill button{border:none;background:#fff;font:inherit;font-size:12.5px;padding:4px 12px;cursor:pointer;color:#667085;}' +
 '.pvm-tools .pill button.on{background:#1B4E8C;color:#fff;}' +
 '.pvm-wrap{max-width:960px;margin:0 auto;padding:18px 16px 40px;box-sizing:border-box;}' +
 '@media(min-width:1024px){.pvm-wrap{padding:18px 32px 40px;}}' +
 '.pvm-name{font-size:19px;font-weight:700;margin:6px 0 4px;overflow-wrap:anywhere;}' +
 '.pvm-qtop{position:sticky;z-index:2;background:#F5F7FA;padding:14px 0 4px;}' +
 '.pvm-prow{display:flex;align-items:center;gap:10px;}' +
 '.pvm-prog{flex:1;height:8px;border-radius:6px;background:#E4E7EC;overflow:hidden;}.pvm-prog>div{height:100%;width:0;background:#1B4E8C;border-radius:6px;transition:width .25s;}' +
 '.pvm-timer{flex:none;font-size:14px;font-weight:700;color:#1B4E8C;background:#E6EEF8;border-radius:20px;padding:4px 12px;white-space:nowrap;}' +
 '.pvnav{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0 16px;}' +
 '.pvn{width:32px;height:32px;border-radius:8px;border:1px solid #E4E7EC;background:#fff;font:inherit;font-size:12.5px;font-weight:700;color:#667085;cursor:pointer;position:relative;padding:0;}' +
 '.pvn.done{background:#E4F5F0;border-color:#BEE6D9;color:#0B6B52;}' +
 '.pvn.cur{border-color:#1B4E8C;color:#1B4E8C;box-shadow:0 0 0 2px #E6EEF8;}' +
 '.pvn.flag::after{content:"";position:absolute;top:-3px;right:-3px;width:8px;height:8px;border-radius:50%;background:#E8792B;border:1.5px solid #fff;}' +
 '.pvq{background:#fff;border:1px solid #E4E7EC;border-radius:12px;box-shadow:0 1px 3px rgba(16,24,40,.08),0 1px 2px rgba(16,24,40,.04);padding:16px;margin-bottom:12px;scroll-margin-top:var(--pvst,150px);}' +
 '.pvq-h{display:flex;gap:8px;align-items:center;margin-bottom:8px;font-size:12.5px;color:#667085;}' +
 '.pv-badge{display:inline-block;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:700;white-space:nowrap;background:#E6EEF8;color:#1B4E8C;}' +
 '.pvq-stem{font-size:15.5px;font-weight:700;line-height:1.6;margin:6px 0 16px;}' +
 '.pv-sub .pvq-stem{font-size:14.5px;margin:4px 0 10px;}' +
 '.pv-img{display:flex;align-items:center;justify-content:center;gap:6px;height:110px;border-radius:10px;background:#F5F7FA;border:1px dashed #E4E7EC;color:#667085;font-size:12.5px;margin:6px 0;}' +
 '.pv-aud{display:flex;align-items:center;gap:10px;border:1px solid #E4E7EC;border-radius:999px;padding:6px 14px;background:#F5F7FA;font-size:12.5px;margin:6px 0;max-width:420px;}' +
 '.pv-aud i{font-style:normal;flex:1;height:4px;background:#E4E7EC;border-radius:2px;}' +
 '.pv-opt{display:flex;gap:10px;align-items:center;padding:11px 12px;border:1px solid #E4E7EC;border-radius:8px;margin-bottom:8px;font-size:13.5px;cursor:pointer;background:#fff;}' +
 '.pv-opt:hover{border-color:#1B4E8C;}.pv-opt.sel{border-color:#1B4E8C;background:#F7FAFF;}' +
 '.pv-opt .mk{flex:none;width:18px;height:18px;border:1.5px solid #E4E7EC;box-sizing:border-box;display:flex;align-items:center;justify-content:center;}' +
 '.pv-opt.sel .mk{background:#1B4E8C;border-color:#1B4E8C;}.pv-opt.sel .mk::after{content:"";width:4px;height:8px;border:solid #fff;border-width:0 2px 2px 0;transform:translateY(-1px) rotate(45deg);}' +
 '.pv-chip{display:inline-block;border:1px solid #E4E7EC;background:#fff;border-radius:8px;padding:4px 12px;margin:3px 6px 3px 0;font-size:14px;cursor:pointer;}' +
 '.pv-chip.sel{border-color:#1B4E8C;background:#F7FAFF;}' +
 '.pv-blank{display:inline-block;min-width:56px;border-bottom:2px solid #1B4E8C;text-align:center;color:#1B4E8C;font-size:12px;margin:0 3px;}' +
 '.pv-line{min-height:38px;border:1px dashed #98A2B3;border-radius:8px;margin:8px 0;padding:6px;}' +
 '.pv-sub{border-left:3px solid #1B4E8C;padding:4px 0 4px 14px;margin:14px 0 0;}' +
 '.pv-pass{background:#FFF7E6;border:1px solid #F5D48F;border-radius:10px;padding:12px 14px;margin-bottom:10px;line-height:1.8;}' +
 '.pv-expl{margin-top:10px;background:#EEF4FF;border-radius:8px;padding:9px 12px;font-size:13px;}' +
 '.pvm-body textarea{width:100%;box-sizing:border-box;border:1px solid #E4E7EC;border-radius:8px;padding:11px 12px;font:inherit;font-size:14px;}' +
 '.pvm-body.cn .pv-t{display:none;}.pvm-body .pv-c{display:none;}.pvm-body.cn .pv-c{display:inline;}' +
 '.pv-aux{display:none;font-size:.85em;color:#667085;font-weight:400;line-height:1.5;}' +
 '.pvm-body.zy .pv-zy,.pvm-body.py .pv-py{display:block;}' +
 '.pv-ans{display:none;}.pvm-body.ans .pv-ans{display:block;}.pvm-body.ans b.pv-ans{display:inline;}' +
 '.pvm-body.ans .pv-opt.okc{border-color:#47B881;background:#ECFDF3;}' +
 '.pvm-body.single .pvq{display:none;}.pvm-body.single .pvq.cur{display:block;}' +
 '.pvq-act{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:18px;flex-wrap:wrap;}' +
 '.pvq-step{display:flex;gap:8px;}.pvm-body:not(.single) .pvq-step{display:none;}' +
 '.pv-flagbtn{display:flex;align-items:center;gap:5px;background:none;border:1px solid #E4E7EC;border-radius:8px;padding:9px 12px;font:inherit;font-size:12.5px;font-weight:700;color:#667085;cursor:pointer;min-height:40px;}' +
 '.pv-flagbtn svg{width:14px;height:14px;}.pv-flagbtn.on{color:#CF691F;border-color:#F5CBA1;background:#FCEBDC;}' +
 '.pvm-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #E4E7EC;background:#fff;color:#101828;border-radius:8px;padding:7px 12px;font:inherit;font-size:12.5px;font-weight:700;min-height:36px;cursor:pointer;flex:none;}' +
 '.pvm-btn:hover{background:#F5F7FA;}.pvm-btn:disabled{background:#E4E7EC;color:#98A2B3;cursor:not-allowed;}' +
 '.pvm-submit{display:flex;width:100%;justify-content:center;align-items:center;border:none;border-radius:8px;background:#E8792B;color:#fff;font:inherit;font-size:14px;font-weight:700;min-height:44px;margin-top:16px;cursor:pointer;}.pvm-submit:hover{background:#CF691F;}' +
 '.qbp-mask{display:none;position:fixed;inset:0;background:rgba(16,24,40,.42);z-index:170;align-items:center;justify-content:center;}' +
 '.qbp-mask.open{display:flex;}' +
 '.qbp{background:#fff;border-radius:12px;width:520px;max-width:94vw;max-height:90vh;overflow-y:auto;padding:22px 24px;box-shadow:0 12px 40px rgba(16,24,40,.25);}' +
 '.qbp h3{margin:0 0 14px;font-size:16px;}' +
 '.qbp .fr{margin-bottom:10px;}.qbp .fr>label{display:block;font-size:13.5px;color:var(--g500);margin-bottom:4px;}' +
 '.qbp select,.qbp input[type=text]{width:100%;padding:7px 10px;border:1px solid var(--g200);border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box;}' +
 '.qbp .ptabs{display:flex;gap:18px;border-bottom:1px solid var(--g200);margin:10px 0;}' +
 '.qbp .ptabs button{background:none;border:none;border-bottom:2px solid transparent;font:inherit;font-size:13.5px;padding:6px 2px;cursor:pointer;color:var(--g500);}' +
 '.qbp .ptabs button.on{color:var(--navy,#1B4A8A);border-bottom-color:var(--navy,#1B4A8A);font-weight:600;}' +
 '.qbp .tagrow{display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center;margin-top:10px;font-size:13.5px;}' +
 '.qbp .tagrow label{cursor:pointer;display:inline-flex;align-items:center;gap:5px;}' +
 '.qbp .plist{border:1px solid var(--g200);border-radius:8px;margin-top:8px;max-height:240px;overflow-y:auto;padding:4px 10px;}' +
 '.qbp .prow{display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px dashed var(--g200);font-size:13.5px;cursor:pointer;}' +
 '.qbp .prow:last-child{border-bottom:none;}' +
 '.qbp .pfoot{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:14px;}' +
 '.qbm .apick{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;}' +
 '.qbm .apick .chip{background:#fff;border:1px solid var(--g200);border-radius:6px;padding:3px 9px;font-size:12.5px;}' +
 '.qbm .asset{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px;}' +
 '.qbm .asset select,.qbm .asset input[type=text],.qbm .asset input[type=number]{padding:5px 8px;border:1px solid var(--g200);border-radius:6px;font:inherit;font-size:12.5px;}' +
 '.qbm .row{display:flex;gap:8px;align-items:flex-start;margin-bottom:10px;}' +
 '.qbm .row>.n{flex:none;width:22px;text-align:right;font-size:12px;color:var(--g500);padding-top:8px;}' +
 '.qbm .row>input[type=radio],.qbm .row>input[type=checkbox]{width:auto;flex:none;margin-top:9px;}' +
 '.qbm .xbtn{flex:none;font-size:11.5px;padding:4px 8px;}' +
 '.qbm .sub{border:1px solid var(--g200);border-radius:10px;padding:10px 14px;margin-bottom:12px;background:#fff;}' +
 '.qbm .sub-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px;}' +
 '.qbm .warn{background:#FFF7E6;border:1px solid #F5D48F;border-radius:8px;padding:8px 12px;font-size:12.5px;margin-bottom:10px;}' +
 '.qbm textarea{width:100%;min-height:64px;padding:7px 10px;border:1px solid var(--g200);border-radius:8px;font:inherit;font-size:13px;resize:vertical;box-sizing:border-box;}' +
 '.qbm input[type=text],.qbm select,.qbm input[type=number]{padding:7px 10px;border:1px solid var(--g200);border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box;}';
document.head.appendChild(st);

var T = function(a, b){ return TLI_I18N.t(a, b); };
var QB_TYPES = ['單選題','多選題','聽力選擇','填空選擇','重組句子','圖文配對','翻譯','讀解','聽解','問答','錄音上傳'];
var QB_SUB_TYPES = ['單選題','多選題','填空選擇','重組句子','圖文配對','翻譯','問答','錄音上傳'];   // 子題＝複合題型內的小題；「選擇題」＝規格書 C3 單選／多選元件（C5-4 小題可混用不同題型）
var QB_COMPOUND = ['讀解','聽解'];
var QB_CHOICE = ['單選題','多選題'];   // 2026-11-26 使用者新增：題目與選項可搭配文字／圖片／音檔，至少填一種
var SCORING = ['全對才給分','依答對比例給分','答錯扣分'];   // C3-2
var SCORING_EN = {'全對才給分':'All correct to score','依答對比例給分':'Partial credit by correct ratio','答錯扣分':'Deduct for wrong answers'};
var EN = {'聽力選擇':'Listening Choice','填空選擇':'Fill-in Choice','圖文配對':'Picture-Text Matching','翻譯':'Translation','讀解':'Reading Comprehension','聽解':'Listening Comprehension','單選題':'Single Choice','多選題':'Multiple Choice'};
window.QUESTION_TYPE_EN = window.QUESTION_TYPE_EN || {};
Object.keys(EN).forEach(function(k){ if (!QUESTION_TYPE_EN[k]) QUESTION_TYPE_EN[k] = EN[k]; });
function tl(t){ return T(t, QUESTION_TYPE_EN[t] || t); }

var QB_ED = null, QB_X = {}, QB_AFTER = null;

/* ---------- 預設資料 ---------- */
function rt(){ return {t:'', zy:'', py:'', cn:''}; }
function img(){ return {id:'', alt:''}; }
function aud(){ return {id:'', plays:'', drag:true, transcript:''}; }
/* 20261130：答案的每個項目（選項、詞卡、詞塊、配對項目）一律可放文字＋圖片＋音檔 */
function opt(){ return {r:rt(), img:img(), audio:''}; }
function card(){ return {r:rt(), img:img(), audio:'', slot:''}; }
function piece(){ return {r:rt(), img:img(), audio:'', distractor:false}; }
function pitem(){ return {r:rt(), img:img(), audio:'', to:''}; }
function pitemB(){ return {r:rt(), img:img(), audio:''}; }
function newQ(type){
  return {qtype:type||'聽力選擇', stem:rt(), stemImg:img(), audio:aud(), passage:rt(), passageImg:img(),
    multi:false, scoring:SCORING[0], shuffle:false, options:[opt(), opt()], correct:[],
    bank:[card(), card()], reuse:false, perBlank:false,
    pieces:[piece(), piece()], altOrders:[],
    pairMode:'one', pa:[pitem(), pitem()], pb:[pitemB(), pitemB()],
    refAnswer:'', recSec:60, rubric:'', subs:[],
    expl:rt(), explImg:img(), explAudio:''};
}
function clone(o){ return JSON.parse(JSON.stringify(o)); }
/* 每個作答項目補齊文字／圖片／音檔欄位（舊存檔或配對項目舊的 kind 欄位） */
function normQ(e){
  ['options', 'bank', 'pieces', 'pa', 'pb'].forEach(function(k){ (e[k] || []).forEach(function(it){ if (!it.r) it.r = rt(); if (!it.img) it.img = img(); if (it.audio == null) it.audio = ''; delete it.kind; }); });
  (e.subs || []).forEach(normQ);
  return e;
}
/* 20261130：題目庫裡沒有作答內容的示意題目（原舊題型轉來的），載入時補示意內容，讓每題都能預覽、儲存。
   W02 自我介紹的題目改帶入共用主檔 onsiteQuizQuestions（使用者 2026-11-26 提供的題庫範例：題目、拼音、選項、答案、英文翻譯）。 */
function sampleQ(e, q){
  var S1 = function(t){ var r = rt(); r.t = t; return r; };
  var src = null, OQ = (TLI_MASTERS && TLI_MASTERS.onsiteQuizQuestions) || {};
  Object.keys(OQ).forEach(function(k){ OQ[k].forEach(function(x){ if (x.id === q.id) src = x; }); });
  if (src && QB_CHOICE.indexOf(e.qtype) > -1){
    e.stem.t = src.text; e.stem.py = src.pinyin || '';
    e.options = src.options.map(function(s){ var o = opt(), m = /^(\S+)\s+(.+)$/.exec(s); o.r.t = m ? m[1] : s; o.r.py = m ? m[2] : ''; return o; });
    e.correct = [src.answer]; if (src.en) e.expl.t = T('英文：', 'English: ') + src.en;
    return e;
  }
  e.sample = true;
  var t = e.qtype, sm = q.summary || '';
  e.stem.t = sm;
  if (QB_CHOICE.indexOf(t) > -1 || t === '聽力選擇'){
    e.options = [1, 2, 3].map(function(i){ var o = opt(); o.r.t = T('（示意）選項 ' + i, '(Sample) Option ' + i); return o; });
    e.correct = e.multi ? [0, 1] : [0];
  } else if (t === '填空選擇'){
    e.stem.t = sm + '\n' + T('（示意）___', '(Sample) ___');
    e.bank = [card(), card()]; e.bank[0].r.t = T('（示意）詞卡 1', '(Sample) Card 1'); e.bank[0].slot = 1; e.bank[1].r.t = T('（示意）干擾詞卡', '(Sample) Distractor');
  } else if (t === '重組句子'){
    var m = /[（(]([^）)]+)[）)]/.exec(sm), words = m ? m[1].split(/[／\/]/) : [T('（示意）句子 1', '(Sample) Sentence 1'), T('（示意）句子 2', '(Sample) Sentence 2'), T('（示意）句子 3', '(Sample) Sentence 3')];
    if (m) e.stem.t = sm.replace(m[0], '');
    e.pieces = words.map(function(w){ var p = piece(); p.r.t = w.trim(); return p; });
  } else if (t === '圖文配對'){
    e.pa = [pitem(), pitem()]; e.pb = [pitemB(), pitemB()];
    e.pa.forEach(function(it, i){ it.r.t = T('（示意）A 項 ' + (i + 1), '(Sample) A ' + (i + 1)); it.to = i + 1; });
    e.pb.forEach(function(it, i){ it.r.t = T('（示意）B 項 ' + (i + 1), '(Sample) B ' + (i + 1)); });
  } else if (t === '問答'){
    e.refAnswer = T('（示意）參考答案', '(Sample) Reference answer');
  }
  return e;
}
function qbLoad(q){
  var d = q && q.detail, e;
  if (d && d.v === 2){ e = newQ(d.qtype); var c = clone(d); Object.keys(c).forEach(function(k){ e[k] = c[k]; }); }
  else {
    e = newQ(q ? q.qtype : '聽力選擇');
    if (QB_CHOICE.indexOf(e.qtype) > -1) e.multi = (e.qtype === '多選題');
    if (q) sampleQ(e, q);
  }
  normQ(e);
  e.id = q ? q.id : null; e.level = q ? (q.levelRangeId || '') : ''; e.topic = q ? q.topic : QTOPICS[0];
  return e;
}

/* ---------- 路徑存取（輸入欄直接寫回 QB_ED，不用收集步驟） ---------- */
function G(path){ path = path.replace(/^\./, ''); var o = QB_ED; path.split('.').forEach(function(k){ o = (o == null) ? o : o[k]; }); return o; }
function S(path, val){ path = path.replace(/^\./, ''); var ks = path.split('.'), last = ks.pop(), o = QB_ED; ks.forEach(function(k){ o = o[k]; }); o[last] = val; }
window.qbS = S;
window.qbSB = function(path, on){ S(path, !!on); };
window.qbSN = function(path, v){ S(path, v === '' ? '' : Number(v)); };
function rerender(){ var b = document.getElementById('qbModalBody'), sc = b ? b.scrollTop : 0; render(); if (b) b.scrollTop = sc; }
window.qbRerender = rerender;

/* ---------- 欄位元件 ---------- */
function pa(path){ return "'" + path + "'"; }
var RT_TABS = [['t','繁體','Traditional'], ['zy','注音','Zhuyin'], ['py','拼音','Pinyin'], ['cn','簡體','Simplified']];
/* 2026-11-26 使用者要求：同一欄位的不同語系版本用分頁表示（繁體為主，另有注音、拼音、簡體；Q-09），已填的分頁顯示 ✓ */
function richText(path, o){
  o = o || {}; var v = G(path), cur = QB_X[path] || 't';
  var curTab = RT_TABS.filter(function(f){ return f[0] === cur; })[0];
  var tabs = '<div class="ltabs">' + RT_TABS.map(function(f){
    return '<button type="button" class="ltab' + (cur === f[0] ? ' on' : '') + '" onclick="qbTab(' + pa(path) + ',' + pa(f[0]) + ')">' + T(f[1], f[2]) + (f[0] !== 't' && v[f[0]] ? ' ✓' : '') + '</button>';
  }).join('') + '</div>';
  var ph = cur === 't' ? (o.ph ? ' placeholder="' + escAttr(o.ph) + '"' : '') : ' placeholder="' + escAttr(T('此欄的' + curTab[1] + '版本（選填）', 'Optional ' + curTab[2] + ' version of this field')) + '"';
  var ctl = o.multi
    ? '<textarea' + ph + ' oninput="qbS(' + pa(path + '.' + cur) + ',this.value)">' + escHtml(v[cur]) + '</textarea>'
    : '<input type="text"' + ph + ' value="' + escAttr(v[cur]) + '" oninput="qbS(' + pa(path + '.' + cur) + ',this.value)">';
  return '<div class="rt">' + tabs + ctl + '</div>';
}
window.qbTab = function(path, k){ QB_X[path] = k; rerender(); };
function libItems(key){ var l = (TLI_MASTERS.resourceLibraries || []).filter(function(x){ return x.key === key; })[0]; return l ? l.items : []; }
function selectOf(items, val, handler, ph){
  return '<select onchange="' + handler + '"><option value="">' + ph + '</option>' + items.map(function(a){ return '<option' + (a === val ? ' selected' : '') + '>' + escHtml(a) + '</option>'; }).join('') + '</select>';
}
/* ---------- 共用「從資源庫選擇」彈窗（2026-11-26 使用者要求：版面比照課程編輯器的「選擇封面圖片」挑選彈窗；
   之後凡是從資源庫選素材都用這個彈窗，視需要固定素材類型）
   用法：qbPick(libKey, 寫回的欄位路徑, fixedType)；fixedType 預設 true＝素材類型固定且不可改；選定後把素材名稱寫回欄位。 ---------- */
var QBP = null;
function assetPick(key, val, path, ph){
  var lib = (TLI_MASTERS.resourceLibraries || []).filter(function(x){ return x.key === key; })[0];
  var cp = pa(path), ck = pa(key);
  return '<span class="apick">' + (val
    ? '<span class="chip">' + escHtml(val) + '</span><button type="button" class="btn ghost sm" onclick="qbPick(' + ck + ',' + cp + ')">' + T('更換','Change') + '</button><button type="button" class="btn ghost sm" onclick="qbS(' + cp + ',\'\');qbRerender()" aria-label="' + T('清除','Clear') + '">×</button>'
    : '<button type="button" class="btn ghost sm" onclick="qbPick(' + ck + ',' + cp + ')">' + ph + '</button>') + '</span>';
}
function pickLibs(){ return TLI_MASTERS.resourceLibraries || []; }
function pickLib(){ return pickLibs().filter(function(l){ return l.key === QBP.key; })[0]; }
/* 題目（含複合題型的子題）是否有多選題：建立測驗時才需要設定多選評分規則 */
window.qbHasMulti = function(q){
  var d = q && q.detail; if (!d || d.v !== 2) return false;
  var m = function(x){ return x.multi && (QB_CHOICE.indexOf(x.qtype) > -1 || x.qtype === '聽力選擇') ; };
  return m(d) || (d.subs || []).some(m);
};
window.QB_SCORING = SCORING; window.QB_SCORING_EN = SCORING_EN;
window.qbPick = function(key, path, fixed){
  var cur = G(path);
  QBP = {key:key, path:path, fixed:fixed !== false, q:'', tagF:[], sel:(cur ? [String(cur)] : []), tab:'lib', newName:'', newTags:[], newFile:''};
  if (!document.getElementById('qbPickMask')){
    var d = document.createElement('div'); d.className = 'qbp-mask'; d.id = 'qbPickMask';
    d.setAttribute('onclick', 'if(event.target===this)qbPickClose()');
    d.innerHTML = '<div class="qbp" id="qbPickBody"></div>'; document.body.appendChild(d);
  }
  pickRender(); document.getElementById('qbPickMask').classList.add('open');
};
window.qbPickClose = function(){ var m = document.getElementById('qbPickMask'); if (m) m.classList.remove('open'); };
function pickRender(){
  var P = QBP, lib = pickLib(), tags = TLI_MASTERS.activeContentTagNames ? TLI_MASTERS.activeContentTagNames() : [], q = P.q.trim().toLowerCase(), body, foot;
  var title = {images:T('選擇圖片','Choose an image'), audio:T('選擇音檔','Choose an audio file')}[P.key] || T('從資源庫選擇','Choose from the library');
  var typeSel = '<select' + (P.fixed ? ' disabled' : '') + ' onchange="qbPickSet(\'type\',this.value)">' + pickLibs().map(function(l){ return '<option value="' + l.key + '"' + (l.key === P.key ? ' selected' : '') + '>' + l.label + '</option>'; }).join('') + '</select>';
  if (P.tab === 'lib'){
    var rows = lib.items.map(function(n, i){ var id = lib.prefix + i; return {id:id, name:n, tags:(lib.tags || {})[id] || []}; })
      .filter(function(x){ return !q || x.name.toLowerCase().indexOf(q) >= 0; })
      .filter(function(x){ return !P.tagF.length || x.tags.some(function(t){ return P.tagF.indexOf(t) >= 0; }); });
    body = '<input type="text" id="qbp_q" placeholder="' + T('搜尋素材名稱','Search asset name') + '" value="' + escAttr(P.q) + '" oninput="qbPickSet(\'q\',this.value);var e=document.getElementById(\'qbp_q\');e.focus();e.setSelectionRange(e.value.length,e.value.length)">' +
      '<div class="tagrow"><span style="color:var(--g500)">' + T('內容標籤','Content tags') + '</span>' + tags.map(function(t){ return '<label><input type="checkbox" style="width:auto"' + (P.tagF.indexOf(t) > -1 ? ' checked' : '') + ' onchange="qbPickTag(\'' + escAttr(t) + '\',this.checked)"> ' + escHtml(t) + '</label>'; }).join('') + '</div>' +
      '<div class="hint" style="margin-top:6px">' + T('複選時符合任一標籤即可','Matches any selected tag') + '</div>' +
      '<div class="plist">' + (rows.map(function(x){ return '<label class="prow"><input type="radio" name="qbp_pk" style="width:auto"' + (P.sel[0] === x.name ? ' checked' : '') + ' onchange="qbPickSet(\'sel\',this.dataset.n)" data-n="' + escAttr(x.name) + '"><span>' + escHtml(x.name) + (x.tags.length ? ' <span class="small" style="color:var(--g500)">' + escHtml(x.tags.join('、')) + '</span>' : '') + '</span></label>'; }).join('') || '<div class="small" style="padding:8px 0">' + T('此庫沒有符合的素材。','No matching assets in this library.') + '</div>') + '</div>';
    foot = '<button class="btn" onclick="qbPickConfirm()">' + T('選用','Use') + '</button>';
  } else {
    body = '<div style="border:1px dashed var(--g500);border-radius:10px;background:var(--g50);padding:22px 16px;text-align:center"><button type="button" class="btn ghost" onclick="qbPickFile()">' + T('選擇新的素材檔案','Choose a new asset file') + '</button>' +
      '<div class="hint" style="margin-top:8px">' + (P.newFile ? T('已選擇檔案','File selected') : T('尚未選擇檔案','No file selected')) + '</div>' +
      '<div class="hint">' + T('僅限 ' + (lib.formats || '').split(',').join('、') + ' 格式。','Formats: ' + (lib.formats || '').split(',').join(', ') + ' only.') + '</div></div>' +
      '<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--g200)"><div class="fr"><label>' + T('素材名稱','Asset name') + ' <span class="req">*</span></label><input type="text" value="' + escAttr(P.newName) + '" oninput="qbPickSet(\'name\',this.value)"><div class="hint">' + T('由檔名自動帶入，可修改；不可清空新增。','Filled in from the file name and editable; it cannot be empty.') + '</div></div>' +
      '<div class="fr"><label>' + T('內容標籤','Content tags') + ' <span class="req">*</span></label><div class="tagrow" style="margin-top:0">' + tags.map(function(t){ return '<label><input type="checkbox" style="width:auto"' + (P.newTags.indexOf(t) > -1 ? ' checked' : '') + ' onchange="qbPickNewTag(\'' + escAttr(t) + '\',this.checked)"> ' + escHtml(t) + '</label>'; }).join('') + '</div><div class="hint">' + T('至少選一個。','Pick at least one.') + '</div></div></div>';
    foot = '<span class="hint" id="qbp_why" style="margin:0 auto 0 0"></span><button class="btn" id="qbp_ins" onclick="qbPickCreate()">' + T('新增並插入','Create and insert') + '</button>';
  }
  document.getElementById('qbPickBody').innerHTML = '<h3>' + title + '</h3>' +
    '<div class="fr"><label>' + T('素材類型','Asset type') + '</label>' + typeSel + '<div class="hint">' + (P.fixed ? T('這個欄位只能從' + lib.label + '選，素材類型固定為' + lib.label + '。','This field can only use the ' + lib.label + '; the asset type is fixed.') : T('選定後，資源庫只顯示該類型素材。','The library shows only assets of the selected type.')) + '</div></div>' +
    '<div class="ptabs"><button type="button" class="' + (P.tab === 'lib' ? 'on' : '') + '" onclick="qbPickSet(\'tab\',\'lib\')">' + T('資源庫','Library') + '</button><button type="button" class="' + (P.tab === 'new' ? 'on' : '') + '" onclick="qbPickSet(\'tab\',\'new\')">' + T('新增','New') + '</button></div>' +
    body + '<div class="pfoot"><button class="btn ghost" onclick="qbPickClose()">' + T('取消','Cancel') + '</button>' + foot + '</div>';
  if (P.tab === 'new') pickValid();
}
function pickMiss(){ var P = QBP, m = []; if (!P.newFile) m.push(T('素材檔案','Asset file')); if (!P.newName.trim()) m.push(T('素材名稱','Asset name')); if (!P.newTags.length) m.push(T('內容標籤','Content tags')); return m; }
function pickValid(){ var m = pickMiss(), w = document.getElementById('qbp_why'), b = document.getElementById('qbp_ins'); if (w) w.textContent = m.length ? T('尚缺：','Missing: ') + m.join(T('、',', ')) : ''; if (b) b.disabled = m.length > 0; }
window.qbPickSet = function(k, v){
  if (k === 'type'){ QBP.key = v; QBP.sel = []; QBP.newFile = ''; pickRender(); }
  else if (k === 'q'){ QBP.q = v; pickRender(); }
  else if (k === 'sel'){ QBP.sel = [v]; }
  else if (k === 'name'){ QBP.newName = v; pickValid(); }
  else if (k === 'tab'){ QBP.tab = v; pickRender(); }
};
window.qbPickTag = function(t, on){ var a = QBP.tagF; QBP.tagF = on ? (a.indexOf(t) < 0 ? a.concat(t) : a) : a.filter(function(x){ return x !== t; }); pickRender(); };
window.qbPickNewTag = function(t, on){ var a = QBP.newTags; QBP.newTags = on ? (a.indexOf(t) < 0 ? a.concat(t) : a) : a.filter(function(x){ return x !== t; }); pickValid(); };
window.qbPickFile = function(){ var lib = pickLib(); QBP.newFile = 'demo'; if (!QBP.newName.trim()) QBP.newName = lib.label.replace('庫', '') + '_新素材'; pickRender(); };
window.qbPickCreate = function(){
  if (pickMiss().length) return;
  var lib = pickLib(); lib.items.push(QBP.newName.trim()); lib.tags = lib.tags || {}; lib.tags[lib.prefix + (lib.items.length - 1)] = QBP.newTags.slice();
  QBP.sel = [QBP.newName.trim()]; qbPickConfirm();
};
window.qbPickConfirm = function(){
  if (!QBP.sel.length){ toast(T('請先選擇素材','Choose an asset first')); return; }
  S(QBP.path, QBP.sel[0]); qbPickClose(); rerender();
};

/* C1：圖片取自資源庫圖片庫；C1-4 替代文字 */
function imageField(path, label){
  var v = G(path);
  return '<div class="asset"><span class="small">' + (label || T('圖片','Image')) + '</span>' + assetPick('images', v.id, path + '.id', T('從資源庫選擇圖片','Choose from image library')) +
    (v.id ? '<input type="text" placeholder="' + T('替代文字（無障礙）','Alt text (accessibility)') + '" value="' + escAttr(v.alt) + '" oninput="qbS(' + pa(path + '.alt') + ',this.value)">' : '') + '</div>';
}
/* C2：音檔取自資源庫音頻庫；full＝含播放次數、拖曳進度、逐字稿 */
function audioField(path, full, label){
  var v = G(path);
  if (!full){ return '<div class="asset"><span class="small">' + (label || T('音檔','Audio')) + '</span>' + assetPick('audio', v, path, T('從資源庫選擇音檔','Choose from audio library')) + '</div>'; }
  return '<div class="asset"><span class="small">' + (label || T('音檔','Audio')) + '</span>' + assetPick('audio', v.id, path + '.id', T('從資源庫選擇音檔','Choose from audio library')) + '</div>' +
    '<div class="hint" style="margin-top:4px">' + T('逐字稿文字（是否顯示給學員，於「建立測驗」設定）','Transcript text (whether students see it is set in “Create Quiz”)') + '</div><textarea oninput="qbS(' + pa(path + '.transcript') + ',this.value)">' + escHtml(v.transcript) + '</textarea>' +
    '<div class="hint">' + T('可播放次數、是否允許拖曳進度，也在「建立測驗」統一設定。','Plays allowed and seeking are also set in “Create Quiz”.') + '</div>';
}
function lbl(text, req){ return '<label style="font-weight:600;font-size:13px;display:block;margin-bottom:5px">' + text + (req ? '<span class="req">*</span>' : '') + '</label>'; }
function delBtn(act, path, i){ return '<button type="button" class="btn ghost sm" style="flex:none" onclick="qbDel(' + pa(path) + ',' + i + ')" aria-label="' + T('移除','Remove') + '">×</button>'; }
function addBtn(path, kind, label){ return '<button type="button" class="btn ghost sm" onclick="qbAdd(' + pa(path) + ',' + pa(kind) + ')">' + label + '</button>'; }
var MAKERS = {opt:opt, piece:piece, pa:pitem, pb:pitemB, bank:card, alt:function(){ return ''; },
  sub:function(){ return newQ('單選題'); }};
window.qbAdd = function(path, kind){ G(path).push(MAKERS[kind]()); rerender(); };
window.qbDel = function(path, i){
  var arr = G(path); if (arr.length <= 1 && path.slice(-4) !== 'subs' && path.slice(-9) !== 'altOrders') return;
  arr.splice(i, 1);
  var m = /^(.*)options$/.exec(path);
  if (m){ var cp = m[1] + 'correct'; S(cp, G(cp).filter(function(c){ return c !== i; }).map(function(c){ return c > i ? c - 1 : c; })); }
  rerender();
};
window.qbMove = function(path, i, d){ var a = G(path), j = i + d; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; rerender(); };
window.qbToggleCorrect = function(path, i, on, multi){
  var c = G(path).slice(); var k = c.indexOf(i);
  if (!multi) c = on ? [i] : []; else { if (on && k < 0) c.push(i); if (!on && k > -1) c.splice(k, 1); }
  S(path, c);
};
window.qbType = function(path, val){
  S(path, val);
  if (QB_CHOICE.indexOf(val) > -1){ S(path.replace(/qtype$/, 'multi'), val === '多選題'); S(path.replace(/qtype$/, 'correct'), []); }
  if (QB_COMPOUND.indexOf(val) > -1){ var sp = path.replace(/qtype$/, 'subs'); if (!G(sp).length) G(sp).push(newQ('單選題')); }
  rerender();
};

/* ---------- 各題型區塊 ---------- */
/* 20261130：作答項目共用的「圖片＋音檔」（選填），與單選／多選的選項同一套 */
function mediaRow(p, o){
  return '<div class="asset">' + assetPick('images', o.img.id, p + '.img.id', T('選擇圖片（選填）','Choose image (optional)')) +
    (o.img.id ? '<input type="text" placeholder="' + T('替代文字','Alt text') + '" value="' + escAttr(o.img.alt) + '" oninput="qbS(' + pa(p + '.img.alt') + ',this.value)">' : '') +
    assetPick('audio', o.audio, p + '.audio', T('選擇音檔（選填）','Choose audio (optional)')) + '</div>';
}
var ITEM_HINT = function(){ return T('每個項目可放文字、圖片、音檔，三者不必都填，但至少要填一種。','Each item may hold text, image and/or audio — not all required, but at least one.'); };
function choiceBlock(p, e){
  var multi = e.multi;
  return '<div class="sec">' + T('選項與正解（C3）','Options and answer (C3)') + '</div>' +
    '<div class="row">' + (QB_CHOICE.indexOf(e.qtype) > -1 ? '' : '<label style="display:inline-flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" style="width:auto"' + (multi ? ' checked' : '') + ' onchange="qbSB(' + pa(p + '.multi') + ',this.checked);qbS(' + pa(p + '.correct') + ',[]);qbRerender()"> ' + T('多選（未勾為單選）','Multiple answers (unchecked = single)') + '</label>') +
    '</div>' +
    e.options.map(function(o, i){
      return '<div class="row"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="qbc_' + p.replace(/\./g, '_') + '"' + (e.correct.indexOf(i) > -1 ? ' checked' : '') + ' onchange="qbToggleCorrect(' + pa(p + '.correct') + ',' + i + ',this.checked,' + multi + ')" aria-label="' + T('正解','Correct') + '">' +
        '<div style="flex:1;min-width:0">' + richText(p + '.options.' + i + '.r', {ph: T('選項 ' + (i + 1), 'Option ' + (i + 1))}) + mediaRow(p + '.options.' + i, o) + '</div>' +
        delBtn('opt', p + '.options', i) + '</div>';
    }).join('') + addBtn(p + '.options', 'opt', T('＋ 新增選項','+ Add option')) +
    '<div class="hint">' + (multi ? T('勾選所有正確答案。','Tick every correct answer.') : T('點選正確答案。','Select the correct answer.')) + ' ' + T('選項數量不限；每個選項可放文字、圖片、音檔，三者不必都填，但至少要填一種（C3-3）。','Any number of options; each may hold text, image and/or audio — not all required, but at least one (C3-3).') + ' ' + T('選項是否隨機排序、多選題的評分規則（全對才給分／依答對比例給分／答錯扣分），都在「建立測驗」設定。','Option shuffling and the multiple-answer scoring rule (all correct / partial credit / deduct) are set in “Create Quiz”.') + '</div>';
}
function fillBlock(p, e){
  return '<div class="sec">' + T('詞卡與空格（Q-02、C4）','Word cards and blanks (Q-02, C4)') + '</div>' +
    '<div class="hint" style="margin:-4px 0 8px">' + T('題幹中用 ___（三個底線）標示空格，空格依出現順序為第 1、2… 格；每張詞卡填它放進第幾格，留白＝干擾項（C4-3）。','Mark blanks with ___ in the stem, numbered in order of appearance; give each card the blank it belongs to; leave empty for a distractor (C4-3).') + '</div>' +
    '<div class="row"><label style="display:inline-flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" style="width:auto"' + (e.reuse ? ' checked' : '') + ' onchange="qbSB(' + pa(p + '.reuse') + ',this.checked)"> ' + T('同一詞卡可重複使用（C4-2）','A card can be reused (C4-2)') + '</label>' +
    '<label style="display:inline-flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" style="width:auto"' + (e.perBlank ? ' checked' : '') + ' onchange="qbSB(' + pa(p + '.perBlank') + ',this.checked)"> ' + T('逐格給分（Q-02）','Score per blank (Q-02)') + '</label>' +
    '</div>' +
    e.bank.map(function(b, i){
      return '<div class="row"><span class="n">' + (i + 1) + '</span><div style="flex:1;min-width:0">' + richText(p + '.bank.' + i + '.r', {ph: T('詞卡文字','Card text')}) + mediaRow(p + '.bank.' + i, b) + '</div>' +
        '<span class="small" style="padding-top:8px">' + T('放入第','Blank #') + '</span><input type="number" min="1" style="width:70px" value="' + escAttr(b.slot) + '" oninput="qbSN(' + pa(p + '.bank.' + i + '.slot') + ',this.value)">' + delBtn('bank', p + '.bank', i) + '</div>';
    }).join('') + addBtn(p + '.bank', 'bank', T('＋ 新增詞卡','+ Add card')) + '<div class="hint">' + ITEM_HINT() + '</div>';
}
function piecesBlock(p, e, isTrans){
  return '<div class="sec">' + (isTrans ? T('詞塊與譯文語序（Q-05）','Word chunks and answer order (Q-05)') : T('詞塊與正確語序（Q-03）','Word chunks and correct order (Q-03)')) + '</div>' +
    '<div class="hint" style="margin:-4px 0 8px">' + T('依第一組正確語序由上往下填寫詞塊；勾「干擾」＝多出不用的詞塊（C4-3）。學員端會自動打散。','Enter chunks top to bottom in the first correct order; tick “Distractor” for unused extras (C4-3). Students see them shuffled.') + '</div>' +
    e.pieces.map(function(b, i){
      return '<div class="row"><span class="n">' + (i + 1) + '</span><div style="flex:1;min-width:0">' + richText(p + '.pieces.' + i + '.r', {ph: T('詞塊','Chunk')}) + mediaRow(p + '.pieces.' + i, b) + '</div>' +
        '<label class="small" style="white-space:nowrap;padding-top:8px"><input type="checkbox" style="width:auto"' + (b.distractor ? ' checked' : '') + ' onchange="qbSB(' + pa(p + '.pieces.' + i + '.distractor') + ',this.checked)"> ' + T('干擾','Distractor') + '</label>' + delBtn('piece', p + '.pieces', i) + '</div>';
    }).join('') + addBtn(p + '.pieces', 'piece', T('＋ 新增詞塊','+ Add chunk')) + '<div class="hint">' + ITEM_HINT() + '</div>' +
    '<div class="sec" style="border-top:none;margin-top:10px;padding-top:0">' + T('其他正確語序（選填，可設多組）','Other accepted orders (optional, several allowed)') + '</div>' +
    e.altOrders.map(function(a, i){
      return '<div class="row"><span class="n">' + (i + 1) + '</span><input type="text" style="flex:1" placeholder="' + T('用詞塊編號表示，例如 2,1,3,4','Use chunk numbers, e.g. 2,1,3,4') + '" value="' + escAttr(a) + '" oninput="qbS(' + pa(p + '.altOrders.' + i) + ',this.value)">' + delBtn('alt', p + '.altOrders', i) + '</div>';
    }).join('') + addBtn(p + '.altOrders', 'alt', T('＋ 新增一組正確語序','+ Add accepted order')) +
    '<div class="hint">' + T('評分：比對任一正確語序即給分（Q-03）。','Scoring: any accepted order counts (Q-03).') + '</div>';
}
/* 20261130：配對項目由「文字／圖片／音檔三選一」改為三者都可放（同選項） */
function pairItemHtml(path, it, withTo, bCount){
  return '<div style="flex:1;min-width:0">' + richText(path + '.r', {ph: T('文字','Text')}) + mediaRow(path, it) + '</div>' +
    (withTo ? '<span class="small" style="padding-top:8px;white-space:nowrap">' + T('對應 B 組第','→ B #') + '</span><input type="number" min="1" max="' + bCount + '" style="width:64px" value="' + escAttr(it.to) + '" oninput="qbSN(' + pa(path + '.to') + ',this.value)">' : '');
}
function pairBlock(p, e){
  return '<div class="sec">' + T('配對項目（Q-04、C4）','Matching items (Q-04, C4)') + '</div>' +
    '<div class="row"><span class="small" style="padding-top:8px">' + T('配對方式','Mode') + '</span><label class="small" style="padding-top:6px"><input type="radio" style="width:auto" name="pm_' + p.replace(/\./g, '_') + '"' + (e.pairMode === 'one' ? ' checked' : '') + ' onchange="qbS(' + pa(p + '.pairMode') + ',\'one\')"> ' + T('一對一','One-to-one') + '</label>' +
    '<label class="small" style="padding-top:6px"><input type="radio" style="width:auto" name="pm_' + p.replace(/\./g, '_') + '"' + (e.pairMode === 'many' ? ' checked' : '') + ' onchange="qbS(' + pa(p + '.pairMode') + ',\'many\')"> ' + T('一對多（多個 A 項放進同一個 B 項）','One-to-many (several A items into one B item)') + '</label>' +
    '</div>' +
    '<div class="hint" style="margin:-4px 0 8px">' + T('A 組逐項指定對應 B 組第幾項；B 組沒有被指定到的項目＝干擾項（C4-3）。逐組給分。','Each A item points to a B item; B items nobody points to are distractors (C4-3). Scored per pair.') + ' ' + ITEM_HINT() + '</div>' +
    '<div class="small" style="font-weight:600;margin-bottom:6px">' + T('A 組','Group A') + '</div>' +
    e.pa.map(function(it, i){ return '<div class="row"><span class="n">' + (i + 1) + '</span>' + pairItemHtml(p + '.pa.' + i, it, true, e.pb.length) + delBtn('pa', p + '.pa', i) + '</div>'; }).join('') + addBtn(p + '.pa', 'pa', T('＋ 新增 A 項','+ Add A item')) +
    '<div class="small" style="font-weight:600;margin:12px 0 6px">' + T('B 組','Group B') + '</div>' +
    e.pb.map(function(it, i){ return '<div class="row"><span class="n">' + (i + 1) + '</span>' + pairItemHtml(p + '.pb.' + i, it, false) + delBtn('pb', p + '.pb', i) + '</div>'; }).join('') + addBtn(p + '.pb', 'pb', T('＋ 新增 B 項','+ Add B item'));
}
function subsBlock(p, e){
  var h = '<div class="sec">' + T('子題（一頁多題，C5）','Sub-questions (multi-question page, C5)') + '</div>' +
    '<div class="hint" style="margin:-4px 0 8px">' + T('一個題目含多個子題，每個子題可選不同題型（C5-4）。','One question holds several sub-questions; each can use a different type (C5-4).') + '</div>';
  h += e.subs.map(function(s, i){
    var sp = p + '.subs.' + i;
    return '<div class="sub"><div class="sub-h"><b>' + T('小題 ' + (i + 1), 'Sub-question ' + (i + 1)) + '</b><select onchange="qbType(' + pa(sp + '.qtype') + ',this.value)">' +
      QB_SUB_TYPES.map(function(t){ return '<option value="' + t + '"' + (s.qtype === t ? ' selected' : '') + '>' + tl(t) + '</option>'; }).join('') + '</select>' +
      '<span style="margin-left:auto;display:flex;gap:6px"><button type="button" class="btn ghost sm" onclick="qbMove(' + pa(p + '.subs') + ',' + i + ',-1)"' + (i === 0 ? ' disabled' : '') + '>▲</button><button type="button" class="btn ghost sm" onclick="qbMove(' + pa(p + '.subs') + ',' + i + ',1)"' + (i === e.subs.length - 1 ? ' disabled' : '') + '>▼</button>' +
      '<button type="button" class="btn ghost sm" onclick="qbDel(' + pa(p + '.subs') + ',' + i + ')">' + T('移除','Remove') + '</button></span></div>' + typeFields(sp, s, true) + '</div>';
  }).join('');
  return h + addBtn(p + '.subs', 'sub', T('＋ 新增小題','+ Add sub-question'));
}
function explBlock(p){
  return '<div class="sec">' + T('解析（Q-08）','Explanation (Q-08)') + '</div>' +
    richText(p + '.expl', {multi: true, ph: T('解析文字（選填）','Explanation text (optional)')}) + imageField(p + '.explImg', T('解析圖片','Explanation image')) + audioField(p + '.explAudio', false, T('解析音檔','Explanation audio')) +
    '<div class="hint">' + T('是否在測驗結束後顯示正解與解析，於「建立測驗」設定。','Whether answers and explanations show after the test is set in “Create Quiz”.') + '</div>';
}
function qblk(inner, title){ return '<div class="qblk q"><h4 class="qblk-t">' + (title || T('題目','Question')) + '</h4>' + inner + '</div>'; }
function ablk(inner, title){
  var m = /^<div class="sec">(.*?)<\/div>/.exec(inner);
  if (!title){ title = T('答案','Answer') + (m ? ' — ' + m[1] : ''); }
  if (m) inner = inner.slice(m[0].length);
  return '<div class="qblk a"><h4 class="qblk-t">' + title + '</h4>' + inner + '</div>';
}
function typeFields(p, e, isSub){
  var t = e.qtype, h = '';
  var sampleNote = e.sample ? '<div class="warn">' + T('此題由舊題型轉換而來，選項等作答內容為示意，請依實際題目修改後儲存。','This question was converted from a legacy type; its answer content is a sample. Edit it to match the real question and save.') + '</div>' : '';
  var stemBlock = function(label, ph){ return '<div class="sec">' + label + '</div>' + richText(p + '.stem', {multi: true, ph: ph}); };
  /* 20261130 使用者指示：每種題型的題目都有文字、圖片、音檔三種欄位，三者不必都填，但至少要填一種（有指定必填者除外） */
  var anyHint = '<div class="hint" style="margin:-2px 0 6px">' + T('題目可放文字、圖片、音檔，三者不必都填，但至少要填一種。','The question may hold text, image and/or audio — not all required, but at least one.') + '</div>';
  var media = function(){ return imageField(p + '.stemImg', T('題幹圖片','Stem image')) + audioField(p + '.audio', true, T('題幹音檔','Stem audio')); };
  if (QB_CHOICE.indexOf(t) > -1) e.multi = (t === '多選題');
  if (sampleNote && !isSub) h += sampleNote;
  if (t === '聽力選擇'){
    h += qblk('<div class="sec">' + T('音檔（Q-01、C2）','Audio (Q-01, C2)') + '<span class="req">*</span></div>' + audioField(p + '.audio', true) +
      stemBlock(T('題幹文字（選填）','Stem text (optional)'), '') + imageField(p + '.stemImg', T('題幹圖片','Stem image'))) + ablk(choiceBlock(p, e));
  } else if (QB_CHOICE.indexOf(t) > -1){
    h += qblk(anyHint + stemBlock(T('題幹文字','Stem text'), '') + media()) + ablk(choiceBlock(p, e));
  } else if (t === '填空選擇'){
    h += qblk(stemBlock(T('題幹（含空格）','Stem (with blanks)') + '<span class="req">*</span>', T('例如：我昨天___學校，今天___家裡。','e.g. 我昨天___學校，今天___家裡。')) + media()) + ablk(fillBlock(p, e));
  } else if (t === '重組句子'){
    h += qblk(stemBlock(T('題目說明（選填）','Prompt (optional)'), '') + media()) + ablk(piecesBlock(p, e, false));
  } else if (t === '翻譯'){
    h += qblk(stemBlock(T('來源語句子','Source sentence') + '<span class="req">*</span>', '') + media()) + ablk(piecesBlock(p, e, true));
  } else if (t === '圖文配對'){
    h += qblk(stemBlock(T('題目說明（選填）','Prompt (optional)'), '') + media()) + ablk(pairBlock(p, e));
  } else if (t === '讀解'){
    h += qblk(anyHint + '<div class="sec">' + T('篇章（Q-06）','Passage (Q-06)') + '</div>' + richText(p + '.passage', {multi: true}) + imageField(p + '.passageImg', T('篇章圖片','Passage image')) + audioField(p + '.audio', true, T('篇章音檔','Passage audio')), T('篇章','Passage')) + subsBlock(p, e);
  } else if (t === '聽解'){
    h += qblk('<div class="sec">' + T('音檔（Q-07、C2）','Audio (Q-07, C2)') + '<span class="req">*</span></div>' + audioField(p + '.audio', true) +
      '<div class="sec">' + T('說明文字（選填）','Text (optional)') + '</div>' + richText(p + '.passage', {multi: true}) + imageField(p + '.passageImg', T('圖片','Image')), T('聽力內容','Listening content')) + subsBlock(p, e);
  } else if (t === '問答'){
    h += qblk(anyHint + stemBlock(T('題幹文字','Stem text'), '') + media()) +
      ablk('<textarea oninput="qbS(' + pa(p + '.refAnswer') + ',this.value)">' + escHtml(e.refAnswer) + '</textarea>', T('答案 — 參考答案','Answer — reference answer'));
  } else if (t === '錄音上傳'){
    h += qblk(anyHint + stemBlock(T('題幹文字','Stem text'), '') + media()) +
      ablk('<div class="row"><div><label class="small">' + T('錄音長度上限（秒）','Max recording length (sec)') + '</label><br><input type="number" min="5" style="width:110px" value="' + escAttr(e.recSec) + '" oninput="qbSN(' + pa(p + '.recSec') + ',this.value)"></div></div>' +
      '<label class="small">' + T('評分說明','Scoring notes') + '</label><textarea oninput="qbS(' + pa(p + '.rubric') + ',this.value)">' + escHtml(e.rubric) + '</textarea>', T('作答與評分','Response and scoring'));
  }
  return h + explBlock(p);
}

/* ---------- 彈窗 ---------- */
function render(){
  var e = QB_ED, types = QB_TYPES; /* 20261130：舊題型已刪除 */
  var html = '<div class="sec">' + T('題型','Question type') + '<span class="req">*</span></div>' +
    '<select style="min-width:220px" onchange="qbType(\'qtype\',this.value)">' + types.map(function(x){ return '<option value="' + x + '"' + (x === e.qtype ? ' selected' : '') + '>' + tl(x) + '</option>'; }).join('') + '</select>' +
    (QB_COMPOUND.indexOf(e.qtype) > -1 ? ' <span class="small" style="color:var(--g500)">' + T('複合題型：一題含多個子題','Compound type: one question, several sub-questions') + '</span>' : '') +
    '<div class="sec">' + T('分類','Classification') + '</div><div class="row"><div style="flex:1"><label class="small">' + T('等級範圍','Level Range') + '</label><br><select id="qb_level" style="width:100%" onchange="qbS(\'level\',this.value)"><option value="">' + T('不指定','Not specified') + '</option>' + QLEVELS.map(function(l){ return '<option value="' + l.id + '"' + (l.id === e.level ? ' selected' : '') + '>' + l.label + '</option>'; }).join('') + '</select></div>' +
    '<div style="flex:1"><label class="small">' + T('主題','Topic') + '</label><br><select id="qb_topic" style="width:100%" onchange="qbS(\'topic\',this.value)">' + QTOPICS.map(function(x){ return '<option value="' + x + '"' + (x === e.topic ? ' selected' : '') + '>' + topicLabel(x) + '</option>'; }).join('') + '</select></div></div>' +
    (e.id ? '<div class="hint" style="margin-bottom:8px">' + T('使用中的測驗：','Used in: ') + (qbUsage(e.id).map(function(z){ return escHtml(z.name); }).join('、') || '—') + '</div>' : '') +
    typeFields('', e, false);
  document.getElementById('qbModalBody').innerHTML = html;
}
function ensureDom(){
  if (document.getElementById('qbModalMask')) return;
  var d = document.createElement('div'); d.className = 'qbm-mask'; d.id = 'qbModalMask';
  d.setAttribute('onclick', 'if(event.target===this)closeQbDrawer()');
  d.innerHTML = '<div class="qbm"><div class="qbm-head"><div><h3 id="qbModalTitle">—</h3><div class="small" id="qbModalSub"></div></div>' +
    '<button type="button" onclick="closeQbDrawer()" aria-label="Close" style="background:none;border:none;font-size:20px;line-height:1;color:var(--g500);cursor:pointer;padding:2px 6px">×</button></div>' +
    '<div class="qbm-body" id="qbModalBody"></div>' +
    '<div class="qbm-foot"><button class="btn ghost" onclick="closeQbDrawer()">' + T('取消','Cancel') + '</button> <button class="btn" onclick="saveQbQuestion()">' + T('儲存','Save') + '</button></div></div>';
  document.body.appendChild(d);
}
window.openQbDrawer = function(id, after){
  ensureDom(); QB_X = {}; QB_AFTER = after || null;
  var q = id ? findQuestion(id) : null;
  QB_ED = qbLoad(q);
  document.getElementById('qbModalTitle').textContent = q ? T('編輯題目','Edit Question') : T('新增題目','Add Question');
  document.getElementById('qbModalSub').textContent = q ? q.id : T('儲存後加入題目庫，可在建立測驗時挑選','Saved to the question bank; pick it when building a quiz');
  render();
  document.getElementById('qbModalMask').classList.add('open');
  document.getElementById('qbModalBody').scrollTop = 0;
};
window.closeQbDrawer = function(){ var m = document.getElementById('qbModalMask'); if (m) m.classList.remove('open'); };


/* ---------- 預覽（2026-11-26 使用者要求：建立測驗可預覽選到的題目，用畫面呈現）
   以學員作答畫面的樣子呈現；音檔、圖片是示意占位（原型沒有真實檔案）。可切換語系版本（繁體／注音／拼音／簡體）、可勾選顯示正解與解析。
   20261201 使用者指示：版面改照前台學生平台的測驗作答畫面（會員區 m11_quiz.html）：滿版、進度條＋計時、題號列、題目卡、標記稍後、上一題／下一題、交卷（預覽不交卷）。 ---------- */
var PV = null;
/* 語系（2026-11-26 使用者指定）：繁體、簡體是主要語系，二選一顯示；注音、拼音是輔助語系，顯示在主要語系文字下方（可各自開關）。全部用 CSS class 切換，不重繪，作答狀態不會被洗掉。 */
function pvT(r){
  if (!r) return '';
  var e = function(x){ return escHtml(x || '').replace(/\n/g, '<br>'); };
  var main = r.cn ? '<span class="pv-t">' + e(r.t) + '</span><span class="pv-c">' + e(r.cn) + '</span>' : e(r.t);
  return main + (r.zy ? '<span class="pv-aux pv-zy">' + e(r.zy) + '</span>' : '') + (r.py ? '<span class="pv-aux pv-py">' + e(r.py) + '</span>' : '');
}
function pvImg(name){ return name ? '<div class="pv-img">🖼 ' + escHtml(name) + '</div>' : ''; }
function pvAud(name, meta){
  if (!name) return '';
  var n = meta && meta.audioPlays ? T('（可播放 ' + meta.audioPlays + ' 次）', '(up to ' + meta.audioPlays + ' plays)') : '';
  return '<div class="pv-aud">▶ <i></i> ' + escHtml(name) + ' <span class="small">' + n + '</span></div>';
}
function pvItem(it){   // 圖文配對項目（20261130：文字、圖片、音檔都可能有）
  return (has(it.r) ? '<span class="pv-chip" style="margin:0">' + pvT(it.r) + '</span>' : '') + pvImg(it.img && it.img.id) + pvAud(it.audio);
}
/* 詞卡／詞塊（20261130：可帶圖片、音檔） */
function pvChip(b){ return '<span class="pv-chip">' + pvT(b.r) + (b.img && b.img.id ? ' 🖼 ' + escHtml(b.img.id) : '') + (b.audio ? ' ▶ ' + escHtml(b.audio) : '') + '</span>'; }
function itemName(b){ return escHtml((b.r && b.r.t) || (b.img && b.img.id) || b.audio || ''); }
function pvExpl(e){
  return (has(e.expl) || (e.explImg && e.explImg.id) || e.explAudio) ? '<div class="pv-expl pv-ans"><b>' + T('解析','Explanation') + '</b><br>' + pvT(e.expl) + pvImg(e.explImg && e.explImg.id) + pvAud(e.explAudio) + '</div>' : '';
}
var PVA = ' class="small pv-ans" style="color:#067647"';
function pvBody(e, meta, no){
  var t = e.qtype, h = '';
  var stem = (has(e.stem) ? '<div class="pvq-stem">' + (no ? '<b>' + no + '</b> ' : '') + pvT(e.stem) + '</div>' : (no ? '<div class="pvq-stem"><b>' + no + '</b></div>' : ''));
  if (QB_COMPOUND.indexOf(t) > -1){
    h += (t === '聽解' ? pvAud(e.audio && e.audio.id, meta) + (has(e.passage) ? '<div class="pv-pass">' + pvT(e.passage) + '</div>' : '') + pvImg(e.passageImg && e.passageImg.id)
      : (has(e.passage) ? '<div class="pv-pass">' + pvT(e.passage) + '</div>' : '') + pvImg(e.passageImg && e.passageImg.id) + pvAud(e.audio && e.audio.id, meta));
    h += (e.subs || []).map(function(sq, i){ return '<div class="pv-sub">' + pvBody(sq, meta, (i + 1) + '.') + '</div>'; }).join('');
    return h + pvExpl(e);
  }
  h += stem + pvImg(e.stemImg && e.stemImg.id) + pvAud(e.audio && e.audio.id, meta); /* 20261130：每種題型的題目都可有音檔 */
  if (t === '聽力選擇' || QB_CHOICE.indexOf(t) > -1){
    h += (e.options || []).map(function(o, i){
      if (!optOk(o)) return '';
      var okc = (e.correct || []).indexOf(i) > -1;
      return '<div class="pv-opt' + (okc ? ' okc' : '') + '" data-m="' + (e.multi ? 1 : 0) + '"><span class="mk" style="border-radius:' + (e.multi ? '4px' : '50%') + '"></span><div>' + pvT(o.r) + pvImg(o.img && o.img.id) + pvAud(o.audio) + (okc ? ' <b class="pv-ans" style="color:#067647">✓</b>' : '') + '</div></div>';
    }).join('') + (e.multi ? '<div class="small" style="color:var(--g500)">' + T('（可複選）','(multiple answers)') + '</div>' : '');
  } else if (t === '填空選擇'){
    var k = 0, text = pvT(e.stem).replace(/___/g, function(){ k++; return '<span class="pv-blank">' + k + '</span>'; });
    h = h.replace(/<div class="pvq-stem">.*?<\/div>/, '<div class="pvq-stem">' + (no ? '<b>' + no + '</b> ' : '') + text + '</div>');
    h += '<div>' + (e.bank || []).map(function(b){ return optOk(b) ? pvChip(b) : ''; }).join('') + '</div>';
    h += '<div' + PVA + '>' + T('正解：','Answer: ') + (e.bank || []).filter(function(b){ return optOk(b) && b.slot; }).sort(function(a, b){ return a.slot - b.slot; }).map(function(b){ return b.slot + '→' + itemName(b); }).join('　') + '</div>';
  } else if (t === '重組句子' || t === '翻譯'){
    var ps = (e.pieces || []).filter(optOk), shown = ps.slice().reverse();
    h += '<div class="pv-line"></div><div>' + shown.map(pvChip).join('') + '</div>';
    h += '<div' + PVA + '>' + T('正解：','Answer: ') + ps.filter(function(b){ return !b.distractor; }).map(itemName).join(' ') + '</div>';
  } else if (t === '圖文配對'){
    h += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><div>' + (e.pa || []).map(function(it, i){ return '<div class="pv-opt" data-m="1"><b>' + (i + 1) + '</b><div>' + pvItem(it) + '</div></div>'; }).join('') +
      '</div><div>' + (e.pb || []).map(function(it, i){ return '<div class="pv-opt" data-m="1"><b>' + String.fromCharCode(65 + i) + '</b><div>' + pvItem(it) + '</div></div>'; }).join('') + '</div></div>';
    h += '<div' + PVA + '>' + T('正解：','Answer: ') + (e.pa || []).map(function(it, i){ return it.to ? (i + 1) + '→' + String.fromCharCode(64 + Number(it.to)) : ''; }).filter(Boolean).join('　') + '</div>';
  } else if (t === '問答'){
    h += '<textarea placeholder="' + T('請在此作答','Type your answer here') + '" style="min-height:70px"></textarea>' + (e.refAnswer ? '<div' + PVA + '>' + T('參考答案：','Reference: ') + escHtml(e.refAnswer) + '</div>' : '');
  } else if (t === '錄音上傳'){
    h += '<button type="button" class="btn ghost">● ' + T('開始錄音','Record') + '</button> <span class="small">' + T('上限 ' + (e.recSec || 60) + ' 秒','Up to ' + (e.recSec || 60) + ' sec') + '</span>';
  }
  return h + pvExpl(e);
}
var PV_FLAG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22V15"/></svg>';
function pvSticky(){   /* 題號列黏在上方列下面；連續排列點題號時，題目卡不被擋住 */
  var h = document.getElementById('pvmHead'), q = document.getElementById('pvmQtop'), m = document.getElementById('pvmMask');
  if (!h || !q) return;
  q.style.top = h.offsetHeight + 'px';
  m.style.setProperty('--pvst', (h.offsetHeight + q.offsetHeight + 8) + 'px');
}
function pvNav(){
  var P = PV, bd = document.getElementById('pvmBody');
  P.ids.forEach(function(id, i){
    var b = document.querySelector('#pvmNums [data-i="' + i + '"]'); if (!b) return;
    b.className = 'pvn' + (P.ans[id] ? ' done' : '') + (P.flag[id] ? ' flag' : '') + (P.cur === i ? ' cur' : '');
    var q = bd.querySelector('.pvq[data-i="' + i + '"]'); if (q){ q.classList.toggle('cur', P.cur === i); var fb = q.querySelector('.pv-flagbtn'); if (fb) fb.classList.toggle('on', !!P.flag[id]); }
  });
  var done = P.ids.filter(function(id){ return P.ans[id]; }).length;
  document.getElementById('pvmBar').style.width = (P.ids.length ? Math.round(done / P.ids.length * 100) : 0) + '%';
  bd.classList.toggle('single', P.layout === 'single');
  pvSticky();
}
function pvRender(){
  var P = PV, meta = P.meta || {}, total = 0, n = 0, last = P.ids.length - 1;
  var body = P.ids.map(function(id, i){
    var q = findQuestion(id); if (!q) return '';
    n++; var pt = meta.points && meta.points[id]; if (pt) total += Number(pt);
    var e = qbLoad(q);
    return '<div class="pvq" data-i="' + i + '" data-id="' + escAttr(id) + '"><div class="pvq-h"><span class="pv-badge">' + tl(q.qtype) + '</span>' + (pt ? '<span style="margin-left:auto">' + T(pt + ' 分', pt + ' pts') + '</span>' : '') + '</div>' +
      pvBody(e, meta, (i + 1) + '.') +
      '<div class="pvq-act"><button type="button" class="pv-flagbtn" onclick="qbPvFlag(' + i + ')">' + PV_FLAG + T('標記稍後','Flag for later') + '</button>' +
      '<span class="pvq-step"><button type="button" class="pvm-btn" onclick="qbPvStep(-1)"' + (i === 0 ? ' disabled' : '') + '>‹ ' + T('上一題','Previous') + '</button><button type="button" class="pvm-btn" onclick="qbPvStep(1)"' + (i === last ? ' disabled' : '') + '>' + T('下一題','Next') + ' ›</button></span></div></div>';
  }).join('');
  var name = meta.name || T('（未命名測驗）','(Untitled quiz)'), tm = Number(meta.timeLimit) || 0;
  document.getElementById('pvmTitle').textContent = name + T('　預覽','  Preview');
  document.getElementById('pvmSub').textContent = T('共 ' + n + ' 題' + (total ? '・總分 ' + total : '') + (tm ? '・限時 ' + tm + ' 分鐘' : '') + (meta.shuffleOptions ? '・選項隨機排序' : '') + (meta.order === '隨機' ? '・題目隨機出題' : ''), n + ' questions' + (total ? ' · ' + total + ' pts' : ''));
  document.getElementById('pvmName').textContent = name;
  document.getElementById('pvmTimer').textContent = tm ? (tm < 10 ? '0' : '') + tm + ':00' : T('不限時','No time limit');   /* 學員端倒數計時；預覽只顯示設定的時間，不倒數 */
  document.getElementById('pvmNums').innerHTML = P.ids.map(function(id, i){ return '<button type="button" class="pvn" data-i="' + i + '" onclick="qbPvGo(' + i + ')">' + (i + 1) + '</button>'; }).join('');
  document.getElementById('pvmBody').innerHTML = body || '<div class="note">' + T('尚未選題。','No questions selected.') + '</div>';
  pvCtl(); pvNav();
}
function pvCtl(){
  var P = PV, bd = document.getElementById('pvmBody');
  bd.classList.toggle('cn', P.main === 'cn'); bd.classList.toggle('zy', !!P.zy); bd.classList.toggle('py', !!P.py); bd.classList.toggle('ans', !!P.showAns);
  document.getElementById('pvmMain').innerHTML = [['t', '繁體', 'Traditional'], ['cn', '簡體', 'Simplified']].map(function(f){ return '<button type="button" class="' + (P.main === f[0] ? 'on' : '') + '" onclick="qbPreviewSet(\'main\',\'' + f[0] + '\')">' + T(f[1], f[2]) + '</button>'; }).join('');
  document.getElementById('pvmLay').innerHTML = [['list', '連續排列', 'List'], ['single', '一頁一題', 'One per page']].map(function(f){ return '<button type="button" class="' + (P.layout === f[0] ? 'on' : '') + '" onclick="qbPreviewSet(\'layout\',\'' + f[0] + '\')">' + T(f[1], f[2]) + '</button>'; }).join('');
  document.getElementById('pvmZy').checked = !!P.zy; document.getElementById('pvmPy').checked = !!P.py; document.getElementById('pvmAns').checked = !!P.showAns;
}
window.qbPreviewSet = function(k, v){ PV[k] = v; pvCtl(); pvNav(); };
window.qbPvGo = function(i){
  PV.cur = i; pvNav();
  if (PV.layout !== 'single'){ var q = document.querySelector('#pvmBody .pvq[data-i="' + i + '"]'); if (q) q.scrollIntoView({behavior: 'smooth', block: 'start'}); }
  else document.getElementById('pvmMask').scrollTop = 0;
};
window.qbPvStep = function(d){ var i = PV.cur + d; if (i >= 0 && i < PV.ids.length) qbPvGo(i); };
window.qbPvFlag = function(i){ var id = PV.ids[i]; PV.flag[id] = !PV.flag[id]; pvNav(); };
window.qbPvSubmit = function(){ var m = T('預覽不會交卷，也不計分','Preview only: nothing is submitted or scored'); if (typeof toast === 'function') toast(m); else alert(m); };
function pvTouch(q){
  var id = q.dataset.id; PV.touched[id] = PV.touched[id] || false;
  PV.ans[id] = !!(q.querySelector('.pv-opt.sel, .pv-chip.sel') || PV.touched[id]); pvNav();
}
window.qbPreview = function(ids, meta){
  if (!document.getElementById('pvmMask')){
    var d = document.createElement('div'); d.className = 'pvm-mask'; d.id = 'pvmMask';
    var ck = function(id, k, zh, en){ return '<label><input type="checkbox" id="' + id + '" onchange="qbPreviewSet(\'' + k + '\',this.checked)"> ' + T(zh, en) + '</label>'; };
    d.innerHTML = '<div class="pvm-head" id="pvmHead"><div class="t"><b id="pvmTitle"></b><span id="pvmSub"></span></div><button type="button" class="pvm-btn" onclick="qbPreviewClose()">✕ ' + T('關閉預覽','Close preview') + '</button></div>' +
      '<div class="pvm-tools"><b>' + T('預覽設定','Preview options') + '</b>' +
      '<div class="pill" id="pvmMain" title="' + T('主要語系','Main language') + '"></div>' + ck('pvmZy', 'zy', '注音', 'Zhuyin') + ck('pvmPy', 'py', '拼音', 'Pinyin') +
      '<div class="pill" id="pvmLay"></div>' + ck('pvmAns', 'showAns', '顯示正解與解析', 'Show answers') + '</div>' +
      '<div class="pvm-wrap"><p class="pvm-name" id="pvmName"></p>' +
      '<div class="pvm-qtop" id="pvmQtop"><div class="pvm-prow"><div class="pvm-prog"><div id="pvmBar"></div></div><span class="pvm-timer" id="pvmTimer"></span></div><div class="pvnav" id="pvmNums"></div></div>' +
      '<div class="pvm-body" id="pvmBody"></div>' +
      '<button type="button" class="pvm-submit" onclick="qbPvSubmit()">' + T('交卷','Submit') + '</button></div>';
    document.body.appendChild(d);
    var bd = document.getElementById('pvmBody');
    bd.addEventListener('click', function(ev){
      var q = ev.target.closest('.pvq'); if (!q || ev.target.closest('.pvq-act')) return;
      var opt = ev.target.closest('.pv-opt'), chip = ev.target.closest('.pv-chip'), btn = ev.target.closest('button');
      if (opt){
        if (opt.dataset.m === '0'){ var was = opt.classList.contains('sel'); Array.prototype.forEach.call(opt.parentNode.querySelectorAll('.pv-opt'), function(x){ x.classList.remove('sel'); }); if (!was) opt.classList.add('sel'); }
        else opt.classList.toggle('sel');
        pvTouch(q);
      } else if (chip){ chip.classList.toggle('sel'); pvTouch(q); }
      else if (btn){ PV.touched[q.dataset.id] = true; pvTouch(q); }
    });
    bd.addEventListener('input', function(ev){ var q = ev.target.closest('.pvq'); if (!q) return; PV.touched[q.dataset.id] = !!ev.target.value.trim(); pvTouch(q); });
    document.addEventListener('keydown', function(ev){ var m = document.getElementById('pvmMask'); if (ev.key === 'Escape' && m && m.classList.contains('open')){ ev.stopPropagation(); qbPreviewClose(); } }, true);
    window.addEventListener('resize', function(){ var m = document.getElementById('pvmMask'); if (m && m.classList.contains('open')) pvSticky(); });
  }
  meta = meta || {};
  PV = {ids: ids.slice(), meta: meta, main: 't', zy: false, py: false, showAns: false, layout: meta.layout === 'single' ? 'single' : 'list', cur: 0, ans: {}, flag: {}, touched: {}};
  document.body.classList.add('pvm-on');   /* 預覽開著時，提示訊息（toast）要在預覽上層 */
  document.getElementById('pvmMask').classList.add('open'); pvRender(); document.getElementById('pvmMask').scrollTop = 0;
};
window.qbPreviewClose = function(){ var m = document.getElementById('pvmMask'); if (m) m.classList.remove('open'); document.body.classList.remove('pvm-on'); };

/* ---------- 檢核與儲存 ---------- */
function has(r){ return String(r && r.t || '').trim(); }
function optOk(o){ return has(o.r) || (o.img && o.img.id) || o.audio; }
function itemOk(it){ return optOk(it); } /* 20261130：配對項目同選項，文字／圖片／音檔至少一種 */
function check(e, ctx){
  var t = e.qtype, c = ctx ? ctx + '：' : '';
  var nz = function(a, f){ return a.filter(f).length; };
  if (t === '聽力選擇' && !e.audio.id) return c + T('請選擇音檔','Choose the audio');
  if (t === '聽解' && !e.audio.id) return c + T('請選擇聽解音檔','Choose the audio');
  if (t === '讀解' && !has(e.passage) && !e.passageImg.id && !e.audio.id) return c + T('篇章請至少填文字、圖片或音檔其中一項','The passage needs at least one of text, image or audio');
  if (QB_COMPOUND.indexOf(t) > -1){
    if (!e.subs.length) return c + T('至少需要一個子題','At least one sub-question is required');
    for (var i = 0; i < e.subs.length; i++){ var m = check(e.subs[i], c + T('小題 ' + (i + 1), 'Sub-question ' + (i + 1))); if (m) return m; }
    return '';
  }
  /* 20261130：題目三種欄位至少一種；填空選擇（要用 ___ 標空格）、翻譯（來源語句子）仍須有文字；重組句子、圖文配對的題目說明維持選填 */
  if ((QB_CHOICE.indexOf(t) > -1 || t === '問答' || t === '錄音上傳') && !has(e.stem) && !e.stemImg.id && !e.audio.id) return c + T('題目請至少填文字、圖片或音檔其中一項','The question needs at least one of text, image or audio');
  if ((t === '填空選擇' || t === '翻譯') && !has(e.stem)) return c + T('請輸入題幹','Enter the stem');
  if ((t === '聽力選擇' || QB_CHOICE.indexOf(t) > -1) && (nz(e.options, optOk) < 2 || !e.correct.length)) return c + T('至少兩個選項並設定正解','At least two options and an answer');
  if (t === '填空選擇'){
    var n = (String(e.stem.t).match(/___/g) || []).length;
    if (!n) return c + T('題幹需用 ___ 標示空格','Mark blanks with ___ in the stem');
    for (var b = 1; b <= n; b++){ if (!e.bank.some(function(x){ return optOk(x) && Number(x.slot) === b; })) return c + T('第 ' + b + ' 格沒有對應的詞卡','Blank ' + b + ' has no card'); }
  }
  if ((t === '重組句子' || t === '翻譯') && nz(e.pieces, function(x){ return optOk(x) && !x.distractor; }) < 2) return c + T('至少兩個詞塊（不含干擾）','At least two chunks (excluding distractors)');
  if (t === '圖文配對'){
    if (nz(e.pa, function(x){ return itemOk(x) && x.to; }) < 2) return c + T('至少兩組配對（A 項需有內容並指定對應的 B 項）','At least two pairs (A items need content and a target B item)');
    for (var k = 0; k < e.pa.length; k++){ if (e.pa[k].to && (e.pa[k].to > e.pb.length || !itemOk(e.pb[e.pa[k].to - 1]))) return c + T('A 組第 ' + (k + 1) + ' 項對應的 B 項不存在或沒有內容','A item ' + (k + 1) + ' points to a missing or empty B item'); }
  }
  return '';
}
function summary(e){
  var t = e.qtype, s = QB_COMPOUND.indexOf(t) > -1 ? (has(e.passage) || (t === '聽解' ? T('（聽解：' + e.audio.id + '）','(Listening: ' + e.audio.id + ')') : '')) : (has(e.stem) || '');
  if (!s){ s = t === '聽力選擇' ? T('（聽力：' + e.audio.id + '）','(Listening: ' + e.audio.id + ')') : '（' + tl(t) + '）'; }
  s = s.replace(/\s+/g, ' ');
  if (QB_COMPOUND.indexOf(t) > -1) s += T('（共 ' + e.subs.length + ' 小題）',' (' + e.subs.length + ' sub-questions)');
  return s;
}
window.saveQbQuestion = function(){
  var e = QB_ED, err = check(e, '');
  if (err){ toast(err); return; }
  var detail = clone(e); delete detail.id; delete detail.sample; detail.v = 2;
  var sm = summary(e), q;
  if (e.id){ q = findQuestion(e.id); if ((q.levelRangeId || '') !== (e.level || '')) q.level = ''; q.qtype = e.qtype; q.summary = sm; q.levelRangeId = e.level || null; q.topic = e.topic; }
  else q = addQuestionToBank(e.qtype, sm, e.level || null, e.topic);
  q.detail = detail;
  var after = QB_AFTER; closeQbDrawer(); renderBankList();
  if (after) after(q.id);
  toast(e.id ? T('已儲存題目','Question saved') : T('已新增題目到題目庫（' + tl(e.qtype) + '）','Question added to the bank (' + tl(e.qtype) + ')'));
};
})();
