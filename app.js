/* =============================================================
   Döviz Çevirici - app.js
   Fetch API + ExchangeRate-API ile gerçek zamanlı çeviri
   ============================================================= */

// ---------------------------------------------------------------
// 1. API YAPILANDIRMASI
// ---------------------------------------------------------------

/**
 * ExchangeRate-API (Free Plan)
 * Kayıt: https://www.exchangerate-api.com
 * Free plan: 1500 istek/ay, USD bazlı kurlar
 *
 * API_KEY değişkenine kendi ücretsiz anahtarınızı yapıştırın.
 * Anahtar almak için ekstra bir adım atmak istemiyor musunuz?
 * "demo" modunu kullanabilirsiniz – demo modunda kurlar statik
 * örnek verilerle çalışır (API_KEY = "" bırakın).
 */
const API_KEY = "e1bb0ce0bfc650006cdc56d3"; // <-- Buraya ExchangeRate-API anahtarınızı yapıştırın

/**
 * API'nin iki uç noktası vardır:
 *  - Gerçek (anahtar ile): https://v6.exchangerate-api.com/v6/{API_KEY}/latest/{BASE}
 *  - Alternatif ücretsiz (anahtarsız, herkese açık): exchangerate.host
 *    Not: exchangerate.host CORS kısıtlaması nedeniyle tarayıcıdan
 *    doğrudan çalışmayabilir. Bu nedenle iki farklı url deneriz.
 */
const API_ENDPOINTS = {
  /** ExchangeRate-API – anahtarlı kullanım */
  primary: (base) => `http://localhost:3000/api/doviz/${base}`,
  /**
   * Anahtar yoksa kullanılan ücretsiz, anahtarsız fallback:
   * frankfurter.app – ECB kaynaklı, anında, CORS destekli
   */
  fallback: (base, symbols) =>
    `https://api.frankfurter.app/latest?from=${base}&to=${symbols}`,
};

// ---------------------------------------------------------------
// 2. DESTEKLENEn PARA BİRİMLERİ LİSTESİ
// ---------------------------------------------------------------

/**
 * Her para biriminin kodu, adı ve bayrağı.
 * Frankfurter API yalnızca büyük para birimlerini destekler,
 * bu nedenle listeyi o API'nin döndürdüğü değerlerle uyumlu tuttuk.
 */
const CURRENCIES = [
  { code: "USD", name: "ABD Doları",          flag: "🇺🇸" },
  { code: "EUR", name: "Euro",                flag: "🇪🇺" },
  { code: "TRY", name: "Türk Lirası",         flag: "🇹🇷" },
  { code: "GBP", name: "İngiliz Sterlini",    flag: "🇬🇧" },
  { code: "JPY", name: "Japon Yeni",          flag: "🇯🇵" },
  { code: "CHF", name: "İsviçre Frangı",      flag: "🇨🇭" },
  { code: "CAD", name: "Kanada Doları",        flag: "🇨🇦" },
  { code: "AUD", name: "Avustralya Doları",   flag: "🇦🇺" },
  { code: "CNY", name: "Çin Yuanı",           flag: "🇨🇳" },
  { code: "SAR", name: "Suudi Arabistan Riyali", flag: "🇸🇦" },
  { code: "AED", name: "BAE Dirhemi",         flag: "🇦🇪" },
  { code: "RUB", name: "Rus Rublesi",         flag: "🇷🇺" },
  { code: "INR", name: "Hint Rupisi",         flag: "🇮🇳" },
  { code: "BRL", name: "Brezilya Reali",      flag: "🇧🇷" },
  { code: "MXN", name: "Meksika Pesosu",      flag: "🇲🇽" },
  { code: "KRW", name: "Güney Kore Wonu",     flag: "🇰🇷" },
  { code: "SEK", name: "İsveç Kronası",       flag: "🇸🇪" },
  { code: "NOK", name: "Norveç Kronası",      flag: "🇳🇴" },
  { code: "DKK", name: "Danimarka Kronası",   flag: "🇩🇰" },
  { code: "PLN", name: "Polonya Zlotisi",     flag: "🇵🇱" },
  { code: "HUF", name: "Macar Forinti",       flag: "🇭🇺" },
  { code: "CZK", name: "Çek Korunası",        flag: "🇨🇿" },
  { code: "ZAR", name: "Güney Afrika Randı",  flag: "🇿🇦" },
  { code: "SGD", name: "Singapur Doları",     flag: "🇸🇬" },
  { code: "HKD", name: "Hong Kong Doları",    flag: "🇭🇰" },
];

