/* ============================================================================
   自學課程 新增／編輯頁（a02_products.html 的「課程」頁籤）
   依據：客戶 Connect 2.0「4.4-自學課程編輯原型.html」與 規格書 4.4（SS-C*、SS-S*、§2-5 教材資源）、4.1、4.2、4.9
   2026-11-08 使用者指示「課程的新增可以參考客戶提供的自學課程編輯原型」。
   做的：頁首固定操作列（狀態／儲存狀態／前台預覽／儲存草稿／檢核並發佈）、整頁一組資料語系分頁（繁中、English★）＋對照語系＋翻譯完成度、
         基本資訊（名稱、代碼、描述、分級＋說明、內容標籤、桌機／手機封面）、語言支援摘要（唯讀）、引用中的 Package（唯讀）、
         老師（挑選、本課程介紹、顯示開關、排序、移除）、四層內容結構（章／節／項目、1 項目＝1 素材、試聽開關、類型彙總、排序、移除警示）、
         教材資源（掛載 4.8 教材／從素材庫取用，不計完課）、發佈檢核、異動紀錄、離開前未儲存提醒。
   沒做的（資料不足，不自行補）：
     - 內容標籤篩選：資源庫示範資料沒有帶標籤（只有 a18 內部有），選素材時只能依類型與名稱找；「新增」分頁新增的素材會帶標籤。
     - 影音時長：示範資料沒有時長 → 含影片／音頻時一律標示「總時長尚不完整」，不當作 0。
     - 分級說明內容：客戶的分級與 CEFR／TOCFL 對照文件不在資料包 → 說明視窗只標示待提供。
     - 儲存衝突、歷史快照、複製、前台預覽（只示意）。
   資料只存在頁面記憶體（SS_PRODUCTS），重新整理即還原。
   20261110：資料語系改為官網五種（繁中／簡中／English★／日本語／Deutsch）；畫面上的規格編號、開發說明與示範註解已移除（只留程式註解）。
   ============================================================================ */
(function(){ var st = document.createElement('style'); st.textContent = '#pageBody .pickrow input[type=text]{width:100%}' +
  /* 語系頁籤：與 a25 教材管理相同樣式（使用者 2026-11-10 要求） */
  '.loctabs{display:flex;gap:2px;border-bottom:1px solid var(--g200);margin-bottom:10px;flex-wrap:wrap}' +
  '.loctabs button{background:none;border:1px solid transparent;border-bottom:0;padding:8px 14px;font-size:13px;color:var(--g500);cursor:pointer;border-radius:6px 6px 0 0;font-family:inherit}' +
  '.loctabs button.on{background:#fff;border-color:var(--g200);color:var(--g900);font-weight:600;margin-bottom:-1px}' +
  /* 20261201 使用者指示：單元「核心目標」改簡易文字編輯器（換行、粗體、編號／圓點清單、文字顏色；不含圖片） */
  '.sse-rte{border:1px solid var(--g200);border-radius:8px;background:#fff;transition:border-color .15s,box-shadow .15s}' +
  '.sse-rte:focus-within{border-color:#1B4E8C;box-shadow:0 0 0 3px rgba(27,78,140,.12)}' +
  /* 20261201 使用者指示「編輯器專業一點」：圖示工具列、分組、按下狀態、文字顏色下拉色盤 */
  '.sse-rte-bar{position:relative;display:flex;gap:2px;align-items:center;flex-wrap:wrap;padding:4px 6px;background:var(--g50);border-bottom:1px solid var(--g200);border-radius:8px 8px 0 0}' +
  '.sse-rte-b{display:inline-flex;align-items:center;justify-content:center;gap:1px;min-width:30px;height:30px;padding:0 6px;border:1px solid transparent;border-radius:6px;background:none;color:#344054;cursor:pointer;font-family:inherit}' +
  '.sse-rte-b:hover:not(:disabled){background:#E8EEF6;color:#1B4E8C}' +
  '.sse-rte-b.on{background:#DCE7F5;border-color:#B7CBE6;color:#1B4E8C}' +
  '.sse-rte-b:disabled{color:#C0C5CF;cursor:default}' +
  '.sse-rte-b:focus-visible{outline:2px solid #1B4E8C;outline-offset:1px}' +
  '.sse-rte-b svg{width:16px;height:16px;flex:none}' +
  '.sse-rte-b.caret{min-width:18px;padding:0 2px}.sse-rte-b.caret svg{width:12px;height:12px}' +
  '.sse-rte-color{display:inline-flex;align-items:center;border-radius:6px}' +
  '.sse-rte-color .sse-rte-b:first-child{flex-direction:column;gap:0;padding-top:3px}' +
  '.sse-rte-cbar{display:block;width:16px;height:3px;border-radius:2px;margin-top:1px}' +
  '.sse-rte-sep{width:1px;height:20px;background:var(--g200);margin:0 5px}' +
  '.sse-rte-pop{display:none;position:absolute;z-index:30;top:100%;margin-top:4px;min-width:186px;padding:6px;background:#fff;border:1px solid var(--g200);border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.14)}' +
  '.sse-rte-pop.open{display:block}' +
  '.sse-rte-pop button{display:flex;align-items:center;gap:8px;width:100%;padding:6px 8px;border:none;border-radius:6px;background:none;font-size:13px;color:var(--g900);cursor:pointer;font-family:inherit;text-align:left}' +
  '.sse-rte-pop button:hover{background:var(--g50)}' +
  '.sse-rte-pop .t{font-size:11.5px;color:var(--g500);padding:2px 8px 4px}' +
  /* 格狀色盤：目前套用的顏色打勾（深色格白勾、淺色格深勾） */
  '.sse-rte-grid{display:grid;grid-template-columns:repeat(5,28px);gap:6px;padding:4px 6px 6px}' +
  '.sse-rte-pop .sse-rte-cell{display:flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border-radius:6px;border:1px solid rgba(16,24,40,.12);color:#fff;cursor:pointer}' +
  '.sse-rte-pop .sse-rte-cell:hover{transform:scale(1.08);box-shadow:0 2px 6px rgba(16,24,40,.18)}' +
  '.sse-rte-pop .sse-rte-cell:focus-visible{outline:2px solid #1B4E8C;outline-offset:2px}' +
  '.sse-rte-cell svg{width:14px;height:14px;display:none}.sse-rte-cell.on svg{display:block}' +
  '.sse-rte-cell.on{box-shadow:0 0 0 2px #fff,0 0 0 4px #1B4E8C}' +
  '[id^="chgpop_hl"] .sse-rte-cell{color:#101828}' +
  '.sse-rte-pop .sse-rte-none{display:flex;align-items:center;gap:8px;width:100%;margin-top:2px;padding:6px 8px;border:none;border-top:1px solid var(--g200);border-radius:0;background:none;font-size:13px;color:var(--g900);cursor:pointer;font-family:inherit}' +
  '.sse-rte-pop .sse-rte-none.on{font-weight:600}' +
  '.sse-rte-cell.x{display:inline-block;width:16px;height:16px;border-radius:4px;background:linear-gradient(135deg,#fff 45%,#D92D20 45%,#D92D20 55%,#fff 55%);border:1px solid var(--g200)}' +
  '.sse-rte-sw{display:inline-block;width:14px;height:14px;border-radius:3px;vertical-align:middle;box-shadow:inset 0 0 0 1px rgba(16,24,40,.12)}' +
  '.sse-rte-area{min-height:72px;padding:10px 12px;font-size:13.5px;line-height:1.7;outline:none;border-radius:0 0 8px 8px}' +
  '.sse-rte-area:empty:before{content:attr(data-ph);color:var(--g500)}' +
  '.sse-rte-area ol,.sse-rte-area ul{margin:2px 0;padding-left:22px}'; document.head.appendChild(st); })();
/* 20261214 使用者指示：課程內容改「方案 A」—單元收成一行（序號小徽章、節／項數、次要動作收進 ⋯），核心目標預設只顯示一行、按「編輯」才展開編輯器，課前準備／開放試聽改開關。 */
(function(){ var st = document.createElement('style'); st.textContent =
  '.sse-ch{border:1px solid var(--g200);border-radius:10px;margin-bottom:10px}' +
  '.sse-grip{cursor:grab;color:#667085;padding:2px 6px 0 2px;user-select:none;flex:none;line-height:1;display:inline-flex}.sse-grip:hover{color:#1B4E8C}.sse-grip:active{cursor:grabbing}.sse-dragover{outline:2px dashed #1B4E8C;outline-offset:1px}' + /* 20261216 拖曳排序 */
  '.sse-sec{border:1px solid var(--g200);border-radius:8px;margin:6px 0 6px 18px}' +
  '.sse-ch>.sse-row>.sse-num{background:#1B4E8C;color:#fff}.sse-sec>.sse-row>.sse-num{background:#DCE8F5;color:#1B4E8C}' +
  '.sse-row{display:flex;align-items:center;gap:8px;padding:8px 10px;flex-wrap:wrap}' +
  '.sse-row .sse-t{flex:1;min-width:180px}.sse-row .sse-t input,.sse-item input[type=text]{width:100%;box-sizing:border-box}' +
  '.sse-num{display:inline-block;min-width:26px;padding:2px 8px;border-radius:6px;background:#E4E7EC;color:var(--g900);font-weight:600;font-size:12.5px;text-align:center}' +
  '.sse-cnt{font-size:12px;color:var(--g500);white-space:nowrap}' +
  '.sse-goal{display:flex;align-items:center;gap:10px;padding:4px 14px 8px 48px;min-width:0}' +
  '.sse-goal-t{flex:1;min-width:0;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
  '.sse-item{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px 6px 34px;margin-left:14px}' +
  '.sse-tg{display:inline-flex;align-items:center;gap:6px;font-size:12px;white-space:nowrap;cursor:pointer}' +
  '.sse-tg input[type=checkbox]{appearance:none;-webkit-appearance:none;width:34px!important;height:20px!important;min-width:34px;padding:0!important;margin:0;border:0;border-radius:10px;background:#D0D5DD;position:relative;cursor:pointer;transition:background .15s}' +
  '.sse-tg input[type=checkbox]:before{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(16,24,40,.3);transition:transform .15s}' +
  '.sse-tg input[type=checkbox]:checked{background:#1B4E8C}.sse-tg input[type=checkbox]:checked:before{transform:translateX(14px)}' +
  '.sse-tg input[type=checkbox]:focus-visible{outline:2px solid #1B4E8C;outline-offset:2px}' +
  '.sse-more{position:relative;display:inline-block}' +
  '.sse-more>summary{list-style:none;cursor:pointer;user-select:none}.sse-more>summary::-webkit-details-marker{display:none}' +
  '.sse-more-menu{position:absolute;right:0;top:calc(100% + 4px);z-index:40;min-width:140px;padding:4px;background:#fff;border:1px solid var(--g200);border-radius:8px;box-shadow:0 6px 18px rgba(16,24,40,.14)}' +
  '.sse-more-menu button{display:block;width:100%;padding:7px 10px;border:0;border-radius:6px;background:none;font-size:13px;color:var(--g900);text-align:left;cursor:pointer;font-family:inherit;white-space:nowrap}' +
  '.sse-more-menu button:hover{background:var(--g50)}.sse-more-menu button.danger{color:#B42318}' +
  '.sse-more-h{padding:4px 10px 6px;font-size:11.5px;color:var(--g500);border-bottom:1px solid var(--g200);margin-bottom:2px;max-width:260px;white-space:normal}' +
  '.sse-addch{display:block;width:100%;margin:2px 0 4px;padding:10px;border:1px dashed #B2CCFF;border-radius:10px;background:#F5F9FF;color:#1B4E8C;font-size:13px;cursor:pointer;font-family:inherit}.sse-addch:hover{background:#EAF2FF}'; document.head.appendChild(st); })();
document.addEventListener('click', function(e){ document.querySelectorAll('details.sse-more[open]').forEach(function(d){ if (!d.contains(e.target)) d.removeAttribute('open'); }); });
/* 錨點：目標位置＝區塊頂端 − 浮動區塊底緣（top 107px＋本身高度）− 12px 間距；捲動時標示目前所在區塊 */
(function(){ var st = document.createElement('style'); st.textContent =
  '.sse-anchors{display:flex;gap:18px;flex-wrap:wrap;margin-top:8px;padding-top:8px;border-top:1px solid var(--g200);font-size:13px}' +
  '.sse-anchors a{color:var(--g500);text-decoration:none;padding-bottom:2px;border-bottom:2px solid transparent}' +
  '.sse-anchors a:hover{color:var(--navy)}.sse-anchors a.on{color:var(--navy);font-weight:600;border-bottom-color:var(--navy)}';
  document.head.appendChild(st); })();
function sseStickyOffset(){ var s = document.getElementById('sse_sticky'); return s ? 107 + s.offsetHeight + 12 : 120; }
function sseGo(id){
  var el = document.getElementById(id); if (!el) return;
  window.scrollTo({top: Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - sseStickyOffset()), behavior:'smooth'});
  sseSetActive(id);
  window._sseLock = id; clearTimeout(window._sseLockT); window._sseLockT = setTimeout(function(){ window._sseLock = null; }, 900);   // 平滑捲動期間維持點選的錨點
}
function sseSetActive(id){ document.querySelectorAll('.sse-anchors a').forEach(function(a){ a.classList.toggle('on', a.getAttribute('data-anchor') === id); }); }
function sseSpy(){
  var links = document.querySelectorAll('.sse-anchors a'); if (!links.length) return;
  if (window._sseLock){ sseSetActive(window._sseLock); return; }
  var off = sseStickyOffset() + 4, cur = links[0].getAttribute('data-anchor');
  links.forEach(function(a){ var el = document.getElementById(a.getAttribute('data-anchor')); if (el && el.getBoundingClientRect().top <= off) cur = a.getAttribute('data-anchor'); });
  /* 捲到頁底時，最後一個區塊可能到不了浮動區塊下方，改標最後一個 */
  if (window.innerHeight + window.pageYOffset >= document.documentElement.scrollHeight - 2) cur = links[links.length-1].getAttribute('data-anchor');
  sseSetActive(cur);
}
window.addEventListener('scroll', function(){ if (window.SSE && document.getElementById('sse_sticky')) sseSpy(); }, {passive:true});
function sseLocTabBtn(t, onclick){ return '<button type="button" class="'+(SSE.locale===t[0]?'on':'')+'" onclick="'+onclick+'">'+t[2]+(t[4] ? ' <span title="'+T('回退語系','Fallback locale')+'" style="color:var(--navy);font-size:12px">★</span>' : '')+'</button>'; }
var SSE = null;          // 目前編輯中的影音課程
var SSE_P = null;        // 素材挑選器狀態
var SSE_TEACH = null;    // 老師彈窗狀態
var SSE_AUDIT_ALL = false;
/* 資料語系：同官網五種（使用者 2026-11-10 要求）；English 為回退語系★（前台缺內容時改顯示英文） */
var SSE_LOC = [['zh','TW','繁體中文','Traditional Chinese',''], ['cn','CN','简体中文','Simplified Chinese',''], ['en','US','English','English',' ★'], ['ja','JP','日本語','Japanese',''], ['de','DE','Deutsch','German','']];
var SSE_LKEYS = SSE_LOC.map(function(t){ return t[0]; });
function sseML(){ var o = {}; SSE_LKEYS.forEach(function(k){ o[k] = ''; }); return o; }
function sseV(obj, l){ return (obj && obj[l]) || ''; }

function sseUid(p){ return p + Date.now().toString(36) + Math.floor(Math.random()*1e4).toString(36); }
function sseLocName(l){ var t = SSE_LOC.filter(function(x){ return x[0] === l; })[0]; return t ? T(t[2], t[3]) : l; }
function sseTxt(html){ return String(html||'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').trim(); }
function sseLibs(){ return TLI_MASTERS.resourceLibraries; }
/* 20261215 使用者指示：挑選素材時顯示素材的權限（不限／老師／學生）與是否可下載（同資源庫 a18 的設定）。
   共用主檔的素材清單沒有這兩個欄位，同 a18：沒有值時視為不限、不可下載（20261216 使用者指示：沒有設定的舊素材也預設「不可下載」，只有明確設為可下載的才顯示可下載）；lib.perm／lib.dl 以素材 id 對應 */
