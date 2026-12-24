(function () {
  var V = __VISIT__, root = document.getElementById('gun'); if (!root) return;
  __PRAYER__
  var DAY = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'], SH = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; }, hm = function (m) { return p2(Math.floor(m / 60)) + '.' + p2(Math.round(m % 60)); };
  var pct = function (m) { return ((m - V.open) / (V.close - V.open) * 100).toFixed(2) + '%'; };
  var sel = 0, $ = function (c) { return root.querySelector(c); };
  function info(off) {
    var ms = Date.now() + off * 864e5, tr = new Date(ms + 3 * 36e5), fri = tr.getUTCDay() === 5, t = prayerTimes(V.lat, V.lng, ms);
    return { d: tr.getUTCDay(), fri: fri, min: tr.getUTCHours() * 60 + tr.getUTCMinutes(), shut: fri && V.closedFri ? V.closedFri : null,
      pr: V.prayer ? [['Öğle', t.ogle], ['İkindi', t.ikindi], ['Akşam', t.aksam]].filter(function (x) { return x[1] > V.open && x[1] < V.close && !(fri && x[0] === 'Öğle'); }) : [] };
  }
  function verdict(i) {
    if (sel) return (i.fri ? 'Cuma günü ' + hm(V.closedFri[0]) + ' ile ' + hm(V.closedFri[1]) + ' arası kapalı. Sabah gitmek en rahatı.' : hm(V.open) + ' ile ' + hm(V.close) + ' arası açık.');
    var m = i.min, nx = info(1);
    if (m < V.open) return 'Henüz açılmadı, ' + hm(V.open) + '\u2019da açılıyor.';
    if (i.shut && m >= i.shut[0] && m < i.shut[1]) return 'Şu an cuma namazı için kapalı, ' + hm(i.shut[1]) + '\u2019da açılıyor.';
    if (m >= V.close) return 'Bugün kapandı. Yarın ' + hm(V.open) + '\u2019da açılıyor' + (nx.fri ? ', öğlen ' + hm(V.closedFri[0]) + ' ile ' + hm(V.closedFri[1]) + ' arası kapalı.' : '.');
    if (m >= V.lastTicket) return 'Açık ama bugünün bilet satışı bitmiş olabilir. Yarın sabah daha iyi.';
    if (i.shut && m < i.shut[0]) return 'Şu an açık. ' + hm(i.shut[0]) + ' olmadan çıkmayı planla, cuma namazı için kapanıyor.';
    return 'Şu an açık. Son bilet yaklaşık ' + hm(V.lastTicket) + '.';
  }
  function draw() {
    var i = info(sel), s = '';
    if (i.shut) s += '<span class="shut" style="left:' + pct(i.shut[0]) + ';right:calc(100% - ' + pct(i.shut[1]) + ')"></span>';
    i.pr.forEach(function (x) { s += '<span class="pr" style="left:' + pct(x[1]) + '"></span>'; });
    if (!sel && i.min >= V.open && i.min <= V.close) s += '<span class="now" style="left:' + pct(i.min) + '"><b>şimdi</b></span>';
    $('.strip').innerHTML = s;
    $('.verdict').textContent = verdict(i);
    $('.key').innerHTML = '<li><i class="k-open"></i>Galeri açık: ' + hm(V.open) + '–' + hm(V.close) + '</li>' + (i.shut ? '<li><i class="k-shut"></i>' + i.shut[2] + ', kapalı: ' + hm(i.shut[0]) + '–' + hm(i.shut[1]) + '</li>' : '')
      + (i.pr.length ? '<li><i class="k-pr"></i>Namaz vakti: ' + i.pr.map(function (x) { return x[0].toLocaleLowerCase('tr') + ' ' + hm(x[1]); }).join(', ') + '</li>' : '');
    [].forEach.call(root.querySelectorAll('.days button'), function (b, k) { b.setAttribute('aria-pressed', String(k === sel)); });
  }
  var h = ''; for (var k = 0; k < 7; k++) { var x = info(k); h += '<button type="button" aria-label="' + DAY[x.d] + '">' + (k === 0 ? 'Bugün' : k === 1 ? 'Yarın' : SH[x.d]) + '</button>'; }
  $('.days').innerHTML = h; $('.days').hidden = false; $('.strip').hidden = false; $('.hrs').hidden = false;
  $('.days').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; sel = [].indexOf.call(this.children, b); draw(); });
  var r = ''; for (var t = V.open; t <= V.close; t += 120) r += '<span style="left:' + pct(t) + '">' + hm(t) + '</span>'; $('.hrs').innerHTML = r;
  draw(); setInterval(function () { if (!sel) draw(); }, 60000);
})();
