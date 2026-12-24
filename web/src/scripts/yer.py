"""Yer sayfaları: yerler/<id>.json + yer verisi -> web/yer/<id>/index.html
   Çalıştır: cd web/src && python3 scripts/yer.py [--yayin]   (--yayin olmadan sayfalar aramaya kapalıdır)"""
import json, math, re, sys, base64, html, glob, os
from urllib.parse import quote
SITE = 'https://turkiye-gezi-rehberi-yeb7.netlify.app'   # alan adı alınınca yalnızca burası (ve template.html etiketleri) değişir
YAYIN = '--yayin' in sys.argv
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
P = {p['id']: p for p in json.load(open(os.path.join(R, '../../src/data/places.json'), encoding='utf-8'))}
PH = json.load(open(os.path.join(R, 'photos/photos.json'), encoding='utf-8'))
e = lambda s: html.escape(str(s), quote=True)
b64 = lambda f: base64.b64encode(open(os.path.join(R, 'yerler/font', f), 'rb').read()).decode()
img = lambda i, w: f'https://commons.wikimedia.org/wiki/Special:FilePath/{quote(PH[i][0].replace(" ", "_"))}?width={w}'
FONT = ''.join(f"@font-face{{font-family:Nunito;font-weight:800;font-display:swap;src:url(data:font/woff2;base64,{b64(f)}) format('woff2');unicode-range:{u}}}" for f, u in [
    ('nunito-latin-800-normal.woff2', 'U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+20AC'), ('nunito-latin-ext-800-normal.woff2', 'U+0100-0130,U+0132-0151,U+0154-024F')])
LOGO = re.search(r'<svg width="76".*?</svg>', rd('build/template.html'), re.S).group(0).replace('width="76" height="76"', 'width="30" height="30"')
PRAYER = re.search(r'function prayerTimes\(lat, lng, ms\) \{.*?\n\}', rd('build/app30.js'), re.S).group(0)
hm = lambda m: f'{m // 60:02d}.{m % 60:02d}'
def dist(a, b):
    k = math.pi / 180
    return 6371000 * math.hypot((b['lng'] - a['lng']) * k * math.cos(a['lat'] * k), (b['lat'] - a['lat']) * k)
fm = lambda m: f'{round(m / 10) * 10} m' if m < 1000 else f'{m / 1000:.1f} km'.replace('.', ',')
AY = 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split()
def tarih(s): y, m, d = s.split('-'); return f'{int(d)} {AY[int(m) - 1]} {y}'

def section(s, p):
    o = f'<h2>{e(s["h"])}</h2>'
    if 'table' in s:
        t = s['table']
        o += '<table><colgroup><col><col><col></colgroup><thead><tr>' + ''.join(f'<th scope="col">{e(c)}</th>' if c else '<td></td>' for c in t['cols']) + '</tr></thead><tbody>'
        o += ''.join(f'<tr><th scope="row">{e(r[0])}</th>' + ''.join(f'<td>{e(c)}</td>' for c in r[1:]) + '</tr>' for r in t['rows']) + '</tbody></table>'
    o += ''.join(f'<p>{e(x)}</p>' for x in s.get('p', []))
    if 'steps' in s: o += '<ol class="steps">' + ''.join(f'<li><b>{e(a)}</b><span>{e(b)}</span></li>' for a, b in s['steps']) + '</ol>'
    if 'timeline' in s: o += '<dl>' + ''.join(f'<dt>{e(a)}</dt><dd>{e(b)}</dd>' for a, b in s['timeline']) + '</dl>'
    if 'list' in s: o += '<ul class="chk">' + ''.join(f'<li>{e(x)}</li>' for x in s['list']) + '</ul>'
    if s.get('directions'): o += f'<p style="margin-top:18px"><a class="btn" href="https://www.google.com/maps/dir/?api=1&amp;destination={p["lat"]},{p["lng"]}" rel="noopener">Yol tarifi al</a></p>'
    return f'<section{" class=warn" if s.get("warn") else ""}{" id=" + s["id"] if "id" in s else ""}><div class="w">{o}</div></section>'