function ssePermDlHtml(x){
  var pm = ['不限','老師','學生'].indexOf(x.perm) >= 0 ? x.perm : '不限', dl = x.dl === true;
  var b = function(t, warn){ return '<span style="font-size:11px;padding:1px 7px;border-radius:10px;white-space:nowrap;margin-left:4px;border:1px solid '+(warn?'#F5D3B8;background:#FDF1E7;color:#B4541A':'var(--g200);background:var(--g50);color:var(--g500)')+'">'+t+'</span>'; };
  return ' ' + b(T('權限：'+pm, 'Access: '+({'不限':'Anyone','老師':'Teachers','學生':'Students'}[pm]))) + b(dl ? T('可下載','Downloadable') : T('不可下載','Not downloadable'), !dl);
}
/* 加入項目的素材類型多一個「測驗」（使用者 2026-11-19 決定，回應 BugSmash #9「每章會有練習題或小測，可新增項目類型以匯入測驗」）：
   基本清單抄自 a22_quizzes.html 的 QUIZZES（單元考、隨堂考、兩份階段考），兩邊改名稱時要同步；測驗管理建立的測驗另由 sseQuizSync 載入。
   20261201 使用者指示：測驗也要跟其他素材類型一樣有「新增」分頁（取代 11/19「這裡只能選用、不能新增」）；
   採方案 A：「新增」直接開測驗管理的「建立測驗」整頁（同一個畫面），見 ssePickQzCreateOpen。 */
var SSE_QUIZ_LIB = {key:'quizzes', label:'測驗', prefix:'qz', quiz:true, items:[
  '第 1 單元：機場入境與問候・單元測驗','第 2 單元：校園生活會話・單元測驗','第 3 單元：商務會議開場・單元測驗','第 4 單元：電話聯繫用語・單元測驗',
  '第 5 單元：Email 商務書信・單元測驗','第 6 單元：產品簡報練習・單元測驗','第 7 單元：價格協商情境・單元測驗','第 8 單元：期中口說總複習・單元測驗',
  '機場情境互動練習（Wordwall・配對遊戲）','商務會話綜合練習（Wordwall・隨機轉盤）',
  'TLI 教材 第 1–12 課階段考','企業華語客製課程・階段考（老師自訂題）',
  /* 20261126：實體課 W02、W03 單元測驗（a22 同名） */
  'W02 自我介紹・課次測驗','W03 請給我會議連結（上）・單元測驗','W06 我今天不舒服（下）・單元測驗'], /* 20261215 W06 示範單元測驗（qz14） */
  /* 測驗類別（2026-11-25 使用者要求可依「隨堂考／單元考／階段考」篩選）＝測驗管理的「類型」：
     20261201 使用者決定測驗管理的「隨堂單元考」拆成「隨堂考」「單元考」，由 TLI 建立測驗時自己選；示意測驗歸類：單元測驗＝單元考，Wordwall 練習＝隨堂考 */
  cats:{qz0:'單元考',qz1:'單元考',qz2:'單元考',qz3:'單元考',qz4:'單元考',qz5:'單元考',qz6:'單元考',qz7:'單元考',qz8:'隨堂考',qz9:'隨堂考',qz10:'階段考',qz11:'階段考',qz12:'單元考',qz13:'單元考',qz14:'單元考'}};
var SSE_QCATS = [['程度測驗','Placement test'],['隨堂考','Quiz'],['單元考','Unit test'],['階段考','Stage exam'],['模擬考','Mock exam']];   // 20261201 與測驗管理類型一致（新增測驗類型全部開放）
function sseQCat(libKey, id){ var l = sseLib(libKey); return (l && l.cats && l.cats[id]) || ''; }
/* 20261201：測驗管理建立的測驗（含從這裡「新增」建立的）存在 localStorage tli_quiz_created_v1（a22 寫入），載入後接在測驗清單後面；srcIds 記對應的測驗管理 id */
function sseQuizAdd(q){
  var L = SSE_QUIZ_LIB; L.srcIds = L.srcIds || {};
  var id = sseQuizIdOf(q.id); if (id) return id;
  L.items.push(q.name); id = L.prefix + (L.items.length - 1); L.cats[id] = q.qtype; L.srcIds[id] = q.id; return id;
}
function sseQuizIdOf(srcId){ var m = SSE_QUIZ_LIB.srcIds || {}; return Object.keys(m).filter(function(k){ return m[k] === srcId; })[0] || ''; }
function sseQuizSync(){ var a; try { a = JSON.parse(localStorage.getItem('tli_quiz_created_v1') || '[]'); } catch(e){ a = []; } a.forEach(sseQuizAdd); }
sseQuizSync();
function sseItemLibs(){ return sseLibs().concat([SSE_QUIZ_LIB]); }
function sseLib(key){ return sseItemLibs().find(function(l){ return l.key === key; }); }
function sseAsset(libKey, assetId){
  var lib = sseLib(libKey); if (!lib) return null;
  var n = parseInt(String(assetId).slice(lib.prefix.length), 10);
  return (lib.items[n] != null) ? {id:assetId, name:lib.items[n], lib:lib, tags:(lib.tags||{})[assetId]||[]} : null;
}
function sseTypeLabel(libKey){ var l = sseLib(libKey); return l ? l.label.replace('庫','') : ''; }
function sseIsAV(libKey){ return libKey === 'videos' || libKey === 'audio'; }

/* ---------- 開啟 ---------- */
function sseBlank(){
  return { id:null, code:'', subId:(typeof COURSE_SUB!=='undefined' ? COURSE_SUB : ''), locale:'zh', name:sseML(), desc:sseML(), feat:sseML(), goal:sseML(), courseLv:'', targetLv:'', level:'', tags:[], cover:{d:null,m:null},
    teachers:[], chapters:[], resources:[], stageExams:[], status:'草稿', hasDraft:false, dirty:false, savedAt:null, audit:[] };
}
function ssEdOpen(id){
  var p = id ? ssFind(id) : null;
  if (!p){ SSE = sseBlank(); }
  else if (p.sse){ SSE = JSON.parse(JSON.stringify(p.sse)); SSE.locale = 'zh'; SSE.dirty = false; SSE.subId = p.subId || SSE.subId || 'c_selfpace'; }
  else {
    SSE = sseBlank(); SSE.id = p.id; SSE.code = p.code; SSE.name = {zh:p.zh||'', en:p.en||''}; SSE.level = p.level || ''; SSE.subId = p.subId || 'c_selfpace';
    SSE.status = p.status; SSE.hasDraft = !!p.draft; SSE.savedAt = p.at; SSE.legacy = {ch:p.ch, sec:p.sec, items:p.items, min:p.min, unk:p.unk};
    SSE.audit = [{at:p.at, actor:p.actor||'', act:p.act || (p.status==='封存'?'封存':p.status==='已發佈'?'發佈':'儲存草稿')}];
  }
  if (!SSE.stageExams) SSE.stageExams = [];
  ['feat','goal'].forEach(function(k){ if (!SSE[k]) SSE[k] = sseML(); });   /* 20261202 學習特色、學習目標：舊資料補空白 */
  SSE.chapters.forEach(function(c){ if (!c.items) c.items = []; });   // 2026-11-24：單元可直接放項目，舊資料補空陣列
  SSE_AUDIT_ALL = false;
  curView = 'ssEdit'; closeSsMenu(); renderAll(); window.scrollTo(0,0);
}
function sseDirty(){
  SSE.dirty = true;
  if (SSE.group){ var e2 = document.getElementById('ed_savestate'); if (e2) e2.innerHTML = edSaveStateHtml(true, SSE.savedAt); return; }   // 預約編輯頁共用本區塊，儲存狀態在 ed_savestate
  var el = document.getElementById('sse_savestate'); if (el) el.innerHTML = sseSaveStateHtml();
}
function sseSaveStateHtml(){
  if (SSE.dirty) return '<span class="badge orange">'+T('有未儲存變更','Unsaved changes')+'</span>';
  return '<span class="badge green">'+(SSE.savedAt ? T('已儲存（'+ssFmtTime(SSE.savedAt)+'）','Saved ('+ssFmtTime(SSE.savedAt)+')') : T('尚未儲存','Not saved yet'))+'</span>';
}

/* ---------- 離開／返回 ---------- */
function sseBack(){
  if (!SSE.dirty){ sseLeave(); return; }
  document.getElementById('ssModalBody').innerHTML = '<h3>'+T('尚有未儲存變更','You have unsaved changes')+'</h3><p>'+T('離開前要儲存目前內容嗎？','Save the current content before leaving?')+'</p>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn ghost" onclick="closeModalId(\'ssModal\')">'+T('留在本頁','Stay')+'</button>' +
    '<button class="btn ghost" onclick="closeModalId(\'ssModal\');sseLeave()">'+T('捨棄並離開','Discard and leave')+'</button>' +
    '<button class="btn" onclick="closeModalId(\'ssModal\');if(sseSaveDraft(true))sseLeave()">'+T('儲存並離開','Save and leave')+'</button></div>';
  document.getElementById('ssModal').classList.add('open');
}
function sseLeave(){ SSE = null; curView = 'list'; renderAll(); }

/* ---------- 儲存／發佈 ---------- */
function sseCounts(){
  var ch = SSE.chapters.length, sec = 0, it = 0, av = false;
  SSE.chapters.forEach(function(c){ sec += c.sections.length; sseChItems(c).forEach(function(x){ it++; if (sseIsAV(x.libKey)) av = true; }); });
  return {ch:ch, sec:sec, items:it, av:av};
}
function sseNextCode(){
  var max = 0; SS_PRODUCTS.forEach(function(p){ var m = /^SS-(\d{4})$/.exec(p.code||''); if (m) max = Math.max(max, +m[1]); });
  return 'SS-' + String(max + 1).padStart(4, '0');
}
function sseSaveDraft(silent){
  if (typeof courseLockGuard === 'function' && courseLockGuard(SSE && SSE.id)) return false;   /* 20261203 方案上架中，課程不能異動 */
  if (!SSE_LKEYS.some(function(l){ return sseV(SSE.name,l).trim(); })){ showToast(T('請先輸入產品名稱（任一資料語系）','Enter a product name first (any data language)')); return false; }
  sseWrite('儲存草稿');
  if (!silent) showToast(T('已儲存草稿','Draft saved'));
  renderAll();
  return true;
}
function sseWrite(act){
  var c = sseCounts(), now = new Date().toISOString(), p = SSE.id ? ssFind(SSE.id) : null;
  if (!SSE.code) SSE.code = sseNextCode();
  if (act === '發佈'){ SSE.status = '已發佈'; SSE.hasDraft = false; }
  else if (SSE.status === '已發佈'){ SSE.hasDraft = true; }
  SSE.dirty = false; SSE.savedAt = now;
  SSE.audit.unshift({at:now, actor:'王大明', act:act});
  var legacy = SSE.legacy && !c.items;      // 既有示意列沒有內容樹時，保留原本的內容摘要，不覆寫成 0
  var rec = p || {id:'ss'+Date.now()};
  rec.code = SSE.code; rec.subId = SSE.subId; rec.zh = (SSE.status==='已發佈' && SSE.hasDraft && p) ? p.zh : SSE.name.zh; rec.en = (SSE.status==='已發佈' && SSE.hasDraft && p) ? p.en : SSE.name.en;
  rec.draft = SSE.hasDraft ? {zh:SSE.name.zh, en:SSE.name.en} : null; rec.level = SSE.level; rec.status = SSE.status;
  if (!legacy){ rec.ch = c.ch; rec.sec = c.sec; rec.items = c.items; rec.min = 0; rec.unk = c.av; }
  rec.actor = '王大明'; rec.at = now; rec.act = act; rec.sse = JSON.parse(JSON.stringify(SSE));
  if (!p){ SS_PRODUCTS.unshift(rec); SSE.id = rec.id; }
}
/* 20261217 使用者指示：沒填的語系前台改顯示英文，所以繁體中文與 English 都必填；排課、預約的編輯頁（a02_products.html edValidate）也用 sseTitleLangErrs 檢查標題 */
var SSE_REQ_LOCS = [['zh','繁體中文','Traditional Chinese'],['en','English','English']];
function sseNeedTitle(errs, t, pre, zhLbl, enLbl, jump){
  SSE_REQ_LOCS.forEach(function(l){ if (!((t && t[l[0]]) || '').trim()) errs.push({msg:pre+T('：'+zhLbl+'（'+l[1]+'）未填', ': '+enLbl+' ('+l[2]+') is empty'), jump:jump}); });
}
function sseTitleLangErrs(chs){
  var errs = [];
  (chs || []).forEach(function(c, ci){
    var cn = T('第 '+(ci+1)+' 單元','Chapter '+(ci+1));
    sseNeedTitle(errs, c.title, cn, '標題', 'title', 'ch_'+c.id);
    (c.items || []).forEach(function(x, xi){ sseNeedTitle(errs, x.title, cn+' '+T('項目 ','item ')+(xi+1), '標題', 'title', 'it_'+x.id); });
    (c.sections || []).forEach(function(s, si){
      var sn = cn+' '+(ci+1)+'-'+(si+1);
      sseNeedTitle(errs, s.title, sn, '節標題', 'section title', 'sec_'+s.id);
      (s.items || []).forEach(function(x, xi){ sseNeedTitle(errs, x.title, sn+' '+T('項目 ','item ')+(xi+1), '標題', 'title', 'it_'+x.id); });
    });
  });
  return errs;
}
function sseValidate(){
  var errs = [];
  if (!SSE.subId) errs.push({msg:T('子分類未選','Sub-category is not selected'), jump:'sse_subId'});
  /* 20261217 使用者指示：沒填的語系前台改顯示英文，所以繁體中文與 English 都必填（產品名稱與單元、節、項目標題） */
  if (!(SSE.name.zh || '').trim()) errs.push({msg:T('產品名稱（繁體中文）未填','Product name (Traditional Chinese) is empty'), jump:'sse_name'});
  if (!(SSE.name.en || '').trim()) errs.push({msg:T('產品名稱（English）未填','Product name (English) is empty'), jump:'sse_name'});
  if (!SSE.chapters.length) errs.push({msg:T('至少需要一個單元','At least one chapter is required'), jump:'sse_structure'});
  SSE.chapters.forEach(function(c, ci){
    var cn = T('第 '+(ci+1)+' 單元','Chapter '+(ci+1));
    sseNeedTitle(errs, c.title, cn, '標題', 'title', 'ch_'+c.id);
    if (!sseChItems(c).length) errs.push({msg:cn+T('：至少需要一個項目（可直接加在單元下或節內）',': needs at least one item (directly in the lesson or in a section)'), jump:'ch_'+c.id});
    c.items.forEach(function(x, xi){ sseNeedTitle(errs, x.title, cn+' '+T('項目 ','item ')+(xi+1), '標題', 'title', 'it_'+x.id); });
    c.sections.forEach(function(s, si){
      var sn = cn+' '+(ci+1)+'-'+(si+1);
      sseNeedTitle(errs, s.title, sn, '節標題', 'section title', 'sec_'+s.id);
      if (!s.items.length) errs.push({msg:sn+T('：至少需要一個項目',': needs at least one item'), jump:'sec_'+s.id});
      s.items.forEach(function(x, xi){ sseNeedTitle(errs, x.title, sn+' '+T('項目 ','item ')+(xi+1), '標題', 'title', 'it_'+x.id); });
    });
  });
  return errs;
}
function sseJump(id){ closeModalId('ssModal'); var el = document.getElementById(id); if (el){ el.scrollIntoView({block:'center'}); if (el.focus) el.focus(); } }
function ssePublish(){
  if (typeof courseLockGuard === 'function' && courseLockGuard(SSE && SSE.id)) return;   /* 20261203 */
  var errs = sseValidate();
  var body = document.getElementById('ssModalBody');
  if (errs.length){
    body.innerHTML = '<h3>'+T('產品發佈檢核','Publish check')+'</h3><p style="color:#B91C1C"><b>'+T('以下項目未通過，產品維持目前狀態、已輸入內容保留：','These items failed. The product keeps its current status and your input is kept:')+'</b></p>' +
      '<ul style="margin:6px 0 0 18px">'+errs.map(function(e){ return '<li>'+escHtml(e.msg)+' <a href="javascript:void(0)" onclick="sseJump(\''+e.jump+'\')" style="color:var(--navy)">'+T('前往','Go')+'</a></li>'; }).join('')+'</ul>' +
      '<div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn" onclick="closeModalId(\'ssModal\')">'+T('關閉','Close')+'</button></div>';
  } else {
    body.innerHTML = '<h3>'+T('產品發佈檢核','Publish check')+'</h3><p>'+T('檢核通過，可以發佈。','Check passed. Ready to publish.') /* 20261216 使用者指示：敘述太多，簡單扼要 */+'</p>' +
      (typeof refWarnHtml === 'function' ? refWarnHtml(SSE.id || SSE.legacyId, 'pub') : '') +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button class="btn ghost" onclick="closeModalId(\'ssModal\')">'+T('取消','Cancel')+'</button><button class="btn" onclick="closeModalId(\'ssModal\');sseDoPublish()">'+T('確認發佈','Confirm publish')+'</button></div>';
  }
  document.getElementById('ssModal').classList.add('open');
}
function sseDoPublish(){ sseWrite('發佈'); renderAll(); if (typeof pubDoneModal === 'function') pubDoneModal(SSE && SSE.name ? (SSE.name.zh || SSE.name.en) : ''); else showToast(T('已發佈','Published')); }   /* 20261216 使用者指示：發佈成功改彈窗 */

