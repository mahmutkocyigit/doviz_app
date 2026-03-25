
const API_KEY = "e1bb0ce0bfc650006cdc56d3"; // <-- Buraya ExchangeRate-API anahtarınızı yapıştırın


const API_ENDPOINTS = {
  
  primary: (base) => `http://localhost:3000/api/doviz/${base}`,
  
  fallback: (base, symbols) =>
    `https://api.frankfurter.app/latest?from=${base}&to=${symbols}`,
};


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


const ratesCache = {};

let currentRate = null;

let fetchDebounceTimer = null;

/** En son başlatılan fetch işleminin kimlik numarası (yarış koşulunu önler) */
let latestFetchId = 0;



/**
 * Sayıyı Türkçe formatında güzel biçimlendirir.
 * @param {number} num
 * @param {number} decimals
 * @returns {string}
 */
function formatNumber(num, decimals = 4) {
  if (isNaN(num)) return "--";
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


/**
 * Para birimi listesini <select> elementlerine doldurur.
 * Varsayılan değerler: FROM = USD, TO = TRY
 */
function populateCurrencySelects() {
  fromCurrencySelect.innerHTML = "";
  toCurrencySelect.innerHTML = "";

  CURRENCIES.forEach(({ code, name, flag }) => {
    const optionText = `${flag}  ${code} — ${name}`;

    const optFrom = new Option(optionText, code);
    const optTo   = new Option(optionText, code);

    fromCurrencySelect.add(optFrom);
    toCurrencySelect.add(optTo);
  });

  fromCurrencySelect.value = "USD";
  toCurrencySelect.value   = "TRY";
}



/**
 * ExchangeRate-API üzerinden kurları çeker.
 * API anahtarı varsa birincil endpoint'i, yoksa frankfurter.app'i kullanır.
 *
 * @param {string} base - Kaynak para birimi kodu
 * @returns {Promise<Object>} - { rates: {...}, source: string }
 */
async function fetchRates(base) {
  const cached = ratesCache[base];
  if (cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
    return { rates: cached.rates, source: "cache" };
  }

  if (API_KEY) {
    try {
      const response = await fetch(API_ENDPOINTS.primary(base));
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();

      if (data.result === "success") {
        ratesCache[base] = {
          rates: data.conversion_rates,
          fetchedAt: Date.now(),
        };
        showAlert(null); 
        return { rates: data.conversion_rates, source: "exchangerate-api" };
      }

      throw new Error(data["error-type"] || "API Hatası");
    } catch (err) {
      console.warn("Birincil API başarısız:", err.message);
    }
  }

  
  const symbols = CURRENCIES.map((c) => c.code)
    .filter((c) => c !== base)
    .join(",");

  const fallbackUrl = API_ENDPOINTS.fallback(base, symbols);

  const fbResponse = await fetch(fallbackUrl);
  if (!fbResponse.ok) throw new Error(`Fallback API Hatası: HTTP ${fbResponse.status}`);

  const fbData = await fbResponse.json();

  if (!fbData.rates) throw new Error("Geçersiz API yanıtı");

  ratesCache[base] = {
    rates: { [base]: 1, ...fbData.rates }, 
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



/**
 * Girilen miktarı çevirir ve sonucu ekranda gösterir.
 * Bu fonksiyon input event'i tetiklediğinde anlık olarak çalışır.
 */
async function convertCurrency() {
  const amount   = parseFloat(amountInput.value);
  const fromCode = fromCurrencySelect.value;
  const toCode   = toCurrencySelect.value;

  if (!amount || amount <= 0 || isNaN(amount)) {
    resetResult();
    return;
  }

  if (fromCode === toCode) {
    displayResult(amount, amount, 1, fromCode, toCode, "demo");
    return;
  }

  toggleLoading(true);

  const fetchId = ++latestFetchId;

  try {
    const { rates, source } = await fetchRates(fromCode);

    if (fetchId !== latestFetchId) return;

    const rate = rates[toCode];

    if (!rate) {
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
  resultValue.textContent        = formatNumber(result);
  resultCurrencyCode.textContent = toCode;
  resultDetail.textContent       = `${formatNumber(amount)} ${fromCode} = ${formatNumber(result)} ${toCode}`;
  rateText.textContent           = `1 ${fromCode} = ${formatNumber(rate)} ${toCode}`;

  resultValue.classList.remove("result-flash");
  requestAnimationFrame(() => resultValue.classList.add("result-flash"));
}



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



/**
 * Kaynak ve hedef para birimlerini birbiriyle değiştirir.
 * Mevcut sonucu da ters yönde hesaplar.
 */
function swapCurrencies() {
  const tempFrom = fromCurrencySelect.value;
  fromCurrencySelect.value = toCurrencySelect.value;
  toCurrencySelect.value   = tempFrom;

  delete ratesCache[fromCurrencySelect.value];

  convertCurrency();
}



/**
 * Hızlı erişim butonlarına tıklandığında ilgili para birimlerini seçer.
 */
function handleQuickBtn(e) {
  const btn = e.currentTarget;
  const fromCode = btn.dataset.from;
  const toCode   = btn.dataset.to;

  fromCurrencySelect.value = fromCode;
  toCurrencySelect.value   = toCode;

  quickBtns.forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  delete ratesCache[fromCode];
  convertCurrency();
}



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

swapBtn.addEventListener("click", swapCurrencies);

quickBtns.forEach((btn) => btn.addEventListener("click", handleQuickBtn));


/**
 * Sayfa yüklendiğinde çalışır:
 * 1. Para birimi seçeneklerini doldur
 * 2. İlk çeviriyi yap (varsayılan: 1 USD → TRY)
 */
function init() {
  populateCurrencySelects();
  convertCurrency();
}

document.addEventListener("DOMContentLoaded", init);
