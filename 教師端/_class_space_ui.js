/* 班級空間畫面元件（班級老師端「我的班級」的分頁內容：概況、備課、功課、考試；學生分頁由 t08 自己顯示）
 * 20261209 使用者指示：班級空間併入「我的班級」，一階段 B 才出現。依據與待確認：docs/04 H 節。
 * 用法：CSUI.render(tab, cid, hostElement, refreshFn)；需先載入 _class_space.js（TLI_CS）。 */
(function(g){
  var CS = g.TLI_CS, tt = CS.T, esc = CS.esc;
  var host = null, curCid = null, refresh = function(){};
  function $(i){ return document.getElementById(i); }
  var CSS = ''+
  '.sp-meta{font-size:12.5px;color:var(--c-muted);line-height:1.7;}'+
  '.head-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap;}.head-row h2{margin:0;font-size:15px;}'+
  '.hint{font-size:12px;color:var(--c-muted);margin-top:6px;line-height:1.6;}'+
  '.note-bar{background:#EAF2FB;border:1px solid #C7DAF0;color:var(--c-primary-dark);border-radius:var(--radius-sm);padding:10px 12px;font-size:13px;line-height:1.6;margin-bottom:14px;}'+
  '.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;}.form-grid .full{grid-column:1/-1;}@media(max-width:767px){.form-grid{grid-template-columns:1fr;}}'+
  '.fl{font-size:12px;font-weight:700;color:var(--c-muted);margin-bottom:6px;display:block;}.fl .req{color:#B42318;margin-left:2px;}'+
  '.field-input,.field-select{width:100%;border:1px solid var(--c-border);border-radius:var(--radius-sm);padding:10px 12px;font-size:14px;font-family:inherit;color:var(--c-text);background:#fff;}'+
  '.field-static{font-size:13px;color:var(--c-muted);background:var(--c-bg);border-radius:var(--radius-sm);padding:9px 12px;}'+
  '.stack{display:flex;flex-direction:column;gap:10px;}.seg{display:flex;gap:16px;flex-wrap:wrap;}.seg label{display:inline-flex;align-items:center;gap:6px;font-size:13.5px;cursor:pointer;}'+
  '.sheet-overlay{position:fixed;inset:0;background:rgba(16,24,40,.45);z-index:100;display:flex;align-items:flex-end;justify-content:center;}.sheet-overlay.hidden{display:none;}'+
  '.sheet{background:#fff;width:100%;max-width:460px;border-radius:18px 18px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0));max-height:86vh;overflow-y:auto;}@media(min-width:640px){.sheet-overlay{align-items:center;}.sheet{border-radius:16px;}}'+
  '.sheet-handle{width:36px;height:4px;background:var(--c-border);border-radius:4px;margin:0 auto 14px;}.sheet h3{margin:0 0 4px;font-size:16px;}'+
  '/* 20261209 使用者指示：不用右側展開，一律改成置中彈窗 */.drawer-ov{position:fixed;inset:0;background:rgba(16,24,40,.45);z-index:100;display:flex;align-items:center;justify-content:center;padding:16px;}.drawer-ov.hidden{display:none;}'+
  '.drawer{background:#fff;width:100%;max-width:560px;max-height:88vh;overflow-y:auto;padding:20px;border-radius:16px;box-shadow:var(--shadow-lg);}.drawer h3{margin:0 0 4px;font-size:16px;}'+
  '.dr-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:12px;}'+
  '.kv{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--c-border);font-size:13.5px;}.kv span:first-child{color:var(--c-muted);flex:none;}.kv span:last-child{text-align:right;}'+
  '.cs-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);background:#101828;color:#fff;padding:10px 20px;border-radius:20px;font-size:13px;font-weight:700;z-index:2147482000;box-shadow:var(--shadow-lg);white-space:nowrap;}.cs-toast.hidden{display:none;}'+
  '.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px;}'+
  '@media(max-width:767px){.kpis{grid-template-columns:repeat(2,1fr);}}'+
  '.kpi{background:#fff;border:1px solid var(--c-border);border-radius:var(--radius-sm);padding:12px;}'+
  '.kpi span{display:block;font-size:12px;color:var(--c-muted);}'+
  '.kpi b{font-size:22px;}'+
  '.feed{list-style:none;margin:0;padding:0;}'+
  '.feed li{display:flex;gap:10px;padding:9px 0;border-bottom:1px solid var(--c-border);font-size:13.5px;}'+
  '.feed li:last-child{border-bottom:none;}'+
  '.feed .fd{color:var(--c-muted);font-size:12px;flex:none;width:44px;}'+
  '.hw-card{border:1px solid var(--c-border);border-radius:var(--radius-sm);padding:12px;background:#fff;cursor:pointer;}'+
  '.hw-card + .hw-card{margin-top:8px;}'+
  '.hw-card:hover{border-color:#B9CBE3;}'+
  '.hw-top{display:flex;justify-content:space-between;gap:8px;align-items:flex-start;}'+
  '.hw-title{font-weight:700;font-size:14px;}'+
  '.hw-bar{height:6px;background:var(--c-border);border-radius:6px;overflow:hidden;margin-top:8px;display:flex;}'+
  '.hw-bar i{display:block;height:100%;}'+
  '.sub-row{border:1px solid var(--c-border);border-radius:var(--radius-sm);margin-bottom:8px;background:#fff;}'+
  '.sub-head{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;cursor:pointer;}'+
  '.sub-body{padding:0 12px 12px;border-top:1px solid var(--c-border);}'+
  '.chip-file{display:inline-flex;align-items:center;gap:4px;background:var(--c-bg);border:1px solid var(--c-border);border-radius:20px;padding:3px 10px;font-size:12px;margin:4px 6px 0 0;}'+
  '.quote{background:var(--c-bg);border-radius:var(--radius-sm);padding:10px 12px;font-size:13.5px;margin-top:8px;white-space:pre-wrap;}'+
  '.sess-row{border:1px solid var(--c-border);border-radius:var(--radius-sm);background:#fff;margin-bottom:8px;}'+
  '.sess-row .sh{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 12px;cursor:pointer;}'+
  '.sess-row .sb{padding:0 12px 12px;border-top:1px solid var(--c-border);}'+
  '.chips{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;}'+
  '.chip{border:1px solid var(--c-border);background:#fff;border-radius:20px;padding:6px 14px;font-size:13px;font-weight:700;color:var(--c-muted);cursor:pointer;font-family:inherit;}'+
  '.chip.on{background:var(--c-primary);border-color:var(--c-primary);color:#fff;}'+
  '.empty{text-align:center;color:var(--c-muted);font-size:13px;padding:26px 8px;}'+
  '.row-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;}'+
  '.tag-line{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-top:6px;}'+
  '';
  /* 動態加入樣式與浮層 */
  var st = document.createElement('style'); st.textContent = CSS+'textarea.field-input{min-height:84px;resize:vertical;}'; document.head.appendChild(st);
  var wrap = document.createElement('div');
  wrap.innerHTML = '<div class="sheet-overlay hidden" id="sheetOv" onclick="if(event.target===this) CSUI.closeSheet()"><div class="sheet" id="sheet"></div></div><div class="drawer-ov hidden" id="drOv" onclick="if(event.target===this) CSUI.closeDrawer()"><aside class="drawer" role="dialog" aria-modal="true" id="drawer"></aside></div><div class="cs-toast hidden" id="csToast"></div>';
  while(wrap.firstChild) document.body.appendChild(wrap.firstChild);
  var toastTimer = null;
  function showToast(msg){ var t=$('csToast'); t.textContent=msg; t.classList.remove('hidden'); clearTimeout(toastTimer); toastTimer=setTimeout(function(){t.classList.add('hidden');},2600); }
  function closeDrawer(){ $('drOv').classList.add('hidden'); }
  function closeSheet(){ $('sheetOv').classList.add('hidden'); }
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'){ closeDrawer(); closeSheet(); } });

/* ---- 概況 ---- */
function tabOverview(c){
  var hws = CS.hwOf(c.id), unsubmitted = 0, dueSoon = 0;
  hws.forEach(function(h){ var s = CS.stat(h.id); unsubmitted += s.none; if(h.due>=CS.TODAY && h.due<='2027-03-22') dueSoon++; });
  var prepN = 0; c.sessions.forEach(function(d){ if(d>=CS.TODAY){ var p = CS.load().prep[c.id+'|'+d]; if(!p||!p.note) prepN++; } });
  var feed = [];
  hws.forEach(function(h){ feed.push({d:h.created, t:tt('派功課「','Assigned “')+esc(h.title)+tt('」','”')}); CS.subOf(h.id).forEach(function(s){ if(s.at && s.st!=='none'){ feed.push({d:s.at.slice(0,10), t:esc(CS.name(s.sid))+(s.st==='graded'?tt(' 的「',' – “')+esc(h.title)+tt('」已批改','” graded'):s.st==='returned'?tt(' 的「',' – “')+esc(h.title)+tt('」已退回重交','” returned'):tt(' 繳交了「',' submitted “')+esc(h.title)+tt('」','”'))}); } }); });
  CS.examOf(c.id).forEach(function(e){ feed.push({d:e.created, t:tt('派考試「','Assigned exam “')+esc(e.title)+tt('」','”')}); });
  feed.sort(function(a,b){ return a.d<b.d?1:-1; });
  host.innerHTML = '<div class="kpis"><div class="kpi"><span>'+tt('待批改','To grade')+'</span><b>'+CS.pendingGrade(c.id)+'</b></div><div class="kpi"><span>'+tt('未繳交','Not submitted')+'</span><b>'+unsubmitted+'</b></div><div class="kpi"><span>'+tt('本週到期功課','Due this week')+'</span><b>'+dueSoon+'</b></div><div class="kpi"><span>'+tt('待備課堂數','Sessions to prep')+'</span><b>'+prepN+'</b></div></div>'+
    '<div class="card"><div class="head-row"><h2>'+tt('最近動態','Recent activity')+'</h2><span>'+CS.tbc('H11')+'</span></div>'+
    (feed.length ? '<ul class="feed">'+feed.slice(0,8).map(function(f){ return '<li><span class="fd">'+CS.md(f.d)+'</span><span>'+f.t+'</span></li>'; }).join('')+'</ul>' : '<div class="empty">'+tt('還沒有動態','No activity yet')+'</div>')+'</div>';
}

/* ---- 備課 ---- */
function tabPrep(c){
  var h = '<div class="note-bar">'+tt('備課筆記只有老師看得到，學生看不到。','Prep notes are visible to the teacher only.')+' '+CS.tbc('H10')+' '+CS.tbc('H9','備課時限')+'</div>';
  if(!c.sessions.length){ host.innerHTML = h + '<div class="card empty">'+tt('專案班沒有排課，備課不適用。','Project classes have no scheduled sessions, so prep does not apply.')+' '+CS.tbc('H2')+'</div>'; return; }
  h += c.sessions.map(function(d,i){
    var p = CS.load().prep[c.id+'|'+d]||{note:'',files:[]}, done = !!p.note;
    return '<div class="sess-row"><div class="sh" onclick="CSUI.togglePrep('+i+')"><div><b>'+CS.md(d)+'</b> '+tt('第 ','Session ')+(i+1)+tt(' 堂',' ')+'</div><span class="badge '+(done?'badge-ok':'badge-warn')+'">'+(done?tt('已備課','Prepared'):tt('未備課','Not prepared'))+'</span></div>'+
      '<div class="sb hidden" id="prep'+i+'" style="padding-top:12px;"><span class="fl">'+tt('備課筆記','Prep notes')+'</span><textarea class="field-input" id="pn'+i+'" placeholder="'+tt('教學重點、活動、要帶的教材','Focus, activities, materials')+'">'+esc(p.note)+'</textarea>'+
      '<div id="pf'+i+'">'+(p.files||[]).map(function(f){ return '<span class="chip-file">'+esc(f)+'</span>'; }).join('')+'</div>'+
      '<div class="row-actions"><label class="btn btn-outline btn-sm" style="cursor:pointer;">'+tt('＋ 附件','+ Attach')+'<input type="file" multiple style="display:none;" onchange="CSUI.attachPrep('+i+',this)"></label><a class="btn btn-outline btn-sm" href="t16_classroom.html">'+tt('查看該堂課綱','View outline')+'</a><button type="button" class="btn btn-primary btn-sm" onclick="CSUI.savePrep('+i+')">'+tt('儲存','Save')+'</button></div></div></div>';
  }).join('');
  host.innerHTML = h;
}
var prepFiles = {};
function togglePrep(i){ $('prep'+i).classList.toggle('hidden'); }
function attachPrep(i,inp){ var c = CS.classById(curCid), d = c.sessions[i], p = CS.load().prep[c.id+'|'+d]||{note:'',files:[]}; prepFiles[i] = (prepFiles[i]||p.files||[]).slice(); for(var k=0;k<inp.files.length;k++) prepFiles[i].push(inp.files[k].name); $('pf'+i).innerHTML = prepFiles[i].map(function(f){ return '<span class="chip-file">'+esc(f)+'</span>'; }).join(''); }
function savePrep(i){ var c = CS.classById(curCid), d = c.sessions[i], p = CS.load().prep[c.id+'|'+d]||{note:'',files:[]}; CS.setPrep(c.id,d,$('pn'+i).value.trim(),prepFiles[i]||p.files||[]); showToast(tt('備課筆記已儲存','Prep notes saved')); refresh(); }

/* ---- 功課 ---- */
function tabHw(c){
  var hws = CS.hwOf(c.id);
  var h = '<div class="head-row"><h2>'+tt('功課','Homework')+'</h2><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">'+CS.tbc('H6','與測驗的分工')+'<button type="button" class="btn btn-primary btn-sm" onclick="CSUI.openHwSheet()">'+tt('＋ 派功課','+ Assign')+'</button></div></div>';
  h += hws.length ? hws.map(function(x){
    var s = CS.stat(x.id), st = CS.dueState(x), pctG = Math.round(s.graded/s.n*100), pctS = Math.round((s.submitted-s.graded)/s.n*100);
    return '<div class="hw-card" onclick="CSUI.openGrade(\''+x.id+'\')"><div class="hw-top"><div><div class="hw-title">'+esc(x.title)+'</div><div class="sp-meta">'+tt('期限 ','Due ')+CS.md(x.due)+(st==='over'?' <span class="badge badge-muted">'+tt('已過期限','Past due')+'</span>':'')+(x.from==='record'?'・'+tt('來自課後紀錄','From lesson record'):'')+'</div></div>'+
      (CS.pendingGrade(c.id) && s.submitted-s.graded>0 ? '<span class="badge badge-warn">'+tt('待批改 ','To grade ')+(s.submitted-s.graded)+'</span>' : '')+'</div>'+
      '<div class="hw-bar"><i style="width:'+pctG+'%;background:var(--c-secondary)"></i><i style="width:'+pctS+'%;background:var(--c-accent)"></i></div>'+
      '<div class="sp-meta" style="margin-top:6px;">'+tt('已批改 ','Graded ')+s.graded+'・'+tt('待批改 ','To grade ')+(s.submitted-s.graded)+'・'+tt('未繳交 ','Not submitted ')+s.none+(s.returned?'・'+tt('退回 ','Returned ')+s.returned:'')+'</div></div>';
  }).join('') : '<div class="card empty">'+tt('還沒有派過功課','No homework yet')+'</div>';
  host.innerHTML = h;
}
function openHwSheet(){
  var c = CS.classById(curCid), due = '2027-03-22';
  var who = c.members.length===1 ? '<div class="field-static">'+esc(CS.name(c.members[0]))+'</div>' :
    '<div class="seg"><label><input type="radio" name="hwTo" value="all" checked onchange="CSUI.hwToChg()"> '+tt('全班','Whole class')+'</label><label><input type="radio" name="hwTo" value="some" onchange="CSUI.hwToChg()"> '+tt('指定學生','Selected students')+'</label></div><div class="stack hidden" id="hwPick" style="margin-top:8px;gap:6px;">'+
    c.members.map(function(m){ return '<label class="seg" style="gap:6px;"><input type="checkbox" class="hwMem" value="'+m+'" checked> '+esc(CS.name(m))+'</label>'; }).join('')+'</div>';
  $('sheet').innerHTML = '<div class="sheet-handle"></div><h3>'+tt('派功課','Assign homework')+'</h3><div class="hint" style="margin:0 0 12px;">'+esc(c.name)+'</div>'+
    '<div class="stack"><div><span class="fl">'+tt('標題','Title')+'<span class="req">*</span></span><input class="field-input" id="hwTitle" placeholder="'+tt('例如：第 5 課 習作練習','e.g. Lesson 5 workbook')+'"></div>'+
    '<div><span class="fl">'+tt('說明','Instructions')+'</span><textarea class="field-input" id="hwDesc" placeholder="'+tt('要學生做什麼','What students should do')+'"></textarea></div>'+
    '<div><span class="fl">'+tt('對象','Assign to')+'</span>'+who+'</div>'+
    '<div><span class="fl">'+tt('繳交期限','Due date')+'<span class="req">*</span> '+CS.tbc('H9')+'</span><input type="date" class="field-input" id="hwDue" value="'+due+'" min="'+CS.TODAY+'"></div>'+
    '<div><span class="fl">'+tt('學生可上傳','Student uploads')+' '+CS.tbc('H7')+'</span><div class="seg"><label><input type="checkbox" id="upAudio"> '+tt('音檔','Audio')+'</label><label><input type="checkbox" id="upImage"> '+tt('圖檔','Image')+'</label></div><div class="hint">'+tt('都不勾＝不需上傳，學生以文字回覆。','None checked = no upload; students reply in text.')+'</div></div>'+
    '<div class="hint">'+tt('派發後學生會在會員區看到，並收到站內提示。','Students see it in their member area with an in-app notice.')+' '+CS.tbc('H11')+'</div></div>'+
    '<div style="display:flex;gap:8px;margin-top:16px;"><button type="button" class="btn btn-outline" style="flex:1" onclick="CSUI.closeSheet()">'+tt('取消','Cancel')+'</button><button type="button" class="btn btn-primary" style="flex:1" onclick="CSUI.doHw()">'+tt('派發','Assign')+'</button></div>';
  $('sheetOv').classList.remove('hidden');
}
function hwToChg(){ var v = document.querySelector('input[name=hwTo]:checked').value; $('hwPick').classList.toggle('hidden', v!=='some'); }
function doHw(){
  var c = CS.classById(curCid), title = $('hwTitle').value.trim(), due = $('hwDue').value;
  if(!title){ showToast(tt('請輸入標題','Please enter a title')); return; }
  if(!due){ showToast(tt('請選擇繳交期限','Please pick a due date')); return; }
  var to = c.members.slice(), r = document.querySelector('input[name=hwTo]:checked');
  if(r && r.value==='some'){ to = Array.prototype.map.call(document.querySelectorAll('.hwMem:checked'), function(x){return x.value;}); if(!to.length){ showToast(tt('請至少選一位學生','Select at least one student')); return; } }
  var up = []; if($('upAudio').checked) up.push('audio'); if($('upImage').checked) up.push('image');
  CS.addHw({cid:c.id, title:title, desc:$('hwDesc').value.trim(), due:due, to:to, up:up, from:'manual'});
  closeSheet(); showToast(tt('已派功課，學生會收到提示','Homework assigned')); refresh();
}

/* ---- 批改抽屜 ---- */
var openedRow = null;
function openGrade(hid){
  var h = CS.hwById(hid), s = CS.stat(hid), c = CS.classById(h.cid);
  var up = h.up.length ? h.up.map(function(u){return u==='audio'?tt('音檔','Audio'):tt('圖檔','Image');}).join('、') : tt('不需上傳（文字回覆）','No upload (text reply)');
  var html = '<div class="dr-head"><div><h3>'+esc(h.title)+'</h3><div class="sp-meta">'+esc(c.name)+'・'+tt('期限 ','Due ')+CS.md(h.due)+'</div></div><button type="button" class="btn btn-outline btn-sm" onclick="CSUI.closeDrawer()">'+tt('關閉','Close')+'</button></div>'+
    (h.desc ? '<div class="quote" style="margin-top:0;">'+esc(h.desc)+'</div>' : '')+
    '<div class="kv"><span>'+tt('學生可上傳','Uploads')+'</span><span>'+up+'</span></div>'+
    '<div class="kv"><span>'+tt('繳交狀況','Status')+'</span><span>'+tt('已批改 ','Graded ')+s.graded+'／'+tt('待批改 ','To grade ')+(s.submitted-s.graded)+'／'+tt('未繳交 ','None ')+s.none+'</span></div>'+
    '<div class="head-row" style="margin-top:14px;"><h2>'+tt('學生繳交','Submissions')+'</h2><span>'+CS.tbc('H8')+'</span></div><div id="subList"></div>';
  $('drawer').innerHTML = html; $('drOv').classList.remove('hidden'); renderSubs(hid);
}
function renderSubs(hid){
  var h = CS.hwById(hid);
  $('subList').innerHTML = h.to.map(function(sid){
    var s = CS.subGet(hid,sid)||{st:'none'}, open = openedRow===hid+'|'+sid;
    var body = '';
    if(open){
      if(s.st==='none'){ body = '<div class="sub-body"><div class="hint">'+tt('學生還沒繳交。','Not submitted yet.')+'</div><div class="row-actions"><button type="button" class="btn btn-outline btn-sm" onclick="CSUI.remind(\''+sid+'\')">'+tt('提醒學生','Remind')+'</button></div></div>'; }
      else {
        body = '<div class="sub-body"><div class="hint">'+tt('繳交時間 ','Submitted ')+esc(s.at||'')+'</div>'+(s.text?'<div class="quote">'+esc(s.text)+'</div>':'')+(s.files&&s.files.length?'<div>'+s.files.map(function(f){return '<span class="chip-file">'+esc(f)+'</span>';}).join('')+'</div>':'')+
          (!s.text && !(s.files&&s.files.length) ? '<div class="hint">'+tt('（沒有內容）','(empty)')+'</div>' : '')+
          '<div class="form-grid" style="margin-top:12px;"><div><span class="fl">'+tt('分數（0–100）','Score (0–100)')+'</span><input type="number" min="0" max="100" class="field-input" id="gScore" value="'+(s.score!=null?s.score:'')+'"></div><div class="full"><span class="fl">'+tt('評語','Comment')+'</span><textarea class="field-input" id="gComment">'+esc(s.comment||'')+'</textarea></div></div>'+
          '<div class="row-actions"><button type="button" class="btn btn-outline btn-sm" onclick="CSUI.doGrade(\''+hid+'\',\''+sid+'\',\'returned\')">'+tt('退回重交','Return')+'</button><button type="button" class="btn btn-primary btn-sm" onclick="CSUI.doGrade(\''+hid+'\',\''+sid+'\',\'graded\')">'+tt('批改完成','Mark graded')+'</button></div></div>';
      }
    }
    return '<div class="sub-row"><div class="sub-head" onclick="CSUI.toggleRow(\''+hid+'\',\''+sid+'\')"><div><b>'+esc(CS.name(sid))+'</b>'+(s.st==='graded'?' <span class="small muted">'+s.score+tt(' 分',' pts')+'</span>':'')+'</div><span class="badge '+CS.stCls(s.st)+'">'+CS.stLbl(s.st)+'</span></div>'+body+'</div>';
  }).join('');
}
function toggleRow(hid,sid){ var k = hid+'|'+sid; openedRow = openedRow===k ? null : k; renderSubs(hid); }
function remind(sid){ showToast(tt('已提醒 ','Reminded ')+CS.name(sid)+tt('（站內提示）',' (in-app)')); }
function doGrade(hid,sid,mode){
  var sc = $('gScore').value, cm = $('gComment').value.trim();
  if(mode==='graded' && (sc==='' || +sc<0 || +sc>100)){ showToast(tt('請輸入 0–100 的分數','Enter a score from 0 to 100')); return; }
  if(mode==='returned' && !cm){ showToast(tt('退回時請寫明原因','Please add a reason')); return; }
  CS.grade(hid,sid,mode,+sc,cm); openedRow=null; showToast(mode==='graded'?tt('已批改','Graded'):tt('已退回，學生會收到提示','Returned')); openGrade(hid); refresh();
}

/* ---- 考試 ---- */
function tabExam(c){
  var ex = CS.examOf(c.id);
  var h = '<div class="head-row"><h2>'+tt('考試','Exams')+'</h2><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">'+CS.tbc('H6','派哪些考試')+'<button type="button" class="btn btn-primary btn-sm" onclick="CSUI.openExamSheet()">'+tt('＋ 派考試','+ Assign exam')+'</button></div></div>';
  h += ex.length ? ex.map(function(e){
    return '<div class="hw-card" style="cursor:default;"><div class="hw-top"><div><div class="hw-title">'+esc(e.title)+'</div><div class="sp-meta">'+(e.src==='stage'?tt('階段考','Stage exam'):tt('線上測驗','Online quiz'))+'・'+tt('期限 ','Due ')+CS.md(e.due)+'・'+e.to.length+tt(' 位學生',' students')+'</div></div><span class="small muted">'+tt('作答與成績','Results')+' '+CS.tbc('H6')+'</span></div></div>';
  }).join('') : '<div class="card empty">'+tt('還沒有派過考試','No exams yet')+'</div>';
  host.innerHTML = h;
}
function openExamSheet(){
  var c = CS.classById(curCid);
  $('sheet').innerHTML = '<div class="sheet-handle"></div><h3>'+tt('派考試','Assign exam')+'</h3><div class="hint" style="margin:0 0 12px;">'+esc(c.name)+'</div>'+
    '<div class="stack"><div><span class="fl">'+tt('考試種類','Type')+' '+CS.tbc('H6')+'</span><select class="field-select" id="exSrc"><option value="quiz">'+tt('線上測驗（單元測驗）','Online quiz')+'</option><option value="stage">'+tt('階段考','Stage exam')+'</option></select></div>'+
    '<div><span class="fl">'+tt('考試名稱','Name')+'<span class="req">*</span></span><input class="field-input" id="exTitle" placeholder="'+tt('例如：階段考 第 13–24 課','e.g. Stage exam, lessons 13–24')+'"></div>'+
    '<div><span class="fl">'+tt('作答期限','Due date')+'<span class="req">*</span> '+CS.tbc('H9')+'</span><input type="date" class="field-input" id="exDue" value="2027-03-30" min="'+CS.TODAY+'"></div>'+
    '<div><span class="fl">'+tt('對象','Assign to')+'</span><div class="field-static">'+c.members.map(function(m){return esc(CS.name(m));}).join('、')+tt('（全班）',' (whole class)')+'</div></div>'+
    '<div class="hint">'+tt('這裡只登記班級要考什麼與期限，題目與成績的管理方式待確認。','This only records what the class takes and when; how questions and scores are managed is not decided.')+'</div></div>'+
    '<div style="display:flex;gap:8px;margin-top:16px;"><button type="button" class="btn btn-outline" style="flex:1" onclick="CSUI.closeSheet()">'+tt('取消','Cancel')+'</button><button type="button" class="btn btn-primary" style="flex:1" onclick="CSUI.doExam()">'+tt('派發','Assign')+'</button></div>';
  $('sheetOv').classList.remove('hidden');
}
function doExam(){
  var c = CS.classById(curCid), t = $('exTitle').value.trim(), d = $('exDue').value;
  if(!t){ showToast(tt('請輸入考試名稱','Please enter a name')); return; }
  if(!d){ showToast(tt('請選擇作答期限','Please pick a due date')); return; }
  CS.addExam({cid:c.id, title:t, src:$('exSrc').value, due:d, to:c.members.slice()});
  closeSheet(); showToast(tt('已派考試，學生會收到提示','Exam assigned')); refresh();
}


  /* 供畫面上的 onclick 呼叫 */
  g.CSUI = {
    render:function(tab, cid, el, refreshFn){ host = el; curCid = cid; refresh = refreshFn || function(){}; var c = CS.classById(cid); ({overview:tabOverview, prep:tabPrep, hw:tabHw, exam:tabExam})[tab](c); },
    closeSheet:closeSheet, closeDrawer:closeDrawer, openHwSheet:openHwSheet, hwToChg:hwToChg, doHw:doHw, openExamSheet:openExamSheet, doExam:doExam,
    openGrade:openGrade, toggleRow:toggleRow, remind:remind, doGrade:doGrade, togglePrep:togglePrep, attachPrep:attachPrep, savePrep:savePrep
  };
})(window);