/* ---------- 語系 ---------- */
function sseSwitchLocale(l){ SSE.locale = l; renderAll(); }
function sseFieldCounts(){
  var out = {}; SSE_LKEYS.forEach(function(l){ out[l] = {f:0,t:0}; });
  function add(obj, isHtml){ SSE_LKEYS.forEach(function(l){ out[l].t++; if ((isHtml ? sseTxt(sseV(obj,l)) : String(sseV(obj,l)).trim())) out[l].f++; }); }
  add(SSE.name); add(SSE.desc, true);
  ['feat','goal'].forEach(function(k){ if (SSE[k] && SSE_LKEYS.some(function(l){ return sseTxt(sseV(SSE[k],l)); })) add(SSE[k], true); });   /* 20261202 學習特色、學習目標選填，有填才列入 */
  /* 核心目標為選填：有任一語系填了才列入翻譯完成度（20261130） */
  SSE.chapters.forEach(function(c){ add(c.title); if (c.goal && SSE_LKEYS.some(function(l){ return sseTxt(sseV(c.goal,l)); })) add(c.goal, true);   /* 20261201 核心目標改存 HTML */ c.items.forEach(function(x){ add(x.title); }); c.sections.forEach(function(s){ add(s.title); s.items.forEach(function(x){ add(x.title); }); }); });
  return out;
}
function sseLocaleTabsHtml(){
  var fc = sseFieldCounts();
  return '<div class="loctabs" style="margin-bottom:0">' + SSE_LOC.map(function(t){ return sseLocTabBtn(t, 'sseSwitchLocale(\''+t[0]+'\')'); }).join('') + '</div><div class="small" style="color:var(--g500);margin:8px 0 0">'+T('翻譯完成度','Translation')+'：'+
    SSE_LOC.map(function(t){ return t[2]+' '+fc[t[0]].f+'/'+fc[t[0]].t; }).join('　·　')+'　<span>★ '+T('回退語系：其他語系沒填的內容，前台改顯示英文','Fallback: content missing in another language is shown in English')+'</span></div>';
}
function sseRefHtml(obj, isHtml){
  if (SSE.locale === 'zh') return '';
  var v = isHtml ? sseTxt(obj.zh) : String(obj.zh||'').trim();
  return '<div class="hint" style="background:var(--g50);border-radius:6px;padding:5px 8px;margin-top:4px">'+T('對照語系：繁體中文（唯讀）','Reference: Traditional Chinese (read-only)')+'：'+(v ? escHtml(v) : '<i>'+T('無參考內容','No reference content')+'</i>')+'</div>';
}

/* ---------- 版面 ---------- */
function ssEdHtml(){
  var st = SSE.status, cls = {'草稿':'grey','已發佈':'green','封存':'orange'}[st];
  var bar = edBarHtml({status:SSE.status, hasDraft:SSE.hasDraft, saveId:'sse_savestate', saveHtml:sseSaveStateHtml(),
    onPreview:"sseAct('preview')", onSave:'sseSaveDraft()', onPublish:'ssePublish()'});
  /* 錨點導覽放進浮動置頂的語系區塊（使用者 2026-11-10 要求），捲動時一起固定；點擊時扣掉浮動區塊高度，讓區塊標題剛好停在下方 */
  var nav = '<div class="sse-anchors">'+['sse_basic|'+T('基本資訊','Basics'),'sse_teachers|'+T('老師','Teachers'),'sse_structure|'+T('內容結構','Content')].concat(SSE.id ? ['sse_audit|'+T('異動紀錄','History')] : []).map(function(x){ var a = x.split('|'); return '<a href="javascript:void(0)" data-anchor="'+a[0]+'" onclick="sseGo(\''+a[0]+'\')">'+a[1]+'</a>'; }).join('')+'</div>';
  var loc = '<div id="sse_sticky" style="position:sticky;top:107px;z-index:19;background:#fff;border:1px solid var(--g200);border-radius:12px;padding:10px 14px;margin-bottom:12px">'+sseLocaleTabsHtml()+nav+'</div>';
  setTimeout(sseSpy, 0);
  return (typeof courseLockBannerHtml === 'function' ? courseLockBannerHtml(SSE.id) : '') + edHeadHtml(SSE.id ? T('編輯影音課程','Edit Video Course') : T('新增影音課程','New Video Course') /* 20261215：子分類改名影音課程 */, T('← 影音課程列表','← Video courses'), 'sseBack()') +
        bar + loc + sseBasicHtml() + sseTeachersHtml() + sseStructureHtml() + sseLevelHelpHtml() + (SSE.id ? sseAuditHtml() : '');   // 新增時沒有異動紀錄，儲存過（編輯）才出現
}
function sseBasicHtml(){
  var L = SSE.locale;
  var avail = CONTENT_TAGS.filter(function(t){ return SSE.tags.indexOf(t) < 0; });
  var tb = function(label, cmd, val){ return '<button type="button" class="btn ghost sm" onmousedown="event.preventDefault()" onclick="ssFmt(\''+cmd+'\''+(val?',\''+val+'\'':'')+')">'+label+'</button>'; };
  var langSum = '<table style="width:100%"><tr><th>'+T('輔助語言','Language')+'</th><th>'+T('影片字幕','Video subtitles')+'</th><th>'+T('教材版本','Material versions')+'</th></tr>' +
    ['English','日本語'].map(function(l){ return '<tr><td>'+l+'</td><td>'+T('不適用','N/A')+'</td><td>'+sseBookLangStatus(l==='English'?'en':'ja')+'</td></tr>'; }).join('') + '</table>';
  return '<div class="card" id="sse_basic"><h2>'+T('基本資訊','Basics')+'</h2>' +
    '<div class="formrow"><label>'+T('產品名稱','Product name')+'</label><span class="req">*</span><input type="text" id="sse_name" value="'+escAttr(sseV(SSE.name,L))+'" oninput="SSE.name[SSE.locale]=this.value;sseDirty()">'+sseRefHtml(SSE.name)+'</div>' +
    '<div class="formrow"><label>'+T('子分類','Sub-category')+'</label><span class="req">*</span><select id="sse_subId" onchange="SSE.subId=this.value;sseDirty()"><option value="">'+T('請選擇','Please select')+'</option>'+CATEGORIES.filter(function(c){ return c.groupId==='g_course'; }).sort(function(a,b){ return a.order-b.order; }).map(function(c){ return '<option value="'+c.id+'"'+(SSE.subId===c.id?' selected':'')+'>'+escHtml(c.name)+'</option>'; }).join('')+'</select></div>' +
    '<div class="grid2"><div class="formrow"><label>'+T('產品代碼／SKU','Product code / SKU')+'</label><input type="text" class="ro-input" readonly value="'+escAttr(SSE.code || T('儲存時由系統產生','Generated on first save'))+'"><div class="hint">'+T('系統自動產生，不可修改。','Generated automatically; cannot be edited.')+'</div></div>' +
    '</div>' +
    '<div class="formrow"><label>'+T('描述','Description')+'</label><div style="border:1px solid var(--g200);border-radius:10px;overflow:hidden"><div style="background:var(--g50);padding:6px 8px;display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--g200)">'+
      tb('<b>B</b>','bold')+tb('<i>I</i>','italic')+tb('<u>U</u>','underline')+tb('1.','insertOrderedList')+tb('•','insertUnorderedList')+'</div>' +
      '<div id="sse_desc" contenteditable="true" style="min-height:110px;padding:10px 12px;background:#fff" oninput="SSE.desc[SSE.locale]=this.innerHTML;sseDirty()">'+sseV(SSE.desc,L)+'</div></div>'+sseRefHtml(SSE.desc,true)+'</div>' +
    /* 20261202 使用者指示：新增學習特色、學習目標（簡易文字編輯器）、課程程度、目標程度（下拉，選項 AP_LEVELS 定義在 a02_products.html），與預約／實體課相同 */
    '<div class="formrow"><label for="chg_ssFeat">'+T('學習特色','Learning approach')+'</label>'+sseRteHtml('ssFeat', sseV(SSE.feat,L), T('本課程的學習特色（選填）；可換行、粗體、清單、顏色標記','Learning approach of this course (optional)'), T('學習特色格式工具列','Learning approach formatting'))+sseRefHtml(SSE.feat,true)+'</div>' +
    '<div class="formrow"><label for="chg_ssGoal">'+T('學習目標','Learning outcomes')+'</label>'+sseRteHtml('ssGoal', sseV(SSE.goal,L), T('學員完成本課程後能做到什麼（選填）','What learners can do after this course (optional)'), T('學習目標格式工具列','Learning outcomes formatting'))+sseRefHtml(SSE.goal,true)+'</div>' +
    '<div class="grid2">' + '<div class="formrow"><label for="sse_courseLv">'+T('課程程度','Course level')+'</label><select id="sse_courseLv" onchange="SSE.courseLv=this.value;sseDirty()"><option value="">'+T('請選擇','Please select')+'</option>'+AP_LEVELS.map(function(c){ return '<option value="'+c[0]+'"'+((SSE.courseLv||'')===c[0]?' selected':'')+'>'+T(c[1],c[2])+'</option>'; }).join('')+'</select><div class="hint">'+T('適合開始上本課程的程度。','Level a learner should have to start.')+'</div></div>' +
    '<div class="formrow"><label for="sse_targetLv">'+T('目標程度','Target level')+'</label><select id="sse_targetLv" onchange="SSE.targetLv=this.value;sseDirty()"><option value="">'+T('請選擇','Please select')+'</option>'+AP_LEVELS.map(function(c){ return '<option value="'+c[0]+'"'+((SSE.targetLv||'')===c[0]?' selected':'')+'>'+T(c[1],c[2])+'</option>'; }).join('')+'</select><div class="hint">'+T('完成本課程後預期達到的程度。','Level expected after completing the course.')+'</div></div>' + '</div>' +
    '<div class="formrow">'+tagLabelHtml('sse', false)+'<select onchange="sseAddTag(this.value)"><option value="">'+T('選擇既有標籤...','Choose an existing tag...')+'</option>'+avail.map(function(t){ return '<option>'+escHtml(t)+'</option>'; }).join('')+'</select>' +
      (SSE.tags.length ? '<div class="pickChips" style="margin-top:8px">'+SSE.tags.map(function(t){ return '<span class="pickChip">'+escHtml(t)+'<button type="button" onclick="sseRemoveTag(\''+escAttr(t)+'\')">×</button></span>'; }).join('')+'</div>' : '')+'</div>' +
    sseCoverHtml('c_selfpace') +
    '<div class="formrow"><label>'+T('語言支援摘要','Language support summary')+' <span class="small" style="color:var(--g500)">'+T('自動彙整、唯讀','auto, read-only')+'</span></label>'+langSum+
      '<div class="hint">'+T('依影片字幕與教材版本自動計算。','Computed from video subtitles and material versions.')+'</div></div>' +
    (SSE.id ? '<div class="formrow"><label>'+T('引用中的銷售方案','Referencing sales plans')+' <span class="small" style="color:var(--g500)">'+T('唯讀；請至銷售方案設定調整','read-only; manage them in Sales Plans')+'</span></label><div class="note">'+T('目前沒有銷售方案引用本課程。','No sales plan references this course yet.')+'</div></div>' : '') +   // 新增時尚無被引用，編輯才顯示
    '</div>';
}
/* 封面（桌機版／手機版）：自學課程、預約、活動共用。每格＝縮圖＋名稱＋按鈕，按鈕固定在縮圖右側同一列 */
function sseCoverHtml(defCat){
  var imgs = sseLib('images').items.map(function(n,i){ return {id:'img'+i, name:n}; });
  function box(k, label){
    var cur = SSE.cover && SSE.cover[k], it = cur ? imgs.find(function(x){ return x.id === cur; }) : null;
    var src = TLI_MASTERS.productTypeCover ? TLI_MASTERS.productTypeCover(defCat, k==='m'?'mobile':'desktop') : '';
    return '<div class="cvBox"><div class="cvLbl">'+label+'</div><div class="cvRow">' +
      '<img src="'+src+'" alt="" class="cv'+k+'">' +
      '<div class="cvSide"><div class="cvName'+(it?'':' def')+'">'+(it ? escHtml(it.name) : T('預設封面','Default'))+'</div>' +
      '<div class="cvBtns"><button type="button" class="btn ghost sm" onclick="ssePickOpen(\'cover\',\''+k+'\')">'+(it ? T('更換','Change') : T('選擇圖片','Choose image'))+'</button>' +
      (it ? '<button type="button" class="btn ghost sm" onclick="sseSetCover(\''+k+'\',\'\');renderAll()">'+T('移除','Remove')+'</button>' : '') + '</div></div></div></div>';
  }
  return '<style>.cvGrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.cvBox{border:1px solid var(--g200);border-radius:10px;padding:12px}.cvLbl{font-weight:600;margin-bottom:8px}.cvRow{display:flex;gap:12px;align-items:center}.cvRow img{border-radius:6px;object-fit:cover;flex:none;height:60px}.cvRow img.cvd{width:107px}.cvRow img.cvm{width:48px}.cvSide{min-width:0;display:flex;flex-direction:column;gap:6px}.cvName{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cvName.def{color:var(--g500)}.cvBtns{display:flex;gap:6px;flex-wrap:wrap}@media(max-width:700px){.cvGrid{grid-template-columns:1fr}}</style>' +
    '<div class="formrow"><label>'+T('封面','Cover')+'</label><div class="cvGrid">'+box('d',T('桌機版','Desktop'))+box('m',T('手機版','Mobile'))+'</div>' +
    '<div class="hint">'+T('沒選圖片時使用預設封面。','The default cover is used when no image is chosen.')+'</div></div>';
}
function sseBookLangStatus(lang){
  var books = SSE.resources.filter(function(r){ return r.kind === 'book'; }).map(function(r){ return bookById(r.bookId); }).filter(Boolean);
  if (!books.length) return T('不適用','N/A');
  var has = books.filter(function(b){ return Object.keys(b.versions||{}).some(function(k){ return k.split('-')[1] === lang; }); }).length;
  return has === books.length ? T('完整','Complete') : has ? T('部分','Partial') : T('無','None');
}
function ssFmt(cmd, val){ document.getElementById('sse_desc').focus(); document.execCommand(cmd, false, val || null); SSE.desc[SSE.locale] = document.getElementById('sse_desc').innerHTML; sseDirty(); }
function sseSetCover(k, v){ SSE.cover[k] = v || null; sseDirty(); }
function sseAddTag(t){ if (!t) return; if (SSE.tags.indexOf(t) < 0) SSE.tags.push(t); sseDirty(); renderAll(); }
function sseRemoveTag(t){ SSE.tags = SSE.tags.filter(function(x){ return x !== t; }); sseDirty(); renderAll(); }
function sseLevelHelpHtml(){ return ''; }
function sseLevelHelp(){
  /* 內容由使用者 2026-11-08 提供的截圖；全站共用一份，後台與前台共用（SS-C5）。目前只有繁體中文版，英文版待提供 */
  var li = function(n, cefr, tocfl, d){ return '<li style="margin-bottom:6px"><b>'+n+'</b>：'+cefr+'｜'+tocfl+'｜'+d+'</li>'; };
  ssNotice('分級與國際標準對照',
    '<p style="color:var(--g500)">本平台的影音課程採四個程度分級，方便依程度篩選課程。以下為與歐洲共同語言參考架構（CEFR）及華語文能力測驗（TOCFL）的大致對應，僅供選課參考，不代表通過任何檢定。</p>' +
    '<ul style="margin:8px 0 0 18px">' +
    li('初級','CEFR A1–A2','TOCFL 準備級、入門基礎級（Band A）','剛開始學習，能進行日常基本溝通') +
    li('中級','CEFR B1','TOCFL 進階級（Band B 第 3 級）','能處理熟悉主題的對話與短文') +
    li('中高級','CEFR B2','TOCFL 高階級（Band B 第 4 級）','能討論較抽象的主題、閱讀一般文章') +
    li('高級','CEFR C1–C2','TOCFL 流利精通級（Band C）','能流利表達並理解專業或長篇內容') +
    '</ul>');
}