def page(d):
    p = P[d['id']]; v = dict(d['visit'], lat=p['lat'], lng=p['lng']); url = f'{SITE}/yer/{p["id"]}/'
    ph = PH[p['id']]
    cred = f'Fotoğraf: <a href="https://commons.wikimedia.org/wiki/File:{quote(ph[0].replace(" ", "_"))}">{e(ph[1])}</a>, {e(ph[2])}, Wikimedia Commons'
    static = f'Her gün {hm(v["open"])} ile {hm(v["close"])} arası açık.' + (f' Cuma {hm(v["closedFri"][0])} ile {hm(v["closedFri"][1])} arası kapalı.' if v.get('closedFri') else '')
    near = ''.join(f'<li><a href="/?yer={i}"><span class="t">' + (f'<img src="{e(img(i, 320))}" alt="" loading="lazy" width="84" height="64" onerror="this.style.visibility=&quot;hidden&quot;">' if i in PH else '') + f'</span><span><b>{e(P[i]["n"])}</b><small>{e(P[i]["d"].split(";")[0].rstrip("."))}</small></span><span class="m">{fm(dist(p, P[i]))}</span></a></li>' for i in sorted(d['nearby'], key=lambda i: dist(p, P[i])))
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'TouristAttraction', '@id': url + '#yer', 'name': p['n'], 'description': d['lead'], 'url': url, 'image': img(p['id'], 1280),
         'geo': {'@type': 'GeoCoordinates', 'latitude': p['lat'], 'longitude': p['lng']}, 'address': {'@type': 'PostalAddress', 'addressLocality': p['il'], 'addressCountry': 'TR'}},
        {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Türkiye Gezi Rehberi', 'item': SITE + '/'}, {'@type': 'ListItem', 'position': 2, 'name': p['n'], 'item': url}]}]}
    js = rd('yerler/sayfa.js').replace('__VISIT__', json.dumps(v, ensure_ascii=False)).replace('__PRAYER__', PRAYER)
    r = d['route']
    return f'''<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(d["title"])}</title>
<meta name="description" content="{e(d["desc"])}">
{'' if YAYIN else '<meta name="robots" content="noindex">'}
<link rel="canonical" href="{url}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Türkiye Gezi Rehberi"><meta property="og:locale" content="tr_TR">
<meta property="og:url" content="{url}"><meta property="og:title" content="{e(p["n"])}"><meta property="og:description" content="{e(d["desc"])}"><meta property="og:image" content="{e(img(p["id"], 1280))}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme:light)"><meta name="theme-color" content="#17262C" media="(prefers-color-scheme:dark)">
<style>{FONT}{rd("yerler/sayfa.css")}</style>
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")}</script></head><body>
<header class="top"><div class="w"><a class="brand" href="/">{LOGO}Türkiye Gezi Rehberi</a><nav aria-label="Site"><a href="/">Tüm yerler</a></nav></div></header>
<main>
<figure><div class="ph"><img src="{e(img(p["id"], 1280))}" srcset="{e(img(p["id"], 640))} 640w, {e(img(p["id"], 1280))} 1280w, {e(img(p["id"], 1920))} 1920w" sizes="100vw" alt="{e(d["photoAlt"])}" fetchpriority="high" onerror="this.style.visibility='hidden'"></div><figcaption><div class="w">{cred}</div></figcaption></figure>
<div class="w intro"><p class="crumb">{e((p["semt"] + ", ") if p.get("semt") else "")}{e(p["il"])}</p>
<h1>{e(p["n"])}</h1><p class="lead">{e(d["lead"])}</p>
<div class="acts"><a class="btn pri" href="/?yer={p["id"]}">Haritada aç</a><a class="btn" href="#ulasim">Nasıl gidilir?</a></div></div>
<div class="band" id="gun"><div class="w"><h2>Ne zaman gidilir?</h2><p class="verdict" aria-live="polite">{static}</p>
<div class="days" role="group" aria-label="Gün seç" hidden></div><div class="strip" aria-hidden="true" hidden></div><div class="hrs" aria-hidden="true" hidden></div><ul class="key"></ul>
<p class="note">{e(d["visit"]["note"])} Namaz vakitleri hesaplanmıştır, birkaç dakika oynayabilir.</p></div></div>
{''.join(section(s, p) for s in d["sections"])}
<section><div class="w"><h2>Yürüyerek yakınında</h2><ul class="near">{near}</ul>
<div class="plan"><p>{e(r["text"])}</p><a class="btn" href="/?gezi={",".join(r["ids"])}">Bu günü plan olarak aç</a></div></div></section>
</main>
<footer><div class="w"><h2>Kaynaklar</h2><ul>{''.join(f'<li><a href="{e(u)}" rel="noopener">{e(t)}</a></li>' for t, u in d["sources"])}</ul>
<p>Saat ve ücret bilgisi en son {tarih(d["checked"])} günü kontrol edildi. Değişmiş olabilir, bilet almadan önce gişeye sor. Uzaklıklar kuş uçuşudur.</p><p><a href="/">Türkiye Gezi Rehberi</a> bağımsız ve ücretsizdir.</p></div></footer>
<script>{js}</script></body></html>
'''
for f in sorted(glob.glob(os.path.join(R, 'yerler/*.json'))):
    d = json.load(open(f, encoding='utf-8')); out = os.path.join(R, '../yer', d['id']); os.makedirs(out, exist_ok=True)
    s = page(d); open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(s); print(d['id'], len(s.encode()) // 1024, 'KB', '' if YAYIN else '(aramaya kapalı)')
