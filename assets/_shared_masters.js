/* ==================================================================
   TLI Hub 原型：單一共用主檔（20260928）
   所有頁面的下拉選項與示範資料唯一來源；不要在個別頁面各自寫死同名資料。
   純 JS、無模組語法，用 <script src="../assets/_shared_masters.js"></script> 載入，
   建立全域物件 window.TLI_MASTERS。管理頁（見各清單對應的 manageLink）可直接
   push／splice／修改欄位，因為其他頁拿到的是同一個陣列參照，不是複製本。
   ================================================================== */
/* ------------------------------------------------------------------
   20261013 會員結構（契約：原型2 根目錄 _契約_會員結構與啟用_20261013.md）新欄位定義，後續登入頁、組織端、經銷學員入口都讀這些：
   一筆會員＝一個人＋一個來源單位（人 × 來源）。同一人從不同來源進來＝兩筆、兩個帳號（各用不同 Email），不合併。Email 全系統唯一，同一 Email 不會對應兩個帳號。
   TLI_MASTERS.memberAccounts（會員帳號，一行一筆）：
     id            帳號 ID（'ma01'…）
     memberNo      會員編號（'MA-000001'）
     name          姓名
     email         Email；企業員工可為空字串（此時用「企業代碼＋員工編號」登入）；非企業經銷學員必填
     phone         手機（可空）
     sourceType    來源型態：'direct'直營／'agent'代理／'project'專案合作／'distributor'經銷（見 TLI_MASTERS.sourceTypes）
     sourceUnitId  來源單位 ID：直營＝'tli'；其餘＝partners 的 id（p02、p05…）。企業會員＝該企業是由哪個單位帶來的（同 orgCustomers.sourceUnitId）
     orgId         所屬企業 ID（orgCustomers 的 id），非企業會員為空字串
     employeeNo    員工編號（企業會員才有；非企業經銷學員沒有）
     department    部門（企業會員，可空）
     activationStatus  啟用狀態：'未啟用'／'已寄通知'／'已啟用'（見 TLI_MASTERS.activationStates）
     activationMethod  啟用方式：'Email 通知'／'啟用碼'（見 TLI_MASTERS.activationMethods）
     activationCode    啟用碼（啟用方式為「啟用碼」者才有，例：'TLI-K7M2Q9'）；已啟用後仍保留作紀錄
     sentAt        啟用信寄出時間（'YYYY-MM-DD HH:mm'，可空）
     activatedAt   啟用時間（可空）
     orderId       經銷訂單編號（經銷匯入者才有，對應 TLI_MASTERS.distOrders 的 id）
     createdAt     建立日期 'YYYY-MM-DD'
     plans         方案與課時（選填；各帳號各自一份，不跨來源合併）：[{name, hoursLeft}]
   重複檢查（10/13 定案）：Email 全系統唯一，一個 Email 只能是一個帳號的登入 Email；員工編號只在同一家企業內檢查。同一人從不同來源進來仍是不同帳號、不合併，第二個帳號須用另一個 Email。
   登入規則：Email＋密碼，一個 Email 只對應一個帳號、不用選單位；無 Email 者用 企業代碼(orgCustomers.code)＋員工編號。
   TLI_MASTERS.orgCustomers 新增欄位：code 企業代碼、sourceType 帶來這家企業的來源型態、sourceUnitId 帶來的夥伴 id（直營＝'tli'）。
   TLI_MASTERS.distOrders（經銷訂單，TLI 後台建立）：{id, partnerId, planId(packages), seats, kind:'individual'非企業|'enterprise'企業會員, orgId, createdAt, status}
   代理來源帳號（20261013）：註冊時輸入優惠碼（＝partners.code，type 'agent'）→ 帳號 sourceType 'agent'、sourceUnitId＝該代理 id；已有其他來源帳號者另建一筆。agentByCode(code)、agentById(id)。
   工具函式：memberScope(a)、sourceUnitName(a)、sourceTypeName(id)、accountsByEmail(email)、accountsOfOrder(orderId)、
            findOrgByCode(code)、newActivationCode()、activationCodeOf(a)、ensureActivationCode(a)、activationLinkOf(a, prefix)、saveMemberData()（寫入 localStorage，key 見下方）。
   a20 經銷「匯入學員名單」會把新帳號 push 進 memberAccounts 並存檔，a01 學員管理讀同一份。
   ------------------------------------------------------------------ */
