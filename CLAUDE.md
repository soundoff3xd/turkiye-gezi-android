# Türkiye Gezi Rehberi

Türkiye'de 1340 yeri gösteren Android uygulaması ve web sitesi. İkisi aynı Supabase veritabanını kullanır.
Tasarım kuralları `DESIGN.md` içinde, kararlar ve bekleyen işler `notlar/` içinde. İşe başlamadan `notlar/yapilacaklar.md` dosyasına bak.

## Kullanıcıyla konuşma
- Türkçe, kısa, sade. Teknik terim gerekiyorsa bir cümleyle açıkla. Kullanıcı çoğunlukla telefondan yazar.
- İşleri toplu teslim et. Denemediğin şeyi denenmiş gibi söyleme; telefonda görülmeyen her şey "denenmedi" sayılır.

## Kurallar (değişmez)
- İş `deneme` dalına gider. `main` dalına gönderim APK derler ve yayınlar; yalnızca kullanıcı "derlemeyi çıkar" derse yapılır. Her sürüm için yeniden istenir.
- Anahtar, şifre ve hizmet hesabı dosyası koda, commit'e ya da sohbete yazılmaz. Sunucu anahtarları Supabase gizli değişkenlerinde (`ORS_KEY`, `FCM_SERVICE_ACCOUNT`), `google-services.json` GitHub gizli değişkenindedir.
- Uygulama ve site kart bilgisi istemez. Ödeme yalnızca Shopier'in kendi sayfasında yapılır. IBAN yazılmaz.
- Veritabanında silme ya da geri dönüşü olmayan işlem için önce sor.
- Hukuki ve mali metinlerde "avukat değilim" notu düş.
- Yer bilgisi uydurulmaz. Saat, ücret ve kapanış bilgisi kaynağa bakılarak yazılır, kontrol tarihi eklenir.
- Hesapsız kullanım esastır: gezinme, liste, rota, Gittim ve Favori üyelik istemez. Yorum, fotoğraf, oylama ve ortak listeler ister.

## Klasörler
- `App.tsx`, `src/`: Expo / React Native uygulaması. `src/screens` ekranlar, `src/components` parçalar, `src/lib` mantık, `src/data` yer verisi.
- `web/index.html`: sitenin üretilmiş tek dosyası. **Elle düzenlenmez**, kaynağı `web/src/build/`.
- `web/yer/`: yer sayfaları (üretilir). Kaynağı `web/src/yerler/*.json`, üretici `web/src/scripts/yer.py`.

## Uygulamada bilinmesi gerekenler
- Düğmeler için React Native'in değil `src/components/Tap.tsx` içindeki `Pressable` kullanılır (yaylı basma, hareketi azalt, ekran okuyucu rolü).
- Renkler `src/theme.ts` içindeki `C`'den alınır, sabit renk yazılmaz. Tema açılışta bir kez uygulanır.
- Simgeler `src/components/Icons.tsx`.
- Yazılar `t('Türkçe metin')` ile geçer; anahtar Türkçe metnin kendisidir. Yeni metin `src/i18n/qol.json` içine 39 dilde, şu sırayla eklenir:
  `en de ru fr es it pt nl pl ro el uk bg az ar fa zh ja ko ku ka kk uz sq sr hr cs hu sv no da fi he hi ur id ms th vi`

## Komutlar
Depoda `node_modules` yok. Tip denetimi için `.github/workflows/apk.yml` içindeki adımlarla geçici bir Expo projesi kur, `App.tsx` ile `src/` klasörünü kopyala, `npx tsc --noEmit` çalıştır. Beklenen hata sayısı 0.

Site:
```sh
cd web/src && python3 scripts/build.py build ../site.html   # sonra <title> öncesi başlık eski index.html'den alınır, sona </html> eklenir
python3 scripts/yer.py                                      # yer sayfaları
cd .. && zip -9 -r turkiye-gezi-rehberi-site.zip index.html sw.js paylas.jpg yer
```
Zip'i Netlify'a kullanıcı yükler.

Site metinleri: ilk 19 dil `web/src/build/lang/v14_i18n.json`, diğer 20 dil `web/src/l20/<dil>.json`.

## Teslimden önce
1. Uygulama değiştiyse tip denetimi 0 hata.
2. Site değiştiyse Playwright ile **ekran görüntüsüne bak** (390 ve 1440 genişlik, koyu tema, Arapça, `?gezi=` ve `?yer=` bağlantıları). DOM metnini okumak yetmez; üstünü kapatan bir pencere böyle gözden kaçmıştı.
3. `notlar/` güncellendi mi?
