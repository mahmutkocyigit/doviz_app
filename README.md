# 💱 Güvenli Döviz Çevirici (Full-Stack Proxy App)

Bu proje, bir döviz çevirici uygulamasında **API anahtarlarının (API Key)** frontend tarafında sızdırılmasını önlemek amacıyla geliştirilmiş, **Node.js** tabanlı bir **Backend Proxy** çalışmasıdır.

## 🛡️ Neden Bu Projeyi Yaptım?
Frontend üzerinden doğrudan API istekleri atmak, API anahtarının tarayıcıda "Network" sekmesinde açıkça görünmesine neden olur. Bu durum hem güvenlik açığı oluşturur hem de kotanızın başkaları tarafından tüketilmesine yol açar. Bu projede:
- API anahtarını sunucu tarafında (`.env`) gizledim.
- Frontend ile dış API arasında güvenli bir köprü (Proxy) kurdum.

## 🚀 Öne Çıkan Özellikler
- **Hassas Veri Yönetimi:** `.env` ve `.gitignore` kullanılarak API anahtarı repo dışında tutuldu.
- **Dinamik Kur Takibi:** `ExchangeRate-API` üzerinden anlık veriler çekilir.
- **CORS Yapılandırması:** Frontend ve Backend arasındaki iletişim güvenli bir şekilde sağlandı.

## 🛠️ Kullanılan Teknolojiler
- **Frontend:** JavaScript (Fetch API), HTML5, CSS3
- **Backend:** Node.js, Express.js, Axios
- **Güvenlik & Araçlar:** Dotenv (Environment Variables), CORS, Git/GitHub

## 📦 Kurulum ve Çalıştırma
Projeyi yerelinizde çalıştırmak için:

1. Bu depoyu klonlayın: `git clone https://github.com/mahmutkocyigit/doviz_app.git`
2. Bağımlılıkları yükleyin: `npm install`
3. Ana dizinde bir `.env` dosyası oluşturun ve anahtarınızı ekleyin:
   ```text
   MY_SECRET_API_KEY=your_api_key_here
4. Backend sunucusunu başlatın: node server.js

5. index.html dosyasını tarayıcınızda açın.   