// ---------------------------------------------------------------
// 3. DOM ELEMENTLERİ
// ---------------------------------------------------------------

const amountInput       = document.getElementById("amountInput");
const fromCurrencySelect = document.getElementById("fromCurrency");
const toCurrencySelect   = document.getElementById("toCurrency");
const swapBtn            = document.getElementById("swapBtn");
const resultValue        = document.getElementById("resultValue");
const resultCurrencyCode = document.getElementById("resultCurrencyCode");
const resultDetail       = document.getElementById("resultDetail");
const rateText           = document.getElementById("rateText");
const rateBadgeRow       = document.getElementById("rateBadgeRow");
const resultContent      = document.getElementById("resultContent");
const loadingSpinner     = document.getElementById("loadingSpinner");
const lastUpdated        = document.getElementById("lastUpdated");
const apiAlert           = document.getElementById("apiAlert");
const apiAlertText       = document.getElementById("apiAlertText");
const quickBtns          = document.querySelectorAll(".quick-btn");

// ---------------------------------------------------------------
// 4. UYGULAMA DURUMU
// ---------------------------------------------------------------

/** 
 * Önbellek: gereksiz API çağrısını önlemek için son çekilen
 * kurları BASE koduna göre saklar.
 * Yapı: { [BASE]: { rates: {...}, fetchedAt: timestamp } }
 */
const ratesCache = {};

/** Güncel kur oranı (1 FROM = ? TO) */
let currentRate = null;

/** API için bekleme zamanlayıcısı (debounce) */
let fetchDebounceTimer = null;

/** En son başlatılan fetch işleminin kimlik numarası (yarış koşulunu önler) */
let latestFetchId = 0;

// ---------------------------------------------------------------
// 5. YARDIMCI FONKSİYONLAR
// ---------------------------------------------------------------

/**
 * Sayıyı Türkçe formatında güzel biçimlendirir.
 * @param {number} num
 * @param {number} decimals
 * @returns {string}
 */
function formatNumber(num, decimals = 4) {
  if (isNaN(num)) return "--";
  // Çok küçük sayılar için daha fazla ondalık göster
  const d = num < 0.01 ? 6 : num < 1 ? 4 : 2;
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: d,
  }).format(num);
}

/**
 * Saati HH:MM formatında döndürür.
 * @returns {string}
 */
function getCurrentTime() {
  return new Date().toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Yükleme göstergesini gösterir veya gizler.
 * @param {boolean} show
 */
function toggleLoading(show) {
  if (show) {
    loadingSpinner.classList.remove("d-none");
    resultContent.classList.add("d-none");
  } else {
    loadingSpinner.classList.add("d-none");
    resultContent.classList.remove("d-none");
  }
}

/**
 * Uyarı mesajını gösterir veya gizler.
 * @param {string|null} message - null ise gizler
 */
function showAlert(message) {
  if (message) {
    apiAlertText.textContent = message;
    apiAlert.classList.remove("d-none");
  } else {
    apiAlert.classList.add("d-none");
  }
}

/**
 * Sonuç alanını "--" durumuna sıfırlar.
 */
function resetResult() {
  resultValue.textContent = "--";
  resultCurrencyCode.textContent = "--";
  resultDetail.textContent = "Lütfen geçerli bir miktar girin";
  rateText.textContent = "--";
  currentRate = null;
}

// ---------------------------------------------------------------
// 6. SELECT KUTULARINI DOLDURMA
// ---------------------------------------------------------------

/**
 * Para birimi listesini <select> elementlerine doldurur.
 * Varsayılan değerler: FROM = USD, TO = TRY
 */
function populateCurrencySelects() {
  // Her iki select'i temizle
  fromCurrencySelect.innerHTML = "";
  toCurrencySelect.innerHTML = "";

  CURRENCIES.forEach(({ code, name, flag }) => {
    const optionText = `${flag}  ${code} — ${name}`;

    const optFrom = new Option(optionText, code);
    const optTo   = new Option(optionText, code);

    fromCurrencySelect.add(optFrom);
    toCurrencySelect.add(optTo);
  });

  // Varsayılan seçimler
  fromCurrencySelect.value = "USD";
  toCurrencySelect.value   = "TRY";
}

// ---------------------------------------------------------------
// 7. KUR VERİSİ ÇEKME (FETCH API)
// ---------------------------------------------------------------

/**
 * ExchangeRate-API üzerinden kurları çeker.
 * API anahtarı varsa birincil endpoint'i, yoksa frankfurter.app'i kullanır.
 *
 * @param {string} base - Kaynak para birimi kodu
 * @returns {Promise<Object>} - { rates: {...}, source: string }
 */
async function fetchRates(base) {
  // Önbellekte var ve 10 dakikadan tazeyse doğrudan döndür
  const cached = ratesCache[base];
  if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
    return { rates: cached.rates, source: "cache" };
  }

  // API anahtarı varsa birincil uç noktayı dene
  if (API_KEY) {
    try {
      const response = await fetch(API_ENDPOINTS.primary(base));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.result === "success") {
        // Başarılı – önbelleğe al
        ratesCache[base] = {
          rates: data.conversion_rates,
          fetchedAt: Date.now(),
        };
        showAlert(null); // Varsa hata mesajını kaldır
        return { rates: data.conversion_rates, source: "exchangerate-api" };
      }

      // API hata kodu döndürdü
      throw new Error(data["error-type"] || "API Hatası");
    } catch (err) {
      // Birincil endpoint başarısız oldu – fallback'e geç
      console.warn("Birincil API başarısız:", err.message);
    }
  }

  // Fallback: frankfurter.app (ücretsiz, anahtarsız, CORS destekli)
  // TRY ve bazı para birimleri frankfurter tarafından desteklenmez,
  // bu durumu ele alacağız.
  const symbols = CURRENCIES.map((c) => c.code)
    .filter((c) => c !== base)
    .join(",");

  const fallbackUrl = API_ENDPOINTS.fallback(base, symbols);

  const fbResponse = await fetch(fallbackUrl);
  if (!fbResponse.ok) throw new Error(`Fallback API Hatası: HTTP ${fbResponse.status}`);

  const fbData = await fbResponse.json();

  if (!fbData.rates) throw new Error("Geçersiz API yanıtı");

  // Önbelleğe al
  ratesCache[base] = {
    rates: { [base]: 1, ...fbData.rates }, // Kendi kurunu da ekle
    fetchedAt: Date.now(),
  };

  if (!API_KEY) {
    showAlert(
      "Demo mod: Frankfurter.app (ECB verileri) kullanılıyor. " +
        "Tüm para birimleri mevcut olmayabilir. " +
        "Tam destek için ExchangeRate-API anahtarı ekleyin."
    );
  }

  return { rates: ratesCache[base].rates, source: "frankfurter" };
}