/* ---------- 老師 ---------- */
function sseTeachersHtml(){
  var rows = SSE.teachers.map(function(t, i){
    var m = TLI_MASTERS.teachers.find(function(x){ return x.id === t.tid; });
    var intro = sseTxt(sseV(t.intro,SSE.locale)) || sseTxt(t.intro.zh) || sseTxt(t.intro.en);
    return '<div class="pickrow" style="align-items:flex-start;gap:10px"><span class="ss-thumb" style="width:36px;height:36px;border-radius:50%">'+T('頭像','Img')+'</span>' +
      '<div style="flex:1"><b>'+escHtml(m?m.name:t.tid)+'</b><div class="hint">'+(intro ? escHtml(intro.slice(0,80)) : T('尚未填寫本課程介紹','No course introduction yet'))+'</div></div>' +
      '<label class="small" style="white-space:nowrap"><input type="checkbox" '+(t.show?'checked':'')+' onchange="SSE.teachers['+i+'].show=this.checked;sseDirty()" style="width:auto"> '+T('前台顯示','Show')+'</label>' +
      '<button class="btn ghost sm" onclick="sseTeachMove('+i+',-1)">↑</button><button class="btn ghost sm" onclick="sseTeachMove('+i+',1)">↓</button>' +
      '<button class="btn ghost sm" onclick="sseTeachOpen('+i+')">'+T('編輯老師','Edit')+'</button><button class="btn ghost sm" onclick="sseTeachRemove('+i+')">'+T('移除','Remove')+'</button></div>';
  }).join('');
  return '<div class="card" id="sse_teachers"><div style="display:flex;justify-content:space-between;align-items:center"><h2>'+T('老師（選填・可多筆）','Teachers (optional, multiple)')+'</h2><button class="btn ghost sm" onclick="sseTeachOpen(-1)">'+T('＋ 新增老師','+ Add teacher')+'</button></div>' +
    '<div class="hint" style="margin-bottom:8px">'+T('老師從老師管理挑選；姓名與頭像在老師管理維護，這裡只填「這位老師在本課程的介紹」。','Teachers are picked from Teacher Management; name and photo are maintained there, and here you only enter the course-specific introduction.')+'</div>' +
    (rows || '<div class="note">'+T('尚未加入老師（可不填，或關閉前台顯示）。','No teachers added (optional, or hide on the front end).')+'</div>') + '</div>';
}
function sseTeachMove(i, d){ var a = SSE.teachers, j = i + d; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; sseDirty(); renderAll(); }
function sseTeachRemove(i){
  var m = TLI_MASTERS.teachers.find(function(x){ return x.id === SSE.teachers[i].tid; });
  ssConfirm(T('移除老師？','Remove teacher?'), T('只解除與本課程的關聯與本課程介紹，不刪除、不停用老師主檔。','Only the link to this course and the course introduction are removed; the teacher record is not deleted or disabled.')+'<br><b>'+escHtml(m?m.name:'')+'</b>', T('移除','Remove'), true, function(){ SSE.teachers.splice(i,1); sseDirty(); renderAll(); });
}
function sseTeachOpen(i){
  SSE_TEACH = { idx:i, tid: i >= 0 ? SSE.teachers[i].tid : '', q:'', intro: i >= 0 ? JSON.parse(JSON.stringify(SSE.teachers[i].intro)) : sseML() };
  sseTeachRender(); document.getElementById('ssModal').classList.add('open');
}
function sseTeachRender(){
  var S = SSE_TEACH, used = SSE.teachers.map(function(t){ return t.tid; });
  var q = S.q.trim().toLowerCase();
  var list = TLI_MASTERS.teachers.filter(function(t){ return used.indexOf(t.id) < 0 && (!q || t.name.toLowerCase().indexOf(q) >= 0); });
  var picker = S.idx >= 0 ? '<div class="formrow"><label>'+T('老師','Teacher')+'</label><input class="ro-input" readonly value="'+escAttr((TLI_MASTERS.teachers.find(function(t){return t.id===S.tid;})||{}).name||'')+'"><div class="hint">'+T('姓名與頭像在老師管理維護，課程內唯讀。','Name and photo are maintained in Teacher Management and are read-only here.')+'</div></div>' :
    '<div class="formrow"><label>'+T('選擇老師','Choose teacher')+'</label><span class="req">*</span><input type="text" placeholder="'+T('以姓名搜尋','Search by name')+'" value="'+escAttr(S.q)+'" oninput="SSE_TEACH.q=this.value;sseTeachRender();document.getElementById(\'sse_tq\').focus()" id="sse_tq">' +
    '<div class="pickListWrap" style="margin-top:6px">'+(list.map(function(t){ return '<div class="pickrow"><input type="radio" name="sse_t" '+(S.tid===t.id?'checked':'')+' onchange="SSE_TEACH.tid=\''+t.id+'\'" style="width:auto"><span class="pname" onclick="this.previousElementSibling.click()">'+escHtml(t.name)+'</span></div>'; }).join('') || '<div class="small" style="padding:8px 0">'+T('查無可選老師。','No teachers available.')+'</div>')+'</div>' +
    '<div class="hint">'+T('找不到老師？','Cannot find the teacher?')+' <a href="a10_teachers.html" style="color:var(--navy)">'+T('前往老師管理新增','Go to Teacher Management')+'</a></div></div>';
  document.getElementById('ssModalBody').innerHTML = '<h3>'+(S.idx>=0?T('編輯老師','Edit teacher'):T('新增老師','Add teacher'))+'</h3>' + picker +
    '<div class="loctabs" style="margin-top:6px">'+SSE_LOC.map(function(t){ return sseLocTabBtn(t, 'sseTeachCollect();SSE.locale=\''+t[0]+'\';sseTeachRender()'); }).join('')+'</div>' +
    '<div class="formrow"><label>'+T('本課程老師介紹','Course-specific introduction')+' <span class="small" style="color:var(--g500)">'+T('選填・只存在本課程，不寫回老師主檔','optional · stored in this course only, never written back to the teacher record')+'</span></label><textarea id="sse_tintro" rows="5">'+escHtml(sseV(S.intro,SSE.locale))+'</textarea></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn ghost" onclick="closeModalId(\'ssModal\');renderAll()">'+T('取消','Cancel')+'</button><button class="btn" onclick="sseTeachSave()">'+T('儲存','Save')+'</button></div>';
}
function sseTeachCollect(){ var el = document.getElementById('sse_tintro'); if (el) SSE_TEACH.intro[SSE.locale] = el.value; }
function sseTeachSave(){
  var S = SSE_TEACH, el = document.getElementById('sse_tintro'); if (el) S.intro[SSE.locale] = el.value;
  if (!S.tid){ showToast(T('請先選擇老師','Choose a teacher first')); return; }
  if (S.idx >= 0){ SSE.teachers[S.idx].intro = S.intro; } else { SSE.teachers.push({tid:S.tid, intro:S.intro, show:true}); }
  closeModalId('ssModal'); sseDirty(); renderAll();
}

/* ---------- 四層內容結構 ----------
   2026-11-24 使用者決定：「節」不一定有，單元下可直接加入項目（c.items）；單元內先列直屬項目，再列節。 */
function sseChItems(c){ var a = (c.items || []).slice(); c.sections.forEach(function(s){ a = a.concat(s.items); }); return a; }
function sseFind(kind, id){
  var r = null;
  SSE.chapters.forEach(function(c, ci){
    if (kind==='ch' && c.id===id) r = {o:c, arr:SSE.chapters, i:ci};
    (c.items || []).forEach(function(x, xi){ if (kind==='it' && x.id===id) r = {o:x, arr:c.items, i:xi, sec:null, ch:c}; });
    c.sections.forEach(function(s, si){
      if (kind==='sec' && s.id===id) r = {o:s, arr:c.sections, i:si, ch:c, ci:ci};
      s.items.forEach(function(x, xi){ if (kind==='it' && x.id===id) r = {o:x, arr:s.items, i:xi, sec:s, ch:c}; });
    });
  });
  return r;
}
function sseTypesOf(items){ var seen = {}, out = []; items.forEach(function(x){ var t = sseTypeLabel(x.libKey); if (t && !seen[t]){ seen[t] = 1; out.push(t); } }); return out; }
function sseTypeTags(types){ return types.map(function(t){ return '<span class="badge grey" style="margin-left:4px">'+t+'</span>'; }).join(''); }
/* 20261130 使用者指示：課程內容項目、教材資源可勾選「課前準備」，勾選的教材顯示在前台教室頁「課前準備」（學員端 m16、教師端 t16）。
   目前只有實體課（子分類 c_onsite，前台班級課第 N 堂＝W0N）有教室頁課前準備，所以只在實體課顯示；測驗項目不提供（測驗在教室頁另有「單元測驗」）。 */
/* 20261214 使用者指示：「實體課」併入「團體班」，原本只在實體課顯示的課前準備，改為團體班且上課方式為實體或混合時顯示 */
/* 20261215 使用者指示（BugSmash #29）：Mandarin Lounge（預約）也可設定「課前準備」，與排課課程（學期班實體／混合）一樣 */
function ssePrepOn(){ return !!(SSE && ((SSE.subId === 'c_group' && (SSE.mode === '實體' || SSE.mode === '混合')) || SSE.subId === 'c_chat')); }
function ssePrepBox(onchange, checked){
  return '<label class="small" style="white-space:nowrap" title="'+T('勾選後顯示在前台教室頁「課前準備」','Shown under “Before class” in the classroom page when checked')+'"><input type="checkbox" '+(checked?'checked':'')+' onchange="'+onchange+'" style="width:auto"> '+T('課前準備','Before class')+'</label>';
}
/* 20261130 使用者指示：測驗項目沒有「開放試聽」勾選（只有影音、圖片等素材項目才有）。 */
function sseMore(list, head){
  return '<details class="sse-more"><summary class="btn ghost sm" title="'+T('更多','More')+'" aria-label="'+T('更多','More')+'">⋯</summary><div class="sse-more-menu">' +
    (head ? '<div class="sse-more-h">'+escHtml(head)+'</div>' : '') +
    list.map(function(m){ return '<button type="button"'+(m[2]?' class="danger"':'')+' onclick="this.closest(\'details\').removeAttribute(\'open\');'+m[1]+'">'+m[0]+'</button>'; }).join('') + '</div></details>';
}
function sseItemRow(x, L){
        var a = sseAsset(x.libKey, x.assetId), q = x.libKey === 'quizzes';
        var tg = function(label, checked, onchange, tip){ return '<label class="sse-tg"'+(tip?' title="'+escAttr(tip)+'"':'')+'><input type="checkbox" '+(checked?'checked':'')+' onchange="'+onchange+'"><span>'+label+'</span></label>'; };
        var prep = (ssePrepOn() && !q) ? tg(T('課前準備','Before class'), x.prep, 'sseFind(\'it\',\''+x.id+'\').o.prep=this.checked;sseDirty()', T('勾選後顯示在前台教室頁「課前準備」','Shown under “Before class” in the classroom page when checked')) : '';
        var trial = !q ? tg(T('開放試聽','Free preview'), x.trial, 'sseFind(\'it\',\''+x.id+'\').o.trial=this.checked;sseDirty()') : '';
        var asset = T('素材：','Asset: ')+(a?a.name:x.assetId)+'（'+(a?a.lib.label:'')+'）';
        return '<div class="sse-item" data-iid="'+x.id+'">' + sseGrip('it', x.id) + '<span class="badge blue" title="'+escAttr(asset)+'">'+sseTypeLabel(x.libKey)+'</span>' +
          '<div style="flex:1;min-width:200px"><input type="text" id="it_'+x.id+'" value="'+escAttr(q ? String(sseV(x.title,L)||'').replace(/^W\d+\s+/,'') : sseV(x.title,L))+'" title="'+escAttr(asset)+'" placeholder="'+T('項目標題（學員看到的）','Item title (seen by students)')+'" oninput="sseFind(\'it\',\''+x.id+'\').o.title[SSE.locale]=this.value;sseDirty()">'+sseRefHtml(x.title)+'</div>' +
          prep + trial +
          sseMore([[T('上移','Move up'),'sseMove(\'it\',\''+x.id+'\',-1)'],[T('下移','Move down'),'sseMove(\'it\',\''+x.id+'\',1)'],[T('更換素材','Replace asset'),'ssePickOpen(\'replace\',\''+x.id+'\')'],[T('移除','Remove'),'sseRemove(\'it\',\''+x.id+'\')',true]], asset) + '</div>';
}
/* 20261130 使用者指示：課程內容每個單元新增「核心目標」欄位（多語、選填；實體課與自學課程都有）。
   依據：使用者 2026-11-30 指示；欄位名稱取自客戶「GateWay_60小時課程進度表」20週課程進度表的「核心目標」欄。舊資料沒有此欄，顯示時補空白。 */
/* 20261201 使用者指示：核心目標改簡易文字編輯器，支援換行、粗體、清單標號（1、2 或圓點）、顏色標記，以便並列多項教學重點（不需圖片）。
   內容存 HTML；前台教室頁用 TLI_MASTERS.richHtml 只保留這幾種格式。顏色四色取自前台既有配色（紅 #B42318、藍 #1B4E8C、綠 #0B6B52、橘 #CF691F），為推論、待確認。 */
/* 20261201 使用者指示「這個編輯器的功能能否專業一點」：工具列改圖示按鈕並分組（復原／重做｜粗體、斜體、底線｜編號、圓點清單、減少／增加縮排｜文字顏色、螢光標記｜清除格式），
   游標所在格式會亮起；Ctrl+B／I／U 快速鍵；清單內 Tab／Shift+Tab 調整層級；貼上時只保留純文字（避免從 Word 帶入字型、表格）。
   斜體、底線、清除格式依 Connect 2.0 規格 4.3 富文字編輯器工具列（粗斜底線、清單、清除格式）；縮排只用於清單層級。仍不含標題、連結、圖片、嵌入（使用者同日指示不需圖片）。
   20261201 使用者同意：文字顏色改為格狀色盤 10 色（含預設），每色對白底對比 ≥ 4.5（WCAG AA）；新增「螢光標記」5 色（淺底，黑字對比 ≥ 14）；不提供自訂顏色。
   色碼為新達建議（無客戶依據）；先調整後台，前台教室頁尚未顯示螢光標記。 */