(function(global){

/* ---- 1. 校區與線上據點（來源 a17「校區與線上據點」） ---- */
var campuses = [
 {id:'rsf', name:'羅斯福校區', address:'台北市大安區羅斯福路三段', consultHours:'週一至週六 09:00–20:00', invoiceEntityDefault:'中華語文（羅斯福校區預設）', enabled:true},
 {id:'ss', name:'士林校區', address:'台北市士林區中山北路', consultHours:'週一至週六 09:00–20:00', invoiceEntityDefault:'世華（士林校區預設）', enabled:true},
 {id:'tc', name:'台中校區', address:'台中市西區台灣大道', consultHours:'週二至週日 10:00–19:00', invoiceEntityDefault:'大西華（台中校區預設）', enabled:true},
 {id:'kh', name:'高雄校區', address:'高雄市前金區中山一路', consultHours:'週二至週日 10:00–19:00', invoiceEntityDefault:'南華（高雄校區預設）', enabled:true},
 {id:'online', name:'線上', address:'無實體據點', consultHours:'依課程班表時段', invoiceEntityDefault:'線上課程用總部預設法人（中華語文）', enabled:true}
];

/* ---- 2. 上課方式：預約制／直播制／隨選（來源 a17「上課方式」）
   每項只留「是否需要視訊教室」布林，不寫死 Zoom；實際用哪套視訊工具由 videoTools 與各夥伴設定決定 ---- */
var deliveryModes = [
 {id:'booking', name:'預約制', desc:'顧問或學生指定日期時段，一對一排課', needsVideoRoom:true, allowSelfSchedule:true, enabled:true},
 {id:'live', name:'直播制', desc:'固定班表時段直播上課，依課程班表進行', needsVideoRoom:true, allowSelfSchedule:false, enabled:true},
 {id:'ondemand', name:'隨選', desc:'預錄課程內容，學生自行安排學習進度', needsVideoRoom:false, allowSelfSchedule:true, enabled:true}
];

/* ---- 3. 教學語言（來源 a17，原本叫「語言」；產品用哪種語言教學，與介面語系是兩回事）
   20260930 新增 legacyNames：部分頁面／教師示範資料仍用舊版「語」尾命名（如「英語」「日語」），
   為避免逐一改寫既有示範資料造成選中值消失，新頁改讀本主檔時可用 legacyNames 做相容比對 ---- */
var teachLangs = [
 {id:'zh', name:'中文', nameMulti:'Chinese／中文（繁體）', enabled:true},
 {id:'en', name:'英文', nameMulti:'English', enabled:true, legacyNames:['英語']},
 {id:'ja', name:'日文', nameMulti:'Japanese／日本語', enabled:true, legacyNames:['日語']},
 {id:'ko', name:'韓文', nameMulti:'Korean／한국어', enabled:true, legacyNames:['韓語']},
 {id:'de', name:'德文', nameMulti:'German／Deutsch', enabled:true, legacyNames:['德語']},
 {id:'fr', name:'法文', nameMulti:'French／Français', enabled:true, legacyNames:['法語']},
 {id:'tw', name:'台語', nameMulti:'Taiwanese／臺語', enabled:true},
 {id:'wu', name:'上海話', nameMulti:'Shanghainese／上海話', enabled:true},
 {id:'yue', name:'廣東話', nameMulti:'Cantonese／廣東話', enabled:true}
];

/* ---- 4. 等級體系（來源 a17「等級體系」）：依教學語言分組
   ranges：一般等級範圍表（Lv 對應 CEFR／HSK／TOCFL），目前各語言共用同一份範圍定義
   byLang：升等規則用的 9 級升等條件表，依教學語言各自建立；沿用原本「產品分類（中文／外文／師資班／方言）」
   的資料——中文已建立，其餘語言尚未建立（與改版前行為一致，需要時在 a17 點「＋新增本系列等級表」） ---- */
function defaultLadder(langName){
  var arr = [];
  for (var i=1;i<=9;i++){
    arr.push({id:'lv'+i, name:'Lv'+i,
      condTest:true, condCourse:false, combine:'any',
      attendPct:'', assessReq:true,
      testEnabled:true, testName:langName+' Lv'+i+' 等級測驗', testQCount:'', testPass:'',
      editor:'', editedAt:''});
  }
  return arr;
}
var levelSystems = {
  ranges:[
   {id:'r1', levelFrom:'Lv.1', levelTo:'Lv.4', name:'初級', cefr:'A1–A2', hsk:'HSK1–HSK2', tocfl:'準備級–入門基礎級', enabled:true},
   {id:'r2', levelFrom:'Lv.5', levelTo:'Lv.8', name:'中級', cefr:'B1–B2', hsk:'HSK3–HSK4', tocfl:'基礎級–進階級', enabled:true},
   {id:'r3', levelFrom:'Lv.9', levelTo:'Lv.9', name:'中高級', cefr:'C1', hsk:'HSK5', tocfl:'高階級', enabled:true},
   {id:'r4', levelFrom:'Lv.H', levelTo:'Lv.H', name:'高級', cefr:'C2', hsk:'HSK6', tocfl:'流利級', enabled:true}
  ],
  byLang:{
    zh:{seeded:true, ladder:defaultLadder('中文')},
    en:{seeded:false, ladder:[]},
    ja:{seeded:false, ladder:[]},
    ko:{seeded:false, ladder:[]},
    de:{seeded:false, ladder:[]},
    fr:{seeded:false, ladder:[]},
    tw:{seeded:false, ladder:[]},
    wu:{seeded:false, ladder:[]},
    yue:{seeded:false, ladder:[]}
  },
  defaultLadder: defaultLadder
};
/* 用 levelRange 文字粗略對應到 ranges 的 id，僅供產品主檔示範連結用，非精確判定 */
function guessLevelId(range){
  if (!range) return null;
  if (/不分級|不限|全級別|依合約/.test(range) && !/Lv\./.test(range)) return null;
  if (/Lv\.H/.test(range)) return 'r4';
  if (/Lv\.9/.test(range)) return 'r3';
  if (/Lv\.5/.test(range) && !/Lv\.1/.test(range)) return 'r2';
  if (/Lv\.1/.test(range)) return 'r1';
  return null;
}

/* ---- 5. 介面語系：固定三項，不開放自助新增（來源 a17 新增區塊） ---- */
var uiLocales = [
 {id:'zh-TW', name:'繁體中文', abbr:'繁中'},
 {id:'zh-CN', name:'簡體中文', abbr:'簡中'},
 {id:'en', name:'英文', abbr:'EN'}
];

/* ---- 6. 使用規則組：線上／實體分開，不共用同一組（來源 a17「預約、請假與取消」規則組；示範值，正式數字待拍板） ---- */
var ruleSets = [
 {id:'online_std', name:'標準線上', scope:'online', cancelWindow:12, freeCancel:2, rescheduleMax:2},
 {id:'onsite_std', name:'標準實體', scope:'onsite', cancelWindow:24, freeCancel:1, rescheduleMax:1},
 {id:'strict_online', name:'嚴格（線上）', scope:'online', cancelWindow:48, freeCancel:0, rescheduleMax:0},
 {id:'strict_onsite', name:'嚴格（實體）', scope:'onsite', cancelWindow:48, freeCancel:0, rescheduleMax:0},
 {id:'loose_online', name:'寬鬆（線上）', scope:'online', cancelWindow:6, freeCancel:4, rescheduleMax:4},
 {id:'loose_onsite', name:'寬鬆（實體）', scope:'onsite', cancelWindow:6, freeCancel:4, rescheduleMax:4}
];

/* ---- 7. 視訊工具與授權（新增，來源 a17「視訊工具與授權」；示範值） ---- */
var videoTools = [
 {id:'zoom', name:'Zoom', licenses:20, inUse:14, owner:'TLI'},
 {id:'teams', name:'Microsoft Teams', licenses:10, inUse:3, owner:'TLI'}
];

/* ---- 8. 產品分類：固定五類（來源 a02「課程管理」；程度測驗已於 2026-10-05 客戶會議恢復為一階段 B，測驗走 a22 測驗管理，不掛產品分類） ---- */
/* 產品分類的大類（固定；2026-11-08 使用者指示，原為三個；20261215 預排課拆成預約、排課，現為課程／預約／排課／活動四個）：子分類（productCategories）各歸屬其一，order 為大類內的排序，各大類下都可自行新增子分類 */
/* 資源庫四類的可選項目（供產品「使用資源」挑選用）。id 前綴與名稱沿用 a18 資源庫的示範資料（img／vid／aud／mat + 序號）；
   20261110 使用者要求六類改四類：教材庫、作業庫、測驗庫合併為「文件庫」（key 沿用 materials、只收文件類檔案 PDF、DOC、DOCX、PPT、PPTX、ZIP），
   原作業 4 筆、測驗 7 筆接在原教材 10 筆之後（mat10～mat20）；
   a18 目前仍自行產生這批資料，兩邊改名稱時要同步。這裡只放名稱，不含狀態、標籤等欄位。 */
var resourceLibraries = [
 {key:'images', formats:'PNG,JPG,WebP,GIF',   label:'圖片庫', items:['L01 打招呼情境圖','數字 1–10 教學卡','台灣夜市場景圖','家庭成員關係圖','餐廳菜單示意圖','捷運站標示圖','天氣圖示組','節慶：中秋節主題圖','校園場景導覽圖','職業角色卡','量詞對照圖卡','問路方向指示圖'], prefix:'img'},
 {key:'videos', formats:'MP4,WebM,MOV',   label:'影片庫', items:['L03 點餐會話 講解','L05 問路情境 講解影片','聲調練習：一聲到四聲','TLI-CPT 模擬口說講解','老師講解：自我介紹','文化專題：端午節由來','初級語法動畫：是／不是','日常會話 Lv.2 總複習','商用會話：會議開場','旅遊華語：機場對話'], prefix:'vid'},
 {key:'audio', formats:'MP3,M4A,WAV,OGG',    label:'音頻庫', items:['L02 生詞朗讀音檔','聽力測驗 Lv.3 題組 A','四聲練習音檔','課文朗讀：第一冊 L01–L05','HSK 聽力模擬 第一套','TOCFL 聽力模擬 初級','繞口令練習音檔','新聞聽力：時事選讀','商用會話聽力：電話應對','兒童華語歌謠'], prefix:'aud'},
 {key:'materials', formats:'PDF,DOC,DOCX,PPT,PPTX,ZIP',label:'文件庫', items:['實用視聽華語 第一冊','新版實用視聽華語 第二冊','當代中文課程 第一冊','遠東生活華語 初級','TOCFL 模擬試題本 入門級','HSK 標準教程 三級','商務華語會話教材','兒童華語繪本 第一輯','文化專題選讀（中高級）','量詞與語法手冊','四聲練習','口語任務','寫作任務','口說錄音作業','L4 隨堂測驗','L5-1 隨堂測驗','用語測驗','發音辨識','結構練習','聽寫練習','總複習'], prefix:'mat'}
];
/* 20261216 使用者指示：後台設為可下載的素材，學員端在「播放／查看」旁多一個「下載」按鈕。素材預設不可下載；原型後台不存檔，示範用：以下素材設為可下載（示意），
   資源庫（a18）、課程編輯挑素材（a02）、學員端與教師端教室頁（課前準備、本堂內容、課程教材）、影音學習教材資源都讀這份 */
var resourceDownloadable = {materials:['mat9']};   /* mat9＝量詞與語法手冊（課程教材「量詞與語法速查」用這份，示意） */
function libAssetDownloadable(libKey, idOrName){
  var ids = resourceDownloadable[libKey] || []; if (ids.indexOf(idOrName) >= 0) return true;
  var lib = resourceLibraries.filter(function(l){ return l.key === libKey; })[0]; if (!lib) return false;
  var i = lib.items.indexOf(idOrName); return i >= 0 && ids.indexOf(lib.prefix + i) >= 0;
}
var productCategoryGroups = [
 {id:'g_course', name:'課程', order:1},
 {id:'g_book',   name:'預約', order:2},   /* 20261215 使用者指示：「預排課」拆成「預約」與「排課」兩個大類；預約目前只有 Mandarin Lounge */
 {id:'g_appt',   name:'排課', order:3},   /* 20261215：原「預排課」改稱「排課」，含一對一、學期班、小組班（id 沿用 g_appt） */
 {id:'g_event',  name:'活動', order:4}
];
var productCategories = [
 {id:'c_1to1', groupId:'g_appt', name:'一對一課程', desc:'教師一對一授課，依約時段預約上課。', order:1, status:'啟用'},
 {id:'c_group', groupId:'g_appt', name:'學期班', desc:'固定班級、多人共學，依課表排定上課時間；上課方式可為實體、線上或混合。', order:2, status:'啟用'},
 {id:'c_small', groupId:'g_appt', name:'小組班', desc:'', order:3, status:'啟用'}, /* 20261214 使用者指示：預排課新增「小組班」分類；「團體班」分類改稱「學期班」。小組班說明待補 */
 {id:'c_selfpace', groupId:'g_course', name:'影音課程', desc:'不綁時段的隨選學習內容，含影音課程包。', order:1, status:'啟用'},   /* 20261215 使用者指示：子分類「自學課程」改名「影音課程」（id 不變） */
 {id:'c_event', groupId:'g_event', name:'活動', desc:'單場次的體驗課、工作坊、講座與相關活動費。', order:1, status:'啟用'},
 {id:'c_chat', groupId:'g_book', name:'Mandarin Lounge', desc:'會員權益型的會話練習，會員依額度預約 Mandarin Lounge 團體場次；每場時長與人數範圍由各產品設定。', order:1, status:'啟用'}   /* 20261215 移到「預約」大類，排序改 1 */
];

/* ---- 9. 產品（來源 a02「課程管理」＋a04「銷售方案設定」SKU 明細合併，消除兩頁各自一套產品清單的問題）
   categoryId／teachLangId／deliveryModeId／needsVideoRoom／levelId 為新增的跨頁對照欄位；
   unit／feeCat／tax／courseType／line 為 a04 計價與型態欄位；沿用兩邊原始資料，欄位名稱不變，頁面邏輯不用改 ---- */
var products = [
 {id:'skuC01', code:'AP-0001', name:'中文一對一線上課 50 分鐘 1 堂', categoryId:'c_1to1', teachLangId:'zh', deliveryModeId:'booking', needsVideoRoom:true, mode:'線上', classType:'一對一課程', duration:'50 分鐘', unit:'堂', levelRange:'Lv.1–8（全級別）', levelId:'r1', materials:[], feeCat:'學費', tax:'免稅', courseType:'一對一', desc:'一對一預約制線上中文課，依學生程度安排教師。', enabled:true},
 {id:'skuC02', code:'AP-0002', name:'英語一對一線上課 50 分鐘 1 堂', categoryId:'c_1to1', teachLangId:'en', deliveryModeId:'booking', needsVideoRoom:true, mode:'線上', classType:'一對一課程', duration:'50 分鐘', unit:'堂', levelRange:'初級–商務英語', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'一對一', desc:'一對一預約制線上英語課。', enabled:true},
 {id:'sku01', code:'AP-0003', name:'中文一對一 50 分鐘 1 堂', categoryId:'c_1to1', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'一對一課程', duration:'50 分鐘', unit:'堂', levelRange:'Lv.1–8（全級別）', levelId:'r1', materials:['實用視聽華語 第一冊'], feeCat:'學費', tax:'免稅', courseType:'', line:'中文', legacyCategory:'中文一對一', desc:'實體教室一對一中文課，依教材冊別安排進度。', enabled:true},
 {id:'sku06', code:'AP-0004', name:'中文線上課 60 分鐘 1 堂', categoryId:'c_1to1', teachLangId:'zh', deliveryModeId:'booking', needsVideoRoom:true, mode:'線上', classType:'一對一課程', duration:'60 分鐘', unit:'堂', levelRange:'Lv.1–8', levelId:'r1', materials:[], feeCat:'學費', tax:'免稅', courseType:'一對一', line:'中文', legacyCategory:'線上課', desc:'中文部自有線上一對一課。', enabled:true},
 {id:'sku08', code:'AP-0005', name:'英語一對一 50 分鐘 1 堂', categoryId:'c_1to1', teachLangId:'en', deliveryModeId:'booking', needsVideoRoom:true, mode:'實體校', classType:'一對一課程', duration:'50 分鐘', unit:'堂', levelRange:'初級–商務英語', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'一對一', line:'外文', legacyCategory:'英語課程', desc:'外文部實體英語一對一課。', enabled:true},

 {id:'skuC03', code:'AP-0006', name:'中文彈性團體直播班 一期（8 堂）', categoryId:'c_group', teachLangId:'zh', deliveryModeId:'live', needsVideoRoom:true, mode:'線上', classType:'團體班', duration:'8 堂／期', unit:'期', levelRange:'Lv.1–6', levelId:'r1', materials:[], feeCat:'學費', tax:'免稅', courseType:'團體直播', desc:'線上小組直播班，一期 8 堂，依報名情況開班。', enabled:true},
 {id:'skuC04', code:'AP-0007', name:'英語彈性團體直播班 一期（8 堂）', categoryId:'c_group', teachLangId:'en', deliveryModeId:'live', needsVideoRoom:true, mode:'線上', classType:'團體班', duration:'8 堂／期', unit:'期', levelRange:'初級–中級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'團體直播', desc:'線上英語小組直播班。', enabled:true},
 {id:'skuC07', code:'AP-0008', name:'企業華語線上培訓（團體班）', categoryId:'c_group', teachLangId:'zh', deliveryModeId:'live', needsVideoRoom:true, mode:'線上', classType:'團體班', duration:'依合約', unit:'期', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'團體直播', desc:'依企業合約排定的線上團體培訓班。', enabled:true},
 {id:'skuC08', code:'AP-0009', name:'線上華語師資認證班 24 小時', categoryId:'c_group', teachLangId:'zh', deliveryModeId:'live', needsVideoRoom:true, mode:'線上', classType:'師資班', duration:'24 小時／期', unit:'期', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'團體直播', desc:'線上開課的華語師資認證課程。', enabled:true},
 {id:'sku02', code:'AP-0010', name:'學期班 Lv.5–8 一期', categoryId:'c_group', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'團體班', duration:'16 週／期', unit:'期', levelRange:'Lv.5–8', levelId:'r2', materials:['新版實用視聽華語 第二冊'], feeCat:'學費', tax:'免稅', courseType:'', line:'中文', legacyCategory:'學期班', desc:'實體學期班，依教材冊別排定進度，完課須通過線上小測。', enabled:true},
 {id:'sku05', code:'AP-0011', name:'小組班（4 人）90 分鐘 1 堂', categoryId:'c_group', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'團體班', duration:'90 分鐘', unit:'堂', levelRange:'Lv.1–6', levelId:'r1', materials:['新版實用視聽華語 第二冊'], feeCat:'學費', tax:'免稅', courseType:'', line:'中文', legacyCategory:'小組班', desc:'4 人小組實體班。', enabled:true},
 {id:'sku09', code:'AP-0012', name:'日語學期班 一期', categoryId:'c_group', teachLangId:'ja', deliveryModeId:'live', needsVideoRoom:true, mode:'', classType:'團體班', duration:'12 週／期', unit:'期', levelRange:'Lv.1–6', levelId:'r1', materials:[], feeCat:'學費', tax:'免稅', courseType:'團體直播', line:'外文', legacyCategory:'日語課程', desc:'日語學期班，部分課堂提供線上直播同步。', enabled:true},
 {id:'sku10', code:'AP-0013', name:'華語師資培訓認證班 32 小時', categoryId:'c_group', teachLangId:'zh', deliveryModeId:'live', needsVideoRoom:true, mode:'', classType:'師資班', duration:'32 小時／期', unit:'期', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'團體直播', line:'師資班', legacyCategory:'師資認證班', desc:'師資培訓認證班，實體加線上混合排課。', enabled:true},
 {id:'sku12', code:'AP-0014', name:'台語會話 10 堂', categoryId:'c_group', teachLangId:'tw', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'團體班', duration:'60 分鐘／堂，共 10 堂', unit:'堂', levelRange:'初級會話', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'', line:'方言', legacyCategory:'台語班', desc:'台語會話課程，小組上課。', enabled:true},

 {id:'skuC05', code:'SS-0006', name:'職場與生活華語（一）', nameEn:'Mandarin for Work & Life I' /* 20261201 使用者指示：產品名稱分語系（繁中 name、英文 nameEn）；英文名為示意，待 TLI 提供正式名稱。20261216 使用者指示：影音課程改名「職場與生活華語（一）」（與學期班同名，英文沿用學期班），原名「自學影音課程包（中文基礎）」 */, categoryId:'c_selfpace', teachLangId:'zh', deliveryModeId:'ondemand', needsVideoRoom:false, mode:'線上', classType:'', duration:'不限（隨選觀看）', unit:'套', levelRange:'不分級', levelId:null, materials:['實用視聽華語 第一冊'], feeCat:'學費', tax:'免稅', courseType:'自學影音', desc:'隨選觀看的影音課程，章節與學期班「職場與生活華語（一）」相同（L0～L10），每節有教學影片與學習講義。', enabled:true},
 {id:'p_self02', code:'SS-0007', name:'英語自學影音課程包', categoryId:'c_selfpace', teachLangId:'en', deliveryModeId:'ondemand', needsVideoRoom:false, mode:'線上', classType:'', duration:'不限（隨選觀看）', unit:'套', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'自學影音', desc:'隨選觀看的英語自學影音課程包。', enabled:true},

 {id:'skuC06', code:'EV-0001', name:'文化主題線上工作坊－茶道體驗', categoryId:'c_event', teachLangId:'zh', deliveryModeId:'live', needsVideoRoom:true, mode:'線上', classType:'', duration:'90 分鐘／場', unit:'場', levelRange:'不分級', levelId:null, materials:[], feeCat:'活動', tax:'應稅', courseType:'團體直播', desc:'線上文化體驗工作坊，單場次活動。', enabled:true},
 {id:'sku07', code:'EV-0002', name:'文化體驗活動－茶道體驗', categoryId:'c_event', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'', duration:'2 小時／場', unit:'場', levelRange:'不分級', levelId:null, materials:[], feeCat:'活動', tax:'應稅', courseType:'', line:'中文', legacyCategory:'文化課', desc:'實體文化體驗活動。', enabled:true},
 {id:'sku13', code:'EV-0003', name:'活動費－結業茶會', categoryId:'c_event', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'', duration:'不限', unit:'場', levelRange:'不分級', levelId:null, materials:[], feeCat:'活動', tax:'應稅', courseType:'', line:'中文', legacyCategory:'學期班', desc:'學期班結業茶會活動。', enabled:false},

 {id:'skuC09', code:'AP-0015', name:'中文 Mandarin Lounge（會員權益）', categoryId:'c_chat', teachLangId:'zh', deliveryModeId:'booking', needsVideoRoom:true, mode:'線上', classType:'團體班', duration:'不限', unit:'期', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'Mandarin Lounge', desc:'會員權益型的 Mandarin Lounge，供會員預約加入練習會話。', enabled:true},
 {id:'skuC10', code:'AP-0016', name:'Mandarin Lounge 團體會話', categoryId:'c_chat', sessMin:50, minPax:6, maxPax:10, teachLangId:'zh', deliveryModeId:'booking', needsVideoRoom:true, mode:'線上', classType:'團體班', duration:'50 分鐘／場', unit:'場', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'Mandarin Lounge', desc:'Mandarin Lounge 團體會話，每場 6–10 人，由在地教師帶領，學員於額度內預約。', enabled:true},
 {id:'p_chat02', code:'AP-0017', name:'英語 Mandarin Lounge 團體場次（30 分鐘／場）', categoryId:'c_chat', sessMin:30, minPax:6, maxPax:10, teachLangId:'en', deliveryModeId:'booking', needsVideoRoom:true, mode:'線上', classType:'團體班', duration:'30 分鐘／場', unit:'場', levelRange:'不分級', levelId:null, materials:[], feeCat:'學費', tax:'免稅', courseType:'', desc:'團體場次，每場 30 分鐘、6–10 人，會員依額度報名練習口說。', enabled:true},

 /* 程度測驗：2026-10-05 客戶會議恢復為一階段 B，題庫與證書在 a22 管理，不設 c_leveltest 產品分類 */

 /* ---- 以下 3 筆只在 a04 SKU 表出現過，非教學產品（教材／註冊費），categoryId 掛在最相關的課程分類供顯示用 ---- */
 {id:'sku03', code:'', name:'教材《新實用華語》上冊', categoryId:'c_group', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'', duration:'－', unit:'冊', levelRange:'不分級', levelId:null, materials:['新實用華語（上冊）'], feeCat:'教材', tax:'應稅', courseType:'', line:'中文', legacyCategory:'學期班', desc:'學期班搭配教材。', enabled:true, nonTeaching:true},
 {id:'sku04', code:'', name:'入學註冊費', categoryId:'c_group', teachLangId:null, deliveryModeId:null, needsVideoRoom:false, mode:'實體校', classType:'', duration:'－', unit:'次', levelRange:'不分級', levelId:null, materials:[], feeCat:'註冊費', tax:'免稅', courseType:'', line:'中文', legacyCategory:'學期班', desc:'學期班入學時收取的註冊費。', enabled:true, nonTeaching:true},
 {id:'sku11', code:'', name:'師培教材包', categoryId:'c_group', teachLangId:'zh', deliveryModeId:null, needsVideoRoom:false, mode:'', classType:'師資班', duration:'－', unit:'套', levelRange:'不分級', levelId:null, materials:['師培教材包'], feeCat:'教材', tax:'應稅', courseType:'', line:'師資班', legacyCategory:'師資認證班', desc:'師資認證班搭配教材包。', enabled:true, nonTeaching:true}
];

/* ---- 10. 教師（來源 a10「老師管理」；只有 TLI 中心教師，type 一律 'center'；
   certified：是否已完成認證（中心教師視為既有正職教師，預設已認證）。
   海外學校的班級老師不在這裡，見第 20 節 projectRoster（role:'老師'） ---- */
var teachers = [
 {id:'tc1', type:'center', name:'林俊傑', campus:'羅斯福校區', timezone:'GMT+8（台北）', centerSchedule:true, langs:['中文'], level:'資深', tenure:8, totalHours:5200, status:'在職', email:'jj.lin@tli.example', phone:'0912-345-678', active:true, certified:true,
  langLevels:[{lang:'中文',range:'Lv.1–8（全級別）'}],
  slotSummary:{'一':['09:00–12:00','14:00–17:00'],'二':[],'三':['09:00–12:00'],'四':['14:00–17:00','19:00–21:00'],'五':['09:00–12:00'],'六':[],'日':[]},
  salary:{t1_2:750,t3_5:650,t6_9:580,t10p:520},
  records:[
    {date:'2026-08-20', course:'中文一對一 50 分鐘', students:1, hours:1, note:'C 類會員，日常會話'},
    {date:'2026-08-18', course:'學期班 Lv.5–8', students:8, hours:2, note:'固定班，第 6 週'},
    {date:'2026-08-15', course:'中文一對一 50 分鐘', students:1, hours:1, note:'B 類企業補助學員'}
  ]},
 {id:'tc2', type:'center', name:'陳美惠', campus:'士林校區', timezone:'GMT+8（台北）', centerSchedule:true, langs:['中文','台語'], level:'中階', tenure:4, totalHours:2100, status:'在職', email:'meihui.chen@tli.example', phone:'0928-113-225', active:true, certified:true,
  langLevels:[{lang:'中文',range:'Lv.1–5'},{lang:'台語',range:'初級會話'}],
  slotSummary:{'一':[],'二':['09:00–12:00'],'三':['09:00–12:00','14:00–17:00'],'四':[],'五':['14:00–17:00'],'六':['09:00–12:00'],'日':[]},
  salary:{t1_2:700,t3_5:600,t6_9:540,t10p:490},
  records:[
    {date:'2026-08-19', course:'台語會話 10 堂', students:6, hours:1, note:'小組班第 3 堂'},
    {date:'2026-08-12', course:'中文一對一 50 分鐘', students:1, hours:1, note:''}
  ]},
 {id:'tc3', type:'center', name:'Michael Turner', campus:'羅斯福校區', timezone:'GMT-5（美東）', centerSchedule:true, langs:['英語'], level:'資深', tenure:6, totalHours:3800, status:'在職', email:'michael.turner@tli.example', phone:'+1-917-555-0138', active:true, certified:true,
  langLevels:[{lang:'英語',range:'全級別（含商務英語）'}],
  slotSummary:{'一':['19:00–21:00'],'二':['19:00–21:00'],'三':[],'四':['19:00–21:00'],'五':[],'六':['10:00–13:00'],'日':['10:00–13:00']},
  salary:{t1_2:820,t3_5:700,t6_9:620,t10p:560},
  records:[
    {date:'2026-08-21', course:'英語一對一 50 分鐘', students:1, hours:1, note:'企業補助方案'},
    {date:'2026-08-17', course:'英語一對一 50 分鐘', students:1, hours:1, note:''}
  ]},
 {id:'tc4', type:'center', name:'王淑芬', campus:'高雄校區', timezone:'GMT+8（台北）', centerSchedule:true, langs:['中文'], level:'中階', tenure:3, totalHours:1500, status:'在職', email:'shufen.wang@tli.example', phone:'0937-220-114', active:true, certified:true,
  langLevels:[{lang:'中文',range:'Lv.1–6'}],
  slotSummary:{'一':['09:00–12:00'],'二':[],'三':['14:00–17:00'],'四':['09:00–12:00'],'五':[],'六':['09:00–12:00'],'日':[]},
  salary:{t1_2:700,t3_5:600,t6_9:540,t10p:490},
  records:[
    {date:'2026-08-22', course:'中文一對一 50 分鐘', students:1, hours:1, note:''}
  ]},
 {id:'tc6', type:'center', name:'黃志遠', campus:'羅斯福校區', timezone:'GMT+8（台北）', centerSchedule:false, langs:['中文'], level:'資深', tenure:10, totalHours:6400, status:'留職停薪', email:'chihyuan.huang@tli.example', phone:'0933-771-042', active:false, certified:true,
  langLevels:[{lang:'中文',range:'Lv.1–8（含師資培訓班）'}],
  slotSummary:{'一':[],'二':[],'三':[],'四':[],'五':[],'六':[],'日':[]},
  salary:{t1_2:780,t3_5:660,t6_9:600,t10p:540},
  records:[
    {date:'2026-06-30', course:'華語師資培訓認證班', students:12, hours:4, note:'留停前最後一期'}
  ]},
 {id:'tc7', type:'center', name:'李佩珊', campus:'士林校區', timezone:'GMT+8（台北）', centerSchedule:false, langs:['中文','英語'], level:'中階', tenure:5, totalHours:2900, status:'離職', email:'peishan.lee@tli.example', phone:'0955-660-981', active:false, certified:true,
  langLevels:[{lang:'中文',range:'Lv.1–6'},{lang:'英語',range:'初中級'}],
  slotSummary:{'一':[],'二':[],'三':[],'四':[],'五':[],'六':[],'日':[]},
  salary:{t1_2:700,t3_5:600,t6_9:0,t10p:0},
  records:[
    {date:'2026-05-10', course:'中文一對一 50 分鐘', students:1, hours:1, note:'離職前最後授課'}
  ]}
];

/* ---- 11. 合作夥伴（來源 a20「合作夥伴管理」）
   videoLicense：經銷一律 'tli'（使用 TLI 授權額度，排課檢查 TLI 授權餘量）；20261022 拍板只用 TLI 授權
   type 只有三種：'agent' 代理／'distributor' 經銷／'project' 專案合作；
   專案合作不經手任何金流（無分潤、費率、結算、發票），只記基本資料、合作期間、Mandarin Lounge 額度、視訊工具；
   欄位契約見原型2 根目錄 _契約_專案合作主檔_20261006.md ---- */
var partners = [
 {id:'p02', name:'範例州立大學', contact:'Dr. Chen', country:'美國', type:'project',
  tenant:'TENANT-US-AZU', status:'啟用', from:'2027-02-01', to:'2027-05-31', createdAt:'2026-09-05',
  loungeQuota:{perStudentPerWeek:3, groupCap:8},
  videoTool:'teams', langs:['en','zh-TW']},
 {id:'p05', code:'DST-MY05', name:'大馬旅遊教育集團', contact:'Ahmad Faisal', country:'馬來西亞', type:'distributor',
  status:'啟用', from:'2025-06-01', to:'2027-05-31',
  /* 20261022 專案折讓價（方案id→價）放共用主檔，a05 建經銷訂單與 a20 經銷詳情讀同一份 */
  /* pk4 企業專案為顧問報價，經銷商議定每席價（20261022c 補，避免經銷訂單金額為 0） */
  discountPrices:{pk1:17500, pk2:8800, pk3:2000, pk4:12000},
  depositRate:20, distSettleCycle:'每季',
  rebateTiers:[{min:'0',max:'500,000',rate:'2'},{min:'500,001',max:'1,500,000',rate:'4'},{min:'1,500,001',max:'',rate:'6'}],
  langs:['en','zh-TW'], videoLicense:'tli'},
 {id:'p06', code:'DST-VN06', name:'越南遊學顧問公司', contact:'Nguyen Thi Lan', country:'越南', type:'distributor',
  status:'啟用', from:'2025-08-01', to:'2027-07-31',
  discountPrices:{pk1:18000, pk2:9000, pk4:11000},
  depositRate:15, distSettleCycle:'每年',
  rebateTiers:[{min:'0',max:'300,000',rate:'1.5'},{min:'300,001',max:'1,000,000',rate:'3'},{min:'1,000,001',max:'',rate:'5'}],
  langs:['en'], videoLicense:'tli'},
 {id:'p07', code:'DST-KR07', name:'韓國語言留學社', contact:'김민준', country:'韓國', type:'distributor',
  status:'啟用', from:'2026-01-01', to:'2027-12-31',
  discountPrices:{pk1:17000, pk3:1950},
  depositRate:25, distSettleCycle:'每月',
  rebateTiers:[{min:'0',max:'400,000',rate:'2'},{min:'400,001',max:'',rate:'4.5'}],
  langs:['en','zh-TW'], videoLicense:'tli'},
 {id:'p08', code:'REF-MEA08', name:'中東教育顧問公司', contact:'Fatima Al-Sayed', country:'阿聯', type:'agent',
  status:'啟用', from:'2025-03-01', to:'2027-02-28', commRate:10, validDays:60, langs:[], videoLicense:'tli'},
 {id:'p09', code:'REF-HKB09', name:'香港教育橋樑', contact:'陳曉明', country:'香港', type:'agent',
  status:'啟用', from:'2025-01-01', to:'2026-12-31', commRate:8, validDays:45, langs:[], videoLicense:'tli'},
 {id:'p10', code:'REF-EUR10', name:'歐洲文化交流協會', contact:'Hans Müller', country:'德國', type:'agent',
  status:'停用', from:'2024-10-01', to:'2026-09-30', commRate:12, validDays:90, langs:[], videoLicense:'tli'},
 {id:'p11', code:'DST-JP11', name:'環球遊學顧問', contact:'山田花子', country:'日本', type:'distributor',
  slug:'global-study', status:'啟用', from:'2026-01-01', to:'2028-12-31',
  depositRate:30, distSettleCycle:'年度',
  rebateTiers:[{min:'0',max:'1,000,000',rate:'3'},{min:'1,000,001',max:'3,000,000',rate:'5'},{min:'3,000,001',max:'',rate:'8'}],
  langs:['ja','zh-TW'], videoLicense:'tli'},
 {id:'p12', code:'REF-SEA07', name:'環宇教育顧問', contact:'張家瑜', country:'台灣', type:'agent',
  status:'啟用', from:'2026-01-01', to:'2027-12-31', commRate:10, validDays:90, langs:[], videoLicense:'tli'},
];

/* ---- 12. 組織客戶（來源 a19「組織客戶」；只收企業，type 一律 'general'。
   學校類夥伴走 a20「合作夥伴管理」的專案合作型態，不放在這裡）---- */
var orgCustomers = [
 {id:'ent0', name:'和霖科技股份有限公司', type:'general', code:'HELIN', sourceType:'direct', sourceUnitId:'tli'},
 {id:'ent1', name:'北辰精密工業股份有限公司', type:'general', code:'BEICHEN', sourceType:'agent', sourceUnitId:'p08'},
 {id:'ent2', name:'裕發國際貿易有限公司', type:'general', code:'YUFA', sourceType:'agent', sourceUnitId:'p12'},
 {id:'ent3', name:'安泰保經股份有限公司', type:'general', code:'ANTAI', sourceType:'distributor', sourceUnitId:'p05'},
 {id:'ent4', name:'瑞新金融顧問股份有限公司', type:'general', code:'RUIXIN', sourceType:'distributor', sourceUnitId:'p07'},
 {id:'ent6', name:'東岳生技股份有限公司', type:'general', code:'DONGYUE', sourceType:'direct', sourceUnitId:'tli'},
 {id:'ent7', name:'大西華國際物流股份有限公司', type:'general', code:'DAXIHUA', sourceType:'distributor', sourceUnitId:'p06'},
 {id:'ent8', name:'崇信會計師事務所', type:'general', code:'CHONGXIN', sourceType:'direct', sourceUnitId:'tli'},
 {id:'ent10', name:'立準工程顧問股份有限公司', type:'general', code:'LIZHUN', sourceType:'agent', sourceUnitId:'p08'},
 {id:'ent11', name:'翔宇航運股份有限公司', type:'general', code:'XIANGYU', sourceType:'project', sourceUnitId:'p02'},
 /* 20260928：移除原 ent12 學校類單位——它是合作夥伴（見 partners 的 p02），不該同時是組織客戶，
    合作資訊統一在「合作夥伴管理」a20 維護；原索引改補企業管理者角色（h00–h07，陳雅婷）示範租戶，
    合約明細（方案／期間／6,000 小時時數池／月結／負責顧問王大明）見 a19 該筆 ENT_TYPE_OVERRIDE 覆寫 */
 {id:'ent12', name:'範例半導體股份有限公司', type:'general', code:'FANLI', sourceType:'direct', sourceUnitId:'tli'}
];

/* ---- 12b. 學程（20261203 使用者指示新增；後台左側選單「學程管理」（課程管理上方，a02_products.html?view=programs）維護） ----
   分層：課程（只管學習內容）→ 學程（引入課程；設定授課型態、目標、特色、介紹）→ 銷售方案（a04；銷售期間、使用期限、班別）。
   學程不設效期，狀態＝草稿／已發佈／封存（20261214 使用者指示改與課程同一組，原製作中／發布／停用）；「已發佈」＝可被銷售方案引用，不等於對外販售，上下架只用在銷售方案（使用者 2026-12-03）。
   上課方式、班型、稅別都在課程管理設定，學程不設（使用者 2026-12-03 先搬到學程、後改回課程）。
   官網賣什麼看方案、介紹內容取自學程（使用者 2026-12-03）。
   示範資料以「職場與生活華語（一）」為例（使用者指示）；目標、特色、介紹文字取自客戶 xlsx「總體目標」頁（同 a02 seed_wl1）；其餘欄位為示意。 */
var PROGRAM_STATUSES = ['草稿', '已發佈', '封存'];
/* 20261203 使用者指示：學程的名稱、介紹、學習目標、學習特色都要設定五個語系（繁中 zh、簡中 cn、英文 en、日文 ja、德文 de），要在官網顯示的語系都要填。
   沒填的語系前台改顯示英文（同 a02 其他產品的回退語系規則）。示範資料只有繁中與英文（取自客戶 xlsx「總體目標」頁），其餘語系沒有依據，留白，不自行翻譯。
   name＝繁中名稱的鏡像字串（列表、搜尋、其他頁面沿用）；names 是五語系名稱。 */
var PROGRAM_LOCALES = ['zh', 'cn', 'en', 'ja', 'de'];
function programL5(o) { var r = {}; PROGRAM_LOCALES.forEach(function (l) { r[l] = (o && o[l]) || ''; }); return r; }
/* 取某語系文字；沒填就回退英文，再回退繁中 */
function programText(obj, loc) { return (obj && (obj[loc || 'zh'] || obj.en || obj.zh)) || ''; }
/* 後台元件語系 id → 學程語系鍵（前台 zh-TW／zh-CN） */
function programLocKey(lang) { return lang === 'zh-TW' ? 'zh' : (lang === 'zh-CN' ? 'cn' : (lang || 'zh')); }
/* 課程本身的資料在 a02 頁面內（預約／活動由 a02 自行建立），這裡只放別頁要顯示名稱時用的對照 */
var programCourseExtra = {
 seed_wl1: {code:'AP-0038', name:'職場與生活華語（一）', nameEn:'Mandarin for Work & Life I', classType:'團體班'}
};
var programs = [
 {id:'pg1', code:'PG-0001', status:'已發佈',
  name:'職場與生活華語（一）',
  names:programL5({zh:'職場與生活華語（一）', en:'Mandarin for Work & Life I'}),
  /* 20261215 使用者指示：學程包含兩門課程，介紹、學習目標、學習特色不要和課程「職場與生活華語（一）」一樣，改成兩門課合起來的寫法（AI 依原型資料擬的範例，非客戶文案）。
     依據：班級課 20 堂、零基礎到 CEFR A1（客戶 xlsx「總體目標」頁／W01–W20 課綱）；Mandarin Lounge 30 分鐘、6–10 人、TLI 中心教師帶領、有每週額度（docs/glossary.md）。英文同為 AI 擬稿，簡中／日文／德文仍留白 */
  courseIds:['seed_wl1','skuC09'],   /* 20261203 使用者指示：再包一個 Mandarin Lounge 課程；選中文 Mandarin Lounge（會員權益）是推論（學程是華語），另有 skuC10、p_chat02，待確認 */
  intro:programL5({zh:'<p>包含兩門課程：「職場與生活華語（一）」學期班共 20 堂，帶零基礎學員學到 CEFR A1 程度；另外搭配 Mandarin Lounge 線上口說場次，由 TLI 中心教師帶 6–10 人小組，每場 30 分鐘，讓學員在課堂外多練習開口。</p>',
    en:'<p>This program combines two courses. The Mandarin for Work & Life I class runs for 20 lessons and takes beginners to CEFR A1. Mandarin Lounge adds 30-minute online speaking sessions, where a TLI teacher leads small groups of 6–10, so learners get more speaking practice outside class.</p>'}),
  goal:programL5({zh:'<ul><li>完成 20 堂學期班課程，達到 CEFR A1 程度</li><li>把課堂學到的詞彙與句型，帶到 Mandarin Lounge 實際開口使用</li><li>能用華語應付工作與生活中的簡單對話</li></ul>',
    en:'<ul><li>Complete the 20-lesson class and reach CEFR A1</li><li>Use the vocabulary and sentence patterns from class in Mandarin Lounge conversations</li><li>Handle simple conversations at work and in daily life in Mandarin</li></ul>'}),
  feat:programL5({zh:'<ul><li><b>上課加口說練習：</b>學期班學內容，Mandarin Lounge 練開口</li><li><b>小組口說：</b>Lounge 每場 6–10 人，由 TLI 中心教師帶領</li><li><b>自己選場次：</b>依每週額度預約 Lounge 場次</li></ul>',
    en:'<ul><li><b>Class plus Speaking Practice:</b> Learn in class, practise speaking in Mandarin Lounge</li><li><b>Small-Group Speaking:</b> 6–10 learners per Lounge session, led by a TLI teacher</li><li><b>Choose Your Sessions:</b> Book Lounge sessions within your weekly allowance</li></ul>'}),
  updatedAt:'2026-12-03T09:00:00.000Z'},
 {id:'pg2', code:'PG-0002', status:'草稿',
  name:'職場與生活華語（二）（示意）',
  names:programL5({zh:'職場與生活華語（二）（示意）', en:'Mandarin for Work & Life II (sample)'}),
  courseIds:[],
  intro:programL5(), goal:programL5(), feat:programL5(),
  updatedAt:'2026-12-03T09:10:00.000Z'}
];
function programById(id) { return programs.filter(function (p) { return p.id === id; })[0] || null; }
/* 某個程式（課程）被哪些學程引用 */
function programsOfCourse(courseId) { return programs.filter(function (p) { return (p.courseIds || []).indexOf(courseId) >= 0; }); }
/* 學程引入的課程中，有哪些班型（班型在課程設定；示範課程 seed_wl1 取 programCourseExtra） */
function programClassTypes(pg) {
  var out = [];
  ((pg && pg.courseIds) || []).forEach(function (id) {
    var x = programCourseExtra[id], ct = x ? x.classType : null;
    if (!x) { var pr = (typeof products !== 'undefined' ? products : []).filter(function (q) { return q.id === id; })[0]; ct = pr ? pr.classType : null; }
    if (ct && out.indexOf(ct) < 0) out.push(ct);
  });
  return out;
}
function programCourseLabel(courseId) {
  var x = programCourseExtra[courseId]; if (x) return x.name + '（' + x.code + '）';
  var pr = (typeof products !== 'undefined' ? products : []).filter(function (q) { return q.id === courseId; })[0];
  return pr ? pr.name + '（' + pr.code + '）' : courseId;
}

/* ---- 13. 銷售方案（來源 a04「銷售方案設定」，直接沿用原始欄位，包含折扣、優惠碼、班表、專案報價等） ---- */
var packages = [
 {id:'pk1', name:'中文一對一線上課 20 堂方案', type:'pkg', nameEn:'', nameJa:'', desc:'',
  salesMode:'direct', requireLogin:true,
  courseTypes:['一對一'],
  items:[{sku:'skuC01',qty:20}],
  audiences:['C','BIP'], prices:{C:20000,BIP:19000}, consultantQuote:{},
  discountRules:[
    {id:'dr_pk1_1', name:'新生首購折扣', kind:'pct', value:5, audiences:['C','BIP'], valuesByAud:{C:8,BIP:5}, periodStart:'2026-09-01', periodEnd:'2026-10-31', stackable:false, status:'上架'}
  ],
  promoCodes:[
    {id:'pc_pk1_1', code:'WELCOME10', kind:'pct', value:10, audiences:['C'], scope:'all', periodStart:'2026-09-01', periodEnd:'2026-12-31', maxTotalUses:100, maxPerUser:1, maxDiscountAmount:2000, minSpend:0, status:'上架', usageCount:12, lastUsed:'2026-08-15'}
  ],
  channel:['公開網站','顧問建訂單'], periodStart:'2026-09-01', periodEnd:'2027-02-28',
  schedule:null,
  creditRule:{type:'once', totalQty:20},
  status:'上架'},
 {id:'pk2', name:'中文彈性團體直播班 一期方案', type:'pkg', nameEn:'', nameJa:'', desc:'',
  salesMode:'direct', requireLogin:true,
  items:[{sku:'skuC03',qty:1},{sku:'skuC09',qty:1}],
  audiences:['B','G','C','BIP'], prices:{B:9800,G:9500,C:10800,BIP:10200}, consultantQuote:{B:true,G:false},
  discountRules:[
    {id:'dr_pk2_1', name:'開學早鳥優惠', kind:'pct', value:5, audiences:['B','G','C','BIP'], valuesByAud:{}, periodStart:'2026-09-01', periodEnd:'2026-09-30', stackable:true, status:'上架'}
  ],
  promoCodes:[
    {id:'pc_pk2_1', code:'OPENFALL', kind:'pct', value:5, audiences:['B','G','C','BIP'], scope:'this', periodStart:'2026-09-01', periodEnd:'2027-01-31', maxTotalUses:200, maxPerUser:1, maxDiscountAmount:0, minSpend:0, status:'上架', usageCount:36, lastUsed:'2026-08-20'}
  ],
  channel:['公開網站','顧問建訂單','企業專案'], periodStart:'2026-09-01', periodEnd:'2027-01-31',
  schedule:{weekdays:['二','四'], time:'19:30', weeks:8, capacity:15},
  creditRule:{type:'once', totalQty:16},
  status:'上架'},
 {id:'pk3', name:'自學影音課程包（中文基礎）方案', type:'pkg', nameEn:'', nameJa:'', desc:'',
  salesMode:'direct', requireLogin:true,
  courseTypes:['自學影音'],
  items:[{sku:'skuC05',qty:1}],
  audiences:['C','BIP'], prices:{C:2400,BIP:2200}, consultantQuote:{},
  discountRules:[], promoCodes:[],
  channel:['公開網站'], periodStart:'', periodEnd:'',
  schedule:null,
  creditRule:{type:'once', totalQty:1},
  status:'上架'},
 {id:'pk4', name:'企業華語線上培訓方案（企業專案）', type:'pkg', nameEn:'', nameJa:'', desc:'',
  salesMode:'advisor', requireLogin:false,
  courseTypes:['團體直播'],
  items:[{sku:'skuC07',qty:1}],
  audiences:['B','G'], prices:{}, consultantQuote:{B:true,G:true},
  discountRules:[], promoCodes:[],
  channel:['企業專案'], periodStart:'', periodEnd:'',
  schedule:{weekdays:['六'], time:'09:00', weeks:8, capacity:20},
  creditRule:{type:'once', totalQty:0},
  status:'下架'},
 {id:'pk5', name:'中文一對一 30 堂＋教材＋註冊費', type:'pkg', nameEn:'', nameJa:'', desc:'',
  salesMode:'direct', requireLogin:true,
  courseTypes:['一對一'],
  items:[{sku:'sku01',qty:30},{sku:'sku03',qty:1},{sku:'sku04',qty:1}],
  audiences:['C','BIP'], prices:{C:32000,BIP:30500}, consultantQuote:{},
  discountRules:[], promoCodes:[],
  channel:['公開網站','顧問建訂單'], periodStart:'2026-09-01', periodEnd:'2027-02-28',
  schedule:null,
  creditRule:{type:'once', totalQty:30},
  status:'上架'},
 {id:'pk6', name:'學期班 Lv.5–8 一期方案', type:'pkg', nameEn:'', nameJa:'', desc:'',
  salesMode:'direct', requireLogin:true,
  courseTypes:[],
  items:[{sku:'sku02',qty:1},{sku:'sku03',qty:1},{sku:'sku04',qty:1}],
  audiences:['B','G','C','BIP'], prices:{B:34000,G:33500,C:36000,BIP:35000}, consultantQuote:{B:true,G:false},
  discountRules:[
    {id:'dr_pk6_1', name:'開學早鳥優惠', kind:'pct', value:5, audiences:['B','G','C','BIP'], valuesByAud:{B:5,G:8,C:5,BIP:5}, periodStart:'2026-09-01', periodEnd:'2026-09-30', stackable:true, status:'上架'}
  ],
  promoCodes:[
    {id:'pc_pk6_1', code:'OPENFALL', kind:'pct', value:5, audiences:['B','G','C','BIP'], scope:'this', periodStart:'2026-09-01', periodEnd:'2027-01-31', maxTotalUses:200, maxPerUser:1, maxDiscountAmount:0, minSpend:0, status:'上架', usageCount:36, lastUsed:'2026-08-20'}
  ],
  channel:['公開網站','顧問建訂單','企業專案'], periodStart:'2026-09-01', periodEnd:'2027-01-31',
  schedule:null,
  creditRule:{type:'once', totalQty:32},
  status:'上架'},
 /* 20261203 使用者指示：以「職場與生活華語（一）」為例的示範方案。方案引用學程（programId），課程由學程帶出；
    班別（sessions）放在方案：同一學程不同日期的班別拆成不同方案，只有時段不同就同一方案多班別（暫用 SA 建議，尚未向客戶確認）。
    價格、報名期間、使用期限為示意；班別時段取自學員端班級課示意（Section B 週三 09:00–12:00、2027-02-03 起、共 20 週：使用者 2026-11-25 指示；名額 30＝a02 該課程 cap）；
    第二個班別（週四 13:00–16:00）為示意。 */
 {id:'pk7', name:'職場與生活華語（一）學期班 2027 春季（示意）', type:'pkg', nameEn:'Mandarin for Work & Life I, Spring 2027 (sample)', nameJa:'', desc:'示意方案：引用「職場與生活華語（一）」產品，同一方案底下開不同時段的班別。' /* 20261215 使用者指示：後台「學程」改稱「產品」 */,
  salesMode:'advisor', requireLogin:true,
  programId:'pg1',
  courseTypes:[], items:[], price:null, currency:'NTD',
  discountRules:[], promoCodes:[],
  channel:['公開網站'], periodStart:'2026-12-15', periodEnd:'2027-01-31',
  usagePeriod:{value:6, unit:'月'},
  sessions:[
   {id:'se1', name:'週三上午班（Section B）', weekdays:['三'], start:'09:00', end:'12:00', first:'2027-02-03', weeks:20, capacity:30},
   {id:'se2', name:'週四下午班（示意）', weekdays:['四'], start:'13:00', end:'16:00', first:'2027-02-04', weeks:20, capacity:30}
  ],
  schedule:null,
  creditRule:{type:'once', totalQty:0},
  status:'上架'}
];

/* ---- 14. 專案（來源 a21「專案設定」） ---- */
var projects = [
 {code:'PRJ-B2C-TW', name:'個人線上課．台灣直營', market:'台灣', status:'已上線', from:'2026-01-01', to:'2026-12-31', version:'v3', tpl:'tpl-b2c',
  sell:{categories:['cat-1on1'], items:['pkgself-01']}, openRange:false, /* 20260928 移除殘留舊方案 id pkgself-02（packages 主檔無對應項目，LEGACY_PACKAGE_MAP 也未收錄） */
  channels:{direct:true,project:false,distributor:false,agent:false}, partners:[],
  rulesOnline:{leave:'標準線上規則', makeup:'可補課＋提供回放', validity:'每月重置', refund:'可退費可轉讓', approval:'學員自主'},
  rulesOffline:{leave:'標準實體規則', makeup:'僅可補課，無回放', validity:'一次性（效期到即失效）', refund:'只可轉讓不可退費', approval:'學員自主'},
  brandExposure:'整個掛TLI', domain:'connect.tli.com.tw', sender:'TLI Connect 台灣'},
 {code:'PRJ-ENT-JP', name:'企業培訓．日本（直營＋代理介紹）', market:'日本', status:'已上線', from:'2026-04-01', to:'2027-03-31', version:'v2', tpl:'tpl-ent',
  sell:{categories:[], items:['pkggroup-02']}, openRange:false,
  channels:{direct:true,project:false,distributor:false,agent:true}, partners:['中東教育顧問公司'],
  rulesOnline:{leave:'寬鬆規則（企業合約）', makeup:'可補課＋提供回放', validity:'依堂數門檻延展', refund:'只可轉讓不可退費', approval:'HR／機構管理者核准'},
  rulesOffline:{leave:'寬鬆規則（企業合約）', makeup:'僅提供回放', validity:'依堂數門檻延展', refund:'不可退費不可轉讓', approval:'HR／機構管理者核准'},
  brandExposure:'整個掛TLI', domain:'enterprise.tli.com.tw', sender:'TLI 企業培訓服務'},
 {code:'PRJ-EDU-AZU', name:'Gateway 專案合作．美國 範例州立大學', market:'美國', status:'草稿', from:'2027-02-01', to:'2027-05-31', version:'v1', tpl:'tpl-edu',
  sell:{categories:[], items:[], productIds:['skuC05','skuC10']}, openRange:false,
  channels:{direct:false,project:true,distributor:false,agent:false}, partners:['範例州立大學'],
  rulesOnline:{leave:'標準線上規則', makeup:'僅可補課，無回放', validity:'一次性（效期到即失效）', refund:'不可退費不可轉讓', approval:'僅能改期不能取消'},
  rulesOffline:{leave:'標準實體規則', makeup:'不可補課不提供回放', validity:'一次性（效期到即失效）', refund:'不可退費不可轉讓', approval:'僅能改期不能取消'},
  brandExposure:'整個掛TLI', domain:'gateway.tli.com.tw', sender:'TLI Gateway'},
 {code:'PRJ-RESELL-SEA', name:'個人線上課．東南亞經銷', market:'東南亞', status:'草稿', from:'2026-10-01', to:'2027-09-30', version:'v1', tpl:'tpl-resell',
  sell:{categories:[], items:['pkg1on1-01','pkggroup-01']}, openRange:false,
  channels:{direct:false,project:false,distributor:true,agent:false}, partners:['大馬旅遊教育集團'],
  rulesOnline:{leave:'標準線上規則', makeup:'可補課＋提供回放', validity:'每月重置', refund:'可退費可轉讓', approval:'學員自主'},
  rulesOffline:{leave:'標準實體規則', makeup:'僅可補課，無回放', validity:'一次性（效期到即失效）', refund:'只可轉讓不可退費', approval:'學員自主'},
  brandExposure:'完全不露出', domain:'（由經銷商自有通路銷售，無獨立網域）', sender:'（由經銷商自有品牌發送）'}
];

/* ---- 15. 教學影片庫（20260930 新增，來源 a03「產品詳情」CONTENT_VIDEOS；供自學課程單元挑選教學影片用。
   欄位刻意精簡，只留單元挑選需要的部分；a18「資源庫」影片庫本身有更完整的管理欄位（狀態／標籤／來源等），
   兩邊示範資料的影片主題彼此對應但非同一份，正式串接時建議合併為一份 ---- */
var videoLibrary = [
 {id:'cv1', name:'機場入境情境教學', en:'Airport Arrival Scenario Lesson', platform:'Vimeo', duration:'6:20'},
 {id:'cv2', name:'校園生活會話教學', en:'Campus Life Conversation Lesson', platform:'CloudFront', duration:'7:05'},
 {id:'cv3', name:'商務會議開場教學', en:'Business Meeting Opening Lesson', platform:'Vimeo', duration:'6:45'},
 {id:'cv4', name:'電話聯繫用語教學', en:'Phone Contact Phrases Lesson', platform:'Vimeo', duration:'5:50'},
 {id:'cv5', name:'Email 商務書信教學', en:'Business Email Writing Lesson', platform:'Vimeo', duration:'6:10'},
 {id:'cv6', name:'產品簡報練習教學', en:'Product Presentation Practice Lesson', platform:'CloudFront', duration:'7:30'},
 {id:'cv7', name:'價格協商情境教學', en:'Price Negotiation Scenario Lesson', platform:'Vimeo', duration:'6:55'},
 {id:'cv8', name:'期中口說總複習教學', en:'Midterm Speaking Review Lesson', platform:'Vimeo', duration:'8:10'}
];

/* ---- 16. 測驗庫（20260930 新增，來源 a03「產品詳情」CONTENT_QUIZZES；供自學課程單元挑選單元測驗用，
   source：'self' 平台自建／'wordwall' 外部 Wordwall 資源 ---- */
var quizzes = [
 /* 20261216 使用者指示：影音課程改照「職場與生活華語（一）」11 個 Lesson，單元測驗名稱同步（題目仍為示意，沿用舊題號） */
 {id:'qz_u1', name:'L0 禮貌問候・單元測驗', en:'L0 Greetings and Polite Expressions · Unit Quiz', source:'self'},
 {id:'qz_u2', name:'L1 自我介紹・單元測驗', en:'L1 Self-Introduction · Unit Quiz', source:'self'},
 {id:'qz_u3', name:'L2 請給我會議連結・單元測驗', en:'L2 Please Send Me the Meeting Link · Unit Quiz', source:'self'},
 {id:'qz_u4', name:'L3 我今天不舒服・單元測驗', en:'L3 I Don’t Feel Well Today · Unit Quiz', source:'self'},
 {id:'qz_u5', name:'L4 這個蛋糕多少錢？・單元測驗', en:'L4 How Much Is This Cake? · Unit Quiz', source:'self'},
 {id:'qz_u6', name:'L5 這台電腦是公司的・單元測驗', en:'L5 This Computer Belongs to the Company · Unit Quiz', source:'self'},
 {id:'qz_u7', name:'L6 工作與生活・單元測驗', en:'L6 Work and Life · Unit Quiz', source:'self'},
 {id:'qz_u8', name:'L7 我的房間在二樓・單元測驗', en:'L7 My Room Is on the Second Floor · Unit Quiz', source:'self'},
 {id:'qz_u9', name:'L8 明天下午三點可以嗎？・單元測驗', en:'L8 Would tomorrow at 3:00 PM work for you? · Unit Quiz', source:'self'},
 {id:'qz_u10', name:'L9 從公司到銀行怎麼去？・單元測驗', en:'L9 How Do I Get from the Company to the Bank? · Unit Quiz', source:'self'},
 {id:'qz_u11', name:'L10 我昨天在公司受傷了・單元測驗', en:'L10 I Was Injured at Work Yesterday · Unit Quiz', source:'self'},
 {id:'qz_w02', name:'自我介紹・課次測驗', en:'自我介紹・課次測驗', source:'self'},   /* 20261126 實體課單元測驗（onsiteSyllabus）；英文名稱未提供 */
 {id:'qz_w03', name:'請給我會議連結（上）・單元測驗', en:'請給我會議連結（上）・單元測驗', source:'self'},
 {id:'qz_w06', name:'我今天不舒服（下）・單元測驗', en:'我今天不舒服（下）・單元測驗', source:'self'},   /* 20261215 使用者指示：學員端單元考加一份有倒數的範例（第 6 堂）；題目尚未提供，沿用示範題；英文名稱未提供 */
 {id:'qz_ww01', name:'機場情境互動練習（Wordwall・配對遊戲）', en:'Airport Scenario Interactive Practice (Wordwall · Matching Game)', source:'wordwall'},
 {id:'qz_ww02', name:'商務會話綜合練習（Wordwall・隨機轉盤）', en:'Business Conversation Practice (Wordwall · Random Wheel)', source:'wordwall'}
];

/* ---- 16a. 檢定測驗（2026-11-26 使用者要求新增；銷售方案「檢定測驗」頁籤用）
   kind：'模擬考'＝測驗管理（a22）類型「模擬考」；'標準化語言能力測驗'＝TLI CPT（a29，正式檢定考，需「TLI CPT」權限）。
   名稱為示意資料，與 a22／a29 的 QUIZZES 同步；只有已發布的可被方案選用。 */
var certExams = [
 {id:'qz_mock01', name:'中文模擬考 第 1 回（示意）', kind:'模擬考', status:'已發布'},
 {id:'qz_mock02', name:'中文模擬考 第 2 回（示意）', kind:'模擬考', status:'已發布'},
 {id:'qz_cpt01', name:'TLI CPT 標準化語言能力測驗 第 1 回（示意）', kind:'標準化語言能力測驗', status:'已發布'},
 {id:'qz_cpt02', name:'TLI CPT 標準化語言能力測驗 第 2 回（示意・草稿）', kind:'標準化語言能力測驗', status:'草稿'}
];

/* ---- 16b. 自學課程章節結構（20261110 新增）
   依客戶 Connect 2.0 規格書 4.4 §2-1～2-3：課程 › 章（Lesson）› 節（Section）› 項目（Item），一個項目引用一筆素材；
   「第 N 章」「N-N」是系統標示，不是資料欄位；進度以項目為最小單位往上彙總。
   後台 a03「課程內容」與會員區自學課程（專案合作 _project_learning.js）讀同一份，前後台章節一致。
   項目類型沿用 4.1 素材六類：圖片／影片／音頻／教材／作業／測驗。
   章層的 quizId／passCondition 是 a03 既有的「單元測驗＋通過條件」設定（使用者 2026-11-10 決定先不動），前台目前不顯示測驗。
   20261216 使用者指示：影音課程補一份單元測驗範例——只有 L0 禮貌問候綁單元測驗（qz_u1，通過條件「影片看完＋測驗及格」），前台影音學習顯示並可作答；L1～L10 改為未綁定、看完影片即可（原本 L0～L10 都綁 qz_u1～qz_u11）。
   章節名稱、時長、頁數皆為示範資料。 ---- */
var selfPacedItemTypes = [
 {id:'image',    zh:'圖片', en:'Image'},
 {id:'video',    zh:'影片', en:'Video'},
 {id:'audio',    zh:'音頻', en:'Audio'},
 {id:'material', zh:'教材', en:'Material'},
 {id:'homework', zh:'作業', en:'Homework'},
 {id:'quiz',     zh:'測驗', en:'Quiz'}
];
var SELF_PACED_OUTLINE_SRC = {
 skuC05: [  /* 20261216 使用者指示（1215 會議）：影音課程範例改照學期班「職場與生活華語（一）」的章節，只是教材是影音。
     一個 Lesson 一章（L0～L10 共 11 章）；L2～L10 分上、下兩節，L0、L1 各一節，共 20 節＝學期班 W01～W20（第三欄為對應週次，供學期班課堂連回影音、講義學習重點用）。
     章名直接帶 Lesson 代號（前台不再自動加「第 n 單元」，使用者 12/16 同意方案 A）；英文取共用主檔 onsiteWl1Rows。舊範例（8 章：發音與聲調…）見 .bak_20261216 */
  ['L0 禮貌問候','L0 Greetings and Polite Expressions',[['禮貌問候','Greetings and Polite Expressions','W01']]],
  ['L1 自我介紹','L1 Self-Introduction',[['自我介紹','Self-Introduction','W02']]],
  ['L2 請給我會議連結','L2 Please Send Me the Meeting Link',[['請給我會議連結（上）','Please Send Me the Meeting Link (Part 1)','W03'],['請給我會議連結（下）','Please Send Me the Meeting Link (Part 2)','W04']]],
  ['L3 我今天不舒服','L3 I Don’t Feel Well Today',[['我今天不舒服（上）','I Don’t Feel Well Today (Part 1)','W05'],['我今天不舒服（下）','I Don’t Feel Well Today (Part 2)','W06']]],
  ['L4 這個蛋糕多少錢？','L4 How Much Is This Cake?',[['這個蛋糕多少錢？（上）','How Much Is This Cake? (Part 1)','W07'],['這個蛋糕多少錢？（下）','How Much Is This Cake? (Part 2)','W08']]],
  ['L5 這台電腦是公司的','L5 This Computer Belongs to the Company',[['這台電腦是公司的（上）','This Computer Belongs to the Company (Part 1)','W09'],['這台電腦是公司的（下）','This Computer Belongs to the Company (Part 2)','W10']]],
  ['L6 工作與生活','L6 Work and Life',[['工作與生活（上）','Work and Life (Part 1)','W11'],['工作與生活（下）','Work and Life (Part 2)','W12']]],
  ['L7 我的房間在二樓','L7 My Room Is on the Second Floor',[['我的房間在二樓（上）','My Room Is on the Second Floor (Part 1)','W13'],['我的房間在二樓（下）','My Room Is on the Second Floor (Part 2)','W14']]],
  ['L8 明天下午三點可以嗎？','L8 Would tomorrow at 3:00 PM work for you?',[['明天下午三點可以嗎？（上）','Would tomorrow at 3:00 PM work for you? (Part 1)','W15'],['明天下午三點可以嗎？（下）','Would tomorrow at 3:00 PM work for you? (Part 2)','W16']]],
  ['L9 從公司到銀行怎麼去？','L9 How Do I Get from the Company to the Bank?',[['從公司到銀行怎麼去？（上）','How Do I Get from the Company to the Bank? (Part 1)','W17'],['從公司到銀行怎麼去？（下）','How Do I Get from the Company to the Bank? (Part 2)','W18']]],
  ['L10 我昨天在公司受傷了','L10 I Was Injured at Work Yesterday',[['我昨天在公司受傷了（上）','I Was Injured at Work Yesterday (Part 1)','W19'],['我昨天在公司受傷了（下）','I Was Injured at Work Yesterday (Part 2)','W20']]]
 ]
};
/* 展開成完整四層物件：每節示範兩個項目（教學影片＋學習講義），影片時長沿用原會員區公式（5:00～7:29） */
function buildSelfPacedOutline(pid){
  var src = SELF_PACED_OUTLINE_SRC[pid];
  if (!src) return [];
  return src.map(function(c, ci){
    return {id:pid+'-c'+(ci+1), zh:c[0], en:c[1], status:'已發布', quizId:(ci===0 ? 'qz_u1' : ''), passCondition:(ci===0 ? 'both' : 'video'), /* 20261216 使用者指示：只有 L0 綁單元測驗（範例） */
      sections: c[2].map(function(s, si){
        var base = pid+'-'+(ci+1)+'-'+(si+1), sec = 300 + ((ci*41 + (si+1)*37) % 150);
        var fn = (s[2] ? s[2] : (ci+1)+'-'+(si+1))+' '+s[0];   /* 20261216：檔名改用對應週次（W01…） */
        return {id:base, zh:s[0], en:s[1], wk:s[2] || '', items:[
          {id:base+'-v', type:'video', zh:'教學影片', en:'Teaching video', asset:fn+'.mp4', durSec:sec, preview:(ci===0 && si===0)},
          {id:base+'-m', type:'material', zh:'學習講義', en:'Study handout', asset:fn+' 講義.pdf', pages:2 + ((ci+si)%3), preview:false}
        ]};
      })
    };
  });
}
var selfPacedOutlines = { skuC05: buildSelfPacedOutline('skuC05') };
/* 產品封面（20261110 新增，客戶 4.4 SS-C6）：桌機版 16:9、手機版 4:5 各一張；個別產品未設定（products[].coverDesktop／coverMobile）時，
   帶入「產品類型預設圖」，不得空白或破圖。正式預設圖未到位前，系統先產生暫代圖——這裡以 SVG 產生，標示類型名稱。 */
function productTypeCover(categoryId, variant){
  var cat = (productCategories.filter(function(c){ return c.id === categoryId; })[0] || {}).name || '課程';
  var m = variant === 'mobile', w = m ? 108 : 160, h = m ? 135 : 90, cx = w / 2, cy = h / 2 - (m ? 10 : 6);
  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B4E8C"/><stop offset="1" stop-color="#0F2F57"/></linearGradient></defs>' +
    '<rect width="'+w+'" height="'+h+'" fill="url(#g)"/><circle cx="'+(w-14)+'" cy="14" r="26" fill="#ffffff" fill-opacity=".06"/>' +
    '<g transform="translate('+(cx-14)+' '+(cy-11)+')" fill="none" stroke="#F2C94C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 3h8a5 5 0 015 5v14a4 4 0 00-4-4H1z"/><path d="M27 3h-8a5 5 0 00-5 5v14a4 4 0 014-4h9z"/></g>' +
    '<text x="'+cx+'" y="'+(cy+(m?28:24))+'" text-anchor="middle" font-family="sans-serif" font-size="'+(m?10:9)+'" font-weight="700" fill="#ffffff">'+cat+'</text>' +
    '<text x="'+cx+'" y="'+(cy+(m?40:34))+'" text-anchor="middle" font-family="sans-serif" font-size="6" fill="#C7D7EE">類型預設封面</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
function productCover(productId, variant){
  var p = products.filter(function(x){ return x.id === productId; })[0];
  var own = p && (variant === 'mobile' ? p.coverMobile : p.coverDesktop);
  return own || productTypeCover(p ? p.categoryId : 'c_selfpace', variant);
}
/* 課程層「教材資源」（20261110 新增，客戶 4.4 §2-5）：不在章節學習路徑上、不計入學習進度與完課。
   兩種來源同一份清單、共同排序：kind:'book' 掛載 4.8 教材（引用 materialBooks 的 id，前台標題沿用教材本身；版本由學生在前台選）；
   kind:'asset' 從資源庫取用素材（type：image／video／audio／material；20261110 起資源庫為四類，material＝文件庫，舊的 homework／quiz 也對應文件庫），
   另設這筆引用的前台標題 zh／en，素材名稱 asset 只供後台辨識。示範資料。 */
var selfPacedResources = {
 skuC05: [
  {id:'skuC05-r1', kind:'book', bookId:'bk1'},
  {id:'skuC05-r2', kind:'asset', type:'audio', asset:'四聲練習音檔', zh:'四聲跟讀練習（全課共用）', en:'Four-tone practice (whole course)'},
  {id:'skuC05-r3', kind:'asset', type:'material', asset:'量詞與語法手冊', zh:'量詞與語法速查', en:'Measure words & grammar quick reference'}
 ]
};

/* ---- 17. 組合包（20260930 新增，來源 a04「銷售方案設定」BUNDLES；供 a04／a08 對應組合包促銷下拉共用） ---- */
var bundles = [
 {id:'bd1', name:'新生開學組合', en:'New Student Back-to-School Bundle', type:'bundle', salesMode:'direct', packages:['pk1','pk2'], discountPct:10, channel:['公開網站'], periodStart:'2026-09-01', periodEnd:'2027-02-28', status:'上架'},
 {id:'bd2', name:'企業培訓組合（不顯示於前台）', en:'Corporate Training Bundle (Not Shown on Storefront)', type:'bundle', salesMode:'advisor', packages:['pk4','pk2'], discountPct:15, channel:['企業專案'], periodStart:'', periodEnd:'', status:'上架'}
];

/* ---- 18. 顧問／業務人員（20260930 新增，來源顧問工作台 c08「詢問管理」示範資料；
   20260930 c05／c08 已改讀本集合：fAdvisor／batchAdvisor／reassignSel（c08）與
   payModalWay／payEditWay（c05，見下方 19. 收款方式集合，非本集合） ---- */
var advisors = [
 {id:'adv1', name:'王大明', en:'Wang Da-Ming', campus:'羅斯福校區'},
 {id:'adv2', name:'林顧問', en:'Advisor Lin', campus:'士林校區'},
 {id:'adv3', name:'陳顧問', en:'Advisor Chen', campus:'台中校區'}
];

/* ---- 19. 收款方式（20260930 新增，來源顧問工作台 c05「訂單詳情」示範資料；
   管理後台 a23「金流／收單設定」目前只有 POS 收單機清單，沒有獨立的收款方式集合，
   故本集合以 c05 既有 PAY_WAYS／PAY_WAY_EN 為準整理。availableForNew：登記新收款
   （payModalWay）只開放常用方式；既有收款紀錄（payEditWay）可選到全部方式 ---- */
var paymentMethods = [
 {id:'wire', name:'匯款', en:'Wire Transfer', availableForNew:true, enabled:true},
 {id:'card', name:'信用卡', en:'Credit Card', availableForNew:true, enabled:true},
 {id:'cash', name:'現金', en:'Cash', availableForNew:true, enabled:true},
 {id:'linepay', name:'LinePay', en:'LinePay', availableForNew:true, enabled:true},
 {id:'newebpay', name:'藍新付款連結', en:'NewebPay Payment Link', availableForNew:false, enabled:true},
 {id:'stripe', name:'Stripe（海外學生）', en:'Stripe (Overseas Students)', availableForNew:false, enabled:true},
 {id:'posterm', name:'現場刷卡機', en:'On-site Card Terminal', availableForNew:false, enabled:true}
];

/* ---- 19. 會員學習主題（20260930 新增；三個會員頁情境各自的挑選清單彼此獨立，用子物件分組。
   chatTopics 僅提供 m14 下拉選項與翻譯，主題詳細教材（等級／簡介／討論題綱／帶領老師）
   仍在各頁本地 TOPIC_INFO 維護，正式串接時建議與本集合合併 ---- */
var learningTopics = {
  requestCourses: [
   {id:'individual-conversation', name:'中文一對一－會話進階', en:'1-on-1 Mandarin — Advanced Conversation'},
   {id:'individual-listening', name:'中文一對一－聽力加強', en:'1-on-1 Mandarin — Listening Practice'}
  ],
  selfPacedFocus: [
   {id:'發音', name:'發音', en:'Pronunciation'},
   {id:'商務', name:'商務', en:'Business'},
   {id:'生活', name:'生活', en:'Daily Life'},
   {id:'文化', name:'文化', en:'Culture'},
   {id:'寫作', name:'寫作', en:'Writing'},
   {id:'聽力', name:'聽力', en:'Listening'}
  ],
  chatTopics: [
   {id:'日常對話練習', name:'日常對話練習', en:'Everyday Conversation Practice'},
   {id:'時事話題討論', name:'時事話題討論', en:'Current Events Discussion'},
   {id:'商務情境會話', name:'商務情境會話', en:'Business Scenario Conversation'},
   {id:'旅遊實用會話', name:'旅遊實用會話', en:'Practical Travel Conversation'},
   {id:'影視片段討論', name:'影視片段討論', en:'Film Clip Discussion'},
   {id:'文化觀察分享', name:'文化觀察分享', en:'Cultural Observation Sharing'}
  ]
};

/* ---- 20. 專案合作班級與名單（20261006 新增；a20 專案合作夥伴「班級與名單」分頁維護，教師端、會員區共用）
   projectClasses：{id, partnerId, projectCode, name, from, to, teacherRid（對應 projectRoster 中 role:'老師' 成員的 id）}
   projectRoster：{id, classId, name, email, role:'學生'|'老師', status:'未寄送'|'已寄開通信'|'連結已作廢'|'已啟用', sentAt, expiresAt（開通連結 14 天有效）, linkToken（目前有效連結版本）, activatedAt（開通時間）}
   頁面存檔至 localStorage（key 見契約檔），本集合為初始值 ---- */
/* 實體課課綱（20261126 使用者指示：後台「課程管理 › 預約 › 實體課」設定課程，班級課依序參照；同日補齊 W09–W20，共 20 門對應 20 堂，教師端與學員端教室頁同步）。
   依據：使用者 2026-11-25、11-26 提供的課綱截圖（週次、課次、課程主題、單元名稱、主要句型）。
   goal＝課綱表「核心目標」欄（W01–W20 皆取自使用者 11-26 提供的完整截圖）。
   英文名稱未提供，英文介面顯示同一中文。管理後台/a02_products.html 的實體課示範（AP-0018～AP-0037）由此產生。 */
/* quiz：單元測驗（20261126 使用者指示「第二、三課的單元先上單元測驗」；測驗在 a22 測驗管理，課程內容單元下掛一個測驗項目；學員在教室頁線上作答）。名稱依既有「…・單元測驗」格式。retake＝是否可重複作答（a22 建立測驗時設定，與 a22 QUIZZES 同步；隨堂測驗預設可重複刷題）。 */
/* 實體課單元測驗題目（20261126 使用者提供的題庫範例：題目、拼音、選項、答案、英文翻譯）。W02 自我介紹 5 題；W03 尚未提供題目。
   id 與 a22 測驗管理題庫（QUESTION_BANK q39–q43）一致；學員端 m11 作答時讀這裡。answer＝正確選項的索引。 */
var onsiteQuizQuestions = {
 qz_w02: [
  {id:'q39', text:'我______林。', pinyin:'Wǒ ______ Lín.', options:['是 shì','姓 xìng','叫 jiào'], answer:1, en:'My surname is Lin.'},
  {id:'q40', text:'你______什麼名字？', pinyin:'Nǐ _______ shénme míngzi?', options:['是 shì','姓 xìng','叫 jiào'], answer:2, en:'What is your name?'},
  {id:'q41', text:'王小姐______學生嗎？', pinyin:'Wáng xiǎojiě ______ xuéshēng ma?', options:['是 shì','姓 xìng','叫 jiào'], answer:0, en:'Is Miss Wang a student?'},
  {id:'q42', text:'______是我的太太和女兒。', pinyin:'______ shì wǒ de tàitai hé nǚ’ér.', options:['她 tā','他們 tāmen','她們 tāmen'], answer:2, en:'They (all female) are my wife and my daughter.'},
  {id:'q43', text:'他是王老師的______。', pinyin:'Tā shì Wáng lǎoshī de ______.', options:['學生 xuéshēng','工程師 gōngchéngshī','媽媽 māma'], answer:0, en:'He is Teacher Wang’s student.'}
 ]
};
var onsiteSyllabus = [
  {wk:'W01', lv:'L0', theme:'發音', unit:'禮貌問候', goal:'能辨識並模仿基本華語發音，使用簡單問候與禮貌用語。', secs:['聲母、韻母、結合韻母','四聲、輕聲','「一／不」變調','三聲變調']},
  {wk:'W02', lv:'L1', theme:'家庭與溝通', quiz:{id:'qz_w02', name:'自我介紹・課次測驗', retake:true}, unit:'自我介紹', goal:'能介紹姓名、國籍、職務及家人，確認他人身分並交換基本個人資訊。', secs:['S＋是／不是＋N','S＋是＋N＋嗎？','是不是…？','姓／叫；什麼']},
  {wk:'W03', lv:'L2（上）', theme:'日常生活與網路活動', quiz:{id:'qz_w03', name:'請給我會議連結（上）・單元測驗', retake:true}, unit:'請給我會議連結', goal:'能說明日常習慣，使用「有／沒有、要、給」處理數位聯繫與日常需求。', secs:['S＋(不)＋V＋O','有／沒有＋O','要＋V＋O','V＋給＋IO＋DO','什麼']},
  {wk:'W04', lv:'L2（下）', theme:'日常生活與網路活動', unit:'請給我會議連結', goal:'能說明日常習慣，使用「有／沒有、要、給」處理數位聯繫與日常需求。', secs:['S＋(不)＋V＋O','有／沒有＋O','要＋V＋O','V＋給＋IO＋DO','什麼']},
  {wk:'W05', lv:'L3（上）', theme:'健康與就醫', unit:'我今天不舒服', goal:'能描述身體感受與簡單症狀，詢問與確認身體狀況。', secs:['S＋(也)＋(不)＋SV','很／不太／有一點＋SV','SV不SV？','誰＋SV？']},
  {wk:'W06', lv:'L3（下）', theme:'健康與就醫', unit:'我今天不舒服', goal:'能描述身體感受與簡單症狀，詢問與確認身體狀況。', secs:['S＋(也)＋(不)＋SV','很／不太／有一點＋SV','SV不SV？','誰＋SV？']},
  {wk:'W07', lv:'L4（上）', theme:'生日與禮物', unit:'這個蛋糕多少錢？', goal:'能選購飲品與點心、確認品項和數量、詢問價格並完成簡單訂購。', secs:['數詞＋量詞＋名詞','價格','這／那／哪＋數詞＋量詞＋名詞','半＋量詞＋名詞','…呢？']},
  {wk:'W08', lv:'L4（下）', theme:'生日與禮物', unit:'這個蛋糕多少錢？', goal:'能選購飲品與點心、確認品項和數量、詢問價格並完成簡單訂購。', secs:['數詞＋量詞＋名詞','價格','這／那／哪＋數詞＋量詞＋名詞','半＋量詞＋名詞','…呢？']},
  {wk:'W09', lv:'L5（上）', theme:'科技與溝通', unit:'這台電腦是公司的', goal:'能說明設備的所有關係、特徵及數量，進行基本科技設備溝通。', secs:['所有者＋的＋N','SV＋的＋N','Adj.＋的','主題＋都']},
  {wk:'W10', lv:'L5（下）', theme:'科技與溝通', unit:'這台電腦是公司的', goal:'能說明設備的所有關係、特徵及數量，進行基本科技設備溝通。', secs:['所有者＋的＋N','SV＋的＋N','Adj.＋的','主題＋都']},
  {wk:'W11', lv:'L6（上）', theme:'家庭與日常作息', unit:'工作與生活', goal:'能表達能力與建議，說明工作、家庭、興趣及日常活動安排。', secs:['會／可以＋V','好／難／容易＋V','來／去＋地點＋目的','請＋人＋V']},
  {wk:'W12', lv:'L6（下）', theme:'家庭與日常作息', unit:'工作與生活', goal:'能表達能力與建議，說明工作、家庭、興趣及日常活動安排。', secs:['會／可以＋V','好／難／容易＋V','來／去＋地點＋目的','請＋人＋V']},
  {wk:'W13', lv:'L7（上）', theme:'租屋與搬家', unit:'我的房間在二樓', goal:'能描述住處位置、空間及家具方位，進行基本租屋與搬家溝通。', secs:['N＋在＋地點','N＋在＋N＋方位詞','地點＋有／沒有＋N','S＋在＋V(O)']},
  {wk:'W14', lv:'L7（下）', theme:'租屋與搬家', unit:'我的房間在二樓', goal:'能描述住處位置、空間及家具方位，進行基本租屋與搬家溝通。', secs:['N＋在＋地點','N＋在＋N＋方位詞','地點＋有／沒有＋N','S＋在＋V(O)']},
  {wk:'W15', lv:'L8（上）', theme:'偏好與計畫', unit:'明天下午三點可以嗎？', goal:'能說明時間與行程、協調邀約，並解釋接受或婉拒的原因。', secs:['時間表達（點／分）','時間詞＋V(O)','能／不能／能不能','可以／不可以','因為…所以…']},
  {wk:'W16', lv:'L8（下）', theme:'偏好與計畫', unit:'明天下午三點可以嗎？', goal:'能說明時間與行程、協調邀約，並解釋接受或婉拒的原因。', secs:['時間表達（點／分）','時間詞＋V(O)','能／不能／能不能','可以／不可以','因為…所以…']},
  {wk:'W17', lv:'L9（上）', theme:'銀行業務與理財觀念', unit:'從公司到銀行怎麼去？', goal:'能詢問及說明路線、距離與交通方式，處理簡單銀行及換匯需求。', secs:['A離B遠／近','從A到B＋來／去＋目的','交通工具＋來／去','金額表達']},
  {wk:'W18', lv:'L9（下）', theme:'銀行業務與理財觀念', unit:'從公司到銀行怎麼去？', goal:'能詢問及說明路線、距離與交通方式，處理簡單銀行及換匯需求。', secs:['A離B遠／近','從A到B＋來／去＋目的','交通工具＋來／去','金額表達']},
  {wk:'W19', lv:'L10（上）', theme:'意外事故與醫療處理', unit:'我昨天在公司受傷了', goal:'能描述事故的時間、地點、經過與後續處理，進行基本緊急溝通。', secs:['S＋V＋了','S＋沒(有)＋V＋O','是…的','V了＋O＋就＋V']},
  {wk:'W20', lv:'L10（下）', theme:'意外事故與醫療處理', unit:'我昨天在公司受傷了', goal:'能描述事故的時間、地點、經過與後續處理，進行基本緊急溝通。', secs:['S＋V＋了','S＋沒(有)＋V＋O','是…的','V了＋O＋就＋V']}
];
/* 20261130 使用者指示：後台「課程管理」實體課的「課程內容」項目與「教材資源」可勾選「課前準備」，勾選的教材顯示在前台教室頁「課前準備」
   （學員端 m16、教師端 t16 班級課；第 n 堂＝a02 實體課 seed_wNN，同 onsiteSyllabus 第 n 筆）。
   原型以 localStorage 保存後台「儲存草稿／發佈」後的實體課內容（單元、節、項目、教材資源），前後台讀同一份；沒存過的課程用 onsiteCourseSeed。
   onsiteCourseSeed：示範資料（示意）——W01 先放兩筆勾選「課前準備」的素材（取自資源庫），讓前台有內容可看；實際要掛哪些預習素材待 TLI 提供。 */
var ONSITE_COURSE_KEY = 'tli_onsite_course_v1';
var onsiteCourseSeed = {
 seed_w01: {
  secItems: [{sec:1, libKey:'videos', assetId:'vid2', zh:'聲調練習：一聲到四聲', prep:true}],   /* 1-2 四聲、輕聲 */
  resources: [{libKey:'audio', assetId:'aud2', zh:'四聲練習音檔', prep:true}]
 }
};
function onsiteCourseStore(){ try { return JSON.parse(localStorage.getItem(ONSITE_COURSE_KEY)) || {}; } catch(e){ return {}; } }
function onsiteCourseSaved(id){ return onsiteCourseStore()[id] || null; }
function onsiteCourseSave(id, course){
  var s = onsiteCourseStore();
  s[id] = {chapters:JSON.parse(JSON.stringify(course.chapters || [])), resources:JSON.parse(JSON.stringify(course.resources || [])), savedAt:new Date().toISOString()};
  try { localStorage.setItem(ONSITE_COURSE_KEY, JSON.stringify(s)); } catch(e){}
}
/* 資源庫素材 id（前綴＋索引，例 vid2）→ 名稱；與 a02_ss_editor.js sseAsset 同一套規則 */
function libAssetName(libKey, assetId){
  var lib = resourceLibraries.filter(function(l){ return l.key === libKey; })[0]; if (!lib) return '';
  var n = parseInt(String(assetId).slice(lib.prefix.length), 10);
  return lib.items[n] || '';
}
var ONSITE_LIB_TYPE = {videos:'video', audio:'audio', materials:'material', images:'image'};
/* 某門實體課勾選「課前準備」的教材，依後台順序：單元下直接的項目 → 各節項目 → 教材資源。測驗項目不列（測驗另在教室頁「單元測驗」作答）。
   回傳 [{id, kind:'asset'|'book', type, zh, en, bookId}] */
function onsitePrepItems(id, n){ /* 20261130：n＝只取第 n 單元（新課程一個單元＝一堂）；教材資源（課程層）勾選的每堂都列 */
  var st = onsiteCourseSaved(id), out = [];
  if (!st && id === ONSITE_WL1) st = {chapters:onsiteWl1Seed(), resources:[]}; /* 新課程沒存過時用示範資料 */
  function asset(x, key, title){
    var t = (title && typeof title === 'object') ? title : {zh:title || ''};
    out.push({id:key, kind:'asset', type:ONSITE_LIB_TYPE[x.libKey] || 'material', zh:t.zh || libAssetName(x.libKey, x.assetId), en:t.en || '', dl:libAssetDownloadable(x.libKey, x.assetId) /* 20261216 */});
  }
  if (st){
    (st.chapters || []).forEach(function(c, ci){
      if (n && ci !== n - 1) return;
      var all = (c.items || []).slice(); (c.sections || []).forEach(function(s){ all = all.concat(s.items || []); });
      all.forEach(function(x){ if (x.prep && x.libKey !== 'quizzes') asset(x, x.id, x.title); });
    });
    (st.resources || []).forEach(function(r){
      if (!r.prep) return;
      if (r.kind === 'book') out.push({id:r.id, kind:'book', bookId:r.bookId}); else asset(r, r.id, r.title);
    });
    return out;
  }
  var sd = onsiteCourseSeed[id]; if (!sd) return out;
  (sd.secItems || []).forEach(function(x, i){ if (x.prep) asset(x, id + '_si' + i, x.zh); });
  (sd.resources || []).forEach(function(x, i){ if (x.prep) asset(x, id + '_rs' + i, x.zh); });
  return out;
}
/* 20261130 使用者指示：前台班級課（學員端 m16、教師端 t16 教室頁）改接實體課「職場與生活華語（一）」（a02 seed_wl1，AP-0038）：第 n 堂＝第 n 單元。
   本堂課綱（週次・課次・課程主題、單元名稱、核心目標）、課前準備、單元測驗、課程進度每堂展開的資源都讀這門課；「主要句型」不再顯示（使用者指示移除）。
   舊 W01–W20 二十門（onsiteSyllabus、seed_wNN）前台不再使用，後台保留。
   onsiteWl1Rows：由 a02_products.html 搬來（客戶「GateWay_60小時課程進度表」20 週），每列 [週次, 課次, 課程主題, 單元名稱, 核心目標, Lesson, Course Theme, Unit Title, Learning Objectives]。 */
var ONSITE_WL1 = 'seed_wl1';
/* 20261214 使用者指示：等級統一用課程管理（a02）「課程程度」這一套：零基礎、CEFR A1–C2。
   後台課程程度／目標程度、教師端 Mandarin Lounge「適合等級」、學員端預約與學習行事曆的等級篩選都讀這一份。
   選項依據同 a02（20261202：客戶 GateWay 60 小時課程進度表「目標程度：CEFR A1」、課程介紹「協助零基礎學員」，推論，待 TLI 確認）。每列：[代碼, 中文, 英文] */
var courseLevels = [['pre','零基礎','Absolute beginner'],['A1','CEFR A1','CEFR A1'],['A2','CEFR A2','CEFR A2'],['B1','CEFR B1','CEFR B1'],['B2','CEFR B2','CEFR B2'],['C1','CEFR C1','CEFR C1'],['C2','CEFR C2','CEFR C2']];
var onsiteWl1Rows = [
  ["W01","L0","發音","禮貌問候","能辨識並模仿基本華語發音，使用簡單問候與禮貌用語。","L0","Pronunciation","Greetings and Polite Expressions","Recognize and produce basic Mandarin sounds, greetings and polite expressions."],
  ["W02","L1","家庭與溝通","自我介紹","能介紹姓名、國籍、職務及家人，確認他人身分並交換基本個人資訊。","L1","Family and Communication","Self-Introduction","Introduce one’s name, nationality, job and family; confirm identity and exchange basic personal information."],
  ["W03","L2（上）","日常生活與網路活動","請給我會議連結","能說明日常習慣，使用「有／沒有、要、給」處理數位聯繫與日常需求。","L2 (Part 1)","Daily Life and Online Activities","Please Send Me the Meeting Link","Describe everyday habits and use “have / not have,” “want” and “give” for basic digital and daily requests."],
  ["W04","L2（下）","日常生活與網路活動","請給我會議連結","能說明日常習慣，使用「有／沒有、要、給」處理數位聯繫與日常需求。","L2 (Part 2)","Daily Life and Online Activities","Please Send Me the Meeting Link","Describe everyday habits and use “have / not have,” “want” and “give” for basic digital and daily requests."],
  ["W05","L3（上）","健康與就醫","我今天不舒服","能描述身體感受與簡單症狀，詢問與確認身體狀況。","L3 (Part 1)","Health and Medical Visits","I Don't Feel Well Today","Describe feelings and simple symptoms, and ask about or confirm someone’s condition."],
  ["W06","L3（下）","健康與就醫","我今天不舒服","能描述身體感受與簡單症狀，詢問與確認身體狀況。","L3 (Part 2)","Health and Medical Visits","I Don't Feel Well Today","Describe feelings and simple symptoms, and ask about or confirm someone’s condition."],
  ["W07","L4（上）","生日與禮物","這個蛋糕多少錢？","能選購飲品與點心、確認品項和數量、詢問價格並完成簡單訂購。","L4 (Part 1)","Birthdays and Gifts","How Much Is This Cake?","Order drinks and snacks, specify items and quantities, and ask about prices."],
  ["W08","L4（下）","生日與禮物","這個蛋糕多少錢？","能選購飲品與點心、確認品項和數量、詢問價格並完成簡單訂購。","L4 (Part 2)","Birthdays and Gifts","How Much Is This Cake?","Order drinks and snacks, specify items and quantities, and ask about prices."],
  ["W09","L5（上）","科技與溝通","這台電腦是公司的","能說明設備的所有關係、特徵及數量，進行基本科技設備溝通。","L5 (Part 1)","Technology and Communication","This Computer Belongs to the Company","Describe equipment ownership, features and quantities in basic workplace communication."],
  ["W10","L5（下）","科技與溝通","這台電腦是公司的","能說明設備的所有關係、特徵及數量，進行基本科技設備溝通。","L5 (Part 2)","Technology and Communication","This Computer Belongs to the Company","Describe equipment ownership, features and quantities in basic workplace communication."],
  ["W11","L6（上）","家庭與日常作息","工作與生活","能表達能力與建議，說明工作、家庭、興趣及日常活動安排。","L6 (Part 1)","Family and Daily Routines","Work and Life","Express abilities and suggestions, and describe work, family, hobbies and daily routines."],
  ["W12","L6（下）","家庭與日常作息","工作與生活","能表達能力與建議，說明工作、家庭、興趣及日常活動安排。","L6 (Part 2)","Family and Daily Routines","Work and Life","Express abilities and suggestions, and describe work, family, hobbies and daily routines."],
  ["W13","L7（上）","租屋與搬家","我的房間在二樓","能描述住處位置、空間及家具方位，進行基本租屋與搬家溝通。","L7 (Part 1)","Renting and Moving","My Room Is on the Second Floor","Describe housing locations, rooms, belongings and furniture positions."],
  ["W14","L7（下）","租屋與搬家","我的房間在二樓","能描述住處位置、空間及家具方位，進行基本租屋與搬家溝通。","L7 (Part 2)","Renting and Moving","My Room Is on the Second Floor","Describe housing locations, rooms, belongings and furniture positions."],
  ["W15","L8（上）","偏好與計畫","明天下午三點可以嗎？","能說明時間與行程、協調邀約，並解釋接受或婉拒的原因。","L8 (Part 1)","Preferences and Plans","Would tomorrow at 3:00 PM work for you?","Discuss times and schedules, arrange meetings and explain reasons for accepting or declining."],
  ["W16","L8（下）","偏好與計畫","明天下午三點可以嗎？","能說明時間與行程、協調邀約，並解釋接受或婉拒的原因。","L8 (Part 2)","Preferences and Plans","Would tomorrow at 3:00 PM work for you?","Discuss times and schedules, arrange meetings and explain reasons for accepting or declining."],
  ["W17","L9（上）","銀行業務與理財觀念","從公司到銀行怎麼去？","能詢問及說明路線、距離與交通方式，處理簡單銀行及換匯需求。","L9 (Part 1)","Banking and Financial Awareness","How Do I Get from the Company to the Bank?","Ask for routes, distances and transportation, and handle basic banking or currency-exchange needs."],
  ["W18","L9（下）","銀行業務與理財觀念","從公司到銀行怎麼去？","能詢問及說明路線、距離與交通方式，處理簡單銀行及換匯需求。","L9 (Part 2)","Banking and Financial Awareness","How Do I Get from the Company to the Bank?","Ask for routes, distances and transportation, and handle basic banking or currency-exchange needs."],
  ["W19","L10（上）","意外事故與醫療處理","我昨天在公司受傷了","能描述事故的時間、地點、經過與後續處理，進行基本緊急溝通。","L10 (Part 1)","Accidents and Medical Care","I Was Injured at Work Yesterday","Report when, where and how an accident happened, and describe follow-up actions."],
  ["W20","L10（下）","意外事故與醫療處理","我昨天在公司受傷了","能描述事故的時間、地點、經過與後續處理，進行基本緊急溝通。","L10 (Part 2)","Accidents and Medical Care","I Was Injured at Work Yesterday","Report when, where and how an accident happened, and describe follow-up actions."]
];
/* 示範素材（示意，使用者 20261130 指示「前後台同步，後台也掛幾個單元示意」）：取自資源庫與測驗管理；u＝第幾單元，unitLevel＝掛在單元層（否則掛在該單元的節），
   prep＝勾選「課前準備」（第 1 單元兩筆沿用原 W01 的課前準備示範）；quizId＝共用主檔 quizzes 的 id（a02 素材 qz12／qz13＝a22 同名測驗）。實際要掛哪些素材待 TLI 提供。 */
onsiteCourseSeed.seed_wl1 = {items:[
 {u:1, libKey:'videos', assetId:'vid2', zh:'聲調練習：一聲到四聲', prep:true},
 {u:1, libKey:'audio',  assetId:'aud2', zh:'四聲練習音檔', prep:true},
 {u:1, libKey:'images', assetId:'img0', zh:'L01 打招呼情境圖'},
 {u:2, libKey:'videos', assetId:'vid4', zh:'老師講解：自我介紹', prep:true},
 {u:2, libKey:'images', assetId:'img3', zh:'家庭成員關係圖'},
 {u:2, unitLevel:true, libKey:'quizzes', assetId:'qz12', quizId:'qz_w02', zh:'自我介紹・課次測驗'},
 {u:3, libKey:'videos', assetId:'vid8', zh:'商用會話：會議開場'},
 {u:3, libKey:'audio',  assetId:'aud8', zh:'商用會話聽力：電話應對'},
 {u:3, libKey:'quizzes', assetId:'qz13', quizId:'qz_w03', zh:'請給我會議連結（上）・單元測驗'},
 {u:6, libKey:'quizzes', assetId:'qz14', quizId:'qz_w06', zh:'我今天不舒服（下）・單元測驗'}, /* 20261215 使用者指示：第 6 堂加示範單元測驗（學員端倒數範例） */ /* 20261214 使用者指示：W03 的測驗改放在 3-1 節下面；W02 自我介紹的測驗改稱「課次測驗」 */
 {u:7, libKey:'videos', assetId:'vid0', zh:'L03 點餐會話 講解', prep:true},
 {u:7, libKey:'images', assetId:'img4', zh:'餐廳菜單示意圖', prep:true}, /* 20261216 使用者指示：3/17（Section B 第 7 堂，W07「這個蛋糕多少錢？」）也要有課前準備範例；素材取自資源庫，示意 */
]};
/* 新課程的單元（沒存過時的示範內容）：單元＝「週次 課次 課程主題」、每單元 1 節＝「單元名稱」，同 a02 */
function onsiteWl1Seed(){
  var sd = onsiteCourseSeed[ONSITE_WL1] || {items:[]};
  return onsiteWl1Rows.map(function(r, i){
    var nn = ('0' + (i + 1)).slice(-2), ch = {id:'seed_wl1_ch' + nn, title:{zh:r[0] + ' ' + r[1] + ' ' + r[2], en:r[0] + ' ' + r[5] + ' ' + r[6]}, goal:{zh:r[4], en:r[8]}, items:[],
      sections:[{id:'seed_wl1_sec' + nn, title:{zh:r[3], en:r[7]}, items:[]}]};
    sd.items.forEach(function(x, j){
      if (x.u !== i + 1) return;
      var it = {id:'seed_wl1_it' + nn + '_' + j, title:{zh:x.zh}, libKey:x.libKey, assetId:x.assetId, prep:!!x.prep}; if (x.quizId) it.quizId = x.quizId;
      (x.unitLevel ? ch.items : ch.sections[0].items).push(it);
    });
    return ch;
  });
}
function onsiteWl1Chapters(){ var st = onsiteCourseSaved(ONSITE_WL1); return st ? (st.chapters || []) : onsiteWl1Seed(); }
/* 20261202：學員端「我的學習計劃」課程頁的課程說明（使用者 2026-12-02 指示課程頁要有課程說明）。
   內容同後台 a02_products.html 這門課（seed_wl1）的描述 desc、學習特色 feat、學習目標 goal（來源：客戶 xlsx「總體目標」頁）；a02 目前各自寫一份，後台改了要同步這裡（待整併）。 */
var onsiteWl1Info = {
 desc:{zh:'<p>專為在華語環境中工作與生活的外籍人士設計，結合職場與生活情境，協助零基礎學員循序建立實用華語溝通能力，目標達到 CEFR A1 程度。</p>',
  en:'<p>Designed for international professionals and expatriates, this course develops practical Mandarin skills through workplace and everyday scenarios, guiding beginners toward CEFR A1 proficiency.</p>'},
 feat:{zh:'<ul><li><b>情境式學習：</b>結合真實職場與生活情境</li><li><b>互動式練習：</b>強化聽說與實際應用</li><li><b>任務式活動：</b>培養實用溝通能力</li></ul>',
  en:'<ul><li><b>Scenario-Based:</b> Real-world workplace and daily situations</li><li><b>Interactive Practice:</b> Listening, speaking, and practical application</li><li><b>Task-Based Activities:</b> Developing everyday communication skills</li></ul>'},
 goal:{zh:'<ul><li>掌握基礎華語詞彙與句型</li><li>能進行簡單職場與生活對話</li><li>建立華語溝通信心與跨文化適應能力</li></ul>',
  en:'<ul><li>Use essential Mandarin vocabulary and sentence patterns</li><li>Engage in simple workplace and daily conversations</li><li>Build communication confidence and cross-cultural awareness</li></ul>'}
};
/* 20261201 使用者指示：單元「核心目標」改簡易文字編輯器（後台 a02_ss_editor.js），內容為 HTML。前台顯示只保留換行、粗體、清單、文字顏色，其餘標籤拿掉 */
/* 20261214 使用者指示：「核心目標」文字改成靶心圖示（文字留在 title／aria-label，滑鼠移上去與讀屏看得到），學員課程頁、學員教室頁、教師教室頁一致。label＝核心目標（依語系傳入） */
function goalMark(label){ var l = String(label || '').replace(/["<>&]/g, ''); return '<span class="goal-lb"><span class="goal-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><path d="M12 12l7-7"/><path d="M16 5h3v3"/></svg></span><b>' + l + '</b></span>'; } /* 20261214 使用者指示：改回「圖示＋文字」（靶心圖示後面接「核心目標」），三頁一致 */ /* 20261214 使用者指示：同心圓看起來不像靶心，改「靶心＋箭」 */
/* 圖示＋內容的共用樣式（各頁自己的 .pj-goal／.plan-goal 加上 goal-row） */
var GOAL_CSS = '.goal-row{display:flex;align-items:flex-start;gap:8px}.goal-row>.goal-lb{flex:none;display:inline-flex;align-items:center;gap:5px;font-weight:700}.goal-lb .goal-ic{display:inline-flex;width:18px;height:18px;color:var(--c-primary,#1F4E8C)}.goal-lb .goal-ic svg{width:18px;height:18px}.goal-row>.goal-tx{min-width:0;flex:1}.goal-row>.goal-tx>p:first-child{margin-top:0}.goal-row>.goal-tx>p:last-child{margin-bottom:0}';
function goalCss(){ if (typeof document === 'undefined' || document.getElementById('goalCss')) { return; } var s = document.createElement('style'); s.id = 'goalCss'; s.textContent = GOAL_CSS; document.head.appendChild(s); }
function goalHtml(cls, label, inner){ goalCss(); return '<div class="' + cls + ' goal-row">' + goalMark(label) + '<div class="goal-tx">' + inner + '</div></div>'; }
function richHtml(s){
  return String(s == null ? '' : s).replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi, function(m, c, t, a){
    t = t.toLowerCase(); if (t === 'font') t = 'span';
    if (!/^(b|strong|i|em|u|ol|ul|li|br|div|p|span)$/.test(t)) return '';   /* 20261201：後台核心目標編輯器加斜體、底線 */
    if (c || t === 'br') return '<' + c + t + '>';
    /* 文字顏色可能寫在任何標籤上（例：<b style="color:…">、<font color>），只保留 color */
    var k = /color\s*[:=]\s*["']?\s*(#[0-9a-f]{3,8}|rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\))/i.exec(a);
    return '<' + t + (k ? ' style="color:' + k[1] + '"' : '') + '>';
  });
}
function onsiteTxt(o, l){ return (o && typeof o === 'object') ? (o[l] || '') : (l === 'zh' ? (o || '') : ''); }
/* 測驗項目 → 共用主檔 quizzes（有 quizId 用 id，後台新加的依名稱對）；可否重複作答依 a22 設定，原型先當可重複（示意） */
function onsiteQuizOf(x){
  var nm = onsiteTxt(x.title, 'zh'), q = quizzes.filter(function(z){ return x.quizId ? z.id === x.quizId : z.name === nm; })[0];
  return q ? {id:q.id, name:q.name, en:q.en, retake:true} : null;
}
/* 第 n 單元（＝前台第 n 堂）：前台教室頁用。items＝單元層項目＋各節項目（依後台順序），quiz＝第一個可線上作答的測驗 */
function onsiteUnit(n){ return onsiteUnitFrom(onsiteWl1Chapters()[n - 1], n); }
/* 20261215：後台 a02 預約編輯頁「預覽」用編輯中的單元資料（尚未儲存的也算）畫學員端課程大綱，轉換規則與前台相同，所以拆成 onsiteUnitFrom */
function onsiteUnitFrom(ch, n){
  if (!ch) return null;
  var t = onsiteTxt(ch.title, 'zh'), tEn = onsiteTxt(ch.title, 'en'), m = t.split(/\s+/), s0 = (ch.sections || [])[0], items = [], groups = [], g = null;
  /* 20261130 使用者指示（前台少了一層）：groups＝單元層項目＋各節（節號 n-k、節名稱），同後台「單元 → 節 → 項目」 */
  function add(x){ addItem(x); g.items.push(items[items.length - 1]); }
  function addItem(x){
    if (x.libKey === 'quizzes'){ var q = onsiteQuizOf(x); items.push({id:x.id, kind:'quiz', type:'quiz', zh:q ? q.name : onsiteTxt(x.title, 'zh'), en:q ? q.en : onsiteTxt(x.title, 'en'), quiz:q}); return; }
    items.push({id:x.id, kind:'asset', type:ONSITE_LIB_TYPE[x.libKey] || 'material', zh:onsiteTxt(x.title, 'zh') || libAssetName(x.libKey, x.assetId), en:onsiteTxt(x.title, 'en'), prep:!!x.prep});
  }
  g = {no:'', zh:'', en:'', items:[]}; groups.push(g); (ch.items || []).forEach(add);
  (ch.sections || []).forEach(function(s, k){ g = {no:n + '-' + (k + 1), zh:onsiteTxt(s.title, 'zh'), en:onsiteTxt(s.title, 'en'), items:[]}; groups.push(g); (s.items || []).forEach(add); });
  var qz = items.filter(function(x){ return x.kind === 'quiz' && x.quiz; })[0];
  return {wk:m[0] || '', lv:m[1] || '', theme:m.slice(2).join(' '), title:t.replace(/^W\d+\s+/, ''), titleEn:tEn.replace(/^W\d+\s+/, ''), /* 20261214 使用者指示：前台不顯示 W## 週次前綴（W01 是週次） */ unit:s0 ? onsiteTxt(s0.title, 'zh') : t, unitEn:s0 ? onsiteTxt(s0.title, 'en') : '',
    goal:onsiteTxt(ch.goal, 'zh'), goalEn:onsiteTxt(ch.goal, 'en'), items:items, groups:groups, quiz:qz ? qz.quiz : null};
}
var projectClasses = [
 {id:'pcl1', partnerId:'p02', projectCode:'PRJ-EDU-AZU', name:'Chinese 101 Section A', from:'2027-02-01', to:'2027-05-31', teacherRid:'pr07'},
 {id:'pcl2', partnerId:'p02', projectCode:'PRJ-EDU-AZU', name:'Chinese 101 Section B', from:'2027-02-01', to:'2027-05-31', teacherRid:'pr18'},
 {id:'pcl3', partnerId:'p02', projectCode:'PRJ-EDU-AZU', name:'Chinese 201 Conversation', from:'2027-02-01', to:'2027-05-31', teacherRid:'pr27'}
];
var projectRoster = [
 {id:'pr01', classId:'pcl1', name:'Emily Carter', email:'e.carter@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr02', classId:'pcl1', name:'Jason Nguyen', email:'j.nguyen@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr03', classId:'pcl1', name:'Maria Lopez', email:'m.lopez@students.sample-u.example', role:'學生', status:'已寄開通信'},
 {id:'pr04', classId:'pcl1', name:'Tyler Brooks', email:'t.brooks@students.sample-u.example', role:'學生', status:'已寄開通信'},
 {id:'pr05', classId:'pcl1', name:'Aisha Patel', email:'a.patel@students.sample-u.example', role:'學生', status:'未寄送'},
 {id:'pr06', classId:'pcl1', name:'Daniel Kim', email:'d.kim@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr07', classId:'pcl1', name:'Sarah Whitfield', email:'s.whitfield@az.example', role:'老師', status:'已啟用'},
 {id:'pr11', classId:'pcl2', name:'Olivia Martin', email:'o.martin@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr12', classId:'pcl2', name:'Ethan Walker', email:'e.walker@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr13', classId:'pcl2', name:'Sophia Chen', email:'s.chen@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr14', classId:'pcl2', name:'Lucas Hall', email:'l.hall@students.sample-u.example', role:'學生', status:'已寄開通信'},
 {id:'pr15', classId:'pcl2', name:'Grace Young', email:'g.young@students.sample-u.example', role:'學生', status:'已寄開通信'},
 {id:'pr16', classId:'pcl2', name:'Noah Adams', email:'n.adams@students.sample-u.example', role:'學生', status:'未寄送'},
 {id:'pr17', classId:'pcl2', name:'Isabella Reed', email:'i.reed@students.sample-u.example', role:'學生', status:'未寄送'},
 {id:'pr18', classId:'pcl2', name:'王建國', email:'chienkuo.wang@az.example', role:'老師', status:'已啟用'},
 {id:'pr21', classId:'pcl3', name:'Henry Scott', email:'h.scott@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr22', classId:'pcl3', name:'Chloe Turner', email:'c.turner@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr23', classId:'pcl3', name:'Mason Rivera', email:'m.rivera@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr24', classId:'pcl3', name:'Zoe Campbell', email:'z.campbell@students.sample-u.example', role:'學生', status:'已寄開通信'},
 {id:'pr25', classId:'pcl3', name:'Liam Foster', email:'l.foster@students.sample-u.example', role:'學生', status:'未寄送'},
 {id:'pr26', classId:'pcl3', name:'Ava Mitchell', email:'a.mitchell@students.sample-u.example', role:'學生', status:'已啟用'},
 {id:'pr27', classId:'pcl3', name:'陳嘉玲', email:'chialing.chen@az.example', role:'老師', status:'已啟用'}
];

/* 班級與名單存 localStorage；載入時就地覆蓋上面的初始值，所有讀 TLI_MASTERS 的頁面拿到同一份最新資料 */
var PC_KEY = 'tliProjectClasses_v1', PR_KEY = 'tliProjectRoster_v1';
function loadProjectData(){
  try {
    var a = JSON.parse(global.localStorage.getItem(PC_KEY) || 'null');
    var b = JSON.parse(global.localStorage.getItem(PR_KEY) || 'null');
    if (Array.isArray(a) && Array.isArray(b)){
      /* 舊版存檔班級用 teacherId（指向已移除的在地教師），改指向該班名單的老師 */
      a.forEach(function(c){ if (!c.teacherRid) { var t = b.filter(function(r){ return r.classId === c.id && r.role === '老師'; })[0]; c.teacherRid = t ? t.id : ''; } delete c.teacherId; });
      projectClasses.length = 0; a.forEach(function(x){ projectClasses.push(x); });
      projectRoster.length = 0; b.forEach(function(x){ projectRoster.push(x); });
    }
  } catch(e){}
}
function saveProjectData(){
  try {
    global.localStorage.setItem(PC_KEY, JSON.stringify(projectClasses));
    global.localStorage.setItem(PR_KEY, JSON.stringify(projectRoster));
  } catch(e){}
}
loadProjectData();
/* 開通連結欄位補預設：已寄開通信者補寄送日與 14 天到期日、連結版本（pr04 示範已過期）；已啟用者補開通時間 */
projectRoster.forEach(function(r){
  if (r.status === '已寄開通信' && !r.expiresAt){ if (r.id === 'pr04'){ r.sentAt = '2027-02-20'; r.expiresAt = '2027-03-06'; } else { r.sentAt = '2027-03-12'; r.expiresAt = '2027-03-26'; } }
  if (!r.linkToken && r.status !== '未寄送'){ r.linkToken = 'k1'; }
  if (r.status === '已啟用' && !r.activatedAt){ r.activatedAt = '2027-02-' + ('0' + (3 + (parseInt(String(r.id).replace(/\D/g, ''), 10) || 0) % 20)).slice(-2) + ' 10:' + ('0' + ((parseInt(String(r.id).replace(/\D/g, ''), 10) || 0) * 7 % 60)).slice(-2); }
});

/* ---- 22a. 教材語系（2026-11-10 新增；使用者要求教材「檔案版本」可再新增輔助語系（欄）與主語系（列））
   使用者指示「先列幾種常見的語言」：以下 8 種是 AI 依常見語言列出，無文件依據；
   可在 a17 基礎資料設定「教材語系」維護，教材編輯頁新增語系時也可手動輸入（會一併寫進這份清單）。
   code 是檔案版本鍵的一部分（例：tc-en＝主語系 tc × 輔助語系 en）；tc／sc／en／ja 沿用原本的鍵，已使用的 code 不可改。
   存 localStorage tliMaterialLangs_v1，寫入後呼叫 TLI_MASTERS.saveMaterialLangs()。
   20261110 使用者提供 TLI 文案截圖「TLI教材分繁體、簡體及漢語拼音、注音符號版本，基礎教材則提供英、日、泰、德、法語對譯版本」並指示照此調整：
   主語系 tc＝繁體＋注音、sc＝簡體＋拼音（字體與標音綁在一起，使用者選定）；輔助語系預設英、日，泰、德、法用新增的方式加入（清單補上泰文 th）。
   「基礎教材才有對譯」：沒有對譯的教材怎麼放檔案，使用者決定先不處理。 */
/* 20261118 使用者指示（回應客戶 BugSmash #2、#22：繁體版不一定配注音、另有只有注音、台語＋白話字等版本）：
   主語系改為「繁體」「簡體」，並新增「注音」(zy)、「台語＋白話字」(tw)；main:true 標示只當主語系用（新增輔助語系時不列出）。
   注音不標 main：同日使用者指示注音在輔助語系也要選得到。 */
var materialLangs = [
 {code:'tc', name:'繁體', nameEn:'Traditional Chinese', abbr:'繁', enabled:true, main:true},
 {code:'sc', name:'簡體', nameEn:'Simplified Chinese', abbr:'簡', enabled:true, main:true},
 {code:'zy', name:'注音', nameEn:'Zhuyin', abbr:'注', enabled:true},   /* 注音可當主語系，也可當輔助語系（使用者 2026-11-18） */
 {code:'tw', name:'台語＋白話字', nameEn:'Taiwanese + Pe̍h-ōe-jī', abbr:'台', enabled:true, main:true},
 {code:'en', name:'英文', nameEn:'English', abbr:'EN', enabled:true},
 {code:'ja', name:'日文', nameEn:'Japanese', abbr:'JP', enabled:true},
 {code:'th', name:'泰文', nameEn:'Thai', abbr:'TH', enabled:true},
 {code:'ko', name:'韓文', nameEn:'Korean', abbr:'KO', enabled:true},
 {code:'de', name:'德文', nameEn:'German', abbr:'DE', enabled:true},
 {code:'fr', name:'法文', nameEn:'French', abbr:'FR', enabled:true},
 {code:'es', name:'西班牙文', nameEn:'Spanish', abbr:'ES', enabled:true}
];
var ML_KEY = 'tliMaterialLangs_v1';
(function loadMaterialLangs(){
  try {
    var a = JSON.parse(global.localStorage.getItem(ML_KEY) || 'null');
    if (Array.isArray(a) && a.length){ materialLangs.length = 0; a.forEach(function(x){ materialLangs.push(x); }); }
  } catch(e){}
  /* 20261110 改版前存過的清單：補上泰文、主語系改名（使用者若已在 a17 自行改名則不動） */
  var byCode = function(c){ return materialLangs.filter(function(l){ return l.code === c; })[0]; };
  if (!byCode('th')){ var ja = materialLangs.indexOf(byCode('ja')); materialLangs.splice(ja > -1 ? ja + 1 : materialLangs.length, 0, {code:'th', name:'泰文', nameEn:'Thai', abbr:'TH', enabled:true}); }
  var tc = byCode('tc'), sc = byCode('sc');
  /* 20261118：主語系改名為「繁體」「簡體」（舊名一律換掉），補上注音、台語＋白話字 */
  if (tc && /^繁體(中文|＋注音)$/.test(tc.name)){ tc.name = '繁體'; tc.nameEn = 'Traditional Chinese'; }
  if (sc && /^簡體(中文|＋拼音)$/.test(sc.name)){ sc.name = '簡體'; sc.nameEn = 'Simplified Chinese'; }
  if (tc) tc.main = true; if (sc) sc.main = true;
  var at = materialLangs.indexOf(sc) + 1 || materialLangs.length;
  if (!byCode('tw')) materialLangs.splice(at, 0, {code:'tw', name:'台語＋白話字', nameEn:'Taiwanese + Pe̍h-ōe-jī', abbr:'台', enabled:true, main:true});
  if (!byCode('zy')) materialLangs.splice(at, 0, {code:'zy', name:'注音', nameEn:'Zhuyin', abbr:'注', enabled:true});
  var zy = byCode('zy'); if (zy) delete zy.main;   /* 注音也可選為輔助語系（使用者 2026-11-18） */
})();
function saveMaterialLangs(){
  try { global.localStorage.setItem(ML_KEY, JSON.stringify(materialLangs)); } catch(e){}
}

/* ---- 22. 教材（2026-11-06 新增；來源：客戶 Connect 2.0 規格書 4.8-教材管理 與「教材管理編輯原型」；一階段 A）
   一筆教材＝一本書：多語標題（繁中、英文）＋檔案版本（字體 tc／sc × 輔助語言 en／ja，每格引用一個教材素材 PDF）＋全版本共用的附屬音檔。
   20261110 使用者要求：標題語系增加到前台五種（titleZh 繁中、titleCn 簡中、titleEn 英文、titleJa 日文、titleDe 德文；音檔標題同）；
   檔案版本的主語系（列）、輔助語系（欄）每本教材可自行增加：mainLangs（預設 ['tc','sc']）、auxLangs（預設 ['en','ja']），code 見 22a 教材語系。
   欄位：id、titleZh、titleEn、status（啟用／停用）、
         versions：{ 'tc-en':'檔名', ... } 鍵＝字體-輔助語言，值＝引用的教材素材（資源庫教材庫的檔名）；沒有的組合不寫鍵；
         audios：[{ id, titleZh, titleEn, lesson（書本課次，數字或空）, asset（引用的音頻素材檔名）, pages:{ 'tc-en':起始頁碼, ... } }]，
                 陣列順序＝前台播放清單順序；pages 的鍵與 versions 對齊，移除版本時一併刪除該鍵。
   教材素材與音頻素材本身屬資源庫（a18），這裡只存引用的檔名；時長由音頻素材帶出，不存在教材上。
   產品（a02「使用教材」）以 products[].materialBookIds 引用教材，同時把標題寫進 products[].materials 供其他頁沿用。
   存 localStorage tliMaterialBooks_v1，載入時就地覆蓋初始值；寫入後呼叫 TLI_MASTERS.saveMaterialBooks()。
   20261118 使用者指示（回應客戶 BugSmash #2、#3、#13、#20、#21、#22、#24、#25）新增欄位（舊資料沒有時由 a25 編輯頁補預設）：
     targetLangs：學習目標語言，複選 ['繁中','簡中','台語','外語']；20261119 起不跟檔案版本的主語系連動（BugSmash #13：一般書籍上課的教材可能沒有檔案版本）；舊資料沒有此欄位時由主語系推回初始值
     level：等級 1–10（使用者指示「先給一到十」，空＝未設定）
     tags：類別，用內容標籤（同資源庫的內容標籤詞彙）
     auxOff：true＝不使用輔助語系；此時檔案版本只有一欄，鍵為「主語系-none」（例：tc-none）
     audioMode：'shared'（預設，各版本共用同一個音檔）／'perMain'（依主語系分開上傳音檔）；
     audios[].assets：perMain 時第 2 個起的主語系音檔 {主語系:檔名}；第 1 個主語系沿用 audios[].asset
   20261119 使用者指示（回應客戶 BugSmash #24）：
     shortNameZh／shortNameCn／shortNameEn／shortNameJa／shortNameDe：簡稱，依語系分開填（舊欄位 shortName 視為繁中簡稱，a25 編輯時搬過去）
     pinyin、zhuyin：拼音、注音，兩個文字欄位，各語系共用
     基本資訊的「輔助語言」直接讀寫 auxLangs（與檔案版本的輔助語系欄同一份資料）；輔助語言都不勾時 auxLangs 為空陣列、auxOff=true（BugSmash #13，同日指示） */
var materialBooks = [
 {id:'bk1', titleZh:'新實用華語（上冊）', titleEn:'NEW PRACTICAL CHINESE 1', status:'啟用',
  versions:{'tc-en':'NPC1_TC_EN.pdf', 'tc-ja':'NPC1_TC_JP.pdf', 'sc-en':'NPC1_SC_EN.pdf'},
  audios:[
   {id:'bk1a1', titleZh:'聲調 Tones', titleEn:'Tones', lesson:1, asset:'NPC1_A_0102.mp3', pages:{'tc-en':6, 'tc-ja':6, 'sc-en':5}},
   {id:'bk1a2', titleZh:'語音練習', titleEn:'Pronunciation Drill', lesson:2, asset:'NPC1_A_0204.mp3', pages:{'tc-en':14, 'tc-ja':16, 'sc-en':13}},
   {id:'bk1a3', titleZh:'對話①', titleEn:'Dialogue 1', lesson:1, asset:'NPC1_A_0106.mp3', pages:{'tc-en':8, 'tc-ja':9, 'sc-en':7}},
   {id:'bk1a4', titleZh:'課文朗讀', titleEn:'Text Reading', lesson:3, asset:'NPC1_A_0301.mp3', pages:{'tc-en':18, 'tc-ja':20, 'sc-en':17}},
   {id:'bk1a5', titleZh:'生詞 A', titleEn:'Vocabulary A', lesson:1, asset:'NPC1_A_0107.mp3', pages:{'tc-en':9, 'tc-ja':10, 'sc-en':8}},
   {id:'bk1a6', titleZh:'對話②', titleEn:'Dialogue 2', lesson:2, asset:'NPC1_A_0201.mp3', pages:{'tc-en':12, 'tc-ja':13, 'sc-en':11}}
  ]},
 {id:'bk2', titleZh:'實用視聽華語 第一冊', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk3', titleZh:'新版實用視聽華語 第二冊', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk4', titleZh:'師培教材包', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk5', titleZh:'當代中文課程 第一冊', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk6', titleZh:'遠東生活華語 初級', titleEn:'', status:'停用', versions:{}, audios:[]},
 {id:'bk7', titleZh:'TOCFL 模擬試題本 入門級', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk8', titleZh:'HSK 標準教程 三級', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk9', titleZh:'商務華語會話教材', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk10', titleZh:'兒童華語繪本 第一輯', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk11', titleZh:'文化專題選讀（中高級）', titleEn:'', status:'啟用', versions:{}, audios:[]},
 {id:'bk12', titleZh:'量詞與語法手冊', titleEn:'', status:'啟用', versions:{}, audios:[]},
 /* 20261130 使用者指示：實體課「職場與生活華語（一）」（a02 AP-0038）的教材資源放這本課本。目前沒有檔案版本、音檔、英文書名（待 TLI 提供）。 */
 {id:'bk13', titleZh:'職場與生活華語（一）', titleEn:'', status:'啟用', versions:{}, audios:[]}
];
/* 20261130：主檔之後新增的教材——瀏覽器若已有教材管理存檔（存檔時還沒有這本），讀檔後補上 */
var MB_ADDED = ['bk13'];
var MB_KEY = 'tliMaterialBooks_v1';
function loadMaterialBooks(){
  try {
    var a = JSON.parse(global.localStorage.getItem(MB_KEY) || 'null');
    if (Array.isArray(a) && a.length){
      var seed = materialBooks.slice();
      materialBooks.length = 0; a.forEach(function(x){ materialBooks.push(x); });
      seed.forEach(function(x){ if (MB_ADDED.indexOf(x.id) >= 0 && !a.some(function(y){ return y.id === x.id; })) materialBooks.push(x); });
    }
  } catch(e){}
}
function saveMaterialBooks(){
  try { global.localStorage.setItem(MB_KEY, JSON.stringify(materialBooks)); } catch(e){}
}
loadMaterialBooks();
/* 20261203 使用者指示：教材分類管理（教材管理右上角）。兩層：第一層大領域、第二層子分類；教材用 catIds 關連多個子分類，取代原本的「類別（內容標籤）」。
   存 localStorage tliMaterialCats_v1。初始內容只是示意：大領域「節慶」「職場」為使用者 2026-12-03 舉例，底下的子分類是我補的示意（沒有客戶依據），請到「分類管理」改成實際分類。 */
var MC_KEY = 'tliMaterialCats_v1';
var materialCategories = [
 {id:'mg1', name:'節慶', subs:[{id:'ms1', name:'春節'}, {id:'ms2', name:'中秋節'}, {id:'ms3', name:'端午節'}]},
 {id:'mg2', name:'職場', subs:[{id:'ms4', name:'職場會話'}, {id:'ms5', name:'商務書信'}, {id:'ms6', name:'面試'}]}
];
(function(){ try { var a = JSON.parse(global.localStorage.getItem(MC_KEY) || 'null'); if (Array.isArray(a)){ materialCategories.length = 0; a.forEach(function(x){ materialCategories.push(x); }); } } catch(e){} })();
function saveMaterialCategories(){ try { global.localStorage.setItem(MC_KEY, JSON.stringify(materialCategories)); } catch(e){} }
function materialCatNewId(p){ var mx = 0; materialCategories.forEach(function(g){ var m = new RegExp('^' + p + '(\\d+)$').exec(g.id); if (p === 'mg' && m) mx = Math.max(mx, +m[1]); g.subs.forEach(function(s){ var n = new RegExp('^' + p + '(\\d+)$').exec(s.id); if (p === 'ms' && n) mx = Math.max(mx, +n[1]); }); }); return p + (mx + 1); }
function materialSubInfo(sid){ for (var i = 0; i < materialCategories.length; i++){ var g = materialCategories[i]; for (var j = 0; j < g.subs.length; j++) if (g.subs[j].id === sid) return {parent:g, sub:g.subs[j]}; } return null; }
/* 20261110 檔案版本語系改成 TLI 文案（使用者提供截圖）：主語系 繁體＋注音／簡體＋拼音；輔助語系預設只放英、日，
   泰、德、法等其他語系由使用者用「＋ 新增輔助語系」加入（使用者同日指示）。
   每本教材都套用；已存過其他輔助語系且已放檔案的，保留在後面，不丟資料。 */
var MATERIAL_DEF_MAINS = ['tc','sc'], MATERIAL_DEF_AUXS = ['en','ja'];
materialBooks.forEach(function(b){
  if (b.langPreset === '20261110b') return;
  var usedAux = Object.keys(b.versions || {}).map(function(k){ return k.split('-')[1]; });
  var usedMain = Object.keys(b.versions || {}).map(function(k){ return k.split('-')[0]; });
  b.auxLangs = MATERIAL_DEF_AUXS.concat(usedAux.filter(function(c, i, a){ return MATERIAL_DEF_AUXS.indexOf(c) < 0 && a.indexOf(c) === i; }));
  b.mainLangs = MATERIAL_DEF_MAINS.concat(usedMain.filter(function(c, i, a){ return MATERIAL_DEF_MAINS.indexOf(c) < 0 && a.indexOf(c) === i; }));
  b.langPreset = '20261110b';
});

/* ---- 21. 會員結構：人 × 來源（20261013 新增，欄位定義見檔頭註解；契約檔 _契約_會員結構與啟用_20261013.md） ---- */
var sourceTypes = [
 {id:'direct', name:'直營', en:'Direct'},
 {id:'agent', name:'代理', en:'Agent'},
 {id:'project', name:'專案合作', en:'Project Partnership'},
 {id:'distributor', name:'經銷', en:'Distributor'}
];
var activationStates = [
 {id:'未啟用', name:'未啟用', en:'Not Activated'},
 {id:'已寄通知', name:'已寄通知', en:'Notice Sent'},
 {id:'已啟用', name:'已啟用', en:'Activated'}
];
var activationMethods = [
 {id:'Email 通知', name:'Email 通知', en:'Email notice'},
 {id:'啟用碼', name:'啟用碼', en:'Activation code'}
];
function acc(id, name, email, o){
  var a = {id:id, memberNo:'MA-'+('000000'+id.replace(/\D/g,'')).slice(-6), name:name, email:email, phone:'', sourceType:'direct', sourceUnitId:'tli',
    orgId:'', employeeNo:'', department:'', activationStatus:'已啟用', activationMethod:'Email 通知', activationCode:'', sentAt:'', activatedAt:'',
    orderId:'', createdAt:'2026-09-15', plans:[]};
  for (var k in o) a[k] = o[k];
  if (a.activationMethod === '啟用碼' && !a.activationCode) a.activationCode = 'TLI-' + (id.replace(/\D/g,'') + 'K7M2Q9X4').slice(0,6).toUpperCase();
  if (a.activationStatus === '已啟用' && !a.activatedAt) a.activatedAt = a.createdAt + ' 11:00';
  if (a.activationStatus !== '未啟用' && !a.sentAt) a.sentAt = a.createdAt + ' 09:30';
  return a;
}
var memberAccounts = [
 /* Emma 在三個來源各一筆＝三個帳號：直營／和霖科技（企業，直營帶來）／範例州立大學（專案合作），各自用不同 Email，各自方案與課時 */
 acc('ma01','Emma Johnson','emma.johnson@example.com',{phone:'0912-345-678', createdAt:'2024-08-20', plans:[{name:'中文一對一 20 堂課程包', hoursLeft:'12 堂'},{name:'彈性團體直播・中級會話 B1 班', hoursLeft:'8 堂'}]}),
 acc('ma02','Emma Johnson','emma.johnson@helin.example',{sourceType:'direct', sourceUnitId:'tli', orgId:'ent0', employeeNo:'HL-0231', department:'海外業務部', createdAt:'2026-03-02', plans:[{name:'商務華語企業培訓（公司提供）', hoursLeft:'36 小時'}]}),
 acc('ma03','Emma Johnson','emma.johnson@sample-u.example',{sourceType:'project', sourceUnitId:'p02', createdAt:'2026-08-20', plans:[{name:'華語會話學期方案（專案合作）', hoursLeft:'依班級課表'}]}),
 /* 林佩瑜在直營、代理、經銷各一筆，各用不同 Email（代理來源帳號：註冊時輸入優惠碼建立，不把代理訂單掛在直營帳號） */
 acc('ma04','林佩瑜','peiyu.lin@example.com',{phone:'0938-200-201', createdAt:'2026-07-12', plans:[{name:'中文一對一 20 堂課程包', hoursLeft:'15 堂'}]}),
 acc('ma05','林佩瑜','peiyu.lin.agent@example.com',{sourceType:'agent', sourceUnitId:'p12', createdAt:'2026-09-12', phone:'0938-200-201', plans:[{name:'日常會話 10 堂（代理來源）', hoursLeft:'10 堂'}]}),
 /* 經銷非企業學員：Email 必填、無統編員編；DO-2026-0001（大馬旅遊教育集團） */
 acc('ma10','林佩瑜','peiyu.lin.edu@example.com',{sourceType:'distributor', sourceUnitId:'p05', orderId:'DO-2026-0001', createdAt:'2026-09-01', phone:'0938-200-201', plans:[{name:'日常會話套裝行程（經銷包裝）', hoursLeft:'20 堂'}]}),
 acc('ma11','蔡明哲','tsai.mingzhe@example.com',{sourceType:'distributor', sourceUnitId:'p05', orderId:'DO-2026-0001', createdAt:'2026-09-02', phone:'0938-200-202', plans:[{name:'日常會話套裝行程（經銷包裝）', hoursLeft:'20 堂'}]}),
 acc('ma12','楊雅雯','yang.yawen@example.com',{sourceType:'distributor', sourceUnitId:'p05', orderId:'DO-2026-0001', createdAt:'2026-09-03', phone:'0938-200-203', activationStatus:'已寄通知'}),
 acc('ma13','許家瑋','hsu.jiawei@example.com',{sourceType:'distributor', sourceUnitId:'p05', orderId:'DO-2026-0001', createdAt:'2026-09-04', phone:'0938-200-204'}),
 acc('ma14','周思穎','chou.siying@example.com',{sourceType:'distributor', sourceUnitId:'p05', orderId:'DO-2026-0001', createdAt:'2026-09-05', phone:'0938-200-205'}),
 acc('ma15','羅冠霖','luo.guanlin@example.com',{sourceType:'distributor', sourceUnitId:'p05', orderId:'DO-2026-0001', createdAt:'2026-09-06', phone:'0938-200-206', activationStatus:'未啟用'}),
 acc('ma16','Nguyen Minh Anh','minhanh.nguyen@example.com',{sourceType:'distributor', sourceUnitId:'p06', orderId:'DO-2026-0002', createdAt:'2026-09-10', plans:[{name:'商務華語入門包（經銷包裝）', hoursLeft:'16 堂'}]}),
 acc('ma17','Tran Quoc Bao','bao.tran@example.com',{sourceType:'distributor', sourceUnitId:'p06', orderId:'DO-2026-0002', createdAt:'2026-09-10', activationStatus:'已寄通知'}),
 acc('ma18','김서연','seoyeon.kim@example.com',{sourceType:'distributor', sourceUnitId:'p07', orderId:'DO-2026-0003', createdAt:'2026-09-18', plans:[{name:'日常會話套裝行程（經銷包裝）', hoursLeft:'20 堂'}]}),
 acc('ma19','이도윤','doyoon.lee@example.com',{sourceType:'distributor', sourceUnitId:'p07', orderId:'DO-2026-0003', createdAt:'2026-09-18', activationStatus:'未啟用'}),
 /* 經銷帶來的企業員工（企業白名單：有 Email 走啟用信；無 Email 走啟用碼，登入用企業代碼＋員編） */
 acc('ma20','黃怡君','yichun.huang@antai.example',{sourceType:'distributor', sourceUnitId:'p05', orgId:'ent3', employeeNo:'AT-1001', department:'業務一部', orderId:'DO-2026-0004', createdAt:'2026-09-20', plans:[{name:'商務華語企業培訓（經銷包裝）', hoursLeft:'30 小時'}]}),
 acc('ma21','張志豪','chihhao.chang@antai.example',{sourceType:'distributor', sourceUnitId:'p05', orgId:'ent3', employeeNo:'AT-1002', department:'業務一部', orderId:'DO-2026-0004', createdAt:'2026-09-20', activationStatus:'已寄通知'}),
 acc('ma22','吳淑芬','shufen.wu@antai.example',{sourceType:'distributor', sourceUnitId:'p05', orgId:'ent3', employeeNo:'AT-1003', department:'理賠部', orderId:'DO-2026-0004', createdAt:'2026-09-20', activationStatus:'未啟用'}),
 acc('ma23','劉建國','',{sourceType:'distributor', sourceUnitId:'p05', orgId:'ent3', employeeNo:'AT-1004', department:'客服部', orderId:'DO-2026-0004', createdAt:'2026-09-20', activationMethod:'啟用碼', activationStatus:'已寄通知'}),
 acc('ma24','鄭雅婷','yating.cheng@ruixin.example',{sourceType:'distributor', sourceUnitId:'p07', orgId:'ent4', employeeNo:'RX-0310', department:'投資部', createdAt:'2026-09-25'}),
 acc('ma25','謝宗翰','',{sourceType:'distributor', sourceUnitId:'p06', orgId:'ent7', employeeNo:'DX-2207', department:'倉儲部', orderId:'DO-2026-0005', createdAt:'2026-09-28', activationMethod:'啟用碼', activationStatus:'未啟用'}),
 acc('ma26','蘇美惠','',{sourceType:'distributor', sourceUnitId:'p06', orgId:'ent7', employeeNo:'DX-2208', department:'報關部', orderId:'DO-2026-0005', createdAt:'2026-09-28', activationMethod:'啟用碼', activationStatus:'已啟用'}),
 /* 其他企業員工：直營、代理、專案合作帶來 */
 acc('ma30','陳雅萍','yaping.chen@helin.example',{sourceType:'direct', sourceUnitId:'tli', orgId:'ent0', employeeNo:'HL-0232', department:'海外業務部', createdAt:'2026-03-02'}),
 acc('ma31','周柏廷','boting.chou@helin.example',{sourceType:'direct', sourceUnitId:'tli', orgId:'ent0', employeeNo:'HL-0305', department:'研發部', createdAt:'2026-03-02', activationStatus:'已寄通知'}),
 acc('ma32','賴冠廷','guanting.lai@beichen.example',{sourceType:'agent', sourceUnitId:'p08', orgId:'ent1', employeeNo:'BC-0771', department:'採購部', createdAt:'2026-05-11'}),
 acc('ma33','徐佳蓉','jiarong.hsu@beichen.example',{sourceType:'agent', sourceUnitId:'p08', orgId:'ent1', employeeNo:'BC-0772', department:'採購部', createdAt:'2026-05-11', activationStatus:'未啟用'}),
 acc('ma34','洪志遠','',{sourceType:'agent', sourceUnitId:'p08', orgId:'ent1', employeeNo:'BC-0773', department:'生產部', createdAt:'2026-05-11', activationMethod:'啟用碼', activationStatus:'已寄通知'}),
 acc('ma35','葉宇軒','yuhsuan.yeh@xiangyu.example',{sourceType:'project', sourceUnitId:'p02', orgId:'ent11', employeeNo:'XY-0412', department:'船務部', createdAt:'2026-08-30'}),
 /* 20261111：範例州立大學學生（與專案名單 pr14 同一人、同一 Email），供帳號開通頁示範「已寄開通信、尚未開通」的 1A 情境 */
 acc('ma40','Lucas Hall','l.hall@students.sample-u.example',{sourceType:'project', sourceUnitId:'p02', createdAt:'2027-02-01', activationStatus:'已寄通知', plans:[{name:'華語會話學期方案（專案合作）', hoursLeft:'依班級課表'}]})
];
/* 經銷訂單（TLI 後台建立；a20 經銷夥伴「經銷訂單」分頁）；planId 對應 packages 的 id */
var distOrders = [
 {id:'DO-2026-0001', partnerId:'p05', planId:'pk1', seats:6, kind:'individual', orgId:'', createdAt:'2026-08-28', status:'已匯入名單'},
 {id:'DO-2026-0002', partnerId:'p06', planId:'pk2', seats:4, kind:'individual', orgId:'', createdAt:'2026-09-08', status:'匯入中'},
 {id:'DO-2026-0003', partnerId:'p07', planId:'pk1', seats:3, kind:'individual', orgId:'', createdAt:'2026-09-15', status:'匯入中'},
 {id:'DO-2026-0004', partnerId:'p05', planId:'pk4', seats:10, kind:'enterprise', orgId:'ent3', createdAt:'2026-09-18', status:'匯入中'},
 {id:'DO-2026-0005', partnerId:'p06', planId:'pk4', seats:5, kind:'enterprise', orgId:'ent7', createdAt:'2026-09-26', status:'匯入中'},
 {id:'DO-2026-0006', partnerId:'p07', planId:'pk2', seats:8, kind:'individual', orgId:'', createdAt:'2026-10-09', status:'待匯入名單'},
 {id:'DO-2026-0007', partnerId:'p11', planId:'pk2', seats:6, kind:'individual', orgId:'', createdAt:'2026-07-28', status:'待匯入名單'}
];
var MA_KEY = 'tliMemberAccounts_v2', DO_KEY = 'tliDistOrders_v1';
function loadMemberData(){
  try {
    var a = JSON.parse(global.localStorage.getItem(MA_KEY) || 'null');
    var b = JSON.parse(global.localStorage.getItem(DO_KEY) || 'null');
    if (Array.isArray(a) && Array.isArray(b)){
      memberAccounts.length = 0; a.forEach(function(x){ memberAccounts.push(x); });
      distOrders.length = 0; b.forEach(function(x){ distOrders.push(x); });
    }
  } catch(e){}
}
function saveMemberData(){
  try {
    global.localStorage.setItem(MA_KEY, JSON.stringify(memberAccounts));
    global.localStorage.setItem(DO_KEY, JSON.stringify(distOrders));
  } catch(e){}
}
loadMemberData();
function memberScope(a){ return a.orgId || a.sourceUnitId || 'tli'; }
function sourceTypeName(id){ var t = sourceTypes.filter(function(x){ return x.id === id; })[0]; return t ? t.name : id; }
function sourceUnitName(a){
  if (a.orgId){ var o = orgCustomers.filter(function(x){ return x.id === a.orgId; })[0]; return o ? o.name : a.orgId; }
  if (!a.sourceUnitId || a.sourceUnitId === 'tli') return 'TLI 直營';
  var p = partners.filter(function(x){ return x.id === a.sourceUnitId; })[0];
  return p ? p.name : a.sourceUnitId;
}
function accountsByEmail(email){
  var e = String(email || '').trim().toLowerCase();
  if (!e) return [];
  return memberAccounts.filter(function(a){ return (a.email || '').toLowerCase() === e; });
}
/* 優惠碼＝partners 裡 type 'agent' 的 code（a20 的優惠碼欄）；p07 註冊輸入後建立該代理來源帳號，m13 結帳用它判斷帳號是否屬於該代理 */
function agentByCode(code){
  var c = String(code || '').trim().toUpperCase();
  return c ? (partners.filter(function(p){ return p.type === 'agent' && p.status === '啟用' && String(p.code).toUpperCase() === c; })[0] || null) : null;
}
function agentById(id){ return partners.filter(function(p){ return p.type === 'agent' && p.id === id; })[0] || null; }
function accountsOfOrder(orderId){ return memberAccounts.filter(function(a){ return a.orderId === orderId; }); }
function findOrgByCode(code){
  var c = String(code || '').trim().toUpperCase();
  return orgCustomers.filter(function(o){ return o.code === c; })[0] || null;
}
/* 啟用碼單一來源（p13 驗證、h02 匯出與寄信、a20 寄信與匯出都用這支）：
   重寄後的新碼（linkToken）優先；其次主檔 activationCode；都沒有就照舊規則由帳號 id 派生。 */
function activationCodeOf(a){
  return String(a.linkToken || a.activationCode || ('TLI-' + ((String(a.id || '').replace(/\D/g, '') + 'K7M2Q9X4').slice(0, 6).toUpperCase()))).toUpperCase();
}
/* 寄信或匯出前呼叫：把目前有效的碼寫回帳號，之後各頁讀到同一個值 */
function ensureActivationCode(a){ if (!a.activationCode && !a.linkToken) a.activationCode = activationCodeOf(a); return activationCodeOf(a); }
/* 啟用信連結（p13 支援的格式）：有 Email 用 ?email=&code=；無 Email 的企業員工用 ?org=&emp=&code=。
   prefix 是從呼叫頁到 公開網站/ 的相對路徑，例：'../公開網站/'。 */
function activationLinkOf(a, prefix){
  var code = encodeURIComponent(activationCodeOf(a)), base = (prefix || '') + 'p13_activate.html';
  if (a.email) return base + '?email=' + encodeURIComponent(a.email) + '&code=' + code;
  var o = a.orgId ? orgCustomers.filter(function(x){ return x.id === a.orgId; })[0] : null;
  return base + '?org=' + encodeURIComponent(o ? o.code : '') + '&emp=' + encodeURIComponent(a.employeeNo || '') + '&code=' + code;
}
function newActivationCode(){
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < 6; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return 'TLI-' + s;
}

/* ================= 工具函式 ================= */
function options(listName, opts){
  opts = opts || {};
  var valueKey = opts.valueKey || 'id';
  var labelKey = opts.labelKey || 'name';
  var list = global.TLI_MASTERS[listName] || [];
  if (opts.filter) list = list.filter(opts.filter);
  return list.map(function(item){
    return '<option value="'+item[valueKey]+'">'+item[labelKey]+'</option>';
  }).join('');
}
function byId(listName, id){
  var list = global.TLI_MASTERS[listName] || [];
  return list.find(function(item){ return item.id === id; }) || null;
}
var MANAGE_LINKS = {
  campuses:'a17_master_data.html#master-campus',
  deliveryModes:'a17_master_data.html#master-mode',
  teachLangs:'a17_master_data.html#master-lang',
  levelSystems:'a17_master_data.html#master-level',
  uiLocales:'a17_master_data.html#master-lang',
  ruleSets:'a17_master_data.html#rule-cancel',
  videoTools:'a17_master_data.html#rule-classroom',
  productCategories:'a02_products.html',
  products:'a02_products.html',
  programs:'a02_products.html?view=programs',
  teachers:'a10_teachers.html',
  orgCustomers:'a19_b2b_enterprise.html',
  partners:'a20_agents.html',
  projectClasses:'a20_agents.html',
  projectRoster:'a20_agents.html',
  memberAccounts:'a01_member_rules.html',
  distOrders:'a20_agents.html',
  packages:'a04_packages.html',
  projects:'a21_projects.html',
  videoLibrary:'a18_resource_library.html',
  quizzes:'a22_quizzes.html',
  bundles:'a04_packages.html',
  advisors:'a14_feedback.html',
  paymentMethods:'a23_payment_gateways.html'
};
function manageLink(listName){
  var href = MANAGE_LINKS[listName] || 'a17_master_data.html';
  return '<a class="manage-link" href="'+href+'">管理選項 →</a>';
}

/* ---- 20261013 會員區「目前帳號」：一次只看一個帳號（人 × 來源），切換＝換帳號，不是合併檢視 ----
   currentAccount()    依網址 ?acct=、其次 sessionStorage、預設 ma01（Emma 直營帳號）
   accountPlanIds(a)   示範頁面用 plan-a…plan-e 等方案代碼；依帳號來源對應：
                       直營（無企業）→ 自費方案；和霖科技（ent0）→ plan-c；專案合作（p02）→ plan-d；
                       其他帳號（經銷、其他企業…）沒有示範方案代碼，改用帳號自己的 plans 欄
   planAllowed(id)     頁面資料依 planId 過濾用；沒有 planId 的資料視為通過
   applyMemberAccount() 會員區頁面載入後自動執行：側欄身分、隱藏不屬於此帳號的方案區塊、帳號選單（所屬單位／改密碼） */
var DEMO_DIRECT_PLANS = ['plan-a','plan-b','plan-e','plan-adv','plan-culture'];
function currentAccount(){
  var id = '';
  try { id = new URLSearchParams(global.location.search).get('acct') || ''; } catch(e){}
  try { if (id) global.sessionStorage.setItem('tliAcct', id); else id = global.sessionStorage.getItem('tliAcct') || ''; } catch(e){}
  var a = memberAccounts.filter(function(x){ return x.id === id; })[0] || memberAccounts.filter(function(x){ return x.id === 'ma01'; })[0] || memberAccounts[0];
  return a;
}
function accountPlanIds(a){
  a = a || currentAccount();
  if (a.id === 'ma01' || (a.sourceType === 'direct' && !a.orgId && a.sourceUnitId === 'tli' && a.id === 'ma01')) return DEMO_DIRECT_PLANS.slice();
  if (a.orgId === 'ent0' && a.id === 'ma02') return ['plan-c'];
  if (a.id === 'ma03') return ['plan-d'];
  return [];
}
function planAllowed(id){
  if (!id || id === 'plan-lounge') return true;
  return accountPlanIds().indexOf(id) >= 0;
}
function isDemoAccount(a){ a = a || currentAccount(); return ['ma01','ma02','ma03'].indexOf(a.id) >= 0; }
function memT(zh, en){ return global.TLI_I18N && global.TLI_I18N.t ? global.TLI_I18N.t(zh, en) : zh; }
function accountSourceLabel(a){
  var typ = a.orgId ? memT('企業','Company') : (a.sourceType === 'direct' ? '' : sourceTypeName(a.sourceType));
  var nm = sourceUnitName(a);
  return a.sourceType === 'direct' && !a.orgId ? memT('TLI 直營','TLI Direct') : nm;
}
function escM(x){ return String(x == null ? '' : x).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
function renderAccountChrome(){
  var doc = global.document, a = currentAccount();
  var unit = a.sourceType === 'direct' && !a.orgId ? memT('TLI 直營','TLI Direct') : sourceUnitName(a);
  var roleZh = memT('學員','Student');
  Array.prototype.forEach.call(doc.querySelectorAll('.side-identity'), function(el){
    el.innerHTML = escM(a.name) + '｜' + escM(roleZh) + '<div style="font-size:12px;font-weight:400;opacity:.75;margin-top:2px">' + escM(unit) + '</div>';
  });
  Array.prototype.forEach.call(doc.querySelectorAll('[data-plan-id]'), function(el){
    el.style.display = el.getAttribute('data-plan-id').split(/\s+/).some(planAllowed) ? '' : 'none';
  });
  /* 帳號選單 */
  var bar = doc.querySelector('.topbar-actions');
  if (!bar) return;
  var wrap = doc.getElementById('acctMenuWrap');
  if (!wrap){
    wrap = doc.createElement('div'); wrap.id = 'acctMenuWrap'; wrap.style.cssText = 'position:relative;display:inline-block';
    bar.appendChild(wrap);
    doc.addEventListener('click', function(e){ var p = doc.getElementById('acctPanel'); if (p && !wrap.contains(e.target)) p.style.display = 'none'; });
  }
  var onProfile = /m07_profile/.test(global.location.pathname);
  var h = '<button type="button" id="acctBtn" aria-label="' + escM(memT('帳號選單','Account menu')) + '" style="width:32px;height:32px;border-radius:50%;border:1px solid #E4E7EC;background:#1B4E8C;color:#fff;font-size:13px;font-weight:700;cursor:pointer">' + escM(a.name.charAt(0).toUpperCase()) + '</button>' +
    '<div id="acctPanel" style="display:none;position:absolute;right:0;top:40px;width:250px;background:#fff;border:1px solid #E4E7EC;border-radius:8px;box-shadow:0 8px 24px rgba(16,24,40,.16);padding:6px 0;z-index:80;font-size:13px;color:#101828;text-align:left">' +
    '<div style="padding:8px 14px;border-bottom:1px solid #E4E7EC"><div style="font-weight:700">' + escM(a.name) + '</div><div style="font-size:12px;color:#667085">' + escM(unit) + (a.email ? '｜' + escM(a.email) : '') + '</div></div>';
  h += '<a href="' + (onProfile ? '#card' : 'm07_profile.html#card') + '" onclick="document.getElementById(\'acctPanel\').style.display=\'none\'" style="display:block;padding:7px 14px;color:#101828;text-decoration:none;border-top:1px solid #E4E7EC">' + escM(memT('數位會員卡','Digital member card')) + '</a>';
  h += (onProfile ? '<a href="javascript:void(0)" onclick="openPasswordSheet()"' : '<a href="m07_profile.html?pw=1"') + ' style="display:block;padding:7px 14px;color:#101828;text-decoration:none;border-top:1px solid #E4E7EC">' + escM(memT('改密碼','Change password')) + '</a></div>';
  wrap.innerHTML = h;
  doc.getElementById('acctBtn').onclick = function(e){ e.stopPropagation(); var p = doc.getElementById('acctPanel'); p.style.display = p.style.display === 'none' ? 'block' : 'none'; };
}
function applyMemberAccount(){
  renderAccountChrome();
  if (global.TLI_I18N && global.TLI_I18N.onRefresh) global.TLI_I18N.onRefresh(renderAccountChrome);
}
if (global.document && /\/會員區\/|%E6%9C%83%E5%93%A1%E5%8D%80/.test(global.location.pathname)){
  global.document.addEventListener('DOMContentLoaded', applyMemberAccount);
}

/* ---- 標籤主檔（2026-11-08 新增；客戶 4.2 標籤系統：內容標籤／銷售標籤／促銷標籤；管理頁在 a17「基礎資料設定」的「標籤管理」）----
   內容標籤：Product 與 Resource 共用同一套詞彙；僅系統管理員可新增。詞彙沿用 a18 目前的示範標籤（客戶正式詞彙待補）。
   銷售標籤：決定 Package 出現在哪個銷售頁；詞彙固定（中文、外文、文化、商業、師培），不提供新增（新增銷售頁需開發配合）；slug 與前台路由綁定。
   促銷標籤：行銷用，行銷單位＋管理員可新增。
   欄位：id、name、enabled、created（ISO 時間）；salesTags 另有 slug；use／resUse 是「示意」的使用數（資源端與 Package 端尚無真實資料）。
   產品端的使用數由 products[].contentTags 即時計算。改名會同步更新產品上的標籤；啟用中的標籤才會出現在選單。
   以 localStorage 保存（跨頁共用），重新整理後仍在；清除瀏覽器資料即還原示範資料。 */
var contentTags = [
 {id:'ct1', name:'情境圖',   enabled:true, created:'2026-09-07T13:58:45', resUse:12},
 {id:'ct2', name:'初級',     enabled:true, created:'2026-09-07T13:58:45', resUse:27},
 {id:'ct3', name:'詞彙卡',   enabled:true, created:'2026-09-07T13:58:45', resUse:8},
 {id:'ct4', name:'文化',     enabled:true, created:'2026-09-07T13:58:45', resUse:9},
 {id:'ct5', name:'中級',     enabled:true, created:'2026-09-07T13:58:45', resUse:5},
 {id:'ct6', name:'會話講解', enabled:true, created:'2026-09-07T13:58:45', resUse:3},
 {id:'ct7', name:'聽力',     enabled:true, created:'2026-09-07T13:58:45', resUse:0},
 {id:'ct8', name:'朗讀',     enabled:true, created:'2026-09-07T13:58:45', resUse:0}
];
var salesTags = [
 {id:'st1', name:'中文', slug:'chinese',          enabled:true, created:'2026-09-07T16:09:14', use:11},
 {id:'st2', name:'外文', slug:'foreign',          enabled:true, created:'2026-09-07T16:09:14', use:1},
 {id:'st3', name:'文化', slug:'culture',          enabled:true, created:'2026-09-07T16:09:14', use:9},
 {id:'st4', name:'商業', slug:'business',         enabled:true, created:'2026-09-07T16:09:14', use:0},
 {id:'st5', name:'師培', slug:'teacher-training', enabled:true, created:'2026-09-07T16:09:14', use:0}
];
var promoTags = [
 {id:'pt1', name:'夏季促銷', enabled:true, created:'2026-09-07T19:27:33', use:0},
 {id:'pt2', name:'百大名師', enabled:true, created:'2026-09-07T19:27:45', use:0}
];
/* 示範用：把內容標籤分給既有產品（只用前 6 個標籤，「聽力」「朗讀」保持未使用，才看得到「可刪除」的情況） */
products.forEach(function(p, i){
  var pool = ['情境圖','初級','詞彙卡','文化','中級','會話講解'];
  p.contentTags = (p.contentTags && p.contentTags.length) ? p.contentTags : (i % 3 === 2 ? [pool[i % 6]] : [pool[i % 6], pool[(i + 2) % 6]]);
});
/* 示範用（示意）：資源庫素材的內容標籤，供挑選彈窗的「內容標籤」篩選使用；規則：圖片沿用 a18 的分法，其餘依序輪流分配前 6 個標籤。 */
resourceLibraries.forEach(function(lib, li){
  var pool = ['情境圖','初級','詞彙卡','文化','中級','會話講解'];
  lib.tags = lib.tags || {};
  lib.items.forEach(function(n, i){
    var id = lib.prefix + i;
    if (lib.tags[id]) return;
    lib.tags[id] = lib.key === 'images' ? (i % 3 === 0 ? ['情境圖','初級'] : (i % 3 === 1 ? ['詞彙卡'] : ['文化'])) : [pool[(i + li) % pool.length]];
  });
});
var TAG_KEY = 'tliTags_v1';
function loadTags(){
  try {
    var o = JSON.parse(global.localStorage.getItem(TAG_KEY) || 'null');
    if (!o) return;
    [['contentTags', contentTags], ['salesTags', salesTags], ['promoTags', promoTags]].forEach(function(x){
      if (Array.isArray(o[x[0]]) && o[x[0]].length){ x[1].length = 0; o[x[0]].forEach(function(t){ x[1].push(t); }); }
    });
    if (o.productTags){ products.forEach(function(p){ if (o.productTags[p.id]) p.contentTags = o.productTags[p.id]; }); }
  } catch(e){}
}
function saveTags(){
  try {
    var pt = {}; products.forEach(function(p){ pt[p.id] = p.contentTags || []; });
    global.localStorage.setItem(TAG_KEY, JSON.stringify({contentTags:contentTags, salesTags:salesTags, promoTags:promoTags, productTags:pt}));
  } catch(e){}
}
function activeContentTagNames(){ return contentTags.filter(function(t){ return t.enabled; }).map(function(t){ return t.name; }); }
function contentTagProductUse(name){ return products.filter(function(p){ return (p.contentTags || []).indexOf(name) >= 0; }).length; }
loadTags();

global.TLI_MASTERS = {
  currentAccount: currentAccount,
  accountPlanIds: accountPlanIds,
  planAllowed: planAllowed,
  isDemoAccount: isDemoAccount,
  applyMemberAccount: applyMemberAccount,
  campuses: campuses,
  deliveryModes: deliveryModes,
  teachLangs: teachLangs,
  levelSystems: levelSystems,
  uiLocales: uiLocales,
  /* 20260929 會員分類（客戶 2024-08 原文定義）：全站顯示一律「中文（代碼）」，選 B／G 才需填企業／機構名稱 */
  memberTiers: [
    {code:'C',   name:'一般學生',         en:'Individual',            needOrg:false},
    {code:'BIP', name:'公司預算未簽約',   en:'Company-funded (no contract)', needOrg:false},
    {code:'B',   name:'企業簽約',         en:'Corporate contract',    needOrg:true},
    {code:'G',   name:'政府單位',         en:'Government contract',   needOrg:true}
  ],
  ruleSets: ruleSets,
  videoTools: videoTools,
  resourceLibraries: resourceLibraries,
  contentTags: contentTags,
  salesTags: salesTags,
  promoTags: promoTags,
  saveTags: saveTags,
  activeContentTagNames: activeContentTagNames,
  contentTagProductUse: contentTagProductUse,
  productCategoryGroups: productCategoryGroups,
  productCategories: productCategories,
  products: products,
  teachers: teachers,
  partners: partners,
  projectClasses: projectClasses,
  onsiteSyllabus: onsiteSyllabus,
  onsiteQuizQuestions: onsiteQuizQuestions,
  onsiteCourseSeed: onsiteCourseSeed,
  onsiteCourseSaved: onsiteCourseSaved,
  richHtml: richHtml, goalMark: goalMark, goalHtml: goalHtml, /* 20261214 核心目標靶心圖示 */
  onsiteCourseSave: onsiteCourseSave,
  onsitePrepItems: onsitePrepItems,
  resourceDownloadable: resourceDownloadable, libAssetDownloadable: libAssetDownloadable, /* 20261216 */
  courseLevels: courseLevels, /* 20261214 */
  ONSITE_WL1: ONSITE_WL1, onsiteWl1Rows: onsiteWl1Rows, onsiteWl1Seed: onsiteWl1Seed, onsiteUnit: onsiteUnit, onsiteUnitFrom: onsiteUnitFrom, /* 20261130；onsiteUnitFrom 20261215 */ onsiteWl1Info: onsiteWl1Info, /* 20261202 */
  libAssetName: libAssetName,
  projectRoster: projectRoster,
  orgCustomers: orgCustomers,
  sourceTypes: sourceTypes,
  activationStates: activationStates,
  activationMethods: activationMethods,
  memberAccounts: memberAccounts,
  distOrders: distOrders,
  memberScope: memberScope,
  sourceTypeName: sourceTypeName,
  sourceUnitName: sourceUnitName,
  accountsByEmail: accountsByEmail,
  accountsOfOrder: accountsOfOrder,
  agentByCode: agentByCode,
  agentById: agentById,
  findOrgByCode: findOrgByCode,
  newActivationCode: newActivationCode,
  activationCodeOf: activationCodeOf,
  ensureActivationCode: ensureActivationCode,
  activationLinkOf: activationLinkOf,
  saveMemberData: saveMemberData,
  reloadMemberData: loadMemberData,
  packages: packages,
  programs: programs, PROGRAM_STATUSES: PROGRAM_STATUSES, PROGRAM_LOCALES: PROGRAM_LOCALES, programL5: programL5, programText: programText, programLocKey: programLocKey, programById: programById, programClassTypes: programClassTypes, programsOfCourse: programsOfCourse, programCourseLabel: programCourseLabel, /* 20261203 學程 */
  projects: projects,
  videoLibrary: videoLibrary,
  quizzes: quizzes, certExams: certExams,
  selfPacedItemTypes: selfPacedItemTypes,
  selfPacedOutlines: selfPacedOutlines,
  selfPacedResources: selfPacedResources,
  productTypeCover: productTypeCover,
  productCover: productCover,
  buildSelfPacedOutline: buildSelfPacedOutline,
  bundles: bundles,
  advisors: advisors,
  paymentMethods: paymentMethods,
  learningTopics: learningTopics,
  guessLevelId: guessLevelId,
  options: options,
  byId: byId,
  materialBooks: materialBooks, materialCategories: materialCategories, saveMaterialCategories: saveMaterialCategories, materialCatNewId: materialCatNewId, materialSubInfo: materialSubInfo,
  saveMaterialBooks: saveMaterialBooks,
  materialLangs: materialLangs,
  materialDefMains: MATERIAL_DEF_MAINS,
  materialDefAuxs: MATERIAL_DEF_AUXS,
  saveMaterialLangs: saveMaterialLangs,
  reloadMaterialBooks: loadMaterialBooks,
  saveProjectData: saveProjectData,
  reloadProjectData: loadProjectData,
  manageLink: manageLink
};

})(window);
