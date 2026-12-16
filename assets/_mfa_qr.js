/* 雙因子驗證示意用：產生「看起來像 QR code」的示意圖與金鑰（原型無後端，不能真的掃描）。
 * 20261214 使用者指示（BugSmash #6、#7）：後台登入要有設定雙因子的地方、帳號管理「重設雙因子」要有 QR code 畫面。
 * 規則（驗證 App 種類、碼長度、有效時間、首次登入怎麼綁定）文件未定義，見 docs/04。 */
(function(){
  function rnd(seed){ var s = 0; for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0; return function(){ s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function finder(x, y){ return '<rect x="'+x+'" y="'+y+'" width="7" height="7" fill="#101828"/><rect x="'+(x+1)+'" y="'+(y+1)+'" width="5" height="5" fill="#fff"/><rect x="'+(x+2)+'" y="'+(y+2)+'" width="3" height="3" fill="#101828"/>'; }
  function qrSvg(seed, size){
    var N = 25, r = rnd(String(seed || 'tli')), out = '';
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var inF = (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
      if (!inF && r() > 0.52) out += '<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="#101828"/>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 '+(N+2)+' '+(N+2)+'" width="'+(size||168)+'" height="'+(size||168)+'" role="img" aria-label="QR code" style="background:#fff;border:1px solid #E4E7EC;border-radius:8px;padding:4px;"><rect x="-1" y="-1" width="'+(N+2)+'" height="'+(N+2)+'" fill="#fff"/>'+out+finder(0,0)+finder(N-7,0)+finder(0,N-7)+'</svg>';
  }
  function secret(seed){
    var r = rnd('k' + String(seed || 'tli')), A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', s = '';
    for (var i = 0; i < 16; i++) { s += A[Math.floor(r() * 32)]; if (i % 4 === 3 && i < 15) s += ' '; }
    return s;
  }
  window.TLI_MFA = { qrSvg: qrSvg, secret: secret };
})();