// ---------------------------------------------------------------
// 8. ÇEVİRİ HESAPLAMA VE GÖRÜNTÜLEME
// ---------------------------------------------------------------

/**
 * Girilen miktarı çevirir ve sonucu ekranda gösterir.
 * Bu fonksiyon input event'i tetiklediğinde anlık olarak çalışır.
 */
async function convertCurrency() {
  const amount   = parseFloat(amountInput.value);
  const fromCode = fromCurrencySelect.value;
  const toCode   = toCurrencySelect.value;

  // Geçersiz miktar kontrolü
  if (!amount || amount <= 0 || isNaN(amount)) {
    resetResult();
    return;
  }

  // Aynı para birimi seçilmişse hızlı hesapla
  if (fromCode === toCode) {
    displayResult(amount, amount, 1, fromCode, toCode, "demo");
    return;
  }

  // Yükleniyor göster
  toggleLoading(true);

  // Bu isteğe benzersiz bir kimlik ver (yarış koşulunu önler)
  const fetchId = ++latestFetchId;

  try {
    const { rates, source } = await fetchRates(fromCode);

    // Daha yeni bir istek başlatıldıysa bu sonucu gösterme
    if (fetchId !== latestFetchId) return;

    const rate = rates[toCode];

    if (!rate) {
      // Hedef para birimi fallback API'de yoktur (örn: TRY)
      showAlert(
        `"${toCode}" kuru ${source === "frankfurter" ? "Frankfurter API" : "bu API"} ` +
          "tarafından desteklenmiyor. ExchangeRate-API anahtarı ekleyerek tüm " +
          "para birimlerini kullanabilirsiniz."
      );
      resetResult();
      toggleLoading(false);
      return;
    }

    const result = amount * rate;
    currentRate  = rate;

    // Güncelleme zamanını yaz
    lastUpdated.textContent = `Son güncelleme: ${getCurrentTime()}`;

    displayResult(amount, result, rate, fromCode, toCode, source);
  } catch (error) {
    if (fetchId !== latestFetchId) return;

    console.error("Çeviri hatası:", error);
    showAlert(
      "Kur verisi alınamadı. İnternet bağlantınızı kontrol edin. " +
        "Hata: " + error.message
    );
    resetResult();
  } finally {
    if (fetchId === latestFetchId) {
      toggleLoading(false);
    }
  }
}

