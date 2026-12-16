/* 後台側邊欄內縮／展開（20261214 使用者指示，BugSmash #21 DingChing Hong）。
 * 內縮＝只留圖示（沿用平板寬度已有的圖示模式樣式），按鈕在側邊欄最上方；狀態存 localStorage，各後台頁共用。
 * 手機寬度（<1024px）側邊欄本來就是抽屜，不顯示此按鈕。 */
(function(){
  var KEY = 'tliAdminSidebarCollapsed_v1';
  var sb = document.getElementById('sidebar');
  if (!sb) return;
  var css = '@media (min-width:1024px){' +
    'body.sb-collapsed .sidebar{width:72px;}' +
    'body.sb-collapsed .sidebar .navtext{position:absolute;left:100%;top:50%;transform:translateY(-50%);background:#fff;border:1px solid #E4E7EC;border-radius:6px;padding:6px 10px;font-size:12.5px;white-space:nowrap;box-shadow:0 4px 12px rgba(16,24,40,.12);opacity:0;pointer-events:none;transition:opacity .12s;margin-left:6px;color:#101828;z-index:130;}' +
    'body.sb-collapsed .sidebar nav a:hover .navtext{opacity:1;}' +
    'body.sb-collapsed .sidebar .brand{align-items:center;overflow:hidden;}' +
    'body.sb-collapsed .sidebar .brand-logo{max-width:100%;width:32px;height:28px;object-fit:cover;object-position:left center;flex-shrink:0;}' +
    'body.sb-collapsed .sidebar .brand-text,body.sb-collapsed .sidebar .brand small{display:none;}' +
    'body.sb-collapsed .sidebar #sidebar .sec-label,body.sb-collapsed #sidebar .navgroup .sec-label{display:none;}' +
    'body.sb-collapsed #sidebar .navgroup.collapsed .navgroup-items{display:block;}' +
    'body.sb-collapsed .sidebar-user{justify-content:center;}' +
    'body.sb-collapsed .sidebar-user .navtext{display:none;}' +
    'body.sb-collapsed .sidebar .su-logout{text-align:center;}' +
    '}' +
    '.sb-collapse-btn{display:none;align-items:center;justify-content:center;width:28px;height:28px;margin:0 12px 6px auto;border:1px solid #E4E7EC;border-radius:6px;background:#fff;color:#667085;cursor:pointer;padding:0;font-size:14px;line-height:1;}' +
    '.sb-collapse-btn:hover{background:#F5F7FA;color:#101828;}' +
    '@media (min-width:1024px){.sb-collapse-btn{display:flex;}body.sb-collapsed .sb-collapse-btn{margin:0 auto 6px;}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'sb-collapse-btn';
  function label(){
    var c = document.body.classList.contains('sb-collapsed');
    var zh = c ? '展開側邊欄' : '收合側邊欄', en = c ? 'Expand sidebar' : 'Collapse sidebar';
    var txt = window.TLI_I18N && TLI_I18N.t ? TLI_I18N.t(zh, en) : zh;
    btn.title = txt; btn.setAttribute('aria-label', txt); btn.textContent = c ? '»' : '«';
  }
  btn.onclick = function(){
    document.body.classList.toggle('sb-collapsed');
    try { localStorage.setItem(KEY, document.body.classList.contains('sb-collapsed') ? '1' : '0'); } catch (e) {}
    label();
  };
  try { if (localStorage.getItem(KEY) === '1') document.body.classList.add('sb-collapsed'); } catch (e) {}
  sb.insertBefore(btn, sb.firstChild);
  label();
})();
