/**
 * 多言語対応モジュール
 */

let translations = null;
let currentLang = 'ja';

/**
 * 翻訳データの読み込み
 */
export async function loadI18nData() {
    try {
        const version = '2025011216';
        const response = await fetch(`translations.json?v=${version}`);
        translations = await response.json();

        console.log('✓ 翻訳データ読み込み完了');
        return translations;
    } catch (error) {
        console.error('翻訳データ読み込みエラー:', error);
        return null;
    }
}

/**
 * 現在の言語を取得
 */
export function getCurrentLang() {
    return currentLang;
}

/**
 * 言語を設定
 */
export function setLanguage(lang) {
    if (lang !== 'ja' && lang !== 'en') {
        console.error('Invalid language:', lang);
        return;
    }
    currentLang = lang;
}

/**
 * 言語を切り替え
 */
export function toggleLanguage() {
    currentLang = currentLang === 'ja' ? 'en' : 'ja';
    updateUI();
}

/**
 * UIの言語を更新
 */
export function updateUI() {
    if (!translations) {
        console.error('翻訳データが読み込まれていません');
        return;
    }

    const langData = translations[currentLang];
    if (!langData) {
        console.error(`言語 '${currentLang}' の翻訳データが見つかりません`);
        return;
    }

    // HTML要素のテキストを更新
    Object.keys(langData).forEach(key => {
        const element = document.getElementById(key);
        if (element) {
            element.innerHTML = langData[key];
        }
    });

    // プレースホルダーの更新
    const departureInput = document.getElementById('departure-input');
    const destinationInput = document.getElementById('destination-input');

    if (departureInput && langData['departure-placeholder']) {
        departureInput.placeholder = langData['departure-placeholder'];
    }

    if (destinationInput && langData['destination-placeholder']) {
        destinationInput.placeholder = langData['destination-placeholder'];
    }

    // HTMLのlang属性を更新
    document.documentElement.lang = currentLang;

    // 言語切り替えボタンのテキストを更新
    const langToggle = document.getElementById('lang-toggle');
    if (langToggle) {
        langToggle.textContent = currentLang === 'ja' ? 'English' : '日本語';
    }
}

/**
 * 翻訳テキストを取得
 */
export function t(key) {
    if (!translations || !translations[currentLang]) {
        return key;
    }
    return translations[currentLang][key] || key;
}

/**
 * ロケーション名を取得（言語に応じて）
 */
export function getLocationName(locationId, locationsMaster) {
    if (!locationsMaster || !locationsMaster[locationId]) {
        return locationId;
    }
    return locationsMaster[locationId][currentLang] || locationsMaster[locationId]['ja'];
}
