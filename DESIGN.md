---
name: Türkiye Gezi Rehberi
description: Lale ve lacivert; haritayı ve yerin kendisini öne çıkaran sade bir gezi rehberi
colors:
  lacivert: "#14313A"
  lale: "#C81F33"
  lale-acik: "#F2545E"
  yaprak: "#2F7D47"
  sis: "#F3F6F7"
  yuzey: "#FFFFFF"
  soluk-yazi: "#4F6168"
  cizgi: "#D5DEE1"
  uyari: "#8A5200"
  tehlike: "#B3261E"
  eski-krem: "#FBF8F1"
  eski-kiremit: "#B8321F"
typography:
  baslik:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: "-0.015em"
  bolum:
    fontFamily: "Nunito, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 800
    lineHeight: 1.2
  govde:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  kucuk:
    fontFamily: "Inter, system-ui, sans-serif"
    fontSize: "0.875rem"
    lineHeight: 1.45
rounded:
  sm: "10px"
  md: "14px"
  lg: "20px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
  bolum: "56px"
components:
  dugme-ana:
    backgroundColor: "{colors.lale}"
    textColor: "{colors.yuzey}"
    rounded: "{rounded.pill}"
    padding: "0 22px"
    height: "48px"
  dugme-ikincil:
    backgroundColor: "{colors.yuzey}"
    textColor: "{colors.lacivert}"
    rounded: "{rounded.pill}"
    height: "48px"
---

# Tasarım kuralları

## Overview
Rehberi açan kişi genellikle ayakta, telefonuna bakıyor ve bir karar vermek istiyor: şimdi gidilir mi, nasıl gidilir, sonra nereye? Tasarım bu kararı hızlandırır. Haritanın ve yerin fotoğrafının önüne süs geçmez.

Kimliğin kaynağı logodur: lacivert konum iğnesi, içinde kırmızı lale, altında yeşil tepe. Akılda kalan tek hareketli an açılıştaki lale tarlasıdır; başka yerde gösteriş aranmaz.

**Durum:** Krem zemin, tırnaklı başlık (Fraunces) ve kiremit kırmızısı sitede ve uygulamada hâlâ kullanılıyor. Yer sayfalarında denenen yeni yön soğuk açık zemin, Nunito başlık ve lale kırmızısı. Kullanıcı onaylamadan eski ekranlar yeni yöne çevrilmez.

## Colors
- **Lacivert** ana renktir: yazı, koyu bölümler, haritadaki sayı baloncukları.
- **Lale kırmızısı** yalnızca ana düğme, seçili durum ve "şu an" işareti içindir. Bir ekranda tek ana düğme olur.
- **Yaprak yeşili** açık, tamam, gidildi demektir. Süs olarak kullanılmaz.
- Uyarı ve silme renkleri vurgu renginden ayrıdır.
- Yazı ile zemin arası en az 4,5:1, büyük kalın yazıda 3:1. Degrade temalarda iki uçta da sağlanır (`src/theme.ts` kendisi ayarlar).
- Koyu tema ayrıca düzenlenir; açık temanın renkleri ters çevrilmez.

## Typography
- Başlık Nunito 800 (logodaki yazıyla aynı aile), metin Inter. Uygulamada kullanıcı yazı tipini değiştirebilir, düzen buna dayanmalı.
- En küçük yazı 12 px. Satır uzunluğu en çok 68 karakter.
- Cümle düzeni kullanılır. Bölüm adlarının üstüne küçük büyük harfli etiket konmaz.

## Layout
- Önce telefon: 16 px kenar boşluğu, tek sütun. Geniş ekranda metin 680 px'i geçmez.
- Dokunulan her şey en az 44 px, tercihen 48 px.
- Fotoğraf üstüne yazı bindirilmez; fotoğraf temiz kalır, yazı altına gelir.
- Kart yalnızca dokunulabilir öğe içindir. Bilgi bölümleri kutusuz, boşlukla ayrılır.
- Sağdan sola diller için `margin-inline` gibi yönsüz özellikler kullanılır.

## Elevation & Depth
Düz yüzey esastır. Gölge yalnızca haritanın üstünde yüzen düğme, arama ve alt panelde olur.

## Shapes
Düğme ve süzgeç hap biçiminde, kart 14 px, fotoğraf 14 px, tam genişlik fotoğraf köşesiz.

## Components
- **Simge:** 24'lük kutu, 1,9 kalınlık, yuvarlak uç, tek renk (`Icons.tsx`). Yeni yerde emoji simge kullanılmaz. Eski düğmelerdeki emojiler sırayla temizlenecek.
- **Logo:** Renkleri, oranı ve yönü değişmez. En küçük 24 px. Alt çubuktaki süs lale temaya uyar.
- **Harita işaretleri:** Büyük yerler kendi çizimiyle, diğerleri kategori simgesiyle görünür.
- **Geri al:** Listeden silme onay sormaz, 8 saniye "Geri al" gösterir. Hesap silme gibi dönüşü olmayan işler onay sorar.
- **Boş ekran:** Ne yapılacağını söyler ve bir düğme verir.

## Do's and Don'ts
- Yap: sayı, saat ve mesafe gibi gerçek bilgiyle konuş. Yapma: "eşsiz", "büyüleyici" gibi boş övgü.
- Yap: düğmede ne olacağını yaz ("Yol tarifi al"). Yapma: "Tıkla", "Devam et".
- Yap: hareketi azalt ayarına uy. Yapma: her bölüme kayarak gelme efekti.
- Yapma: başka markanın renk, yazı tipi ya da düzenini kopyalama.
- Yapma: anlamı olmayan 01/02/03 numarası, degrade süs, kutu içinde kutu.