/**
 * Hesaplanan sonucu arayüze yazar ve animasyon tetikler.
 *
 * @param {number} amount   - Girilen miktar
 * @param {number} result   - Çevrilen sonuç
 * @param {number} rate     - 1 FROM = ? TO
 * @param {string} fromCode - Kaynak para birimi kodu
 * @param {string} toCode   - Hedef para birimi kodu
 * @param {string} source   - Veri kaynağı (bilgi amaçlı)
 */
function displayResult(amount, result, rate, fromCode, toCode, source) {
  // Değerleri yaz
  resultValue.textContent        = formatNumber(result);
  resultCurrencyCode.textContent = toCode;
  resultDetail.textContent       = `${formatNumber(amount)} ${fromCode} = ${formatNumber(result)} ${toCode}`;
  rateText.textContent           = `1 ${fromCode} = ${formatNumber(rate)} ${toCode}`;

  // Sayı değişim animasyonu
  resultValue.classList.remove("result-flash");
  // Animasyonu yeniden tetiklemek için bir sonraki frame'e ertele
  requestAnimationFrame(() => resultValue.classList.add("result-flash"));
}

// ---------------------------------------------------------------
// 9. DEBOUNCE – ANLK GİRİŞ ALGILAMA
// ---------------------------------------------------------------

/**
 * Debounce: Kullanıcı yazmayı durdurunca (300ms sonra) API çağrısı yapar.
 * Bu sayede her tuş vuruşunda API'ye gidilmez.
 *
 * "input" event kullanıldığı için 'Çevir' butonuna gerek kalmaz –
 * sonuç anlık olarak güncellenir.
 */
function handleInput() {
  clearTimeout(fetchDebounceTimer);
  fetchDebounceTimer = setTimeout(convertCurrency, 300);
}

// ---------------------------------------------------------------
// 10. PARA BİRİMİ DEĞİŞTİRME (SWAP)
// ---------------------------------------------------------------

/**
 * Kaynak ve hedef para birimlerini birbiriyle değiştirir.
 * Mevcut sonucu da ters yönde hesaplar.
 */
function swapCurrencies() {
  const tempFrom = fromCurrencySelect.value;
  fromCurrencySelect.value = toCurrencySelect.value;
  toCurrencySelect.value   = tempFrom;

  // Önbelleği temizle – ters yön için yeniden çek
  delete ratesCache[fromCurrencySelect.value];

  // Anında yeniden hesapla
  convertCurrency();
}

// ---------------------------------------------------------------
// 11. HIZLI ERİŞİM BUTONLARI
// ---------------------------------------------------------------

/**
 * Hızlı erişim butonlarına tıklandığında ilgili para birimlerini seçer.
 */
function handleQuickBtn(e) {
  const btn = e.currentTarget;
  const fromCode = btn.dataset.from;
  const toCode   = btn.dataset.to;

  // Select değerlerini güncelle
  fromCurrencySelect.value = fromCode;
  toCurrencySelect.value   = toCode;

  // Aktif butonu vurgula
  quickBtns.forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  // Önbelleği temizle ve yeniden çek
  delete ratesCache[fromCode];
  convertCurrency();
}

// ---------------------------------------------------------------
// 12. EVENT LİSTENER'LAR
// ---------------------------------------------------------------

/**
 * "input" event: Kullanıcı miktar yazdığında anlık tetiklenir.
 * 'change' yerine 'input' kullanmak, karakteri silerken veya
 * yapıştırırken de sonucun anında güncellenmesini sağlar.
 */
amountInput.addEventListener("input", handleInput);

/**
 * Para birimi değiştiğinde yeniden hesapla.
 * "change" olayı yeterli çünkü dropdown seçiminde anlık tetiklenir.
 */
fromCurrencySelect.addEventListener("change", convertCurrency);
toCurrencySelect.addEventListener("change", convertCurrency);

/** Swap butonu */
swapBtn.addEventListener("click", swapCurrencies);

/** Hızlı erişim butonları */
quickBtns.forEach((btn) => btn.addEventListener("click", handleQuickBtn));

// ---------------------------------------------------------------
// 13. UYGULAMA BAŞLATMA
// ---------------------------------------------------------------

/**
 * Sayfa yüklendiğinde çalışır:
 * 1. Para birimi seçeneklerini doldur
 * 2. İlk çeviriyi yap (varsayılan: 1 USD → TRY)
 */
function init() {
  populateCurrencySelects();
  convertCurrency();
}

// DOM hazır olduğunda başlat
document.addEventListener("DOMContentLoaded", init);