var SSE_GOAL_COLORS = [['#101828','預設（黑）','Default (black)'],['#475467','灰','Gray'],['#B42318','紅','Red'],['#B54708','橘','Orange'],['#0B6B52','綠','Green'],
  ['#0E7090','青','Teal'],['#1B4E8C','藍','Blue'],['#6941C6','紫','Purple'],['#C11574','洋紅','Magenta']];
var SSE_GOAL_HL = [['#FEF0C7','黃','Yellow'],['#D1FADF','綠','Green'],['#D1E9FF','藍','Blue'],['#FCE7F6','粉','Pink'],['#FDEAD7','橘','Orange']];
var SSE_RTE_LAST = '#B42318', SSE_RTE_HL_LAST = '#FEF0C7';   /* 主按鈕直接套用上次選的顏色 */
var SSE_RTE_IC = {
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo:'<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  bold:'<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>',
  italic:'<line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/>',
  underline:'<path d="M6 4v6a6 6 0 0 0 12 0V4"/><line x1="4" y1="20" x2="20" y2="20"/>',
  insertOrderedList:'<line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>',
  insertUnorderedList:'<line x1="9" y1="6" x2="21" y2="6"/><line x1="9" y1="12" x2="21" y2="12"/><line x1="9" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1.2" fill="currentColor"/><circle cx="4" cy="12" r="1.2" fill="currentColor"/><circle cx="4" cy="18" r="1.2" fill="currentColor"/>',
  outdent:'<polyline points="7 8 3 12 7 16"/><line x1="21" y1="12" x2="11" y2="12"/><line x1="21" y1="6" x2="11" y2="6"/><line x1="21" y1="18" x2="11" y2="18"/>',
  indent:'<polyline points="3 8 7 12 3 16"/><line x1="21" y1="12" x2="11" y2="12"/><line x1="21" y1="6" x2="11" y2="6"/><line x1="21" y1="18" x2="11" y2="18"/>',
  color:'<path d="m6 15 6-11 6 11"/><line x1="8.3" y1="11" x2="15.7" y2="11"/>',
  highlight:'<path d="m9 11-6 6v3h3l6-6"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/>',
  caret:'<polyline points="6 9 12 15 18 9"/>',
  check:'<polyline points="20 6 9 17 4 12"/>',
  removeFormat:'<path d="M4 7V4h16v3"/><path d="M5 20h6"/><path d="M13 4 8 20"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="21" y1="15" x2="15" y2="21"/>'
};
function sseRteIcon(k){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='bold'?'2.6':(k==='check'?'3':'2'))+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+SSE_RTE_IC[k]+'</svg>'; }
/* 顏色工具：主按鈕套用上次顏色＋▾ 開格狀色盤（kind：fg 文字顏色、hl 螢光標記） */
function sseRteColorTool(id, kind){
  var fg = kind === 'fg', last = fg ? SSE_RTE_LAST : SSE_RTE_HL_LAST, name = fg ? T('文字顏色','Text color') : T('螢光標記','Highlight');
  var list = fg ? SSE_GOAL_COLORS : SSE_GOAL_HL;
  var sw = list.map(function(c){ return '<button type="button" class="sse-rte-cell" role="menuitemradio" data-color="'+c[0]+'" title="'+escAttr(T(c[1],c[2]))+'" aria-label="'+escAttr(name+'：'+T(c[1],c[2]))+'" style="background:'+c[0]+'" onmousedown="event.preventDefault()" onclick="sseRtePick(\''+id+'\',\''+kind+'\',\''+c[0]+'\')">'+sseRteIcon('check')+'</button>'; }).join('');
  var none = fg ? '' : '<button type="button" class="sse-rte-none" data-color="none" onmousedown="event.preventDefault()" onclick="sseRtePick(\''+id+'\',\'hl\',\'none\')"><span class="sse-rte-cell x" aria-hidden="true"></span>'+T('移除螢光標記','Remove highlight')+'</button>';
  return '<span class="sse-rte-color" data-kind="'+kind+'">' +
      '<button type="button" class="sse-rte-b" data-cmd="'+(fg?'foreColor':'hiliteColor')+'" title="'+escAttr(name+T('（套用目前顏色）',' (apply current)'))+'" aria-label="'+escAttr(name)+'" onmousedown="event.preventDefault()" onclick="sseRtePick(\''+id+'\',\''+kind+'\','+(fg?'SSE_RTE_LAST':'SSE_RTE_HL_LAST')+')">'+sseRteIcon(fg?'color':'highlight')+'<span class="sse-rte-cbar" data-bar="'+kind+'" style="background:'+last+'"></span></button>' +
      '<button type="button" class="sse-rte-b caret" data-cmd="menu-'+kind+'" title="'+escAttr(T('選擇','Choose ')+name)+'" aria-label="'+escAttr(T('選擇','Choose ')+name)+'" aria-haspopup="true" onmousedown="event.preventDefault()" onclick="sseRteMenu(\''+id+'\',\''+kind+'\')">'+sseRteIcon('caret')+'</button></span>' +
    '<div class="sse-rte-pop" id="chgpop_'+kind+'_'+id+'" role="menu"><div class="t">'+name+'</div><div class="sse-rte-grid">'+sw+'</div>'+none+'</div>';
}
/* 20261202 抽成共用：簡易文字編輯器（工具列＋編輯區）。單元核心目標、實體課／預約的「學習特色」「學習目標」共用同一套。
   id 用於 DOM（chg_<id>、chgbar_<id>）；非單元欄位在 SSE_RTE_SET[id] 註冊寫回函式（見 a02_products.html）。 */
