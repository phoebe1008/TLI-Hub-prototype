/* 個人學習成果報告畫面（教師端 t14「個人報告」、學員端 m18「查看完整學習報告」共用）
   20261216 使用者指示：學生儀表板加按鈕看自己的學習報告，畫面同教師端該學生的報告；由 教師端/t14_learning_report.html 抽出，兩邊讀同一份。
   學員版（opts.teacher=false）不顯示教師專用的「報告狀態」與鎖定說明；報告狀態標籤、填寫評量、模板設定等教師操作仍在 t14。
   依賴：_project_learning.js（TLI_PL）、_learning_report.js（TLI_RPT）。 */
(function (g) {
  var PL = g.TLI_PL, T = PL.T, esc = PL.esc, RPT = g.TLI_RPT;
  var HOURS = RPT.HOURS, TARGET = RPT.TARGET, CRIT = RPT.CRIT, TEST_KEYS = RPT.TEST_KEYS, STR_P = RPT.STR_P, IMP_P = RPT.IMP_P, COURSE_NAME = RPT.COURSE_NAME;
  function testName(k){ return RPT.testName(k); }
  function testDate(c, k){ return RPT.testDate(c, k); }
  function attRate(d){ return RPT.attRate(d); }
  function done(d){ return RPT.done(d); }
  function slash(d){ return d.replace(/-/g,'/'); }
/* 五項核心能力（11/23 會議決議 1）、評分量尺、情境任務（原在 t14） */
var SKILLS = [
  {k:'L', zh:'聽力', en:'Listening', d:['日常與職場情境的聽解','Listening in daily and workplace contexts'], ind:[
    ['能聽懂本階段程度的課堂說明及任務指示','Understands common classroom instructions given in Chinese'],
    ['聽懂階段程度主題的對話，抓出關鍵訊息','Identifies key information in short conversations on familiar topics'],
    ['聽懂階段程度的詞彙與句義','Understands level-appropriate vocabulary and sentence meanings'],
    ['聽懂階段程度的內容並回答問題','Comprehends short audio recordings and answers related questions'],
    ['能從符合本階段程度的口語內容中辨識並擷取重要資訊','Understands simple workplace requests and task instructions']]},
  {k:'S', zh:'口說', en:'Speaking', d:['發音、表達與互動','Pronunciation, expression and interaction'], ind:[
    ['聲調與發音清楚，聽者能理解','Produces clear tones and pronunciation that are easy to understand'],
    ['能運用此階段學過的詞彙與句型表達意思','Formulates complete short sentences using learned vocabulary and structures'],
    ['能針對此階段所學主題進行口語描述及表達','Introduces oneself and discusses basic work and daily life topics'],
    ['能在符合本階段程度的情境中提問、回答及進行對話','Asks and answers questions to complete short conversational tasks'],
    ['能根據階段程度提出請求或完成溝通任務','Expresses basic needs and asks for assistance appropriately']]},
  {k:'R', zh:'閱讀', en:'Reading', d:['拼音／漢字認讀與短文理解','Pinyin/character recognition and short-text comprehension'], ind:[
    ['能辨識及理解本階段所學的拼音或漢字','Reads learned Pinyin accurately with correct tones'],
    ['能理解本階段所學詞彙、句型及句義','Recognizes common Chinese characters and vocabulary taught in class'],
    ['能理解本階段程度的對話與短文','Comprehends short dialogues and texts in the course materials'],
    ['能理解本階段程度所呈現的短文、資訊或文章','Understands practical task information such as notices, signs, and prices'],
    ['能從本階段程度的文字內容中找出重點及所需資訊','Extracts key details (e.g., time, location) from short messages']]},
  {k:'W', zh:'書寫', en:'Writing', d:['拼音輸入與短句書寫','Pinyin input and short-sentence writing'], ind:[
    ['能以手寫或輸入方式正確打出階段所學詞彙','Types correct words accurately using Pinyin input'],
    ['能使用正確語序，寫出符合本階段的句子','Writes simple sentences with correct word order'],
    ['能運用本階段所學詞彙與句型進行造句或寫作','Constructs sentences using target grammar patterns learned in class'],
    ['能依照情境需求完成指定書寫任務','Fills in basic personal details and level-appropriate forms'],
    ['能針對本階段主題或情境，撰寫適當文字訊息','Writes short notes, such as scheduling meetings or replying to colleagues']]},
  {k:'I', zh:'互動與溝通', en:'Interaction', d:['雙向交流與對話流暢度','Two-way exchange and conversational fluency'], ind:[
    ['能理解並適切回應他人的訊息','Comprehends and responds appropriately to messages from conversation partners'],
    ['能主動發起及參與交流','Initiates and actively participates in everyday spoken exchanges'],
    ['能維持並推進雙向溝通','Sustains and moves forward a basic two-way communication'],
    ['能確認訊息、澄清誤解及修復溝通','Confirms details, clarifies misunderstandings, and repairs communication breakdowns'],
    ['能透過互動與他人共同完成溝通目的','Collaborates effectively through interaction to achieve shared communicative goals']]}
];
var SCALE = [['尚未掌握','Not yet'],['初步掌握','Emerging'],['基本掌握','Developing'],['良好掌握','Proficient'],['熟練掌握','Advanced']];
var TASKS_ON = true;
var TASKS = [['介紹自己及工作資訊','Introduce oneself and one\'s job'],['日常寒暄及問候','Everyday greetings and small talk'],['確認會議日期與時間','Confirm meeting dates and times'],['提出日常生活需求','Express everyday needs'],['描述簡單職場問題','Describe simple workplace problems']];
var TASK_ST = {I:['可獨立完成','Can do independently','badge-ok'], H:['需要提示','Needs prompting','badge-info'], N:['尚未達成','Not yet achieved','badge-warn'], X:['未評量','Not assessed','badge-muted']};
/* 計算 */
function avg(a){ a = a.filter(function(x){ return x!=null && !isNaN(x); }); return a.length ? a.reduce(function(s,x){ return s+x; },0)/a.length : null; }
function f1(x){ return x==null ? '—' : (Math.round(x*10)/10).toFixed(1); }
function f0(x){ return x==null ? '—' : String(Math.round(x)); }
function pct1(x){ return x==null ? '—' : (Math.round(x*10)/10).toFixed(1)+'%'; }
/* 20261124 使用者指示：先移除 N/A 選項；保留 'NA' 判斷只為相容舊的 localStorage 資料 */
function skillScore(d, phase, k){ var a = (d.ind[phase]||{})[k] || []; return avg(a.map(function(v){ return (v==null||v==='NA') ? null : +v; })); }
function doneBadge(d){ return done(d) ? '<span class="badge badge-ok">'+T('完成','Completed')+'</span>' : '<span class="badge badge-danger">'+T('未完成','Not completed')+'</span>'; }
/* 圖表（SVG，期初＝橘、期末＝藍：11/23 會議決議 1） */
function barChart(items){
  var W=560, H=230, L=34, R=10, Tp=22, B=46, pw=W-L-R, ph=H-Tp-B, n=items.length, slot=pw/Math.max(n,1), bw=Math.min(64, slot*0.5);
  var s = '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+T('測驗平均分數長條圖','Test average bar chart')+'">';
  [0,25,50,75,100].forEach(function(v){ var y=Tp+ph-ph*v/100; s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y+'" y2="'+y+'" stroke="#EEF0F3" stroke-width="1"/><text x="'+(L-6)+'" y="'+(y+4)+'" font-size="11" fill="#667085" text-anchor="end">'+v+'</text>'; });
  s += '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+(Tp+ph)+'" y2="'+(Tp+ph)+'" stroke="#98A2B3" stroke-width="1"/>';
  items.forEach(function(it,i){
    var cx = L+slot*i+slot/2, x = cx-bw/2;
    if(it.v==null){ s += '<text x="'+cx+'" y="'+(Tp+ph-8)+'" font-size="12" fill="#98A2B3" text-anchor="middle">'+T('未施測','Not taken')+'</text>'; }
    else {
      var h = Math.max(1, ph*it.v/100), y = Tp+ph-h, r = Math.min(4,h);
      s += '<g><title>'+esc(it.label)+'：'+f1(it.v)+'/100'+(it.n!=null?'（n='+it.n+'）':'')+'</title><path d="M'+x+','+(Tp+ph)+' V'+(y+r)+' Q'+x+','+y+' '+(x+r)+','+y+' H'+(x+bw-r)+' Q'+(x+bw)+','+y+' '+(x+bw)+','+(y+r)+' V'+(Tp+ph)+' Z" fill="'+it.color+'"/>'+
        '<rect x="'+(cx-slot/2)+'" y="'+Tp+'" width="'+slot+'" height="'+ph+'" fill="transparent"/></g>'+
        '<text x="'+cx+'" y="'+(y-6)+'" font-size="12.5" font-weight="700" fill="#101828" text-anchor="middle">'+(it.int?f0(it.v):f1(it.v))+'</text>';
    }
    s += '<text x="'+cx+'" y="'+(Tp+ph+17)+'" font-size="12" fill="#101828" text-anchor="middle">'+esc(it.label)+'</text>';
    if(it.sub) s += '<text x="'+cx+'" y="'+(Tp+ph+33)+'" font-size="11" fill="#667085" text-anchor="middle">'+esc(it.sub)+'</text>';
  });
  return s+'</svg>';
}
function radar(series){
  var W=380, H=330, cx=190, cy=170, R=112, n=SKILLS.length;
  function pt(i, v){ var a = (-90 + 360/n*i) * Math.PI/180; return [cx + Math.cos(a)*R*v/5, cy + Math.sin(a)*R*v/5]; }
  var s = '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+T('五項核心能力雷達圖','Five-skill radar chart')+'">';
  for(var lv=1; lv<=5; lv++){ s += '<polygon points="'+SKILLS.map(function(_,i){ return pt(i,lv).join(','); }).join(' ')+'" fill="none" stroke="'+(lv===5?'#C9D1DB':'#E4E7EC')+'" stroke-width="1"/>'; }
  SKILLS.forEach(function(sk,i){ var e = pt(i,5); s += '<line x1="'+cx+'" y1="'+cy+'" x2="'+e[0]+'" y2="'+e[1]+'" stroke="#E4E7EC" stroke-width="1"/>';
    var lp = pt(i,6.05), anc = Math.abs(lp[0]-cx)<4 ? 'middle' : (lp[0]>cx ? 'start' : 'end');
    s += '<text x="'+lp[0]+'" y="'+(lp[1]+4)+'" font-size="12.5" font-weight="700" fill="#101828" text-anchor="'+anc+'">'+esc(T(sk.zh,sk.en))+'</text>'; });
  for(lv=1; lv<=5; lv++){ var q = pt(0,lv); s += '<text x="'+(q[0]+5)+'" y="'+(q[1]+4)+'" font-size="10" fill="#98A2B3">'+lv+'</text>'; }
  series.forEach(function(se){
    if(!se.vals.some(function(v){ return v!=null; })) return;
    var pts = se.vals.map(function(v,i){ return pt(i, v==null?0:v); });
    s += '<polygon points="'+pts.map(function(p){ return p.join(','); }).join(' ')+'" fill="'+se.color+'" fill-opacity=".10" stroke="'+se.color+'" stroke-width="2" stroke-linejoin="round"/>';
    pts.forEach(function(p,i){ s += '<g><title>'+esc(se.label)+'｜'+esc(T(SKILLS[i].zh,SKILLS[i].en))+'：'+f1(se.vals[i])+' / 5</title><circle cx="'+p[0]+'" cy="'+p[1]+'" r="10" fill="transparent"/><circle cx="'+p[0]+'" cy="'+p[1]+'" r="4.5" fill="'+se.color+'" stroke="#fff" stroke-width="2"/></g>'; });
  });
  s += '</svg><div class="legend">'+series.filter(function(se){ return se.vals.some(function(v){ return v!=null; }); }).map(function(se){ return '<span><i style="background:'+se.color+'"></i>'+esc(se.label)+'</span>'; }).join('')+'</div>';
  return s;
}
/* 共用片段 */
function sec(no, title, body, opt){ return '<section class="sec"><h4><span class="no">'+no+'</span>'+title+(opt?'<span class="opt">'+opt+'</span>':'')+'</h4>'+body+'</section>'; }
function tags(list, on, other){ return '<div class="tag-list">'+list.map(function(t,i){ return '<span class="tag'+(on.indexOf(i)>=0?' on':'')+'">'+(on.indexOf(i)>=0?'✓ ':'')+esc(T(t[0],t[1]))+'</span>'; }).join('')+(other?'<span class="tag on">✓ '+T('其他：','Other: ')+esc(other)+'</span>':'')+'</div>'; }
function critBox(d){
  var shown = CRIT.filter(function(c){ return c.show; });
  return '<div class="crit"><b>'+T('完課標準','Completion criteria')+'</b><span class="small muted">'+T('（依課程設定，由 TLI 課程管理者維護）','(set per course by TLI)')+'</span>'+
    shown.map(function(c){ var ok = d ? c.ok(d) : null;
      return '<div class="crit-row"><span class="ck '+(d?(ok?'ck-ok':'ck-no'):'')+'">'+(d?(ok?'✓':'✗'):c.k)+'</span><span>'+(d?c.k+'. ':'')+esc(T(c.zh,c.en))+(c.inc?'':'<span class="badge badge-muted" style="margin-left:6px;">'+T('僅顯示，不納入完課','Shown only, not required')+'</span>')+'</span></div>'; }).join('')+'</div>';
}
function scoreDots(v){
  return '<span class="sc">'+[1,2,3,4,5].map(function(n){ return '<span class="'+(v==n?'on':'')+'">'+n+'</span>'; }).join('')+'</span>'+(v==null?' <span class="small muted">'+T('未評','—')+'</span>':'');
}
/* 個人報告內容：總覽＋01–10。O = {teacher:是否教師端, teacherName:授課教師, stBadge:報告狀態標籤（教師端）} */
function body(d, r, c, O){
  O = O || {}; var h = '';
  var pre = SKILLS.map(function(s){ return skillScore(d,'pre',s.k); }), fin = SKILLS.map(function(s){ return skillScore(d,'fin',s.k); });
  /* 總覽（個人報告「學習成果樹狀摘要」） */
  var nI = d.sc.filter(function(v){ return v==='I'; }).length, f5 = avg(fin);
  h += '<div class="ov"><div class="ov-h"><small>TLI CONNECT × '+esc(PL.partner().name)+'</small><b>'+T('學習成果總覽','Learning overview')+'</b> <small style="display:inline;">｜'+HOURS+T(' 小時課程・目標參照 CEFR ',' h course・target CEFR ')+TARGET+'</small></div>'+
    '<div class="ov-c"><h5>'+T('課堂語言表現','In-class language')+'</h5><div class="ov-big">'+f1(f5)+'<small> / 5</small></div>'+T('五項核心能力平均','Five-skill average')+'<div class="ov-mini">'+SKILLS.map(function(s,i){ return '<span>'+T(s.zh,s.en)+'<b>'+f1(fin[i])+'</b></span>'; }).join('')+'</div>'+
    (TASKS_ON?'<div style="margin-top:8px;">'+T('情境任務可獨立完成 ','Scenario tasks done independently: ')+'<b style="color:var(--c-text)">'+nI+' / '+TASKS.length+T(' 項','')+'</b></div>':'')+'</div>'+
    '<div class="ov-c"><h5>'+T('自主學習表現','Self-study')+'</h5><div class="ov-big">'+(d.vid==null?'—':d.vid+'%')+'</div>'+T('影音學習完成率','Video learning completion')+'<div class="pbar"><i style="width:'+(d.vid||0)+'%"></i></div>'+
    '<div class="ov-big">'+Math.round(d.qc/d.qcT*100)+'%</div>'+T('單元測驗完成率','Unit quiz completion')+'<div class="pbar"><i style="width:'+Math.round(d.qc/d.qcT*100)+'%"></i></div>'+
    (d.lng!=null?'<div style="margin-top:4px;">Mandarin Lounge '+T('參加 ','attended ')+'<b style="color:var(--c-text)">'+Math.min(d.lng,d.lngQ||RPT.LNG_QUOTA)+' / '+(d.lngQ||RPT.LNG_QUOTA)+T(' 堂',' sessions')+'</b></div>':'')+'</div></div>';
  /* 01 */
  h += sec('01', T('學員基本資料與修課摘要','Student & course summary'), '<div class="kv"><div>'+T('學員姓名','Student')+'<b>'+esc(r.name)+'</b></div><div>'+T('機構','Institution')+'<b>'+esc(PL.partner().name)+'</b></div><div>'+T('班級','Class')+'<b>'+esc(c.name)+'</b></div><div>'+T('課程名稱','Course')+'<b>'+esc(COURSE_NAME())+'</b></div>'+
    '<div>'+T('報告類型','Report type')+'<b>'+T('期末學習成果','End-of-term')+'</b></div><div>'+T('課程時數','Hours')+'<b>'+HOURS+T(' 小時',' h')+'</b></div><div>'+T('報告期間','Period')+'<b>'+slash(c.from)+' – '+slash(c.to)+'</b></div><div>'+T('授課教師','Teacher')+'<b>'+esc(O.teacherName)+'</b></div></div>');
  /* 02 */
  h += sec('02', T('出席與完課','Attendance & completion'), '<div class="kv"><div>'+T('應上時數','Scheduled')+'<b>'+HOURS+T(' 小時',' h')+'</b></div><div>'+T('實際出席','Attended')+'<b>'+(d.att==null?'—':d.att+T(' 小時',' h'))+'</b></div><div>'+T('出席率','Attendance')+'<b>'+pct1(attRate(d))+'</b></div><div>'+T('完課狀態','Completion')+'<b>'+(d.status==='draft'?'—':doneBadge(d))+'</b></div></div>'+
    critBox(d)+'<p class="note">'+T('真人課程出席時數與線上自主學習進度分別統計。','In-class attendance and online self-study are counted separately.')+'</p>');
  /* 03 */
  var tItems = TEST_KEYS.map(function(k){ return {label:testName(k), sub:slash(testDate(c,k)), v:d.tests[k], int:true, color:k==='pre'?'var(--c-pre)':'var(--c-fin)'}; });
  var chg = d.tests.pre!=null && d.tests.fin!=null ? d.tests.fin - d.tests.pre : null;
  h += sec('03', T('期初、各階段與期末測驗成績','Test results'), '<div class="chart-row"><div class="chart-box">'+barChart(tItems)+'</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>'+T('項目','Item')+'</th><th class="num">'+T('成績','Score')+'</th><th>'+T('日期','Date')+'</th></tr></thead><tbody>'+
    TEST_KEYS.map(function(k){ return '<tr><td>'+testName(k)+'</td><td class="num">'+(d.tests[k]==null?'<span class="muted">'+T('未施測','Not taken')+'</span>':d.tests[k]+' / 100')+'</td><td>'+slash(testDate(c,k))+'</td></tr>'; }).join('')+
    '<tr><td><b>'+T('期初與期末變化','Pre → final')+'</b></td><td class="num"><b>'+(chg==null?'—':(chg>=0?'+':'')+chg+T(' 分',''))+'</b></td><td class="small muted">'+T('測驗量尺可比較時才顯示','Shown only when scales are comparable')+'</td></tr></tbody></table></div></div>'+
    '<div class="sub-h" style="margin-top:14px;">'+T('華語能力標準參照','Proficiency references')+'</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>'+T('標準／工具','Standard')+'</th><th>'+T('本報告呈現','In this report')+'</th></tr></thead><tbody>'+
    '<tr><td>CEFR</td><td>'+T('課程目標參照 '+TARGET+'；不代表已取得正式認證','Course target '+TARGET+'; not a formal certification')+'</td></tr><tr><td>TOCFL</td><td class="muted">'+T('無正式測驗紀錄','No official test record')+'</td></tr><tr><td>TLICPT</td><td class="muted">'+T('無施測紀錄','No test record')+'</td></tr></tbody></table></div>'+
    '<p class="note">'+T('課程內測驗、教師 1–5 分評量與標準化語言檢定結果分開呈現，不直接換算。','Course tests, teacher 1–5 ratings and standardized exams are reported separately and not converted.')+'</p>');
  /* 04 */
  h += sec('04', T('五項核心能力評量','Five core skills'), '<div class="chart-row"><div class="chart-box">'+radar([{label:T('期初','Pre-course'), vals:pre, color:'var(--c-pre)'},{label:T('期末','Final'), vals:fin, color:'var(--c-fin)'}])+'</div>'+
    '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>'+T('能力','Skill')+'</th><th class="num">'+T('期初','Pre')+' / 5</th><th class="num">'+T('期末','Final')+' / 5</th><th>'+T('教師觀察','Teacher note')+'</th></tr></thead><tbody>'+
    SKILLS.map(function(s,i){ return '<tr><td>'+T(s.zh,s.en)+'</td><td class="num">'+f1(pre[i])+'</td><td class="num"><b>'+f1(fin[i])+'</b></td><td class="small">'+(d.obs[s.k]?esc(d.obs[s.k]):'<span class="muted">—</span>')+'</td></tr>'; }).join('')+'</tbody></table></div></div>'+
    SKILLS.map(function(s){ return '<details class="skill"><summary><span>'+T(s.zh,s.en)+'<span class="small muted" style="font-weight:400;">（'+T(s.d[0],s.d[1])+'）</span></span></summary><div class="inner"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>'+T('代號','Code')+'</th><th>'+T('評估指標','Indicator')+'</th><th>'+T('期初','Pre')+'</th><th>'+T('期末','Final')+'</th></tr></thead><tbody>'+
      s.ind.map(function(t,j){ return '<tr><td>'+s.k+(j+1)+'</td><td>'+esc(T(t[0],t[1]))+'</td><td>'+scoreDots(d.ind.pre[s.k][j])+'</td><td>'+scoreDots(d.ind.fin[s.k][j])+'</td></tr>'; }).join('')+'</tbody></table></div></div></details>'; }).join('')+
    '<p class="note">'+T('評分量尺：1 尚未掌握｜2 初步掌握｜3 基本掌握｜4 良好掌握｜5 熟練掌握。能力分數為 5 個指標的平均；期初與期末採同一規準，雷達圖依分數自動產生。','Scale: 1 Not yet | 2 Emerging | 3 Developing | 4 Proficient | 5 Advanced. Skill score = mean of 5 indicators; pre and final use the same rubric.')+'</p>');
  /* 05 */
  if(TASKS_ON) h += sec('05', T('情境任務達成','Scenario tasks'), '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>'+T('情境任務','Task')+'</th><th>'+T('達成情況','Result')+'</th></tr></thead><tbody>'+
    TASKS.map(function(t,i){ var v = d.sc[i], m = TASK_ST[v]; return '<tr><td>'+T(t[0],t[1])+'</td><td>'+(m?'<span class="badge '+m[2]+'">'+T(m[0],m[1])+'</span>':'<span class="muted">—</span>')+'</td></tr>'; }).join('')+'</tbody></table></div>', T('選用模組・由教務依課程開啟','Optional, enabled per course'));
  /* 06 */
  h += sec('06', T('TLI Connect 自學影片與單元測驗','TLI Connect self-study'), '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>'+T('自學指標','Measure')+'</th><th class="num">'+T('結果','Result')+'</th><th>'+T('資料來源','Source')+'</th></tr></thead><tbody>'+
    '<tr><td>'+T('影音學習完成率','Video learning completion')+'</td><td class="num">'+d.vid+'%（'+d.vidN+'/'+d.vidT+'）</td><td>'+T('影音學習紀錄','Video learning records')+'</td></tr>'+
    '<tr><td>'+T('單元測驗完成率','Unit quiz completion')+'</td><td class="num">'+Math.round(d.qc/d.qcT*100)+'%（'+d.qc+'/'+d.qcT+'）</td><td>'+T('測驗系統','Quiz system')+'</td></tr>'+
    '<tr><td>'+T('單元測驗平均分數','Unit quiz average')+'</td><td class="num">'+(d.quiz==null?'—':d.quiz+' / 100')+'</td><td>'+T('測驗系統','Quiz system')+'</td></tr></tbody></table></div>');
  /* 07 Mandarin Lounge 參與紀錄（20261125 使用者指示：加入 Lounge 紀錄，先假設每位學生整期額度 10 堂，示意）。資料來源＝活動參與紀錄（系統），不計入真人授課時數與完課標準 */
  var lq = d.lngQ || RPT.LNG_QUOTA, lu = d.lng==null ? null : Math.min(d.lng, lq), lp = lu==null ? 0 : Math.round(lu/lq*100);
  h += sec('07', T('Mandarin Lounge 參與紀錄','Mandarin Lounge participation'), '<div class="kv"><div>'+T('可參加額度','Quota')+'<b>'+lq+T(' 堂（示意）',' sessions (sample)')+'</b></div><div>'+T('實際參加','Attended')+'<b>'+(lu==null?'—':lu+T(' 堂',' sessions'))+'</b></div>'+
    '<div>'+T('未使用','Unused')+'<b>'+(lu==null?'—':(lq-lu)+T(' 堂',' sessions'))+'</b></div><div>'+T('使用率','Usage')+'<b>'+(lu==null?'—':lp+'%')+'</b></div></div>'+
    '<div class="pbar" style="margin-top:10px;"><i style="width:'+lp+'%"></i></div>'+
    '<p class="note">'+T('Mandarin Lounge 為 30 分鐘線上團體口說練習，參加堂數取自活動參與紀錄（老師勾選出席）；不計入真人授課時數，也不納入完課標準。','Mandarin Lounge is a 30-minute online group speaking session. Counts come from session attendance records; not counted as class hours or toward completion.')+'</p>');
  /* 08 */
  h += sec('08', T('教師綜合評語與改善建議','Teacher comments'),
    '<div class="sub-h">'+T('學習優勢','Strengths')+'</div>'+(d.str.length||d.strOther?tags(STR_P, d.str, d.strOther):'<div class="muted small">—</div>')+
    (d.note?'<div class="small" style="margin-top:6px;"><b>'+T('教師個別補充：','Teacher note: ')+'</b>'+esc(d.note)+'</div>':'')+
    '<div class="sub-h" style="margin-top:12px;">'+T('改善方向','Areas to improve')+'</div>'+(d.imp.length||d.impOther?tags(IMP_P, d.imp, d.impOther):'<div class="muted small">—</div>')+
    (d.advice?'<div class="small" style="margin-top:6px;"><b>'+T('具體學習建議：','Suggestion: ')+'</b>'+esc(d.advice)+'</div>':''));
  /* 09 */
  h += sec('09', T('下一階段學習建議','Next step'), '<div class="small">'+(d.next?'<b>'+T('建議課程：','Suggested course: ')+'</b>'+esc(d.next):'<span class="muted">—</span>')+'</div><p class="note">'+T('系統建議＋教師確認，不作正式能力證明。','System suggestion confirmed by the teacher; not a formal certificate.')+'</p>');
  /* 10 */
  h += sec('10', T('填報資訊','Preparation'), '<div class="kv kv-fill"><div>' /* 20261216 使用者指示：填報資訊右邊不要空白，格子平均撐滿 */ +T('填報人','Prepared by')+'<b>'+esc(O.teacherName)+T(' 老師','')+'</b></div>'+'' /* 20261216 使用者指示：教師版報告上方已顯示狀態，填報資訊的「報告狀態」拿掉（原寫法見 .bak_20261216） */+'<div>'+T('發布日期','Published')+'<b>'+(d.status==='pub' && d.pubAt ? slash(d.pubAt) : '—')+'</b></div></div>'+ /* 20261216 使用者指示：填報資訊保留，拿掉「版本／最後更新」 */
    (O.teacher ? '<p class="note">'+T('報告發布後即鎖定，老師不能再修改；如需修改，請聯絡 TLI 由後台處理。','Once published, the report is locked and teachers cannot change it. Contact TLI to make changes in the admin console.')+'</p>' : '')); /* 20261216：學員版不顯示（教師專用說明） */
  return h;
}
/* 樣式：同 t14，加 .rpv 前綴；學員端呼叫 css() 注入一次 */
var CSS = ".rpv .kv.kv-fill{grid-template-columns:repeat(auto-fit,minmax(140px,1fr));}.rpv{--c-pre:#D9691C;--c-fin:#2F6DB5;}.rpv .sec{background:#fff;border:1px solid var(--c-border);border-radius:var(--radius);box-shadow:var(--shadow);padding:16px 18px;margin-bottom:12px;}.rpv .sec h4{margin:0 0 12px;font-size:15px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;}.rpv .sec h4 .no{color:var(--c-primary);font-variant-numeric:tabular-nums;}.rpv .sec h4 .opt{font-size:11.5px;font-weight:600;color:var(--c-muted);}.rpv .note{font-size:12px;color:var(--c-muted);margin:10px 0 0;}.rpv .kv{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}@media(max-width:760px){.rpv .kv{grid-template-columns:repeat(2,1fr);}}.rpv .kv div{background:var(--c-bg);border-radius:var(--radius-sm);padding:8px 11px;font-size:11.5px;color:var(--c-muted);min-width:0;}.rpv .kv b{display:block;font-size:13.5px;color:var(--c-text);font-weight:700;margin-top:1px;overflow-wrap:anywhere;}.rpv .crit{margin-top:12px;border:1px dashed var(--c-border);border-radius:var(--radius-sm);padding:10px 12px;font-size:12.5px;}.rpv .crit-row{display:flex;gap:8px;align-items:flex-start;padding:3px 0;}.rpv .crit-row .ck{flex:none;font-weight:700;width:16px;text-align:center;}.rpv .ck-ok{color:#0B6B52;}.rpv .ck-no{color:#B42318;}.rpv .tbl-wrap{overflow-x:auto;}.rpv .tbl{border-collapse:collapse;width:100%;font-size:12.5px;}.rpv .tbl th,.rpv .tbl td{padding:8px 8px;border-bottom:1px solid var(--c-border);text-align:left;vertical-align:top;}.rpv .tbl th{background:var(--c-bg);font-size:11.5px;color:var(--c-muted);font-weight:700;white-space:nowrap;}.rpv .tbl td.num,.rpv .tbl th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;}.rpv .chart-row{display:grid;grid-template-columns:1.2fr 1fr;gap:16px;align-items:start;}@media(max-width:820px){.rpv .chart-row{grid-template-columns:1fr;}}.rpv .chart-box{min-width:0;}.rpv .chart-box svg{width:100%;height:auto;}.rpv .legend{display:flex;gap:14px;justify-content:center;font-size:12px;color:var(--c-muted);margin-top:4px;flex-wrap:wrap;}.rpv .legend i{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:5px;}.rpv .tag-list{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0 2px;}.rpv .tag{display:inline-block;padding:3px 10px;border-radius:14px;font-size:12px;border:1px solid var(--c-border);color:var(--c-muted);background:#fff;}.rpv .tag.on{background:#E6EEF8;border-color:#BBD0EA;color:var(--c-primary);font-weight:700;}.rpv .sub-h{font-size:13px;font-weight:700;margin:12px 0 4px;}.rpv .sub-h:first-child{margin-top:0;}.rpv details.skill{border:1px solid var(--c-border);border-radius:var(--radius-sm);margin-top:8px;}.rpv details.skill summary{cursor:pointer;padding:9px 12px;font-size:13px;font-weight:700;display:flex;justify-content:space-between;gap:8px;list-style:none;}.rpv details.skill summary::-webkit-details-marker{display:none;}.rpv details.skill summary::after{content:'▾';color:var(--c-muted);}.rpv details.skill[open] summary::after{content:'▴';}.rpv details.skill .inner{padding:0 12px 10px;}.rpv .sc{display:inline-flex;gap:3px;}.rpv .sc span{width:20px;height:20px;border-radius:50%;border:1px solid var(--c-border);font-size:11px;display:inline-flex;align-items:center;justify-content:center;color:#98A2B3;}.rpv .sc span.on{background:var(--c-fin);border-color:var(--c-fin);color:#fff;font-weight:700;}.rpv .ov{display:grid;grid-template-columns:1fr 1fr;gap:0;border:1px solid var(--c-border);border-radius:var(--radius);overflow:hidden;margin-bottom:12px;background:#fff;}@media(max-width:640px){.rpv .ov{grid-template-columns:1fr;}}.rpv .ov-h{grid-column:1/-1;background:var(--c-primary);color:#fff;padding:12px 16px;}.rpv .ov-h small{display:block;font-size:11.5px;opacity:.85;}.rpv .ov-h b{font-size:15px;}.rpv .ov-c{padding:12px 16px;font-size:12px;color:var(--c-muted);}.rpv .ov-c + .ov-c{border-left:1px solid var(--c-border);}@media(max-width:640px){.rpv .ov-c + .ov-c{border-left:none;border-top:1px solid var(--c-border);}}.rpv .ov-c h5{margin:0 0 6px;font-size:13px;color:var(--c-text);}.rpv .ov-big{font-size:22px;font-weight:700;color:var(--c-text);font-variant-numeric:tabular-nums;}.rpv .ov-big small{font-size:12px;color:var(--c-muted);font-weight:600;}.rpv .ov-mini{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:6px;}.rpv .ov-mini span b{display:block;font-size:14px;color:var(--c-text);}.rpv .pbar{height:6px;border-radius:3px;background:var(--c-border);overflow:hidden;margin:4px 0 8px;}.rpv .pbar i{display:block;height:100%;background:var(--c-fin);border-radius:3px;}.rpv .rp-head{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:flex-start;margin-bottom:12px;}.rpv .rp-head h3{margin:0;font-size:17px;}.rpv .crumb{font-size:13px;margin-bottom:10px;}.rpv .crumb a{color:var(--c-primary);font-weight:700;}.rpv .edit-note{background:#E6EEF8;color:var(--c-primary);border-radius:var(--radius-sm);padding:9px 12px;font-size:12.5px;margin-bottom:12px;}.rpv .badge{display:inline-block;padding:2px 9px;border-radius:20px;font-size:11.5px;font-weight:700;white-space:nowrap;}.rpv .badge-info{background:#E6EEF8;color:var(--c-primary);}.rpv .badge-warn{background:#FCEBDC;color:#9A4A0F;}.rpv .badge-ok{background:#E4F5F0;color:#0B6B52;}.rpv .badge-muted{background:var(--c-border);color:var(--c-muted);}.rpv .badge-danger{background:#FDE8E8;color:#B42318;}";
function css(){ if (document.getElementById('rpvCss')) { return; } var s = document.createElement('style'); s.id = 'rpvCss'; s.textContent = CSS; document.head.appendChild(s); }
  g.TLI_RPTV = { SKILLS:SKILLS, SCALE:SCALE, TASKS_ON:TASKS_ON, TASKS:TASKS, TASK_ST:TASK_ST, avg:avg, f1:f1, f0:f0, pct1:pct1, skillScore:skillScore, doneBadge:doneBadge,
    barChart:barChart, radar:radar, sec:sec, tags:tags, critBox:critBox, scoreDots:scoreDots, body:body, css:css };
})(window);