var SSE_RTE_SET = {};
/* 20261202 使用者指示：自學課程也有「學習特色」「學習目標」（同預約／實體課） */
SSE_RTE_SET.ssFeat = function(h){ if (SSE){ SSE.feat[SSE.locale] = h; sseDirty(); } };
SSE_RTE_SET.ssGoal = function(h){ if (SSE){ SSE.goal[SSE.locale] = h; sseDirty(); } };
function sseRteHtml(id, html, ph, barLabel){
  var tb = function(cmd, tip, extra){ return '<button type="button" class="sse-rte-b'+(extra||'')+'" data-cmd="'+cmd+'" title="'+escAttr(tip)+'" aria-label="'+escAttr(tip)+'" onmousedown="event.preventDefault()" onclick="sseGoalFmt(\''+id+'\',\''+cmd+'\')">'+sseRteIcon(cmd)+'</button>'; };
  var sep = '<span class="sse-rte-sep" aria-hidden="true"></span>';
  return '<div class="sse-rte"><div class="sse-rte-bar" id="chgbar_'+id+'" role="toolbar" aria-label="'+escAttr(barLabel)+'">' +
      tb('undo', T('復原（Ctrl+Z）','Undo (Ctrl+Z)')) + tb('redo', T('重做（Ctrl+Y）','Redo (Ctrl+Y)')) + sep +
      tb('bold', T('粗體（Ctrl+B）','Bold (Ctrl+B)')) + tb('italic', T('斜體（Ctrl+I）','Italic (Ctrl+I)')) + tb('underline', T('底線（Ctrl+U）','Underline (Ctrl+U)')) + sep +
      tb('insertOrderedList', T('編號清單（1、2…）','Numbered list')) + tb('insertUnorderedList', T('圓點清單','Bulleted list')) +
      tb('outdent', T('減少縮排（Shift+Tab，清單內）','Decrease indent (Shift+Tab, in lists)')) + tb('indent', T('增加縮排（Tab，清單內）','Increase indent (Tab, in lists)')) + sep +
      sseRteColorTool(id, 'fg') + sseRteColorTool(id, 'hl') + sep + tb('removeFormat', T('清除格式（粗體、斜體、底線、顏色、螢光標記）','Clear formatting')) + '</div>' +
      '<div class="sse-rte-area" id="chg_'+id+'" contenteditable="true" role="textbox" aria-multiline="true" data-ph="'+escAttr(ph)+'" oninput="sseGoalSet(\''+id+'\')" onblur="sseGoalBlur(\''+id+'\')" onkeydown="sseGoalKey(event,\''+id+'\')" onpaste="sseGoalPaste(event,\''+id+'\')" onfocus="sseRteSync(\''+id+'\')" onkeyup="sseRteSync(\''+id+'\')" onmouseup="sseRteSync(\''+id+'\')">'+html+'</div></div>';
}
function sseGoalPlain(h){
  var d = document.createElement('div'); d.innerHTML = String(h||'').replace(/<\/(li|p|div)>|<br\s*\/?>/gi, ' ');
  return (d.textContent || '').replace(/\s+/g, ' ').trim();
}
function sseGoalToggle(id){ var o = sseFind('ch', id).o; o.goalEdit = !o.goalEdit; renderAll(); if (o.goalEdit){ var el = document.getElementById('chg_'+id); if (el) el.focus(); } }
function sseGoalHtml(ch, L){
  var id = ch.id, lbl = '<span class="small" style="color:var(--g500);white-space:nowrap">'+T('核心目標','Core objective')+'</span>';
  if (!ch.goalEdit){
    var p = sseGoalPlain(sseV(ch.goal,L));
    return '<div class="sse-goal">'+lbl+(p ? '<span class="sse-goal-t" title="'+escAttr(p)+'">'+escHtml(p)+'</span>' : '<span class="sse-goal-t" style="color:var(--g500)">'+T('尚未填寫（選填）','Not set (optional)')+'</span>') +
      '<button type="button" class="btn ghost sm" onclick="sseGoalToggle(\''+id+'\')">'+T('編輯','Edit')+'</button></div>';
  }
  return '<div style="padding:2px 14px 8px 48px"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">'+lbl+'<button type="button" class="btn ghost sm" onclick="sseGoalToggle(\''+id+'\')">'+T('收起','Done')+'</button></div>' +
    sseRteHtml(id, sseV(ch.goal,L), T('本單元的核心目標（選填）；可換行、粗體、清單、顏色標記','Core objective of this lesson (optional)'), T('核心目標格式工具列','Core objective formatting')) +
    sseRefHtml(ch.goal,true)+'</div>';
}
function sseGoalSet(id){ var el = document.getElementById('chg_'+id); if (!el) return; if (SSE_RTE_SET[id]){ SSE_RTE_SET[id](sseTxt(el.innerHTML) ? el.innerHTML : ''); return; } sseFind('ch',id).o.goal[SSE.locale] = sseTxt(el.innerHTML) ? el.innerHTML : ''; sseDirty(); }
function sseGoalBlur(id){ var el = document.getElementById('chg_'+id); if (el && !sseTxt(el.innerHTML)) el.innerHTML = ''; }   /* 清空後讓提示文字再出現 */
function sseRteInList(id){
  var el = document.getElementById('chg_'+id), s = window.getSelection(); if (!el || !s || !s.rangeCount) return false;
  var n = s.anchorNode; while (n && n !== el){ if (n.nodeName === 'LI') return true; n = n.parentNode; }
  return false;
}
/* rgb(…)／#hex 轉成小寫 #rrggbb，用來比對色盤目前套用的顏色 */
function sseRteHex(v){
  v = String(v || '').trim(); var m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?/i.exec(v);
  if (m){ if (m[4] !== undefined && +m[4] === 0) return ''; return '#' + [m[1],m[2],m[3]].map(function(x){ return ('0'+(+x).toString(16)).slice(-2); }).join(''); }
  return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '';
}
/* 工具列按鈕狀態：游標所在的格式亮起；縮排只在清單內可用；色盤標示目前顏色 */
function sseRteSync(id){
  var bar = document.getElementById('chgbar_'+id); if (!bar) return;
  ['bold','italic','underline','insertOrderedList','insertUnorderedList'].forEach(function(c){
    var b = bar.querySelector('[data-cmd="'+c+'"]'); if (!b) return;
    var on = false; try { on = document.queryCommandState(c); } catch(e){}
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  var inLi = sseRteInList(id);
  ['indent','outdent'].forEach(function(c){ var b = bar.querySelector('[data-cmd="'+c+'"]'); if (b) b.disabled = !inLi; });
  var fg = '', hl = '';
  try { fg = sseRteHex(document.queryCommandValue('foreColor')); hl = sseRteHex(document.queryCommandValue('hiliteColor') || document.queryCommandValue('backColor')); } catch(e){}
  [['fg', fg || '#101828'], ['hl', hl || 'none']].forEach(function(k){
    var p = document.getElementById('chgpop_'+k[0]+'_'+id); if (!p) return;
    p.querySelectorAll('[data-color]').forEach(function(b){ var on = b.getAttribute('data-color').toLowerCase() === k[1]; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  });
}
document.addEventListener('selectionchange', function(){ var a = document.activeElement; if (a && a.classList && a.classList.contains('sse-rte-area')) sseRteSync(a.id.slice(4)); });
document.addEventListener('mousedown', function(e){ document.querySelectorAll('.sse-rte-pop.open').forEach(function(p){ if (!p.contains(e.target) && !(e.target.closest && e.target.closest('[data-cmd^="menu-"]'))) p.classList.remove('open'); }); });
document.addEventListener('keydown', function(e){ if (e.key === 'Escape') document.querySelectorAll('.sse-rte-pop.open').forEach(function(p){ p.classList.remove('open'); }); });
function sseRteMenu(id, kind){
  var p = document.getElementById('chgpop_'+kind+'_'+id); if (!p) return;
  var open = !p.classList.contains('open');
  document.querySelectorAll('.sse-rte-pop.open').forEach(function(x){ x.classList.remove('open'); });
  if (open){ var c = document.querySelector('#chgbar_'+id+' .sse-rte-color[data-kind="'+kind+'"]'), bar = document.getElementById('chgbar_'+id);
    var left = c ? c.offsetLeft : 0; if (bar && left + 220 > bar.clientWidth) left = Math.max(0, bar.clientWidth - 220);
    p.style.left = left+'px'; sseRteSync(id); p.classList.add('open'); }
}
function sseRtePick(id, kind, color){
  document.querySelectorAll('.sse-rte-pop.open').forEach(function(x){ x.classList.remove('open'); });
  if (kind === 'fg'){
    if (color !== '#101828'){ SSE_RTE_LAST = color; document.querySelectorAll('.sse-rte-cbar[data-bar="fg"]').forEach(function(b){ b.style.background = color; }); }
    sseGoalFmt(id, 'foreColor', color);
  } else {
    if (color !== 'none'){ SSE_RTE_HL_LAST = color; document.querySelectorAll('.sse-rte-cbar[data-bar="hl"]').forEach(function(b){ b.style.background = color; }); }
    sseGoalFmt(id, 'hiliteColor', color === 'none' ? 'transparent' : color);
  }
}
function sseGoalFmt(id, cmd, val){
  var el = document.getElementById('chg_'+id); if (!el) return; el.focus();
  if ((cmd === 'indent' || cmd === 'outdent') && !sseRteInList(id)) return;   /* 縮排只用於清單層級，避免產生前台不支援的引用區塊 */
  var css = (cmd === 'foreColor' || cmd === 'hiliteColor');
  if (css) document.execCommand('styleWithCSS', false, true);   /* 顏色、螢光存成 style（color／background-color），粗體仍是 <b> */
  document.execCommand(cmd, false, val || null);
  if (css) document.execCommand('styleWithCSS', false, false);
  if (cmd === 'removeFormat') el.querySelectorAll('[style*="background"]').forEach(function(n){ n.style.backgroundColor = ''; if (!n.getAttribute('style')) n.removeAttribute('style'); });   /* 清除格式也拿掉螢光標記 */
  sseGoalSet(id); sseRteSync(id);
}
function sseGoalKey(e, id){
  if (e.key === 'Tab' && sseRteInList(id)){ e.preventDefault(); sseGoalFmt(id, e.shiftKey ? 'outdent' : 'indent'); }
}
/* 貼上只保留純文字（保留換行），避免帶入外部字型、大小、表格 */
function sseGoalPaste(e, id){
  var cd = e.clipboardData || window.clipboardData; if (!cd) return;
  e.preventDefault();
  document.execCommand('insertText', false, cd.getData('text/plain') || '');
  sseGoalSet(id);
}
function sseStructureHtml(){
  var L = SSE.locale, c = sseCounts();
  var totalTxt = c.items ? (c.av ? T('總時長尚不完整（影音素材時長未知）','Total duration incomplete (some media durations unknown)') : T('無影音素材','No audio/video')) : '—';
  var chap = SSE.chapters.map(function(ch, ci){
    if (!ch.goal) ch.goal = sseML();
    var direct = ch.items.map(function(x){ return sseItemRow(x, L); }).join('');
    var secs = ch.sections.map(function(s, si){
      var items = s.items.map(function(x){ return sseItemRow(x, L); }).join('');
      return '<div class="sse-sec" id="sec_'+s.id+'"><div class="sse-row" style="background:#F8FAFC;border-radius:7px 7px 0 0"><button class="btn ghost sm" onclick="sseFind(\'sec\',\''+s.id+'\').o.open=!sseFind(\'sec\',\''+s.id+'\').o.open;renderAll()">'+(s.open?'▾':'▸')+'</button>' +
        sseGrip('sec', s.id) + '<span class="sse-num">'+(ci+1)+'-'+(si+1)+'</span><div class="sse-t"><input type="text" value="'+escAttr(sseV(s.title,L))+'" placeholder="'+T('節標題','Section title')+'" oninput="sseFind(\'sec\',\''+s.id+'\').o.title[SSE.locale]=this.value;sseDirty()">'+sseRefHtml(s.title)+'</div>' +
        '<span class="sse-cnt">'+s.items.length+T(' 項',' items')+'</span><button class="btn ghost sm" onclick="sseMove(\'sec\',\''+s.id+'\',-1)">↑</button><button class="btn ghost sm" onclick="sseMove(\'sec\',\''+s.id+'\',1)">↓</button>' +
        '<button class="btn ghost sm" title="'+T('加入項目','Add item')+'" onclick="ssePickOpen(\'item\',\''+s.id+'\')">'+T('＋ 加入','+ Add')+'</button>' + sseMore([[T('移除','Remove'),'sseRemove(\'sec\',\''+s.id+'\')',true]]) + '</div>' +
        (s.open ? (items || '<div class="small" style="padding:8px 34px;color:var(--g500)">'+T('此節尚無項目（草稿可先留空，發佈前至少一個）。','No items yet (a draft may stay empty; at least one is required to publish).')+'</div>') : '') + '</div>';
    }).join('');
    var allItems = sseChItems(ch);
    /* 20261214 使用者指示（BugSmash #78）：單元／節／項目用色條與縮排分層（單元＝藍條、節＝綠條、項目＝灰條）；同日改方案 A：單元一行、次要動作收進 ⋯ */
    var isLast = ci === SSE.chapters.length - 1;
    return '<div class="sse-ch" id="ch_'+ch.id+'"><div class="sse-row" style="background:#EEF4FB;border-radius:9px 9px 0 0"><button class="btn ghost sm" onclick="sseFind(\'ch\',\''+ch.id+'\').o.open=!sseFind(\'ch\',\''+ch.id+'\').o.open;renderAll()">'+(ch.open?'▾':'▸')+'</button>' +
      sseGrip('ch', ch.id) + '<span class="sse-num" title="'+T('第 '+(ci+1)+' 單元','Lesson '+(ci+1))+'">'+(ci+1)+'</span><div class="sse-t"><input type="text" value="'+escAttr(String(sseV(ch.title,L)||'').replace(/^W\d+\s+/,''))+'" placeholder="'+T('單元標題','Lesson title')+'"'+(isLast ? ' onkeydown="if(event.key===\'Enter\'){event.preventDefault();sseChNew(true)}"' : '')+' oninput="sseFind(\'ch\',\''+ch.id+'\').o.title[SSE.locale]=this.value;sseDirty()">'+sseRefHtml(ch.title)+'</div>' +
      '<span class="sse-cnt">'+ch.sections.length+T(' 節 · ',' sections · ')+allItems.length+T(' 項',' items')+'</span>' +
      '<button class="btn ghost sm" onclick="sseMove(\'ch\',\''+ch.id+'\',-1)">↑</button><button class="btn ghost sm" onclick="sseMove(\'ch\',\''+ch.id+'\',1)">↓</button>' +
      '<button class="btn ghost sm" title="'+T('加入項目','Add item')+'" onclick="ssePickOpen(\'item\',\''+ch.id+'\')">'+T('＋ 加入','+ Add')+'</button>' +
      sseMore([[T('新增節','Add section'),'sseSecNew(\''+ch.id+'\')'],[T('移除','Remove'),'sseRemove(\'ch\',\''+ch.id+'\')',true]]) + '</div>' +
      (ch.open ? sseGoalHtml(ch, L) + ((direct + secs) || '<div class="small" style="padding:8px 14px;color:var(--g500)">'+T('此單元尚無項目。可直接加入項目，或先新增節再加入項目。','No items yet. Add items directly, or add a section first.')+'</div>') : '') + '</div>';
  }).join('');
  var res = SSE.resources.map(function(r, i){
    var name, type;
    if (r.kind === 'book'){ var b = bookById(r.bookId); name = b ? ((SSE.locale==='zh'||SSE.locale==='cn') ? b.titleZh : (b.titleEn||b.titleZh)) : r.bookId; type = T('教材','Material'); }
    else { var a = sseAsset(r.libKey, r.assetId); name = a ? a.name : r.assetId; type = sseTypeLabel(r.libKey); }
    var titleIn = r.kind === 'asset' ? '<input type="text" value="'+escAttr(sseV(r.title,L))+'" placeholder="'+T('前台標題（多語）','Front-end title (per language)')+'" oninput="SSE.resources['+i+'].title[SSE.locale]=this.value;sseDirty()">' : '';
    return '<div class="pickrow" style="gap:8px;flex-wrap:wrap"><span class="badge blue">'+type+'</span><div style="flex:1;min-width:200px"><b>'+escHtml(name)+'</b>'+titleIn+'</div>' +
      (ssePrepOn() ? ssePrepBox('SSE.resources['+i+'].prep=this.checked;sseDirty()', r.prep) : '') +
      '<button class="btn ghost sm" onclick="sseResMove('+i+',-1)">↑</button><button class="btn ghost sm" onclick="sseResMove('+i+',1)">↓</button><button class="btn ghost sm" onclick="sseResRemove('+i+')">'+T('移除','Remove')+'</button></div>';
  }).join('');
  /* 20261130 使用者指示：課程層「階段考」區塊改為「測驗」，按「新增測驗」後在彈窗選測驗類別（隨堂考／單元考／階段考）再選測驗；
     每列標示該測驗的類別。資料欄位沿用 stageExams（不改名，避免舊資料失效）。 */
  var stg = (SSE.stageExams || []).map(function(x, i){
    var a = sseAsset(x.libKey, x.assetId), qc = sseQCat(x.libKey, x.assetId), qce = (SSE_QCATS.filter(function(c){ return c[0] === qc; })[0] || [])[1];
    return '<div class="pickrow" style="gap:8px;flex-wrap:wrap"><span class="badge blue">'+(qc ? T(qc, qce) : T('測驗','Quiz'))+'</span><div style="flex:1;min-width:200px"><b>'+escHtml(a ? a.name : x.assetId)+'</b></div>' +
      '<button class="btn ghost sm" onclick="sseStageMove('+i+',-1)">↑</button><button class="btn ghost sm" onclick="sseStageMove('+i+',1)">↓</button><button class="btn ghost sm" onclick="sseStageRemove('+i+')">'+T('移除','Remove')+'</button></div>';
  }).join('');
  /* 20261214 使用者指示（這段太長）：標題一列放「課程內容」＋摘要，說明縮成一行；單元→節→項目的結構說明、編號自動產生不再逐句寫出 */
  return '<div class="card" id="sse_structure"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><div style="display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 14px"><h2 style="margin:0">'+T('課程內容','Course content')+'</h2>' +
    '<span class="small" style="color:var(--g500)">'+c.ch+T(' 單元 · ',' lessons · ')+c.sec+T(' 節 · ',' sections · ')+c.items+T(' 項',' items')+' · '+totalTxt+'</span></div>' +
    '<span><button class="btn ghost sm" onclick="sseExpand(false)">'+T('全部收合','Collapse all')+'</button> <button class="btn ghost sm" onclick="sseExpand(true)">'+T('全部展開','Expand all')+'</button> <button class="btn sm" onclick="sseChNew()">'+T('＋ 新增單元','+ Add lesson')+'</button></span></div>' +
    '<div class="hint" style="margin:6px 0 12px">'+T('項目標題是學員看到的內容，素材名稱只供後台辨識。','Item titles are what students see; asset names are for admins only.')+
      (ssePrepOn() ? ' '+T('勾選「課前準備」的項目會顯示在教室頁的「課前準備」。','Items checked “Before class” appear under “Before class” on the classroom pages.') : '')+'</div>' +
    (chap || '<div class="note">'+(SSE.group ? T('尚未建立單元。','No lessons yet.') : T('尚未建立單元。草稿可先留空；發佈前至少一個單元、每個單元至少一個項目；有建立節的話，每節至少一個項目。','No lessons yet. A draft may stay empty; publishing needs at least one lesson with at least one item, and every section you add needs an item.'))+'</div>') +
    '<button type="button" class="sse-addch" onclick="sseChNew(true)">'+T('＋ 新增單元','+ Add lesson')+'</button>' +
    '<div style="border-top:1px dashed var(--g200);margin-top:14px;padding-top:12px"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">'+T('教材資源','Course resources')+'</h2><button class="btn ghost sm" onclick="sseResOpen()">'+T('＋ 新增教材資源','+ Add resource')+'</button></div>' +
    '<div class="hint" style="margin:6px 0">'+T('教材資源不列入學習進度計算。','Course resources are not counted in learning progress.')+' '+T('可混合加入多本教材與資源庫素材，並可排序、移除。','Mix textbooks and library assets; reorder or remove them anytime.')+'</div>' +
    (res || '<div class="note">'+T('尚未加入教材資源。','No resources yet.')+'</div>') + '</div>' +
    '<div style="border-top:1px dashed var(--g200);margin-top:14px;padding-top:12px" id="sse_stage"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">'+T('測驗','Quizzes')+'</h2><button class="btn ghost sm" onclick="ssePickOpen(\'stage\',null)">'+T('＋ 新增測驗','+ Add quiz')+'</button></div>' +
    '<div class="hint" style="margin:6px 0">'+T('新增時先選測驗類別，再選測驗；沒有合適的測驗，可在彈窗按「新增」直接建立。階段考非強制，不列入學習進度與完課；成績只列在成績單。','When adding, choose a quiz category first, then the quiz; if none fits, click New in the dialog to create one. Stage exams are optional and not counted in progress or completion; scores appear only on the transcript.')+'</div>' +
    (stg || '<div class="note">'+T('尚未設定測驗。','No quizzes yet.')+'</div>') + '</div>' + sseProgRefHtml() + '</div>';
}
/* 20261215 使用者指示（BugSmash #58）：課程編輯頁下方列出「引用中的學程」，修改或刪除前看得到影響範圍。影音課程、預約、排課編輯頁共用（都走 sseStructureHtml）。唯讀，學程到「產品管理」調整。同日使用者指示：標題與欄位改用「產品」（引用中的產品），與產品管理頁一致 */
function sseProgRefHtml(){
  var cid = SSE && (SSE.id || SSE.legacyId);   /* 主檔既有、還沒用新表單存過的產品只有 legacyId（例：中文 Mandarin Lounge＝skuC09） */
  var list = (cid && TLI_MASTERS.programsOfCourse) ? TLI_MASTERS.programsOfCourse(cid) : [];
  var body = !cid ? '<div class="note">'+T('儲存後才會顯示引用中的產品。','Referencing products appear after saving.')+'</div>'
    : !list.length ? '<div class="note">'+T('目前沒有產品引用本課程。','No products reference this course.')+'</div>'
    : '<table class="tbl" style="width:100%"><thead><tr><th>'+T('產品代碼','Product code')+'</th><th>'+T('產品名稱','Product name')+'</th><th>'+T('狀態','Status')+'</th></tr></thead><tbody>' +
      list.map(function(p){ return '<tr><td>'+escHtml(p.code||'')+'</td><td>'+escHtml((TLI_MASTERS.programText ? TLI_MASTERS.programText(p.names, SSE.locale) : '') || p.name || '')+'</td><td>'+escHtml(T(p.status, {'草稿':'Draft','已發佈':'Published','封存':'Archived'}[p.status] || p.status))+'</td></tr>'; }).join('') + '</tbody></table>';
  return '<div style="border-top:1px dashed var(--g200);margin-top:14px;padding-top:12px" id="sse_progref"><h2 style="margin:0">'+T('引用中的產品','Referencing products')+(list.length ? ' <span class="small" style="color:var(--g500);font-weight:400">'+list.length+'</span>' : '')+'</h2>' +
    '<div class="hint" style="margin:6px 0">'+T('唯讀。修改或刪除本課程前，可先確認會影響哪些產品；產品請到「產品管理」調整。','Read-only. Check which products are affected before changing or deleting this course. Manage them in Product Management.')+'</div>' + body + '</div>';
}
function sseExpand(open){ SSE.chapters.forEach(function(c){ c.open = open; c.sections.forEach(function(s){ s.open = open; }); }); renderAll(); }
function sseChNew(focus){ var id = sseUid('ch'); SSE.chapters.push({id:id, title:sseML(), goal:sseML(), open:true, items:[], sections:[]}); sseDirty(); renderAll();
  if (focus === true){ var el = document.querySelector('#ch_'+id+' input[type=text]'); if (el){ el.focus(); el.scrollIntoView({block:'center'}); } } }
function sseSecNew(chId){
  document.getElementById('ssModalBody').innerHTML = '<h3>'+T('新增節','Add section')+'</h3><div class="formrow"><label>'+T('目前資料語系的節標題（'+sseLocName(SSE.locale)+'）','Section title in the current data language ('+sseLocName(SSE.locale)+')')+'</label><span class="req">*</span><input type="text" id="sse_secname"><div class="hint">'+T('草稿可先建立空白節；發佈前每一節至少需有一個項目。','A draft may start with an empty section; each section needs at least one item before publishing.')+'</div></div>' +
    '<div style="display:flex;justify-content:flex-end;gap:8px"><button class="btn ghost" onclick="closeModalId(\'ssModal\')">'+T('取消','Cancel')+'</button><button class="btn" onclick="sseSecCreate(\''+chId+'\')">'+T('建立節','Create')+'</button></div>';
  document.getElementById('ssModal').classList.add('open');
}
function sseSecCreate(chId){
  var v = document.getElementById('sse_secname').value.trim(); if (!v){ showToast(T('請先填寫節標題','Enter the section title first')); return; }
  var ch = sseFind('ch', chId).o, t = sseML(); t[SSE.locale] = v;
  ch.sections.push({id:sseUid('sec'), title:t, open:true, items:[]}); ch.open = true;
  closeModalId('ssModal'); sseDirty(); renderAll();
}
/* 20261216 依 1215 會議：章節上下拖曳排序（補上拖曳圖示 ⋮⋮）。單元、節、項目各自只能在同一層、同一個上層內拖；↑↓ 與「⋯」裡的上移／下移保留給鍵盤操作 */
function sseGrip(k, id){ return '<span class="sse-grip" draggable="true" data-dk="'+k+'" data-did="'+id+'" title="'+T('拖曳排序','Drag to reorder')+'" aria-hidden="true"><svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor"><circle cx="2.5" cy="3" r="1.5"/><circle cx="7.5" cy="3" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="7.5" cy="8" r="1.5"/><circle cx="2.5" cy="13" r="1.5"/><circle cx="7.5" cy="13" r="1.5"/></svg></span>'; }
(function(){
  if (window.__sseDragInit) return; window.__sseDragInit = true;
  var D = null;
  function rowOf(el, k){ return el && el.closest ? el.closest(k === 'ch' ? '.sse-ch' : (k === 'sec' ? '.sse-sec' : '.sse-item')) : null; }
  function idOf(row, k){ return k === 'it' ? row.getAttribute('data-iid') : String(row.id).replace(/^(ch|sec)_/, ''); }
  function clr(){ Array.prototype.forEach.call(document.querySelectorAll('.sse-dragover'), function(x){ x.classList.remove('sse-dragover'); }); }
  function pair(e){ var r = rowOf(e.target, D.k); if (!r) return null; var f = sseFind(D.k, D.id), t = sseFind(D.k, idOf(r, D.k)); return (f && t && f.arr === t.arr) ? {r:r, f:f, t:t} : null; }
  document.addEventListener('dragstart', function(e){ var g = e.target && e.target.closest && e.target.closest('.sse-grip'); if (!g) return; D = {k:g.getAttribute('data-dk'), id:g.getAttribute('data-did')}; try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', D.id); var r = rowOf(g, D.k); if (r) e.dataTransfer.setDragImage(r, 16, 16); } catch (x) {} });
  document.addEventListener('dragover', function(e){ if (!D) return; var p = pair(e); if (!p) return; e.preventDefault(); clr(); if (p.t.o !== p.f.o) p.r.classList.add('sse-dragover'); });
  document.addEventListener('drop', function(e){ if (!D) return; var p = pair(e); clr(); if (p && p.t.o !== p.f.o){ e.preventDefault(); var o = p.f.arr.splice(p.f.i, 1)[0], ti = p.f.arr.indexOf(p.t.o); p.f.arr.splice(p.f.i <= ti ? ti + 1 : ti, 0, o); sseDirty(); renderAll(); } D = null; });
  document.addEventListener('dragend', function(){ D = null; clr(); });
})();
function sseMove(kind, id, d){ var f = sseFind(kind, id); if (!f) return; var j = f.i + d; if (j < 0 || j >= f.arr.length) return; var t = f.arr[f.i]; f.arr[f.i] = f.arr[j]; f.arr[j] = t; sseDirty(); renderAll(); }
function sseRemove(kind, id){
  var f = sseFind(kind, id); if (!f) return;
  var n = '', secN = 0, itN = 0;
  if (kind === 'ch'){ secN = f.o.sections.length; itN = sseChItems(f.o).length; n = T('將一併移除 '+secN+' 節、'+itN+' 個項目。','This also removes '+secN+' section(s) and '+itN+' item(s).'); }
  else if (kind === 'sec'){ n = T('將一併移除 '+f.o.items.length+' 個項目。','This also removes '+f.o.items.length+' item(s).'); }
  else { n = T('只解除素材引用，不刪除資源庫中的素材。','Only the asset link is removed; the library asset is not deleted.'); }
  ssConfirm(T('確認移除','Confirm removal'), n, T('確認移除','Remove'), true, function(){ f.arr.splice(f.i, 1); sseDirty(); renderAll(); });
}

/* ---------- 素材挑選器（加入項目／更換素材／教材資源的素材庫路徑） ---------- */
function ssePickOpen(mode, target){
  SSE_P = { mode:mode, target:target, lib:'videos', q:'', sel:[], tab:'lib', newName:'', newTags:[], newFile:'', nameAuto:false, src:'上傳檔案', newEmbed:'', newPerm:'不限', newDl:'不可下載' };   /* 20261215：新增分頁權限預設不限、是否可以下載預設不可下載 */
  if (mode === 'replace'){ var f = sseFind('it', target); if (f) SSE_P.lib = f.o.libKey; }
  SSE_P.qcat = '';
  if (mode === 'stage'){ SSE_P.lib = 'quizzes'; }   // 課程層測驗（20261130 由「階段考」改為「測驗」）：素材類型固定為測驗，測驗類別在彈窗內選
  if (mode === 'cover'){ SSE_P.lib = 'images'; if (SSE.cover[target]) SSE_P.sel = [SSE.cover[target]]; }   // 封面只能從圖片庫選，素材類型固定
  ssePickRender(); document.getElementById('ssModal').classList.add('open');
}
function ssePickRender(){
  var P = SSE_P, lib = sseLib(P.lib), multi = P.mode !== 'replace' && P.mode !== 'cover';
  P.qcat = P.qcat || '';
  var q = P.q.trim().toLowerCase();
  var typeSel = (P.mode === 'cover' || P.mode === 'stage') ? '<select disabled><option>'+lib.label+'</option></select>' : '<select onchange="SSE_P.lib=this.value;SSE_P.sel=[];ssePickTypeChanged();ssePickRender()">'+((P.mode==='item'||P.mode==='replace') ? sseItemLibs() : sseLibs()).map(function(l){ return '<option value="'+l.key+'"'+(P.lib===l.key?' selected':'')+'>'+l.label+'</option>'; }).join('')+'</select>';
  var body, isQuiz = !!lib.quiz;
  if (isQuiz) P.tab = 'lib';
  if (P.tab === 'lib'){
    var tagF = P.tagF || [];
    var rows = lib.items.map(function(n, i){ var id = lib.prefix+i; return {id:id, name:n, tags:(lib.tags||{})[id]||[], perm:(lib.perm||{})[id], dl:((lib.dl||{})[id] != null ? lib.dl[id] : (TLI_MASTERS.libAssetDownloadable ? TLI_MASTERS.libAssetDownloadable(lib.key, id) : false)) /* 20261216：沒在這頁設定過的讀共用主檔示範值 */}; })
      .filter(function(x){ return !q || x.name.toLowerCase().indexOf(q) >= 0; })
      .filter(function(x){ return !isQuiz || !P.qcat || sseQCat(P.lib, x.id) === P.qcat; })
      .filter(function(x){ return !tagF.length || x.tags.some(function(t){ return tagF.indexOf(t) >= 0; }); });   // 4.9 §二：同時符合類型、名稱、標籤；多選標籤符合任一個
    var qcatSel = isQuiz ? '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><span style="font-size:13.5px;color:var(--g500)">'+T('測驗類別','Quiz category')+'</span><select style="max-width:200px" onchange="SSE_P.qcat=this.value;SSE_P.sel=[];ssePickRender()"><option value="">'+T('全部','All')+'</option>'+SSE_QCATS.map(function(c){ return '<option value="'+c[0]+'"'+(P.qcat===c[0]?' selected':'')+'>'+T(c[0],c[1])+'</option>'; }).join('')+'</select></div>' : '';
    body = qcatSel + '<input type="text" placeholder="'+T('搜尋素材名稱','Search asset name')+'" value="'+escAttr(P.q)+'" id="sse_pq" oninput="SSE_P.q=this.value;ssePickRender();var e=document.getElementById(\'sse_pq\');e.focus();e.setSelectionRange(e.value.length,e.value.length)">' +
      (isQuiz ? '' : '<div style="display:flex;gap:6px 14px;flex-wrap:wrap;align-items:center;margin-top:10px"><span style="font-size:13.5px;color:var(--g500)">'+T('內容標籤','Content tags')+'</span>'+CONTENT_TAGS.map(function(t){ return '<label style="cursor:pointer;display:inline-flex;align-items:center;gap:5px"><input type="checkbox" '+(tagF.indexOf(t)>=0?'checked':'')+' onchange="ssePickTagFilter(\''+escAttr(t)+'\',this.checked)" style="width:auto"> '+escHtml(t)+'</label>'; }).join('')+'<span class="hint" style="margin:0">'+T('複選時符合任一標籤即可','Matches any selected tag')+'</span></div>') +
      '<div class="pickListWrap" style="margin-top:8px;max-height:260px">'+(rows.map(function(x){ return '<div class="pickrow"><input type="'+(multi?'checkbox':'radio')+'" name="sse_pk" '+(P.sel.indexOf(x.id)>=0?'checked':'')+' onchange="ssePickToggle(\''+x.id+'\',this.checked)" style="width:auto"><span class="pname" onclick="this.previousElementSibling.click()">'+escHtml(x.name)+(isQuiz && sseQCat(P.lib,x.id) ? ' <span class="badge grey">'+T(sseQCat(P.lib,x.id), (SSE_QCATS.filter(function(c){return c[0]===sseQCat(P.lib,x.id);})[0]||[])[1])+'</span>' : '')+(x.tags.length?' <span class="small" style="color:var(--g500)">'+escHtml(x.tags.join('、'))+'</span>':'')+(isQuiz ? '' : ssePermDlHtml(x))+'</span></div>'; }).join('') || '<div class="small" style="padding:8px 0">'+(isQuiz ? T('沒有符合的測驗。','No matching quizzes.') : T('此庫沒有符合的素材。','No matching assets in this library.'))+'</div>')+'</div>' +
      '';
  } else {
    /* 新增分頁（4.9 §三；版面依客戶 4.4 原型）：上傳檔案、素材名稱（自動帶入可改）、內容標籤必填；必填未完成前插入按鈕停用
       20261110 使用者要求與資源庫 a18 一致，拿掉「輸入網址／iframe 嵌入碼」，只能上傳檔案
       2026-11-19 使用者要求補回 iframe（與資源庫 a18 新增素材一致，網址嵌入不恢復）；封面只能是圖片檔，不提供 iframe */
    var canEmbed = P.mode !== 'cover', useEmbed = canEmbed && P.src === 'iframe 嵌入碼';
    var srcRow = canEmbed ? '<div class="formrow"><label>'+T('來源','Source')+'</label><div>' + ['上傳檔案','iframe 嵌入碼'].map(function(v){
        return '<label style="display:inline-flex;align-items:center;gap:5px;margin-right:16px;cursor:pointer"><input type="radio" name="sse_src" style="width:auto" '+(P.src===v?'checked':'')+' onchange="ssePickSrc(\''+v+'\')"> '+(v==='上傳檔案' ? T('上傳檔案','Upload file') : T('iframe 嵌入碼','iframe embed code'))+'</label>'; }).join('') + '</div></div>' : '';
    body = srcRow + (useEmbed
      ? '<div><label style="font-size:13.5px;color:var(--g500)">'+T('iframe 嵌入碼','iframe embed code')+' <span class="req">*</span></label>' +
        '<textarea id="sse_embed" rows="4" style="width:100%;margin-top:5px;padding:7px 10px;border:1px solid var(--g200);border-radius:8px;font:inherit;font-size:13px;box-sizing:border-box" placeholder="&lt;iframe src=&quot;https://…&quot;&gt;&lt;/iframe&gt;" oninput="ssePickEmbedInput(this.value)">'+escHtml(P.newEmbed)+'</textarea>' +
        '<div class="hint" id="sse_embedErr" style="color:#C0392B;'+(P.newEmbed.trim() && !sseIsIframe(P.newEmbed) ? '' : 'display:none')+'">'+T('請輸入含 src 的 &lt;iframe&gt; 嵌入碼。','Enter an &lt;iframe&gt; embed code with src.')+'</div>' +
        '<div class="hint">'+T('貼上外部平台提供的 &lt;iframe&gt; 嵌入碼。','Paste the &lt;iframe&gt; embed code provided by the external platform.')+'</div></div>'
      : '<div style="border:1px dashed var(--g500);border-radius:10px;background:var(--g50);padding:22px 16px;text-align:center"><button type="button" class="btn ghost" onclick="ssePickChooseFile()">'+T('選擇新的素材檔案','Choose a new asset file')+'</button>' +
        '<div class="hint" id="sse_fileState" style="margin-top:8px">'+(P.newFile ? T('已選擇檔案','File selected') : T('尚未選擇檔案','No file selected'))+'</div>' +
        '<div class="hint">'+T('僅限 '+(lib.formats||'').split(',').join('、')+' 格式。','Formats: '+(lib.formats||'').split(',').join(', ')+' only.')+'</div></div>') +
      '<div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--g200)"><label style="font-size:13.5px;color:var(--g500)">'+T('素材名稱','Asset name')+' <span class="req">*</span></label>' +
        '<input type="text" id="sse_newname" style="margin-top:5px" value="'+escAttr(P.newName)+'" placeholder="'+T('例：L5 教學影片-描述外表','e.g. L5 Teaching Video - Describing Appearance')+'" oninput="ssePickNameInput(this.value)">' +
        '<p class="hint">'+(useEmbed ? T('自動帶入「類型－來源網域」，可修改，但不可清空新增。','Filled in as “Type – source domain” and editable, but it cannot be empty.') : T('由檔名自動帶入，可修改；不必手動命名，但不可清空新增。','Filled in from the file name and editable; no need to name it manually, but it cannot be empty.'))+'</p>' +
        '<div style="margin-top:12px"><span style="font-size:13.5px;color:var(--g500)">'+T('內容標籤','Content tags')+' <span class="req">*</span></span>' +
        '<div style="margin-top:6px">'+TLI_TagDD.html('sse_new', P.newTags, CONTENT_TAGS, ssePickValid)+'</div>' +   // 20261110 改為下拉選單（可複選、關鍵字篩選），元件在 assets/_tag_dd.js
        '<p class="hint">'+T('至少選一個。素材數量一多，標籤是唯一有效的篩選方式。','Pick at least one. As assets multiply, tags are the only effective way to filter.')+'</p></div>' +
        /* 20261215 使用者指示：新增分頁補上「權限」「是否可以下載」（同資源庫 a18），是否可以下載預設「不可下載」；封面圖片不需要，不顯示 */
        (P.mode === 'cover' ? '' : ssePickRadioRow(T('權限','Access'), 'sse_newperm', [['不限','Anyone'],['老師','Teachers'],['學生','Students']], P.newPerm, 'SSE_P.newPerm', T('設定可使用此素材的對象，預設「不限」。','Who can use this asset. Default: Anyone.')) +
          ssePickRadioRow(T('是否可以下載','Download'), 'sse_newdl', [['可下載','Downloadable'],['不可下載','Not downloadable']], P.newDl, 'SSE_P.newDl', T('選「不可下載」時，學員只能在線上觀看，不提供下載。','When set to “Not downloadable”, students can only view it online; no download is offered.'))) + '</div>';
  }
  var footer = P.tab === 'lib'
    ? '<button class="btn" onclick="ssePickConfirm()">'+(P.mode==='cover' ? T('選用','Use') : P.mode==='replace' ? T('更換','Replace') : T('加入所選（'+P.sel.length+'）','Add selected ('+P.sel.length+')'))+'</button>'
    : '<button class="btn" id="sse_newInsert" onclick="ssePickCreate()"'+(ssePickMiss().miss.length?' disabled':'')+'>'+T('新增並插入','Create and insert')+'</button>';
  document.getElementById('ssModalBody').innerHTML = '<h3>'+(P.mode==='cover' ? T('選擇封面圖片（'+(P.target==='d'?'桌機版':'手機版')+'）','Choose cover image ('+(P.target==='d'?'desktop':'mobile')+')') : P.mode==='replace' ? T('更換素材','Replace asset') : P.mode==='stage' ? T('新增測驗','Add quiz') : P.mode==='edres' ? T('新增資源・選擇素材','Add resource · choose asset') : P.mode==='res' ? T('從素材庫取用','Take from the library') : T('加入項目・選擇素材','Add item · choose asset'))+'</h3>' +
    '<div class="formrow"><label>'+T('素材類型','Asset type')+'</label>'+typeSel+'<div class="hint">'+(P.mode==='cover' ? T('封面只能從圖片庫選，素材類型固定為圖片庫。','Covers can only come from the image library; the asset type is fixed.') : isQuiz ? (P.mode==='stage' ? T('「資源庫」列出「測驗管理」中的測驗，可用「測驗類別」篩選；沒有合適的測驗，按「新增」開啟「建立測驗」直接建立。','The Library tab lists quizzes from Quiz Management; filter by category. If none fits, click New to open Create Quiz.') : T('「資源庫」列出「測驗管理」中的測驗，可用「測驗類別」篩選；沒有合適的測驗，按「新增」開啟「建立測驗」直接建立。','The Library tab lists quizzes from Quiz Management; filter by category. If none fits, click New to open Create Quiz.')) : T('選定後，資源庫只顯示該類型素材。','The library shows only assets of the selected type.'))+'</div></div>' +
    ('<div class="tabs" style="margin:6px 0 10px"><button class="'+(P.tab==='lib'?'active':'')+'" onclick="SSE_P.tab=\'lib\';ssePickRender()">'+T('資源庫','Library')+'</button><button class="'+(P.tab==='new'?'active':'')+'" onclick="'+(isQuiz ? 'ssePickQzCreateOpen()' : 'SSE_P.tab=\'new\';ssePickRender()')+'">'+T('新增','New')+'</button></div>') + body +
    '<div style="display:flex;justify-content:flex-end;align-items:center;gap:8px;margin-top:14px">'+(P.tab==='new' ? '<span class="hint" id="sse_newWhy" style="margin:0 auto 0 0">'+ssePickMiss().why+'</span>' : '')+'<button class="btn ghost" onclick="closeModalId(\'ssModal\')">'+T('取消','Cancel')+'</button>'+footer+'</div>';
}
/* 20261201 使用者指示（方案 A）：素材類型「測驗」按「新增」，開測驗管理的「建立測驗」整頁（a22 嵌入模式，同一個畫面），蓋在本頁上；
   建立後直接加入（加入項目／課程層測驗／更換素材都適用），取消回到選素材彈窗。類型全部開放（使用者決定），資源庫分頁已選測驗類別時帶入 */
function ssePickQzTarget(){
  var P = SSE_P, f, nm = function(o){ return o ? ((o.title||{})[SSE.locale] || (o.title||{}).zh || '') : ''; };
  var course = (SSE.name||{})[SSE.locale] || (SSE.name||{}).zh || T('（未命名課程）','(Untitled course)');
  if (P.mode === 'stage') return course + ' › ' + T('測驗','Quizzes');
  if (P.mode === 'replace'){ f = sseFind('it', P.target); return course + ' › ' + T('更換「','Replace "') + nm(f && f.o) + T('」','"'); }
  f = sseFind('sec', P.target); if (f) return course + ' › ' + nm(f.ch) + ' › ' + nm(f.o);
  f = sseFind('ch', P.target); return course + ' › ' + nm(f && f.o);
}
function ssePickQzCreateOpen(){
  ssePickQzCreateClose();
  var ov = document.createElement('div'); ov.id = 'sseQzOv';
  ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#fff';   // 蓋過閒置登出提示（docs/11 §7）
  ov.innerHTML = '<iframe title="'+escAttr(T('建立測驗','Create quiz'))+'" style="border:0;width:100%;height:100%;display:block" src="a22_quizzes.html?embed=course&cat='+encodeURIComponent(SSE_P.qcat||'')+'&target='+encodeURIComponent(ssePickQzTarget())+'"></iframe>';
  document.body.appendChild(ov);
}
function ssePickQzCreateClose(){ var ov = document.getElementById('sseQzOv'); if (ov) ov.remove(); }
window.addEventListener('message', function(e){
  var d = e.data || {}; if (!d.tliQuiz || !document.getElementById('sseQzOv')) return;
  ssePickQzCreateClose();
  if (d.tliQuiz === 'cancel'){ SSE_P.tab = 'lib'; ssePickRender(); return; }
  if (d.tliQuiz === 'created' && d.quiz){
    sseQuizSync(); var id = sseQuizAdd(d.quiz);
    SSE_P.lib = 'quizzes'; SSE_P.sel = [id]; ssePickConfirm();
    showToast(T('已建立測驗「'+d.quiz.name+'」並加入課程','Quiz "'+d.quiz.name+'" created and added to the course'));
  }
});
function ssePickToggle(id, on){
  var P = SSE_P;
  if (P.mode === 'replace' || P.mode === 'cover'){ P.sel = on ? [id] : []; }
  else { if (on){ if (P.sel.indexOf(id) < 0) P.sel.push(id); } else { P.sel = P.sel.filter(function(x){ return x !== id; }); } }
  var btn = document.querySelector('#ssModalBody .btn:not(.ghost)'); if (btn && P.mode !== 'replace' && P.mode !== 'cover') btn.textContent = T('加入所選（'+P.sel.length+'）','Add selected ('+P.sel.length+')');
}
function ssePickMiss(){
  var P = SSE_P, miss = [];
  if (P.mode !== 'cover' && P.src === 'iframe 嵌入碼'){ if (!sseIsIframe(P.newEmbed)) miss.push(T('iframe 嵌入碼','iframe embed code')); }
  else if (!P.newFile) miss.push(T('素材檔案','Asset file'));
  if (!P.newName.trim()) miss.push(T('素材名稱','Asset name'));
  if (!P.newTags.length) miss.push(T('內容標籤','Content tags'));
  return {miss:miss, why: miss.length ? T('尚缺：','Missing: ')+miss.join(T('、',', ')) : ''};
}
function ssePickValid(){
  var m = ssePickMiss(), w = document.getElementById('sse_newWhy'), b = document.getElementById('sse_newInsert');
  if (w) w.textContent = m.why; if (b) b.disabled = m.miss.length > 0;
}
function ssePickTagFilter(t, on){ var a = SSE_P.tagF || []; SSE_P.tagF = on ? (a.indexOf(t)<0 ? a.concat(t) : a) : a.filter(function(x){ return x !== t; }); ssePickRender(); }
/* iframe 嵌入（2026-11-19）：需為含 src 的 <iframe>；名稱自動帶入「類型－來源網域」 */
function sseIsIframe(s){ return /^\s*<iframe[\s\S]*\ssrc\s*=\s*["'][^"']+["'][\s\S]*>/i.test(s || ''); }
function sseIframeHost(s){ var m = /\ssrc\s*=\s*["']([^"']+)["']/i.exec(s || ''); try { return m ? new URL(m[1]).hostname : ''; } catch(e){ return ''; } }
function ssePickSrc(v){ var P = SSE_P; P.src = v; if (P.nameAuto){ P.newName = ''; P.nameAuto = false; } if (v === 'iframe 嵌入碼') ssePickAutoEmbedName(); ssePickRender(); }
function ssePickAutoEmbedName(){
  var P = SSE_P, host = sseIframeHost(P.newEmbed);
  if (P.newName.trim() && !P.nameAuto) return;
  P.newName = host ? sseLib(P.lib).label.replace('庫','') + '－' + host : ''; P.nameAuto = !!host;
}
function ssePickEmbedInput(v){
  var P = SSE_P; P.newEmbed = v;
  var err = document.getElementById('sse_embedErr'); if (err) err.style.display = (v.trim() && !sseIsIframe(v)) ? '' : 'none';
  ssePickAutoEmbedName();
  var n = document.getElementById('sse_newname'); if (n) n.value = P.newName;
  ssePickValid();
}
function ssePickNameInput(v){ SSE_P.newName = v; SSE_P.nameAuto = false; ssePickValid(); }
function ssePickTypeChanged(){   // 4.9 §三：變更素材類型後，先前選取且不相容的檔案不得保留
  var P = SSE_P;
  if (P.mode !== 'cover' && P.src === 'iframe 嵌入碼'){ if (P.nameAuto) P.newName = ''; ssePickAutoEmbedName(); return; }   // iframe 不受類型限制，只更新自動帶入的名稱
  if (P.newFile){ P.newFile = ''; if (P.nameAuto) P.newName = ''; }
  P.nameAuto = false;
}
function ssePickChooseFile(){
  var P = SSE_P, lib = sseLib(P.lib);
  P.newFile = 'type-valid-demo';
  if (!P.newName.trim()){ P.newName = lib.label.replace('庫','') + '_新素材'; P.nameAuto = true; }
  ssePickRender();
}
function ssePickCreate(){
  var P = SSE_P, m = ssePickMiss();
  if (m.miss.length){ showToast(m.why); return; }
  var lib = sseLib(P.lib); lib.items.push(P.newName.trim()); lib.tags = lib.tags || {};
  var id = lib.prefix + (lib.items.length - 1); lib.tags[id] = P.newTags.slice();
  if (P.mode !== 'cover'){ lib.perm = lib.perm || {}; lib.dl = lib.dl || {}; lib.perm[id] = P.newPerm || '不限'; lib.dl[id] = P.newDl !== '不可下載'; }   /* 20261215 */
  if (P.mode !== 'cover' && P.src === 'iframe 嵌入碼'){ lib.embeds = lib.embeds || {}; lib.embeds[id] = P.newEmbed.trim(); }
  P.sel = [id]; ssePickConfirm();
}
function ssePickRadioRow(label, name, opts, sel, target, hint){
  return '<div style="margin-top:12px"><span style="font-size:13.5px;color:var(--g500)">'+label+'</span><div style="margin-top:4px">' + opts.map(function(o){
    return '<label style="display:inline-flex;align-items:center;gap:5px;margin-right:16px;cursor:pointer"><input type="radio" name="'+name+'" style="width:auto" value="'+o[0]+'"'+(sel===o[0]?' checked':'')+' onchange="'+target+'=this.value"> '+T(o[0],o[1])+'</label>'; }).join('') + '</div><p class="hint">'+hint+'</p></div>';
}
function ssePickConfirm(){
  var P = SSE_P; if (!P.sel.length){ showToast(T('請先選擇素材','Choose an asset first')); return; }
  if (P.mode === 'edres'){ closeModalId('ssModal'); apResApply(P.sel); return; }   // 預約／活動的「使用資源」共用同一個挑選彈窗
  if (P.mode === 'item'){
    var fs = sseFind('sec', P.target), s = fs ? fs.o : null;
    if (!s){ var ch = sseFind('ch', P.target).o; s = {items:ch.items}; ch.open = true; }   // 2026-11-24：目標是單元時，直接加在單元下
    P.sel.forEach(function(id){ var a = sseAsset(P.lib, id), t = sseML(); t[SSE.locale] = a ? a.name : ''; s.items.push({id:sseUid('it'), title:t, libKey:P.lib, assetId:id, trial:false}); });
    s.open = true;
  } else if (P.mode === 'stage'){
    P.sel.forEach(function(id){ if (!SSE.stageExams.some(function(x){ return x.assetId === id; })) SSE.stageExams.push({id:sseUid('sx'), libKey:'quizzes', assetId:id}); });
  } else if (P.mode === 'cover'){
    SSE.cover[P.target] = P.sel[0];
  } else if (P.mode === 'replace'){
    var it = sseFind('it', P.target).o; it.libKey = P.lib; it.assetId = P.sel[0]; if (P.lib === 'quizzes'){ it.trial = false; it.prep = false; }
  } else if (P.mode === 'res'){
    P.sel.forEach(function(id){ var a = sseAsset(P.lib, id), t = sseML(); t[SSE.locale] = a ? a.name : ''; SSE.resources.push({id:sseUid('rs'), kind:'asset', libKey:P.lib, assetId:id, title:t}); });
  }
  closeModalId('ssModal'); sseDirty(); renderAll();
}

/* ---------- 教材資源 ---------- */
function sseResOpen(){ SSE_P = {mode:'res', tab:'book', q:'', lib:'videos', sel:[], newName:'', newTags:[]}; sseResRender(); document.getElementById('ssModal').classList.add('open'); }
function sseResRender(){
  var q = SSE_P.q.trim().toLowerCase(), used = SSE.resources.filter(function(r){ return r.kind==='book'; }).map(function(r){ return r.bookId; });
  var books = bookList().filter(function(b){ return b.status !== '停用' && used.indexOf(b.id) < 0 && (!q || (b.titleZh||'').toLowerCase().indexOf(q) >= 0 || (b.titleEn||'').toLowerCase().indexOf(q) >= 0); });
  document.getElementById('ssModalBody').innerHTML = '<h3>'+T('新增教材資源','Add course resource')+'</h3>' +
    '<div class="tabs" style="margin:6px 0 10px"><button class="active">'+T('掛載教材','Mount a material')+'</button><button onclick="ssePickOpen(\'res\',null)">'+T('從素材庫取用','From the library')+'</button></div>' +
    '<div class="hint" style="margin-bottom:6px">'+T('可加入多本不同的教材，同一本不重複加入。可用中文或英文標題搜尋。','Add several different textbooks; the same one cannot be added twice. Search by Chinese or English title.')+'</div>' +
    '<input type="text" id="sse_bq" placeholder="'+T('搜尋教材標題','Search material title')+'" value="'+escAttr(SSE_P.q)+'" oninput="SSE_P.q=this.value;sseResRender();var e=document.getElementById(\'sse_bq\');e.focus();e.setSelectionRange(e.value.length,e.value.length)">' +
    '<div class="pickListWrap" style="margin-top:8px;max-height:280px">'+(books.map(function(b){ return '<div class="pickrow"><span class="pname"><b>'+escHtml(b.titleZh)+'</b><span class="small" style="color:var(--g500)"> '+escHtml(b.titleEn||'')+'</span></span><button class="btn sm" onclick="sseResAddBook(\''+b.id+'\')">'+T('加入','Add')+'</button></div>'; }).join('') || '<div class="small" style="padding:8px 0">'+T('沒有可掛載的教材。','No materials available.')+'</div>')+'</div>' +
    '<div style="display:flex;justify-content:flex-end;margin-top:14px"><button class="btn ghost" onclick="closeModalId(\'ssModal\')">'+T('關閉','Close')+'</button></div>';
}
function sseResAddBook(id){ SSE.resources.push({id:sseUid('rs'), kind:'book', bookId:id}); sseDirty(); closeModalId('ssModal'); renderAll(); }
function sseStageMove(i, d){ var a = SSE.stageExams, j = i + d; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; sseDirty(); renderAll(); }
function sseStageRemove(i){ ssConfirm(T('移除測驗？','Remove quiz?'), T('只解除與本課程的關聯，不會刪除測驗。','Only the link to this course is removed; the quiz is not deleted.'), T('移除','Remove'), true, function(){ SSE.stageExams.splice(i,1); sseDirty(); renderAll(); }); }
function sseResMove(i, d){ var a = SSE.resources, j = i + d; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; sseDirty(); renderAll(); }
function sseResRemove(i){ ssConfirm(T('移除教材資源？','Remove resource?'), T('只解除與本課程的關聯，不會刪除教材或資源庫素材。','Only the link to this course is removed; the textbook or library asset is not deleted.'), T('移除','Remove'), true, function(){ SSE.resources.splice(i,1); sseDirty(); renderAll(); }); }

/* ---------- 其他 ---------- */
function sseAct(a){ if (a === 'preview') { pvGo('g_self', sseSaveDraft); return; } /* 20261216 改共用預覽（a02 pvGo）；原 toast 寫法如下 */ if (a === 'preview') showToast(T('前台預覽會另開分頁；有未儲存的變更時，會先提示儲存。','The preview opens in a new tab; you will be asked to save unsaved changes first.')); }
function sseAuditHtml(){
  var list = SSE.audit, show = SSE_AUDIT_ALL ? list : list.slice(0, 5);
  return '<div class="card" id="sse_audit"><h2>'+T('異動紀錄','Change history')+'</h2>' +
    (show.length ? '<div class="tablewrap"><table><tr><th>'+T('時間','Time')+'</th><th>'+T('操作者','By')+'</th><th>'+T('操作','Action')+'</th></tr>'+show.map(function(a){ return '<tr><td>'+ssFmtTime(a.at)+'</td><td>'+escHtml(a.actor)+'</td><td>'+escHtml(a.act)+'</td></tr>'; }).join('')+'</table></div>' : '<div class="note">'+T('尚無紀錄；儲存草稿或發佈後會新增一筆。','No records yet; one is added after saving or publishing.')+'</div>') +
    (list.length > 5 ? '<a href="javascript:void(0)" onclick="SSE_AUDIT_ALL=!SSE_AUDIT_ALL;renderAll()" style="color:var(--navy)">'+(SSE_AUDIT_ALL ? T('收合較早的紀錄','Collapse older records') : T('顯示較早的紀錄','Show older records'))+'</a>' : '') + '</div>';
}
