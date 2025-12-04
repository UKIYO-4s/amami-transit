// グローバル変数
let transitData = null;
let translations = null;
let locationsMaster = null;
let fareData = null;
let currentLang = 'ja';
let currentDirection = 'outbound';
let selectedDeparture = null;
let selectedDestination = null;
let lastSearchResults = null; // 最後の検索結果を保存

// 主要な場所のリスト（デフォルト候補）
const majorLocations = [
    'amami_airport',      // 奄美空港
    'setouchi_uminoeki',  // せとうち海の駅
    'koniya_port',        // 古仁屋港前（ファミマ前）
    'nishiamuro',         // 西阿室
    'sesou',              // 瀬相
    'ikuma',              // 生間
    'surihama',           // スリ浜
    'shodon',             // 諸鈍
    'saneku'              // 実久
];

// 初期化
document.addEventListener('DOMContentLoaded', async () => {
    console.log('=== 奄美加計呂麻乗り換え案内 v2.0 ===');
    await loadData();
    setupEventListeners();
    setupAutocomplete();
    updateUI();

    // DOMが完全に準備できてからモーダルを初期化
    setTimeout(() => {
        initModal(); // ドラム式ピッカーモーダル初期化
    }, 100);
});

// データ読み込み
async function loadData() {
    try {
        const version = '2025011216'; // キャッシュバスター用のバージョン
        const [transitResponse, translationsResponse, locationsResponse, fareResponse] = await Promise.all([
            fetch(`transit_data.json?v=${version}`),
            fetch(`translations.json?v=${version}`),
            fetch(`locations_master.json?v=${version}`),
            fetch(`fare_data.json?v=${version}`)
        ]);

        transitData = await transitResponse.json();
        translations = await translationsResponse.json();
        locationsMaster = await locationsResponse.json();
        fareData = await fareResponse.json();
    } catch (error) {
        console.error('データ読み込みエラー:', error);
        alert('データの読み込みに失敗しました。');
    }
}

// イベントリスナー設定
function setupEventListeners() {
    // 言語切り替え
    document.getElementById('lang-toggle').addEventListener('click', toggleLanguage);

    // 出発地と目的地の入れ替え
    document.getElementById('swap-locations').addEventListener('click', swapLocations);

    // 時刻モード切り替え
    document.querySelectorAll('input[name="time-mode"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            const timeInput = document.getElementById('time-input');
            const value = e.target.value;
            // 時刻指定の場合のみ有効化、それ以外は無効化
            timeInput.disabled = value !== 'specify';

            // 始発・最終の場合は非表示にする
            if (value === 'first' || value === 'last') {
                timeInput.style.display = 'none';
            } else {
                timeInput.style.display = 'block';
            }
        });
    });

    // 検索ボタン
    document.getElementById('search-btn').addEventListener('click', searchRoutes);

    // クリック outside でサジェストを閉じる
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.autocomplete-wrapper')) {
            document.querySelectorAll('.suggestions-list').forEach(list => {
                list.classList.add('hidden');
            });
        }
    });
}

// オートコンプリート設定
function setupAutocomplete() {
    const departureInput = document.getElementById('departure-input');
    const destinationInput = document.getElementById('destination-input');
    const departureSuggestions = document.getElementById('departure-suggestions');
    const destinationSuggestions = document.getElementById('destination-suggestions');
    const clearDeparture = document.getElementById('clear-departure');
    const clearDestination = document.getElementById('clear-destination');

    // 出発地入力
    departureInput.addEventListener('input', (e) => {
        const query = e.target.value;
        // クリアボタンの表示制御
        if (query) {
            clearDeparture.classList.remove('hidden');
        } else {
            clearDeparture.classList.add('hidden');
        }
        showSuggestions(query, departureSuggestions, (locationId) => {
            selectedDeparture = locationId;
            departureInput.value = locationsMaster[locationId][currentLang];
            departureSuggestions.classList.add('hidden');
            clearDeparture.classList.remove('hidden');
        });
    });

    departureInput.addEventListener('focus', () => {
        const query = departureInput.value || '';
        showSuggestions(query, departureSuggestions, (locationId) => {
            selectedDeparture = locationId;
            departureInput.value = locationsMaster[locationId][currentLang];
            departureSuggestions.classList.add('hidden');
            clearDeparture.classList.remove('hidden');
        });
    });

    // 目的地入力
    destinationInput.addEventListener('input', (e) => {
        const query = e.target.value;
        // クリアボタンの表示制御
        if (query) {
            clearDestination.classList.remove('hidden');
        } else {
            clearDestination.classList.add('hidden');
        }
        showSuggestions(query, destinationSuggestions, (locationId) => {
            selectedDestination = locationId;
            destinationInput.value = locationsMaster[locationId][currentLang];
            destinationSuggestions.classList.add('hidden');
            clearDestination.classList.remove('hidden');
        });
    });

    destinationInput.addEventListener('focus', () => {
        const query = destinationInput.value || '';
        showSuggestions(query, destinationSuggestions, (locationId) => {
            selectedDestination = locationId;
            destinationInput.value = locationsMaster[locationId][currentLang];
            destinationSuggestions.classList.add('hidden');
            clearDestination.classList.remove('hidden');
        });
    });

    // クリアボタンのイベント
    clearDeparture.addEventListener('click', () => {
        departureInput.value = '';
        selectedDeparture = null;
        clearDeparture.classList.add('hidden');
        departureSuggestions.classList.add('hidden');
        departureInput.focus();
    });

    clearDestination.addEventListener('click', () => {
        destinationInput.value = '';
        selectedDestination = null;
        clearDestination.classList.add('hidden');
        destinationSuggestions.classList.add('hidden');
        destinationInput.focus();
    });
}

// サジェスト表示
function showSuggestions(query, suggestionsElement, onSelect) {
    const queryLower = query.toLowerCase();
    let matches = [];

    if (!query || query.length === 0) {
        // クエリが空の場合は主要な場所のみを表示
        matches = majorLocations.map(id => ({
            id,
            location: locationsMaster[id]
        }));
    } else {
        // 全ロケーションを検索
        for (const [id, location] of Object.entries(locationsMaster)) {
            const nameJa = location.ja.toLowerCase();
            const nameEn = location.en.toLowerCase();

            if (nameJa.includes(queryLower) || nameEn.includes(queryLower)) {
                matches.push({id, location});
            }
        }
    }

    if (matches.length === 0) {
        suggestionsElement.classList.add('hidden');
        return;
    }

    // エリアごとにグループ化
    const amamiMatches = matches.filter(m => m.location.area === 'amami');
    const kakeromaMatches = matches.filter(m => m.location.area === 'kakeroma');

    let html = '';

    if (amamiMatches.length > 0) {
        html += `<div class="suggestion-group-title">${t('amami_area')}</div>`;
        amamiMatches.forEach(match => {
            html += `
                <div class="suggestion-item" data-location-id="${match.id}">
                    <div class="suggestion-item-main">${match.location[currentLang]}</div>
                    <div class="suggestion-item-sub">${match.location[currentLang === 'ja' ? 'en' : 'ja']}</div>
                </div>
            `;
        });
    }

    if (kakeromaMatches.length > 0) {
        html += `<div class="suggestion-group-title">${t('kakeroma_area')}</div>`;
        kakeromaMatches.forEach(match => {
            // 西阿室の場合は特別表示
            if (match.id === 'nishiamuro') {
                html += `
                    <div class="suggestion-item" data-location-id="${match.id}">
                        <div class="suggestion-item-main">${match.location.ja}</div>
                        <div class="suggestion-item-main">${match.location.en}</div>
                        <div class="suggestion-item-sub">${match.location.original}</div>
                    </div>
                `;
            } else {
                html += `
                    <div class="suggestion-item" data-location-id="${match.id}">
                        <div class="suggestion-item-main">${match.location[currentLang]}</div>
                        <div class="suggestion-item-sub">${match.location[currentLang === 'ja' ? 'en' : 'ja']}</div>
                    </div>
                `;
            }
        });
    }

    suggestionsElement.innerHTML = html;
    suggestionsElement.classList.remove('hidden');

    // クリックイベント設定
    suggestionsElement.querySelectorAll('.suggestion-item').forEach(item => {
        item.addEventListener('click', () => {
            const locationId = item.dataset.locationId;
            onSelect(locationId);
        });
    });
}

// 言語切り替え
function toggleLanguage() {
    currentLang = currentLang === 'ja' ? 'en' : 'ja';
    updateUI();

    // 出発地・目的地の表示を更新
    if (selectedDeparture) {
        document.getElementById('departure-input').value = locationsMaster[selectedDeparture.id || selectedDeparture][currentLang];
    }
    if (selectedDestination) {
        document.getElementById('destination-input').value = locationsMaster[selectedDestination.id || selectedDestination][currentLang];
    }

    // 検索結果がある場合は検索を再実行（言語に応じた結果を生成）
    if (lastSearchResults && selectedDeparture && selectedDestination) {
        searchRoutes();
    }
}

// 方向切り替え
function setDirection(direction) {
    currentDirection = direction;

    document.getElementById('btn-outbound')?.classList.toggle('active', direction === 'outbound');
    document.getElementById('btn-inbound')?.classList.toggle('active', direction === 'inbound');
}

// 出発地と目的地を入れ替える
function swapLocations() {
    const departureInput = document.getElementById('departure-input');
    const destinationInput = document.getElementById('destination-input');

    // 入力値を入れ替え
    const tempValue = departureInput.value;
    departureInput.value = destinationInput.value;
    destinationInput.value = tempValue;

    // 選択されたIDも入れ替え
    const tempId = selectedDeparture;
    selectedDeparture = selectedDestination;
    selectedDestination = tempId;

    // クリアボタンの表示を更新
    const clearDeparture = document.getElementById('clear-departure');
    const clearDestination = document.getElementById('clear-destination');

    if (departureInput.value) {
        clearDeparture.classList.remove('hidden');
    } else {
        clearDeparture.classList.add('hidden');
    }

    if (destinationInput.value) {
        clearDestination.classList.remove('hidden');
    } else {
        clearDestination.classList.add('hidden');
    }
}

// UI更新
function updateUI() {
    const t = translations[currentLang];

    // 安全に要素を更新するヘルパー関数
    const updateElement = (id, content, isHTML = false) => {
        const el = document.getElementById(id);
        if (el) {
            if (isHTML) {
                el.innerHTML = content;
            } else {
                el.textContent = content;
            }
        }
    };

    // ナビゲーション
    updateElement('home-btn-text', t.home_btn);

    // ヘッダー
    updateElement('app-title', t.app_title, true);
    updateElement('app-subtitle', t.app_subtitle, true);
    updateElement('lang-toggle', currentLang === 'ja' ? 'English' : '日本語');

    // セクションラベル
    updateElement('departure-label', t.departure_point);
    updateElement('destination-label', t.destination);

    // 旧UIの要素（存在しない場合はスキップ）
    updateElement('time-label', t.time_setting);
    updateElement('text-use-current', t.use_current_time);
    updateElement('text-first', t.first);
    updateElement('text-last', t.last);
    updateElement('text-specify-time', t.specify_time);
    updateElement('text-search', t.search_route);

    // 入力フィールドのプレースホルダー更新
    const departureInput = document.getElementById('departure-input');
    const destinationInput = document.getElementById('destination-input');
    if (departureInput) {
        departureInput.placeholder = t.search_placeholder;
    }
    if (destinationInput) {
        destinationInput.placeholder = t.search_placeholder;
    }

    // 注意事項
    updateElement('notes-title', t.notes);
    updateElement('note-1', t.note_1);
    updateElement('note-2', t.note_2);
    updateElement('note-3', t.note_3);

    // フェリー運行状況リンク
    updateElement('ferry-status-label', t.note_4);
    updateElement('ferry-status-link', t.ferry_status_link);
    updateElement('ferry-status-suffix', t.ferry_status_suffix);

    // バスパスセクション
    updateElement('bus-pass-title', t.bus_pass_title, true);
    updateElement('bus-pass-intro', t.bus_pass_intro, true);
    updateElement('app-download-title', t.app_download);
    updateElement('advance-notice', t.advance_notice, true);
    updateElement('usage-guide-title', t.usage_guide);
    updateElement('show-details', t.show_details);

    // 使い方の詳細手順
    updateElement('step-1-title', t.step_1_title);
    updateElement('step-1-note', t.step_1_note);
    updateElement('step-2-title', t.step_2_title);
    updateElement('step-3-title', t.step_3_title);
    updateElement('step-3-note', t.step_3_note);
    updateElement('step-3-1', t.step_3_1, true);
    updateElement('step-3-2', t.step_3_2, true);
    updateElement('step-3-2-note', t.step_3_2_note);
    updateElement('step-3-3', t.step_3_3, true);
    updateElement('step-3-4', t.step_3_4, true);
    updateElement('step-3-5', t.step_3_5, true);
    updateElement('step-3-6-prefix', t.step_3_6_prefix);
    updateElement('step-3-6-text', t.step_3_6_text);
    updateElement('step-3-6-day', t.step_3_6_day);
    updateElement('step-3-6-suffix', t.step_3_6_suffix);
    updateElement('step-3-7', t.step_3_7, true);
    updateElement('step-3-8', t.step_3_8, true);
    updateElement('step-4-title', t.step_4_title);
    updateElement('step-5-title', t.step_5_title);
    updateElement('step-6-title', t.step_6_title);
    updateElement('step-7-title', t.step_7_title);
    updateElement('step-7-note', t.step_7_note);

    // JAL MaaSセクション
    updateElement('jal-maas-title', t.jal_maas_title, true);
    updateElement('jal-maas-intro', t.jal_maas_intro, true);
    updateElement('jal-maas-adult-miles', t.jal_maas_adult_miles, true);
    updateElement('jal-maas-child-miles', t.jal_maas_child_miles, true);
    updateElement('jal-maas-purchase-btn', t.jal_maas_purchase_btn);
    updateElement('jal-maas-guide', t.jal_maas_guide, true);

    // 画像保存通知
    updateElement('save-image-notice-title', t.save_image_notice_title);
    updateElement('save-image-notice-text', t.save_image_notice_text);

    // モーダル内の要素
    updateElement('tab-departure-text', t.departure);
    updateElement('tab-arrival-text', t.arrival);
    updateElement('tab-first-text', t.first);
    updateElement('tab-last-text', t.last);
    updateElement('modal-apply-text', t.apply_settings);

    // フッター
    updateElement('footer-text', t.footer_text);

    // 年を自動更新
    const yearElement = document.getElementById('footer-year');
    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }

    // 検索ボタンの時刻表示を更新
    updateSearchButtonText();
}

// 翻訳ヘルパー関数
function t(key) {
    return translations[currentLang][key] || key;
}

// ルート検索
function searchRoutes() {
    if (!selectedDeparture || !selectedDestination) {
        alert(currentLang === 'ja' ? '出発地と目的地を選択してください' : 'Please select departure and destination');
        return;
    }

    // 検索開始前に前回の結果をクリア
    const resultsSection = document.getElementById('results-section');
    const resultsContainer = document.getElementById('results-container');
    resultsSection.classList.add('hidden');
    resultsContainer.innerHTML = '';

    let searchTime;
    let isNextDay = false;
    let unavailableServices = [];
    let routes = [];

    console.log('🔍 検索条件:', { timeMode, searchType, selectedDate, selectedHour, selectedMinute });

    if (timeMode === 'first') {
        // 始発：1日で最も早い組み合わせ
        console.log('🚀 始発検索モード');
        routes = findFirstRoute(selectedDeparture, selectedDestination);
    } else if (timeMode === 'last') {
        // 最終：目的地に到着できる最後の組み合わせ
        console.log('🌙 最終便検索モード');
        routes = findLastRoute(selectedDeparture, selectedDestination);
    } else {
        // 現在時刻または時刻指定
        if (timeMode === 'now') {
            const now = new Date();
            searchTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
            console.log('⏰ 現在時刻で検索:', searchTime);
        } else if (timeMode === 'specify') {
            // ドラムピッカーで選択された時刻を使用
            searchTime = `${String(selectedHour).padStart(2, '0')}:${String(selectedMinute).padStart(2, '0')}`;

            // 選択された日付が今日より後かどうかを判定
            if (selectedDate) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const selected = new Date(selectedDate);
                selected.setHours(0, 0, 0, 0);

                if (selected > today) {
                    // 翌日以降が選択されている場合は翌日モードで検索
                    isNextDay = true;
                    console.log('📅 翌日以降の時刻で検索:', searchTime, '日付:', selectedDate);
                } else {
                    console.log('📅 当日の指定時刻で検索:', searchTime);
                }
            } else {
                console.log('📅 指定時刻で検索:', searchTime, 'タイプ:', searchType);
            }
        } else {
            // フォールバック（古いUI用）
            const timeInput = document.getElementById('time-input');
            if (timeInput && timeInput.value) {
                searchTime = timeInput.value;
            } else {
                alert(currentLang === 'ja' ? '時刻を指定してください' : 'Please specify a time');
                return;
            }
        }

        // ルート検索実行
        if (isNextDay) {
            // 翌日以降が選択されている場合は、指定時刻から翌日モードで検索
            routes = findUnifiedRoutesSimple(selectedDeparture, selectedDestination, searchTime, true);
        } else {
            // 当日の検索
            routes = findUnifiedRoutesSimple(selectedDeparture, selectedDestination, searchTime, false);

            // ルートが見つからない場合、翌日の便を検索
            if (routes.length === 0) {
                isNextDay = true;
                // どの交通機関が利用できないかをチェック
                unavailableServices = checkUnavailableServices(selectedDeparture, selectedDestination, searchTime);
                routes = findUnifiedRoutesSimple(selectedDeparture, selectedDestination, '00:00', true);
            }
        }
    }

    displayResults(routes, isNextDay, unavailableServices);

    // 検索結果がある場合、スクリーンショット推奨ポップアップを表示
    if (routes.length > 0) {
        showScreenshotPopup();
    }
}

// 統合型ルート検索（シンプル版）
function findUnifiedRoutesSimple(departureId, destinationId, searchTime, isNextDay = false, returnAll = false) {
    const depArea = locationsMaster[departureId].area;
    const destArea = locationsMaster[destinationId].area;

    let routes = [];

    console.log(`findUnifiedRoutesSimple: returnAll=${returnAll}`);

    // ルートタイプを判定
    if (depArea === 'amami' && destArea === 'kakeroma') {
        // 奄美大島 → 加計呂麻島
        routes = findAmamiToKakeromaRoutes(departureId, destinationId, searchTime, isNextDay, returnAll);
    } else if (depArea === 'kakeroma' && destArea === 'amami') {
        // 加計呂麻島 → 奄美大島
        routes = findKakeromaToAmamiRoutes(departureId, destinationId, searchTime, isNextDay, returnAll);
    } else if (depArea === 'amami' && destArea === 'amami') {
        // 奄美大島内の移動
        routes = findAmamiInternalRoutes(departureId, destinationId, searchTime, isNextDay, returnAll);
    } else if (depArea === 'kakeroma' && destArea === 'kakeroma') {
        // 加計呂麻島内の移動は無効化（乗り換え時間のラグがあるため）
        // routes = findKakeromaInternalRoutes(departureId, destinationId, searchTime, isNextDay, returnAll);
        console.log('⚠️ 加計呂麻島内の移動は検索対象外です');
        routes = []; // 空の配列を返す
    }

    console.log(`findUnifiedRoutesSimple: 取得したルート数=${routes.length}`);

    // 重複ルートを排除（出発時刻が同じルートは1つだけ残す）
    const uniqueRoutes = [];
    const seenDepartureTimes = new Set();

    for (const route of routes) {
        const departureTime = route.steps[0].time;
        if (!seenDepartureTimes.has(departureTime)) {
            seenDepartureTimes.add(departureTime);
            uniqueRoutes.push(route);
        }
    }

    console.log(`findUnifiedRoutesSimple: 重複排除後=${uniqueRoutes.length}`);

    // returnAllがtrueの場合は全件返す、falseの場合は最大3件
    return returnAll ? uniqueRoutes : uniqueRoutes.slice(0, 3);
}

// 旧関数名のエイリアス（後方互換性）
function findUnifiedRoutes(departureId, destinationId, searchTime, isNextDay = false) {
    return findUnifiedRoutesSimple(departureId, destinationId, searchTime, isNextDay);
}

function findAmamiToKakeromaRoutesSimple(departureId, destinationId, searchTime) {
    return findAmamiToKakeromaRoutes(departureId, destinationId, searchTime);
}

function findKakeromaToAmamiRoutesSimple(departureId, destinationId, searchTime) {
    return findKakeromaToAmamiRoutes(departureId, destinationId, searchTime);
}

function findAmamiInternalRoutesSimple(departureId, destinationId, searchTime) {
    return findAmamiInternalRoutes(departureId, destinationId, searchTime);
}

function findKakeromaInternalRoutesSimple(departureId, destinationId, searchTime) {
    return findKakeromaInternalRoutes(departureId, destinationId, searchTime);
}

// 奄美大島→加計呂麻島のルート検索（統合版）
function findAmamiToKakeromaRoutes(departureId, destinationId, searchTime, allowNextDay = false, returnAll = false) {
    if (departureId === 'amami_airport') {
        return findAirportToKakeromaRoutes(destinationId, searchTime, allowNextDay, returnAll);
    } else if (departureId === 'setouchi_uminoeki' || departureId === 'koniya_port') {
        return findKoniyaToKakeromaRoutes(departureId, destinationId, searchTime, allowNextDay, returnAll);
    } else if (departureId === 'shimabus_hq') {
        // しまバス本社前からの場合
        return findShimabusToKakeromaRoutes(destinationId, searchTime, allowNextDay, returnAll);
    }
    return [];
}

// しまバス本社前→加計呂麻島
function findShimabusToKakeromaRoutes(destinationId, searchTime, allowNextDay = false, returnAll = false) {
    const routes = [];
    const shimaBuses = transitData.amami_island.shimabus_to_koniya.outbound;

    const shimabusStop = shimaBuses.find(s => s.stop_ja === 'しまバス本社前');
    if (!shimabusStop) return routes;

    const availableTimes = filterAvailableTimes(shimabusStop.times, searchTime, allowNextDay);
    const timesToProcess = returnAll ? availableTimes : availableTimes.slice(0, 3);

    for (const busTime of timesToProcess) {
        const busIndex = shimabusStop.times.indexOf(busTime);
        const koniyaArrivalTimeUminoeki = shimaBuses.find(s => s.stop_ja === 'せとうち海の駅')?.times[busIndex];
        const koniyaArrivalTimePort = shimaBuses.find(s => s.stop_ja === '古仁屋港前（ファミマ前）')?.times[busIndex];

        if (!koniyaArrivalTimeUminoeki) continue;

        const ferryRoutes = findFerryRoutesFromBus(koniyaArrivalTimeUminoeki, koniyaArrivalTimePort, destinationId);

        for (const ferryRoute of ferryRoutes) {
            routes.push({
                steps: [
                    {
                        type: 'departure',
                        time: busTime,
                        location: currentLang === 'ja' ? 'しまバス本社前' : 'Shima Bus Headquarters'
                    },
                    {
                        type: 'bus',
                        startTime: busTime,
                        endTime: ferryRoute.busArrivalTime,
                        location: currentLang === 'ja' ? '古仁屋行きバス' : 'Bus to Koniya',
                        detail: currentLang === 'ja' ? `しまバス本社前→${ferryRoute.port_ja}` : `Shimabus HQ → ${ferryRoute.port_en}`
                    },
                    ...ferryRoute.steps
                ],
                totalTime: calculateTotalTime(busTime, ferryRoute.steps[ferryRoute.steps.length - 1].time)
            });
        }

        // 最大3ルートまで（returnAll=trueの場合は制限なし）
        if (!returnAll && routes.length >= 3) break;
    }

    return routes;
}

// 往路ルート検索（旧版・互換性のため残す）
function findOutboundRoutes(departure, destination, searchTime) {
    const routes = [];

    if (departure === 'airport') {
        routes.push(...findAirportToKakeromaRoutes(destination, searchTime));
    } else if (departure === 'koniya') {
        routes.push(...findKoniyaToKakeromaRoutes(destination, searchTime));
    }

    return routes.slice(0, 3);
}

// 加計呂麻島内移動のルート検索
function findKakeromaInternalRoutes(departureId, destinationId, searchTime, allowNextDay = false, returnAll = false) {
    const routes = [];
    const depName = locationsMaster[departureId].ja;
    const destName = locationsMaster[destinationId].ja;

    console.log(`🚌 findKakeromaInternalRoutes: ${depName} → ${destName}, searchTime=${searchTime}, allowNextDay=${allowNextDay}`);

    // 全バス路線を検索
    for (const [routeName, routeData] of Object.entries(transitData.kakeroma_buses)) {
        // 往路（outbound）で出発地と目的地を探す
        const depStopIndexOut = routeData.outbound.findIndex(stop =>
            stop.stop === depName || stop.stop.includes(depName) || depName.includes(stop.stop)
        );
        const destStopIndexOut = routeData.outbound.findIndex(stop =>
            stop.stop === destName || stop.stop.includes(destName) || destName.includes(stop.stop)
        );

        if (depStopIndexOut !== -1 && destStopIndexOut !== -1 && depStopIndexOut < destStopIndexOut) {
            // 往路で移動可能
            const depStop = routeData.outbound[depStopIndexOut];
            const destStop = routeData.outbound[destStopIndexOut];

            console.log(`  ✅ 往路ルート発見: ${routeName}, ${depStop.stop} → ${destStop.stop}`);

            const availableTimes = filterAvailableTimes(depStop.times, searchTime, allowNextDay);

            for (const time of availableTimes) {
                const timeIndex = depStop.times.indexOf(time);
                const arrivalTime = destStop.times[timeIndex];

                if (arrivalTime) {
                    const routeNameEn = routeName.replace('瀬相', 'Sesou')
                        .replace('実久', 'Saneku')
                        .replace('秋徳', 'Akitoku')
                        .replace('佐知克', 'Sachiyuki')
                        .replace('生間', 'Ikenma')
                        .replace('押角', 'Oshikaku')
                        .replace('阿多地', 'Adachi')
                        .replace('徳浜', 'Tokuhama')
                        .replace('西阿室', 'Nishiamuro');

                    const detailText = currentLang === 'ja'
                        ? `${depStop.stop} → ${destStop.stop}`
                        : `${locationsMaster[departureId][currentLang]} → ${locationsMaster[destinationId][currentLang]}`;

                    routes.push({
                        steps: [
                            {
                                type: 'departure',
                                time: time,
                                location: locationsMaster[departureId][currentLang]
                            },
                            {
                                type: 'bus',
                                startTime: time,
                                endTime: arrivalTime,
                                location: currentLang === 'ja' ? `加計呂麻バス（${routeName}）` : `Kakeroma Bus (${routeNameEn})`,
                                detail: detailText
                            },
                            {
                                type: 'arrival',
                                time: arrivalTime,
                                location: locationsMaster[destinationId][currentLang]
                            }
                        ],
                        totalTime: calculateTotalTime(time, arrivalTime)
                    });
                }

                // 最大5ルート候補を収集（returnAll=trueの場合は制限なし）
                if (!returnAll && routes.length >= 5) break;
            }
        }

        // 復路（inbound）で出発地と目的地を探す
        if (routeData.inbound) {
            const depStopIndexIn = routeData.inbound.findIndex(stop =>
                stop.stop === depName || stop.stop.includes(depName) || depName.includes(stop.stop)
            );
            const destStopIndexIn = routeData.inbound.findIndex(stop =>
                stop.stop === destName || stop.stop.includes(destName) || destName.includes(stop.stop)
            );

            if (depStopIndexIn !== -1 && destStopIndexIn !== -1 && depStopIndexIn < destStopIndexIn) {
                // 復路で移動可能
                const depStop = routeData.inbound[depStopIndexIn];
                const destStop = routeData.inbound[destStopIndexIn];

                console.log(`  ✅ 復路ルート発見: ${routeName}, ${depStop.stop} → ${destStop.stop}`);

                const availableTimes = filterAvailableTimes(depStop.times, searchTime, allowNextDay);

                for (const time of availableTimes) {
                    const timeIndex = depStop.times.indexOf(time);
                    const arrivalTime = destStop.times[timeIndex];

                    if (arrivalTime) {
                        const routeNameEn = routeName.replace('瀬相', 'Sesou')
                            .replace('実久', 'Saneku')
                            .replace('秋徳', 'Akitoku')
                            .replace('佐知克', 'Sachiyuki')
                            .replace('生間', 'Ikenma')
                            .replace('押角', 'Oshikaku')
                            .replace('阿多地', 'Adachi')
                            .replace('徳浜', 'Tokuhama')
                            .replace('西阿室', 'Nishiamuro');

                        const detailText = currentLang === 'ja'
                            ? `${depStop.stop} → ${destStop.stop}`
                            : `${locationsMaster[departureId][currentLang]} → ${locationsMaster[destinationId][currentLang]}`;

                        routes.push({
                            steps: [
                                {
                                    type: 'departure',
                                    time: time,
                                    location: locationsMaster[departureId][currentLang]
                                },
                                {
                                    type: 'bus',
                                    startTime: time,
                                    endTime: arrivalTime,
                                    location: currentLang === 'ja' ? `加計呂麻バス（${routeName}）` : `Kakeroma Bus (${routeNameEn})`,
                                    detail: detailText
                                },
                                {
                                    type: 'arrival',
                                    time: arrivalTime,
                                    location: locationsMaster[destinationId][currentLang]
                                }
                            ],
                            totalTime: calculateTotalTime(time, arrivalTime)
                        });
                    }

                    // 最大5ルート候補を収集（returnAll=trueの場合は制限なし）
                    if (!returnAll && routes.length >= 5) break;
                }
            }
        }

        // すでに十分なルートが見つかった場合は終了（returnAll=trueの場合は制限なし）
        if (!returnAll && routes.length >= 5) break;
    }

    console.log(`  📊 島内バスルート合計: ${routes.length}件`);
    return routes;
}

// 奄美大島内移動のルート検索
function findAmamiInternalRoutes(departureId, destinationId, searchTime, allowNextDay = false, returnAll = false) {
    const routes = [];

    // 空港→しまバス本社前間の移動
    if (departureId === 'amami_airport' && destinationId === 'shimabus_hq') {
        const airportBuses = transitData.amami_island.airport_to_shimabus.outbound;
        const airportStop = airportBuses.find(stop => stop.stop_ja === '奄美空港');
        const shimabusStop = airportBuses.find(stop => stop.stop_ja === 'しまバス本社前');

        if (airportStop && shimabusStop) {
            // 出発時刻（空港の時刻）でフィルタリング
            const availableTimes = filterAvailableTimes(airportStop.times, searchTime, allowNextDay);

            for (const departureTime of availableTimes.slice(0, 3)) {
                const busIndex = airportStop.times.indexOf(departureTime);
                const arrivalTime = shimabusStop.times[busIndex];

                if (arrivalTime) {
                    routes.push({
                        steps: [
                            {
                                type: 'departure',
                                time: departureTime,
                                location: currentLang === 'ja' ? '奄美空港' : 'Amami Airport'
                            },
                            {
                                type: 'bus',
                                startTime: departureTime,
                                endTime: arrivalTime,
                                location: currentLang === 'ja' ? 'しまバス（空港→名瀬）' : 'Shima Bus (Airport → Naze)',
                                detail: currentLang === 'ja' ? '空港→しまバス本社前' : 'Airport → Shimabus HQ'
                            },
                            {
                                type: 'arrival',
                                time: arrivalTime,
                                location: currentLang === 'ja' ? 'しまバス本社前' : 'Shima Bus Headquarters'
                            }
                        ],
                        totalTime: calculateTotalTime(departureTime, arrivalTime)
                    });
                }
            }
        }
    }

    // 空港→古仁屋（せとうち海の駅、古仁屋港前）
    if (departureId === 'amami_airport' && (destinationId === 'setouchi_uminoeki' || destinationId === 'koniya_port')) {
        const airportBuses = transitData.amami_island.airport_to_shimabus.outbound;
        const shimaBuses = transitData.amami_island.shimabus_to_koniya.outbound;

        const airportStop = airportBuses.find(stop => stop.stop_ja === '奄美空港');
        const shimabusStop = airportBuses.find(stop => stop.stop_ja === 'しまバス本社前');

        if (airportStop && shimabusStop) {
            // 出発時刻（空港の時刻）でフィルタリング
            const availableDepartureTimes = filterAvailableTimes(airportStop.times, searchTime, allowNextDay);

            for (const airportDepartureTime of availableDepartureTimes.slice(0, 3)) {
                const busIndex1 = airportStop.times.indexOf(airportDepartureTime);
                const shimabusArrival = shimabusStop.times[busIndex1];

                if (!shimabusArrival) continue;

                // しまバス本社前→古仁屋の便を検索
                const shimabusKoniyaStop = shimaBuses.find(s => s.stop_ja === 'しまバス本社前');

                // 目的地の停留所を取得
                const destStopName = destinationId === 'setouchi_uminoeki' ? 'せとうち海の駅' : '古仁屋港前（ファミマ前）';
                const destStop = shimaBuses.find(s => s.stop_ja === destStopName);

                if (shimabusKoniyaStop && destStop) {
                    const availableKoniyaBuses = shimabusKoniyaStop.times.filter(time => time >= shimabusArrival);

                    if (availableKoniyaBuses.length > 0) {
                        const koniyaBusDeparture = availableKoniyaBuses[0];
                        const busIndex2 = shimabusKoniyaStop.times.indexOf(koniyaBusDeparture);
                        const koniyaArrival = destStop.times[busIndex2];

                        if (koniyaArrival) {
                            routes.push({
                                steps: [
                                    {
                                        type: 'departure',
                                        time: airportDepartureTime,
                                        location: currentLang === 'ja' ? '奄美空港' : 'Amami Airport'
                                    },
                                    {
                                        type: 'bus',
                                        startTime: airportDepartureTime,
                                        endTime: shimabusArrival,
                                        location: currentLang === 'ja' ? 'しまバス（空港→名瀬）' : 'Shima Bus (Airport → Naze)',
                                        detail: currentLang === 'ja' ? '空港→しまバス本社前' : 'Airport → Shimabus HQ'
                                    },
                                    {
                                        type: 'transfer',
                                        time: shimabusArrival,
                                        location: currentLang === 'ja' ? 'しまバス本社前' : 'Shimabus Headquarters',
                                        detail: currentLang === 'ja' ? '古仁屋行きバスに乗り換え' : 'Transfer to Koniya bus'
                                    },
                                    {
                                        type: 'bus',
                                        startTime: koniyaBusDeparture,
                                        endTime: koniyaArrival,
                                        location: currentLang === 'ja' ? 'しまバス（名瀬→古仁屋）' : 'Shima Bus (Naze → Koniya)',
                                        detail: currentLang === 'ja' ? `しまバス本社前→${destStopName}` : `Shimabus HQ → ${destStopName}`
                                    },
                                    {
                                        type: 'arrival',
                                        time: koniyaArrival,
                                        location: locationsMaster[destinationId][currentLang]
                                    }
                                ],
                                totalTime: calculateTotalTime(airportDepartureTime, koniyaArrival)
                            });
                        }
                    }
                }
            }
        }
    }

    // しまバス本社前→古仁屋（せとうち海の駅、古仁屋港前）
    if (departureId === 'shimabus_hq' && (destinationId === 'setouchi_uminoeki' || destinationId === 'koniya_port')) {
        const shimaBuses = transitData.amami_island.shimabus_to_koniya.outbound;
        const shimabusStop = shimaBuses.find(s => s.stop_ja === 'しまバス本社前');

        // 目的地の停留所を取得
        const destStopName = destinationId === 'setouchi_uminoeki' ? 'せとうち海の駅' : '古仁屋港前（ファミマ前）';
        const destStop = shimaBuses.find(s => s.stop_ja === destStopName);

        if (shimabusStop && destStop) {
            // 出発時刻（しまバス本社前の時刻）でフィルタリング
            const availableTimes = filterAvailableTimes(shimabusStop.times, searchTime, allowNextDay);

            for (const departureTime of availableTimes.slice(0, 3)) {
                const busIndex = shimabusStop.times.indexOf(departureTime);
                const arrivalTime = destStop.times[busIndex];

                if (arrivalTime) {
                    routes.push({
                        steps: [
                            {
                                type: 'departure',
                                time: departureTime,
                                location: currentLang === 'ja' ? 'しまバス本社前' : 'Shima Bus Headquarters'
                            },
                            {
                                type: 'bus',
                                startTime: departureTime,
                                endTime: arrivalTime,
                                location: currentLang === 'ja' ? 'しまバス（名瀬→古仁屋）' : 'Shima Bus (Naze → Koniya)',
                                detail: currentLang === 'ja' ? `しまバス本社前→${destStopName}` : `Shimabus HQ → ${destStopName}`
                            },
                            {
                                type: 'arrival',
                                time: arrivalTime,
                                location: locationsMaster[destinationId][currentLang]
                            }
                        ],
                        totalTime: calculateTotalTime(departureTime, arrivalTime)
                    });
                }
            }
        }
    }

    // 古仁屋（せとうち海の駅、古仁屋港前）→しまバス本社前
    if ((departureId === 'setouchi_uminoeki' || departureId === 'koniya_port') && destinationId === 'shimabus_hq') {
        const shimaBuses = transitData.amami_island.shimabus_to_koniya.inbound;

        // 出発地の停留所を取得
        const depStopName = departureId === 'setouchi_uminoeki' ? 'せとうち海の駅' : '古仁屋港前（ファミマ前）';
        const depStop = shimaBuses.find(s => s.stop_ja === depStopName);
        const shimabusStop = shimaBuses.find(s => s.stop_ja === 'しまバス本社前');

        if (depStop && shimabusStop) {
            // 出発時刻でフィルタリング
            const availableTimes = filterAvailableTimes(depStop.times, searchTime, allowNextDay);

            for (const departureTime of availableTimes.slice(0, 3)) {
                const busIndex = depStop.times.indexOf(departureTime);
                const arrivalTime = shimabusStop.times[busIndex];

                if (arrivalTime) {
                    routes.push({
                        steps: [
                            {
                                type: 'departure',
                                time: departureTime,
                                location: locationsMaster[departureId][currentLang]
                            },
                            {
                                type: 'bus',
                                startTime: departureTime,
                                endTime: arrivalTime,
                                location: currentLang === 'ja' ? 'しまバス（古仁屋→名瀬）' : 'Shima Bus (Koniya → Naze)',
                                detail: currentLang === 'ja' ? `${depStopName}→しまバス本社前` : `${depStopName} → Shimabus HQ`
                            },
                            {
                                type: 'arrival',
                                time: arrivalTime,
                                location: currentLang === 'ja' ? 'しまバス本社前' : 'Shima Bus Headquarters'
                            }
                        ],
                        totalTime: calculateTotalTime(departureTime, arrivalTime)
                    });
                }
            }
        }
    }

    // しまバス本社前→空港
    if (departureId === 'shimabus_hq' && destinationId === 'amami_airport') {
        const airportBuses = transitData.amami_island.airport_to_shimabus.inbound;
        const shimabusStop = airportBuses.find(stop => stop.stop_ja === 'しまバス本社前');
        const airportStop = airportBuses.find(stop => stop.stop_ja === '奄美空港');

        if (shimabusStop && airportStop) {
            // 出発時刻（しまバス本社前の時刻）でフィルタリング
            const availableTimes = filterAvailableTimes(shimabusStop.times, searchTime, allowNextDay);

            for (const departureTime of availableTimes.slice(0, 3)) {
                const busIndex = shimabusStop.times.indexOf(departureTime);
                const arrivalTime = airportStop.times[busIndex];

                if (arrivalTime) {
                    routes.push({
                        steps: [
                            {
                                type: 'departure',
                                time: departureTime,
                                location: currentLang === 'ja' ? 'しまバス本社前' : 'Shima Bus Headquarters'
                            },
                            {
                                type: 'bus',
                                startTime: departureTime,
                                endTime: arrivalTime,
                                location: currentLang === 'ja' ? 'しまバス（名瀬→空港）' : 'Shima Bus (Naze → Airport)',
                                detail: currentLang === 'ja' ? 'しまバス本社前→空港' : 'Shimabus HQ → Airport'
                            },
                            {
                                type: 'arrival',
                                time: arrivalTime,
                                location: currentLang === 'ja' ? '奄美空港' : 'Amami Airport'
                            }
                        ],
                        totalTime: calculateTotalTime(departureTime, arrivalTime)
                    });
                }
            }
        }
    }

    return routes;
}

// 加計呂麻島→奄美大島のルート検索（復路）
function findKakeromaToAmamiRoutes(departureId, destinationId, searchTime, allowNextDay = false, returnAll = false) {
    console.log(`🔍 findKakeromaToAmamiRoutes: ${departureId} → ${destinationId}, searchTime=${searchTime}, allowNextDay=${allowNextDay}`);
    const routes = [];
    const depName = locationsMaster[departureId].ja;

    // まず、出発地から最寄りの港（瀬相or生間）への移動
    let ferryPort = 'sesou';  // デフォルト

    // 生間方面の停留所かチェック
    const ikumaDestinations = ['ikuma', 'honikuma', 'toren', 'ankyaba', 'tokuhama', 'surihama'];
    if (ikumaDestinations.includes(departureId)) {
        ferryPort = 'ikuma';
    }

    // フェリー時刻を取得
    const ferries = ferryPort === 'ikuma' ?
        transitData.ferries.koniya_to_ikuma.inbound :
        transitData.ferries.koniya_to_sesou.inbound;

    console.log(`  フェリー便数: ${ferries.length}, allowNextDay=${allowNextDay}`);

    for (const ferry of ferries) {
        // 翌日検索モードでない場合のみ時刻チェック
        if (!allowNextDay && ferry.time < searchTime) continue;
        console.log(`  📅 フェリー: ${ferry.time} (港: ${ferry.port_ja})`);

        // フェリー乗船までに島内バスが必要か判定
        let initialSteps = [];
        let actualDepartureTime = searchTime;

        if (departureId !== ferryPort) {
            // 島内バスで港まで移動が必要
            const busSearchTime = allowNextDay ? '00:00' : searchTime;
            const busRoutes = findKakeromaInternalRoutes(departureId, ferryPort, busSearchTime, allowNextDay, returnAll);

            // バスの到着時刻がフェリー出発時刻より前のものを探す
            let validBusRoute = null;
            for (const busRoute of busRoutes) {
                const busDepartureTime = busRoute.steps[0].time;
                const busArrivalTime = busRoute.steps[busRoute.steps.length - 1].time;
                const timeDiff = calculateTimeDiff(busArrivalTime, ferry.time);

                // 翌日モードでない場合は、バスの出発時刻が検索時刻以降であることを確認
                if (!allowNextDay && busDepartureTime < searchTime) {
                    console.log(`    ⏭️ バススキップ（既に出発）: ${busDepartureTime} < ${searchTime}`);
                    continue;
                }

                // バスがフェリー出発の5分以上前に到着する場合のみ有効
                if (timeDiff >= 5) {
                    validBusRoute = busRoute;
                    break;
                }
            }

            if (validBusRoute) {
                initialSteps = validBusRoute.steps.slice(0, -1); // 到着ステップを除く
                actualDepartureTime = validBusRoute.steps[0].time;
            } else {
                continue; // 適切なバスが見つからない場合はスキップ
            }
        }

        // フェリー到着時刻を計算（瀬相:20分、生間:30分）
        const ferryDuration = ferryPort === 'ikuma' ? 30 : 20;
        const ferryArrivalTime = addMinutes(ferry.time, ferryDuration);

        const ferrySteps = [
            ...initialSteps,
            {
                type: 'ferry',
                time: ferry.time,
                location: ferry.port_ja,
                detail: `${ferry.ferry}`,
                port_en: ferry.port_en
            },
            {
                type: 'arrival',
                time: ferryArrivalTime,
                location: currentLang === 'ja' ? '古仁屋' : 'Koniya'
            }
        ];

        // 古仁屋から目的地への移動
        console.log(`  🎯 目的地チェック: destinationId="${destinationId}", 空港判定=${destinationId === 'amami_airport'}`);
        if (destinationId === 'amami_airport') {
            console.log(`    ✈️ 空港行きルート構築開始`);
            // 古仁屋→しまバス本社前→空港
            const shimaBuses = transitData.amami_island.shimabus_to_koniya.inbound;
            const koniyaStop = shimaBuses[0]; // 古仁屋の停留所
            const shimabusStop = shimaBuses.find(s => s.stop_ja === 'しまバス本社前');

            // フェリー到着後の利用可能なバスを検索
            // 翌日検索でも、フェリー到着時刻より後のバスのみ有効
            const availableBuses = koniyaStop.times.filter(time => time >= ferryArrivalTime);
            console.log(`    🚌 古仁屋→しまバス本社前: ferryArrival=${ferryArrivalTime}, availableBuses=${availableBuses.length}件`, availableBuses.slice(0, 3));

            if (availableBuses.length > 0 && shimabusStop) {
                const koniyaDeparture = availableBuses[0];
                const busIndex1 = koniyaStop.times.indexOf(koniyaDeparture);
                const shimabusArrival = shimabusStop.times[busIndex1];

                if (shimabusArrival) {
                    // しまバス本社前→空港のバスを検索
                    const airportBuses = transitData.amami_island.airport_to_shimabus.inbound;
                    const shimabusStop2 = airportBuses.find(s => s.stop_ja === 'しまバス本社前');
                    const airportStop = airportBuses.find(s => s.stop_ja === '奄美空港');

                    if (shimabusStop2 && airportStop) {
                        // しまバス本社前到着後の空港行きバスを検索
                        const availableAirportBuses = shimabusStop2.times.filter(time => time >= shimabusArrival);
                        console.log(`      ✈️ しまバス本社前→空港: shimabusArrival=${shimabusArrival}, availableAirportBuses=${availableAirportBuses.length}件`, availableAirportBuses.slice(0, 3));

                        if (availableAirportBuses.length > 0) {
                            const shimabusDeparture = availableAirportBuses[0];
                            const busIndex2 = shimabusStop2.times.indexOf(shimabusDeparture);
                            const airportArrival = airportStop.times[busIndex2];

                            if (airportArrival) {
                                console.log(`        ✅ ルート追加: ${actualDepartureTime} → ${airportArrival}`);

                                // ferrySteps に既に departure が含まれているか確認
                                const hasDeparture = ferrySteps.some(step => step.type === 'departure');
                                const departureStep = hasDeparture ? [] : [{
                                    type: 'departure',
                                    time: actualDepartureTime,
                                    location: depName
                                }];

                                routes.push({
                                    steps: [
                                        ...departureStep,
                                        ...ferrySteps,
                                        {
                                            type: 'bus',
                                            startTime: koniyaDeparture,
                                            endTime: shimabusArrival,
                                            location: currentLang === 'ja' ? 'しまバス本社前行きバス' : 'Bus to Shimabus HQ',
                                            detail: currentLang === 'ja' ? '古仁屋→しまバス本社前' : 'Koniya → Shimabus HQ'
                                        },
                                        {
                                            type: 'transfer',
                                            time: shimabusArrival,
                                            location: currentLang === 'ja' ? 'しまバス本社前' : 'Shimabus Headquarters',
                                            detail: currentLang === 'ja' ? '空港行きバスに乗り換え' : 'Transfer to Airport bus'
                                        },
                                        {
                                            type: 'bus',
                                            startTime: shimabusDeparture,
                                            endTime: airportArrival,
                                            location: currentLang === 'ja' ? '奄美空港行きバス' : 'Bus to Airport',
                                            detail: currentLang === 'ja' ? 'しまバス本社前→奄美空港' : 'Shimabus HQ → Airport'
                                        },
                                        {
                                            type: 'arrival',
                                            time: airportArrival,
                                            location: currentLang === 'ja' ? '奄美空港' : 'Amami Airport'
                                        }
                                    ],
                                    totalTime: calculateTotalTime(actualDepartureTime, airportArrival)
                                });
                            }
                        } else {
                            console.log(`      ❌ 空港行きバスなし`);
                        }
                    }
                }
            }
        } else {
            // 古仁屋が最終目的地
            // ferrySteps に既に departure が含まれているか確認
            const hasDeparture = ferrySteps.some(step => step.type === 'departure');
            const departureStep = hasDeparture ? [] : [{
                type: 'departure',
                time: actualDepartureTime,
                location: depName
            }];

            routes.push({
                steps: [
                    ...departureStep,
                    ...ferrySteps
                ],
                totalTime: calculateTotalTime(actualDepartureTime, ferryArrivalTime)
            });
        }

        // 最大5ルート候補を収集（returnAll=trueの場合は制限なし）
        if (!returnAll && routes.length >= 5) break;
    }

    console.log(`🔍 findKakeromaToAmamiRoutes: 見つかったルート数=${routes.length}`);
    return routes;
}

// 復路ルート検索（旧版・互換性のため残す）
function findInboundRoutes(departure, destination, searchTime) {
    const routes = [];
    routes.push(...findKakeromaToAmamiRoutes(departure, destination, searchTime));
    return routes.slice(0, 3);
}

// 空港→加計呂麻島ルート検索
function findAirportToKakeromaRoutes(destination, searchTime, allowNextDay = false, returnAll = false) {
    const routes = [];
    const airportBuses = transitData.amami_island.airport_to_shimabus.outbound;
    const shimaBuses = transitData.amami_island.shimabus_to_koniya.outbound;

    // 1. 空港からしまバス本社前への便を検索
    const airportStop = airportBuses.find(stop => stop.stop_ja === '奄美空港');
    const shimabusStop = airportBuses.find(stop => stop.stop_ja === 'しまバス本社前');
    if (!airportStop || !shimabusStop) return routes;

    // 空港の出発時刻でフィルタリング（指定時刻以降に出発する便のみ）
    const availableDepartureTimes = filterAvailableTimes(airportStop.times, searchTime, allowNextDay);

    for (const airportDepartureTime of availableDepartureTimes) {
        const busIndex1 = airportStop.times.indexOf(airportDepartureTime);
        if (busIndex1 === -1) continue;

        // しまバス本社前の到着時刻を取得
        const shimabusArrival = shimabusStop.times[busIndex1];
        if (!shimabusArrival) continue;

        // 2. しまバス本社前から古仁屋への便を検索（しまバス本社前到着時刻以降）
        const shimabusKoniyaStop = shimaBuses.find(s => s.stop_ja === 'しまバス本社前');

        if (!shimabusKoniyaStop) continue;

        // しまバス本社前到着時刻以降の古仁屋行きバスを検索
        const availableKoniyaBuses = shimabusKoniyaStop.times.filter(time => time >= shimabusArrival);

        if (availableKoniyaBuses.length === 0) continue;

        const koniyaBusDeparture = availableKoniyaBuses[0];
        const busIndex2 = shimabusKoniyaStop.times.indexOf(koniyaBusDeparture);

        const koniyaArrivalTimeUminoeki = shimaBuses.find(s => s.stop_ja === 'せとうち海の駅')?.times[busIndex2];
        const koniyaArrivalTimePort = shimaBuses.find(s => s.stop_ja === '古仁屋港前（ファミマ前）')?.times[busIndex2];

        if (!koniyaArrivalTimeUminoeki) continue;

        // 3. 古仁屋からフェリーを検索
        const ferryRoutes = findFerryRoutesFromBus(koniyaArrivalTimeUminoeki, koniyaArrivalTimePort, destination);

        // 最初のフェリーのみを使用（各バス便につき1つのフェリー）
        if (ferryRoutes.length > 0) {
            const ferryRoute = ferryRoutes[0];
            routes.push({
                steps: [
                    {
                        type: 'departure',
                        time: airportDepartureTime,
                        location: currentLang === 'ja' ? '奄美空港' : 'Amami Airport'
                    },
                    {
                        type: 'bus',
                        startTime: airportDepartureTime,
                        endTime: shimabusArrival,
                        location: currentLang === 'ja' ? 'しまバス本社前行きバス' : 'Bus to Shimabus Headquarters',
                        detail: currentLang === 'ja' ? '空港→しまバス本社前' : 'Airport → Shimabus HQ'
                    },
                    {
                        type: 'transfer',
                        time: shimabusArrival,
                        location: currentLang === 'ja' ? 'しまバス本社前' : 'Shimabus Headquarters',
                        detail: currentLang === 'ja' ? '古仁屋行きバスに乗り換え' : 'Transfer to Koniya bus'
                    },
                    {
                        type: 'bus',
                        startTime: koniyaBusDeparture,
                        endTime: ferryRoute.busArrivalTime,
                        location: currentLang === 'ja' ? '古仁屋行きバス' : 'Bus to Koniya',
                        detail: currentLang === 'ja' ? `しまバス本社前→${ferryRoute.port_ja}` : `Shimabus HQ → ${ferryRoute.port_en}`
                    },
                    ...ferryRoute.steps
                ],
                totalTime: calculateTotalTime(airportDepartureTime, ferryRoute.steps[ferryRoute.steps.length - 1].time)
            });

            // 最大5ルート候補を収集（returnAll=trueの場合は制限なし）
            if (!returnAll && routes.length >= 5) break;
        }
    }

    return routes;
}

// 古仁屋→加計呂麻島ルート検索
function findKoniyaToKakeromaRoutes(departureId, destination, searchTime, allowNextDay = false, returnAll = false) {
    const routes = [];
    const ferryRoutes = findFerryRoutes(departureId, searchTime, destination, allowNextDay);

    for (const ferryRoute of ferryRoutes) {
        // 出発地の表示名を取得
        const departureLocation = locationsMaster[departureId][currentLang];

        routes.push({
            steps: [
                {
                    type: 'departure',
                    time: ferryRoute.steps[0].time,
                    location: departureLocation
                },
                ...ferryRoute.steps
            ],
            totalTime: calculateTotalTime(ferryRoute.steps[0].time, ferryRoute.steps[ferryRoute.steps.length - 1].time)
        });

        // 最大5ルート候補を収集（returnAll=trueの場合は制限なし）
        if (!returnAll && routes.length >= 5) break;
    }

    return routes;
}

// バスからフェリーへの乗り換えルート検索
function findFerryRoutesFromBus(uminoekiArrivalTime, portArrivalTime, destination, allowNextDay = false) {
    const routes = [];

    // 目的地に応じたフェリーを選択
    let targetFerriesData = null;
    let finalDestination = 'sesou'; // デフォルト

    // 生間方面：生間、徳浜線の全停留所
    const ikumaDestinations = ['ikuma', 'honikuma', 'toren', 'ankyaba', 'tokuhama', 'surihama'];

    if (ikumaDestinations.includes(destination)) {
        targetFerriesData = transitData.ferries.koniya_to_ikuma.outbound;
        finalDestination = 'ikuma';
    } else {
        targetFerriesData = transitData.ferries.koniya_to_sesou.outbound;
        finalDestination = 'sesou';
    }

    for (const ferry of targetFerriesData) {
        const isUminoeki = ferry.port_ja === 'せとうち海の駅';
        const busArrivalTime = isUminoeki ? uminoekiArrivalTime : portArrivalTime;

        // 翌日検索モードでない場合のみ時刻チェック
        if (!allowNextDay && ferry.time < busArrivalTime) continue;

        // バス到着時刻とフェリー出発時刻の差を計算（最低5分の乗り換え時間）
        const waitTime = calculateTimeDiff(busArrivalTime, ferry.time);
        if (waitTime < 5) continue;

        const steps = [
            {
                type: 'ferry',
                time: ferry.time,
                location: currentLang === 'ja' ? ferry.port_ja : ferry.port_en,
                detail: `${ferry.ferry}`,
                port_en: ferry.port_en
            }
        ];

        // フェリー到着時刻を計算（瀬相まで約20分、生間まで約30分）
        const ferryDuration = finalDestination === 'ikuma' ? 30 : 20;
        const ferryArrival = addMinutes(ferry.time, ferryDuration);

        // フェリー到着（港が最終目的地）
        steps.push({
            type: 'arrival',
            time: ferryArrival,
            location: locationsMaster[finalDestination][currentLang]
        });

        routes.push({
            steps: steps,
            busArrivalTime: busArrivalTime,
            port_ja: ferry.port_ja,
            port_en: ferry.port_en,
            ferry: ferry.ferry
        });
    }

    return routes;
}

// フェリールート検索（港から直接出発）
function findFerryRoutes(departureId, searchTime, destination, allowNextDay = false) {
    const routes = [];

    // 目的地に応じたフェリーを選択
    let targetFerriesData = null;
    let finalDestination = 'sesou'; // デフォルト

    // 生間方面：生間、徳浜線の全停留所
    const ikumaDestinations = ['ikuma', 'honikuma', 'toren', 'ankyaba', 'tokuhama', 'surihama'];

    if (ikumaDestinations.includes(destination)) {
        targetFerriesData = transitData.ferries.koniya_to_ikuma.outbound;
        finalDestination = 'ikuma';
    } else {
        targetFerriesData = transitData.ferries.koniya_to_sesou.outbound;
        finalDestination = 'sesou';
    }

    for (const ferry of targetFerriesData) {
        // 出発地に基づいてフェリーをフィルタリング
        // せとうち海の駅から出発する場合は、せとうち海の駅発のフェリーのみ
        // 古仁屋港前から出発する場合は、古仁屋港前発のフェリーのみ
        if (departureId === 'setouchi_uminoeki' && ferry.port_ja !== 'せとうち海の駅') {
            continue; // せとうち海の駅以外のフェリーはスキップ
        }
        if (departureId === 'koniya_port' && ferry.port_ja !== '古仁屋港前（ファミマ前）') {
            continue; // 古仁屋港前以外のフェリーはスキップ
        }

        // 翌日検索モードでない場合のみ時刻チェック
        if (!allowNextDay && ferry.time < searchTime) continue;

        // 港から直接出発する場合は乗り換え時間のチェック不要
        // バスからの乗り換えの場合は、この関数は別の場所から呼ばれる

        const steps = [
            {
                type: 'ferry',
                time: ferry.time,
                location: currentLang === 'ja' ? ferry.port_ja : ferry.port_en,
                detail: `${ferry.ferry}`,
                port_en: ferry.port_en
            }
        ];

        // フェリー到着時刻を計算（瀬相まで約20分、生間まで約30分）
        const ferryDuration = finalDestination === 'ikuma' ? 30 : 20;
        const ferryArrival = addMinutes(ferry.time, ferryDuration);

        // フェリー到着（港が最終目的地）
        steps.push({
            type: 'arrival',
            time: ferryArrival,
            location: locationsMaster[finalDestination][currentLang]
        });

        routes.push({
            steps,
            busArrivalTime: searchTime,
            port_ja: ferry.port_ja,
            port_en: ferry.port_en
        });
    }

    return routes;
}

// 島内バスルート検索
function findIslandBusRoute(startPoint, destination, startTime) {
    const steps = [];

    // 目的地の日本語名を取得
    const destNameJa = t(destination);

    // 目的地がどの路線に属しているか判定
    const routeMapping = {
        // 西阿室線
        'nishiamuro': {route: '瀬相-西阿室', startPoint: 'sesou'},

        // 実久線
        'tawara': {route: '瀬相-実久', startPoint: 'sesou'},
        'miura': {route: '瀬相-実久', startPoint: 'sesou'},
        'takena': {route: '瀬相-実久', startPoint: 'sesou'},
        'kiji': {route: '瀬相-実久', startPoint: 'sesou'},
        'sedake': {route: '瀬相-実久', startPoint: 'sesou'},
        'satsukawa': {route: '瀬相-実久', startPoint: 'sesou'},
        'shiba': {route: '瀬相-実久', startPoint: 'sesou'},
        'saneku': {route: '瀬相-実久', startPoint: 'sesou'},

        // 秋徳・佐知克・生間線
        'osai': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'ikomo': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'kedomi': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'seri': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'sachiyuki': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'akitoku': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'nomiyama': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},
        'shodon': {route: '瀬相-秋徳（ 佐知克 ）-生間', startPoint: 'sesou'},

        // 押角・生間線
        'nominoura': {route: '瀬相-押角-生間', startPoint: 'sesou'},
        'oshikaku': {route: '瀬相-押角-生間', startPoint: 'sesou'},
        'kachiyuki': {route: '瀬相-押角-生間', startPoint: 'sesou'},
        'surihama': {route: '瀬相-押角-生間', startPoint: 'sesou'},
        'shokazu': {route: '瀬相-押角-生間', startPoint: 'sesou'},

        // 阿多地線
        'kanyuu': {route: '瀬相-阿多地', startPoint: 'sesou'},
        'sukomo': {route: '瀬相-阿多地', startPoint: 'sesou'},
        'atachi': {route: '瀬相-阿多地', startPoint: 'sesou'},

        // 徳浜線
        'honikuma': {route: '生間-徳浜', startPoint: 'ikuma'},
        'toren': {route: '生間-徳浜', startPoint: 'ikuma'},
        'ankyaba': {route: '生間-徳浜', startPoint: 'ikuma'},
        'tokuhama': {route: '生間-徳浜', startPoint: 'ikuma'},
    };

    // 目的地が瀬相または生間の場合は島内バス不要
    if (destination === 'sesou' || destination === 'ikuma') {
        return steps;
    }

    // 【変更】加計呂麻島内バスは検索対象外とし、案内メッセージのみ表示
    // 乗り換え時間のラグがあるため、瀬相・生間より先のバスは案内しない
    // return steps; // 島内バスステップを追加せずに返す

    // 案内メッセージを追加（注意書きステップとして）
    steps.push({
        type: 'notice',
        message: currentLang === 'ja'
            ? '瀬相港・生間港から先の加計呂麻島内バスについては、加計呂麻バス公式サイトまたはMocca（<a href="tel:0997-76-3776" style="color: #2C4B9C; text-decoration: underline;">0997-76-3776</a>）にお問い合わせください。'
            : 'For Kakeroma Island bus routes beyond Sesou/Ikuma ports, please check the Kakeroma Bus official website or contact Mocca (<a href="tel:0997-76-3776" style="color: #2C4B9C; text-decoration: underline;">0997-76-3776</a>).'
    });

    return steps;
}

// 時刻計算ヘルパー関数
function calculateTimeDiff(time1, time2) {
    const [h1, m1] = time1.split(':').map(Number);
    const [h2, m2] = time2.split(':').map(Number);
    return (h2 * 60 + m2) - (h1 * 60 + m1);
}

// 時刻を分に変換（日付跨ぎ判定用）
function timeToMinutes(time) {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}

// 時刻比較（日付跨ぎを考慮）
// 検索時刻より前の時刻は翌日扱いとする
function compareTimeWithNextDay(searchTime, targetTime) {
    const searchMinutes = timeToMinutes(searchTime);
    const targetMinutes = timeToMinutes(targetTime);

    // targetが検索時刻より早い場合、翌日と判定
    if (targetMinutes < searchMinutes) {
        return {
            isNextDay: true,
            adjustedMinutes: targetMinutes + 24 * 60  // 翌日として24時間加算
        };
    }

    return {
        isNextDay: false,
        adjustedMinutes: targetMinutes
    };
}

// 時刻配列から利用可能な便を抽出（翌日検索対応）
function filterAvailableTimes(times, searchTime, allowNextDay = false) {
    // 指定時刻以降の便のみを取得（翌日モードでも同様）
    return times.filter(time => time >= searchTime);
}

// 始発ルート検索：1日で最も早い組み合わせを取得
function findFirstRoute(departureId, destinationId) {
    // 00:00から検索して全ての便を取得（returnAll=true）
    const routes = findUnifiedRoutesSimple(departureId, destinationId, '00:00', true, true);

    if (routes.length === 0) {
        return [];
    }

    // 出発時刻が最も早いルートを1つだけ返す
    const sortedRoutes = routes.sort((a, b) => {
        const timeA = timeToMinutes(a.steps[0].time);
        const timeB = timeToMinutes(b.steps[0].time);
        return timeA - timeB;
    });

    return [sortedRoutes[0]];
}

// 最終ルート検索：目的地に到着できる最後の組み合わせを取得
function findLastRoute(departureId, destinationId) {
    // 全ての便を取得（returnAll=true）
    const routes = findUnifiedRoutesSimple(departureId, destinationId, '00:00', true, true);

    console.log('最終便検索: 取得したルート数=', routes.length);

    if (routes.length === 0) {
        return [];
    }

    // 到着時刻が最も遅いルートを1つだけ返す
    const sortedRoutes = routes.sort((a, b) => {
        const lastStepA = a.steps[a.steps.length - 1];
        const lastStepB = b.steps[b.steps.length - 1];
        const timeA = timeToMinutes(lastStepA.time);
        const timeB = timeToMinutes(lastStepB.time);

        console.log(`比較: ルートA到着=${lastStepA.time} (${timeA}分), ルートB到着=${lastStepB.time} (${timeB}分)`);

        return timeB - timeA;
    });

    console.log('最終便:', sortedRoutes[0].steps[0].time, '出発 →', sortedRoutes[0].steps[sortedRoutes[0].steps.length - 1].time, '到着');

    return [sortedRoutes[0]];
}

function addMinutes(time, minutes) {
    const [h, m] = time.split(':').map(Number);
    const totalMinutes = h * 60 + m + minutes;
    const newH = Math.floor(totalMinutes / 60) % 24;
    const newM = totalMinutes % 60;
    return `${String(newH).padStart(2, '0')}:${String(newM).padStart(2, '0')}`;
}

function calculateTotalTime(startTime, endTime) {
    const diff = calculateTimeDiff(startTime, endTime);
    const hours = Math.floor(diff / 60);
    const minutes = diff % 60;
    return currentLang === 'ja' ?
        `${hours > 0 ? hours + '時間' : ''}${minutes}分` :
        `${hours > 0 ? hours + 'h ' : ''}${minutes}min`;
}

// 利用できない交通機関をチェック
function checkUnavailableServices(departureId, destinationId, searchTime) {
    const unavailable = [];
    const depArea = locationsMaster[departureId].area;
    const destArea = locationsMaster[destinationId].area;

    // しまバス（奄美大島内のバス）をチェック
    const shimabusRoutes = [
        transitData.amami_island.airport_to_shimabus,
        transitData.amami_island.shimabus_to_koniya
    ];

    let shimabusAvailable = false;
    for (const route of shimabusRoutes) {
        if (route && route.outbound && route.outbound[0] && route.outbound[0].times) {
            const lastBusTime = route.outbound[0].times[route.outbound[0].times.length - 1];
            if (lastBusTime && searchTime <= lastBusTime) {
                shimabusAvailable = true;
                break;
            }
        }
    }

    // 空港から出発、または奄美大島内移動の場合のみチェック
    if ((departureId === 'amami_airport' || (depArea === 'amami' && destArea === 'amami')) && !shimabusAvailable) {
        unavailable.push(currentLang === 'ja' ? 'しまバス' : 'Shima Bus');
    }

    // 定期船（フェリー）をチェック
    // Note: フェリーデータ構造が変更されたため、この部分は無効化
    const ferryRoutes = [];

    let ferryAvailable = false;
    for (const route of ferryRoutes) {
        if (route && route.outbound && route.outbound.length > 0) {
            const lastFerryTime = route.outbound[route.outbound.length - 1].departure_time;
            if (lastFerryTime && searchTime <= lastFerryTime) {
                ferryAvailable = true;
                break;
            }
        }
    }

    // 奄美→加計呂麻、または加計呂麻→奄美の場合のみチェック
    if ((depArea === 'amami' && destArea === 'kakeroma') || (depArea === 'kakeroma' && destArea === 'amami')) {
        if (!ferryAvailable) {
            unavailable.push(currentLang === 'ja' ? '定期船' : 'Regular Ferry');
        }
    }

    // 加計呂麻バスをチェック
    // Note: バスデータ構造が変更されたため、この部分は無効化
    const kakeromaBusRoutes = [];

    let kakeromaBusAvailable = false;
    for (const route of kakeromaBusRoutes) {
        if (route && route.outbound && route.outbound[0] && route.outbound[0].times) {
            const lastBusTime = route.outbound[0].times[route.outbound[0].times.length - 1];
            if (lastBusTime && searchTime <= lastBusTime) {
                kakeromaBusAvailable = true;
                break;
            }
        }
    }

    // 加計呂麻バスのチェックは無効化（島内バス検索を停止したため）
    // if ((depArea === 'kakeroma' || destArea === 'kakeroma') && !kakeromaBusAvailable) {
    //     unavailable.push(currentLang === 'ja' ? '加計呂麻バス' : 'Kakeroma Bus');
    // }

    return unavailable;
}

// 結果表示
function displayResults(routes, isNextDay = false, unavailableServices = []) {
    // 検索結果を保存（言語切り替え時の再表示用）
    lastSearchResults = { routes, isNextDay, unavailableServices };

    const resultsSection = document.getElementById('results-section');
    const resultsContainer = document.getElementById('results-container');

    resultsSection.classList.remove('hidden');

    let titleHtml = t('search_results');
    if (isNextDay) {
        titleHtml += ` <span style="color: #EDC637;">(${t('tomorrow')})</span>`;
    }
    document.getElementById('results-title').innerHTML = titleHtml;

    if (routes.length === 0) {
        // 加計呂麻島内の検索かチェック
        const depArea = locationsMaster[selectedDeparture]?.area;
        const destArea = locationsMaster[selectedDestination]?.area;

        if (depArea === 'kakeroma' && destArea === 'kakeroma') {
            // 加計呂麻島内検索の場合は特別なメッセージ
            resultsContainer.innerHTML = `
                <div class="no-results">
                    <p style="font-size: 1.1rem; margin-bottom: 12px;">ℹ️ ${currentLang === 'ja' ? '加計呂麻島内のバス検索について' : 'About Kakeroma Island Bus Search'}</p>
                    <p style="font-size: 0.95rem; color: var(--text-secondary); line-height: 1.7;">
                        ${currentLang === 'ja'
                            ? '加計呂麻島内のバスは乗り換え時間のラグがあるため、このシステムでは検索対象外としています。<br><br>加計呂麻島内バスの時刻表については、<strong>加計呂麻バス公式サイト</strong>または<strong>Mocca（<a href="tel:0997-76-3776" style="color: #2C4B9C; text-decoration: underline;">0997-76-3776</a>）</strong>にお問い合わせください。'
                            : 'Kakeroma Island internal bus routes are not included in this search system due to transfer time gaps.<br><br>For Kakeroma Island bus timetables, please check the <strong>Kakeroma Bus official website</strong> or contact <strong>Mocca (<a href="tel:0997-76-3776" style="color: #2C4B9C; text-decoration: underline;">0997-76-3776</a>)</strong>.'}
                    </p>
                </div>
            `;
        } else {
            // その他の場合は通常メッセージ
            resultsContainer.innerHTML = `
                <div class="no-results">
                    <p style="font-size: 1.1rem; margin-bottom: 12px;">⚠️ ${t('no_service_today')}</p>
                    <p style="font-size: 0.9rem; color: var(--text-secondary);">${t('earliest_tomorrow')}</p>
                </div>
            `;
        }
        return;
    }

    let html = '';

    // 翌日便の場合は必ず注意書きを表示
    if (isNextDay) {
        let warningText = t('no_service_today');

        // 運行終了した交通機関のリストを表示
        if (unavailableServices.length > 0) {
            const serviceList = unavailableServices.join(currentLang === 'ja' ? '、' : ', ');
            warningText = currentLang === 'ja'
                ? `本日の${serviceList}は運行を終了しております`
                : `Today's service for ${serviceList} has ended`;
        }

        html += `
            <div style="background: #FFF9E6; border: 2px solid #EDC637; border-radius: 8px; padding: 16px; margin-bottom: 16px;">
                <div style="font-size: 1rem; font-weight: 600; color: #D4A017; margin-bottom: 8px;">
                    ℹ️ ${warningText}
                </div>
                <div style="font-size: 0.9rem; color: #B8860B; margin-bottom: 8px;">
                    ${t('earliest_tomorrow')}
                </div>
                <div style="font-size: 0.85rem; color: #B8860B; border-top: 1px solid #EDC637; padding-top: 8px; margin-top: 8px;">
                    ${currentLang === 'ja'
                        ? '※ 現在、加計呂麻島内のバスの乗り換えは調整中です。詳しくはMocca（<a href="tel:0997-76-3776" style="color: #2C4B9C; text-decoration: underline;">0997-76-3776</a>）までお問い合わせください。'
                        : '※ Kakeroma Island bus transfers are currently being adjusted. Please contact Mocca (<a href="tel:0997-76-3776" style="color: #2C4B9C; text-decoration: underline;">0997-76-3776</a>) for details.'}
                </div>
            </div>
        `;
    }

    html += routes.map(route => {
        const fareInfo = calculateFare(route);

        // ヘッダー用の料金表示
        let fareHeaderHtml = '';
        if (!fareInfo.requiresContact && fareInfo.totalFare > 0) {
            if (fareInfo.usesDayPass) {
                fareHeaderHtml = `
                    <div class="route-fare-badge">
                        ¥${fareInfo.totalFare.toLocaleString()}
                        <span style="font-size: 0.75rem; color: #E67E22; margin-left: 4px;">(¥${fareInfo.dayPassSavings}${currentLang === 'ja' ? 'お得' : 'saved'})</span>
                    </div>
                `;
            } else {
                fareHeaderHtml = `<div class="route-fare-badge">¥${fareInfo.totalFare.toLocaleString()}</div>`;
            }
        }

        // ステップごとの料金情報をマップ化
        const fareMap = {};
        for (const item of fareInfo.fareBreakdown) {
            // キーを作成（バス/フェリーの detail から）
            if (item.type === 'kakeroma_bus') {
                // 「瀬相 → 西阿室」のような形式をキーにする
                const match = item.name_ja.match(/（(.+?)）/);
                if (match) {
                    fareMap[match[1]] = item.fare;
                }
            }
        }

        // 料金内訳HTML（下部に表示）
        let fareBreakdownHtml = '';
        if (fareInfo.requiresContact) {
            fareBreakdownHtml = `
                <div class="fare-contact-notice">
                    ${currentLang === 'ja' ?
                        '💁 料金についてはせとうち海の駅（0997-72-4626）またはしまバス（0997-52-0509）にお問い合わせください' :
                        '💁 Please contact Setouchi Uminoeki (0997-72-4626) or Shima Bus (0997-52-0509) for fare information'
                    }
                </div>
            `;
        } else if (fareInfo.totalFare > 0) {
            fareBreakdownHtml = `
                <div class="fare-breakdown-section">
                    <div class="fare-breakdown-title">${currentLang === 'ja' ? '💴 料金内訳（大人1名）' : '💴 Fare Breakdown (Adult, 1 person)'}</div>
                    ${fareInfo.fareBreakdown.map(item => `
                        <div class="fare-breakdown-item">
                            <span class="fare-breakdown-name">${currentLang === 'ja' ? item.name_ja : item.name_en}</span>
                            <span class="fare-breakdown-price">¥${item.fare.toLocaleString()}</span>
                        </div>
                        ${item.note_ja ? `<div class="fare-breakdown-note-inline">${currentLang === 'ja' ? item.note_ja : item.note_en}</div>` : ''}
                    `).join('')}
                    <div class="fare-breakdown-separator"></div>
                    ${fareInfo.usesDayPass ? `
                        <div class="fare-savings-box">
                            <div style="font-size: 0.85rem; color: #666;">
                                ${currentLang === 'ja' ? 'しまバス通常料金' : 'Regular Shima Bus fare'}: <span style="text-decoration: line-through;">¥${fareInfo.shimaBusTotalFare.toLocaleString()}</span>
                                → ${currentLang === 'ja' ? 'フリーパス' : 'Day Pass'}: ¥${fareInfo.dayPassFare.toLocaleString()}
                            </div>
                        </div>
                    ` : ''}
                    <div class="fare-breakdown-total">
                        <span>${currentLang === 'ja' ? '合計' : 'Total'}</span>
                        <span>¥${fareInfo.totalFare.toLocaleString()}</span>
                    </div>
                </div>
            `;
        }

        return `
            <div class="route-card" id="route-card-${routes.indexOf(route)}">
                <div class="route-header">
                    <div class="route-header-left">
                        <span class="route-time">${route.steps[0].time} ${t('departure')}</span>
                        <span class="route-duration">${route.totalTime}</span>
                    </div>
                    ${fareHeaderHtml}
                </div>
                <div class="route-timeline">
                    ${route.steps.map((step, index) => renderStep(step, index < route.steps.length - 1, fareMap)).join('')}
                </div>
                ${fareBreakdownHtml}
            </div>
        `;
    }).join('');

    resultsContainer.innerHTML = html;
}

// ステップレンダリング
function renderStep(step, showLine, fareMap = {}) {
    const icons = {
        departure: '🚩',
        bus: '🚌',
        ferry: '⛴️',
        transfer: '🔄',
        arrival: '📍',
        notice: 'ℹ️'
    };

    // noticeタイプの場合は特別な表示
    if (step.type === 'notice') {
        return `
            <div class="route-step notice-step">
                <div class="step-icon notice">
                    ${icons.notice}
                </div>
                <div class="step-content">
                    <div class="step-notice-message">${step.message}</div>
                </div>
                ${showLine ? '<div class="step-line"></div>' : ''}
            </div>
        `;
    }

    return `
        <div class="route-step">
            <div class="step-icon ${step.type}">
                ${icons[step.type] || '•'}
            </div>
            <div class="step-content">
                <div class="step-time">${step.time || step.startTime}</div>
                <div class="step-location">${step.location}</div>
                ${step.detail ? `<div class="step-detail">${step.detail}</div>` : ''}
                ${step.endTime ? `<div class="step-detail">${t('arrival')}: ${step.endTime}</div>` : ''}
            </div>
            ${showLine ? '<div class="step-line"></div>' : ''}
        </div>
    `;
}

// 料金計算関数
function calculateFare(route) {
    let totalFare = 0;
    let fareBreakdown = [];
    let usesDayPass = false;
    let shimaBusSegments = 0; // しまバスのセグメント数（フリーパス判定用）
    let requiresContact = false;

    for (let i = 0; i < route.steps.length; i++) {
        const step = route.steps[i];

        if (step.type === 'bus') {
            const detail = step.detail || '';
            const location = step.location || '';

            // しまバスの主要路線のみ料金計算
            if (detail.includes('空港→しまバス本社前') || detail.includes('Airport → Shimabus HQ')) {
                shimaBusSegments++;
                const fare = fareData.shimabus.amami_airport_to_shimabus_hq.adult;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'shimabus',
                    name_ja: 'しまバス（空港→しまバス本社前）',
                    name_en: 'Shima Bus (Airport → Shimabus HQ)',
                    fare: fare
                });
            } else if (detail.includes('しまバス本社前→せとうち海の駅') || detail.includes('Shimabus HQ → Setouchi Uminoeki')) {
                shimaBusSegments++;
                const fare = fareData.shimabus.shimabus_hq_to_setouchi_uminoeki.adult;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'shimabus',
                    name_ja: 'しまバス（しまバス本社前→せとうち海の駅）',
                    name_en: 'Shima Bus (Shimabus HQ → Setouchi Uminoeki)',
                    fare: fare
                });
            } else if (detail.includes('しまバス本社前→古仁屋港前') || detail.includes('Shimabus HQ → Koniya Port')) {
                shimaBusSegments++;
                const fare = fareData.shimabus.shimabus_hq_to_koniya_port.adult;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'shimabus',
                    name_ja: 'しまバス（しまバス本社前→古仁屋港前）',
                    name_en: 'Shima Bus (Shimabus HQ → Koniya Port)',
                    fare: fare
                });
            } else if (detail.includes('しまバス本社前→空港') || detail.includes('Shimabus HQ → Airport')) {
                shimaBusSegments++;
                const fare = fareData.shimabus.amami_airport_to_shimabus_hq.adult;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'shimabus',
                    name_ja: 'しまバス（しまバス本社前→空港）',
                    name_en: 'Shima Bus (Shimabus HQ → Airport)',
                    fare: fare
                });
            } else if (detail.includes('古仁屋→しまバス本社前') || detail.includes('Koniya → Shimabus HQ')) {
                shimaBusSegments++;
                const fare = fareData.shimabus.shimabus_hq_to_setouchi_uminoeki.adult;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'shimabus',
                    name_ja: 'しまバス（古仁屋→しまバス本社前）',
                    name_en: 'Shima Bus (Koniya → Shimabus HQ)',
                    fare: fare
                });
            } else if (location.includes('加計呂麻バス') || location.includes('Kakeroma Bus')) {
                // 加計呂麻バスの料金計算
                let kakeromaFare = null;
                let routeNameJa = '';
                let routeNameEn = '';

                if ((detail.includes('瀬相') || detail.includes('Sesou')) && (detail.includes('西阿室') || detail.includes('Nishiamuro'))) {
                    kakeromaFare = 250;
                    routeNameJa = '瀬相 → 西阿室';
                    routeNameEn = 'Sesou → Nishiamuro';
                } else if ((detail.includes('瀬相') || detail.includes('Sesou')) && (detail.includes('実久') || detail.includes('Saneku'))) {
                    kakeromaFare = 700;
                    routeNameJa = '瀬相 → 実久';
                    routeNameEn = 'Sesou → Saneku';
                } else if ((detail.includes('瀬相') || detail.includes('Sesou')) && (detail.includes('秋徳') || detail.includes('Akitoku'))) {
                    kakeromaFare = 480;
                    routeNameJa = '瀬相 → 秋徳';
                    routeNameEn = 'Sesou → Akitoku';
                } else if ((detail.includes('瀬相') || detail.includes('Sesou')) && (detail.includes('阿多地') || detail.includes('Adachi'))) {
                    kakeromaFare = 520;
                    routeNameJa = '瀬相 → 阿多地';
                    routeNameEn = 'Sesou → Adachi';
                } else if ((detail.includes('生間') || detail.includes('Ikenma')) && (detail.includes('徳浜') || detail.includes('Tokuhama'))) {
                    kakeromaFare = 560;
                    routeNameJa = '生間 → 徳浜';
                    routeNameEn = 'Ikenma → Tokuhama';
                } else if ((detail.includes('生間') || detail.includes('Ikenma')) && (detail.includes('本生間') || detail.includes('Hon-ikenma'))) {
                    kakeromaFare = 110;
                    routeNameJa = '生間 → 本生間';
                    routeNameEn = 'Ikenma → Hon-ikenma';
                }

                if (kakeromaFare) {
                    totalFare += kakeromaFare;

                    fareBreakdown.push({
                        type: 'kakeroma_bus',
                        name_ja: `加計呂麻バス（${routeNameJa}）`,
                        name_en: `Kakeroma Local Bus (${routeNameEn})`,
                        fare: kakeromaFare
                    });
                } else {
                    // 主要区間以外は問い合わせが必要
                    requiresContact = true;
                }
            } else {
                // その他のしまバス路線は問い合わせが必要
                requiresContact = true;
            }
        } else if (step.type === 'ferry') {
            const ferryName = step.detail || '';

            if (ferryName.includes('フェリーかけろま') || ferryName.includes('Ferry Kakeroma')) {
                const fare = fareData.ferry_kakeroma.koniya_to_sesou.adult_oneway;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'ferry',
                    name_ja: 'フェリーかけろま（片道）',
                    name_en: 'Ferry Kakeroma (One-way)',
                    fare: fare,
                    note_ja: '往復券: ¥690',
                    note_en: 'Round trip: ¥690'
                });
            } else if (ferryName.includes('みなみ丸') || ferryName.includes('Minami Maru')) {
                const fare = fareData.minami_maru.koniya_to_sesou.adult;
                totalFare += fare;
                fareBreakdown.push({
                    type: 'ferry',
                    name_ja: '海上タクシーみなみ丸',
                    name_en: 'Sea Taxi Minami Maru',
                    fare: fare
                });
            }
        }
    }

    // しまバス分の料金を計算
    let shimaBusTotalFare = 0;
    for (const item of fareBreakdown) {
        if (item.type === 'shimabus') {
            shimaBusTotalFare += item.fare;
        }
    }

    // しまバスを2回以上使う場合は1日フリーパスの提案
    if (shimaBusSegments >= 2 && !requiresContact) {
        const dayPassFare = fareData.shimabus.day_pass.adult;

        // フリーパスの方が安い場合
        if (dayPassFare < shimaBusTotalFare) {
            usesDayPass = true;

            // 料金内訳を更新（しまバス分をフリーパスに置き換え）
            fareBreakdown = fareBreakdown.filter(item => item.type !== 'shimabus');
            fareBreakdown.unshift({
                type: 'shimabus',
                name_ja: 'しまバス1日フリーパス',
                name_en: 'Shima Bus Day Pass',
                fare: dayPassFare
            });

            // 合計料金を再計算
            totalFare = fareBreakdown.reduce((sum, item) => sum + item.fare, 0);
        }
    }

    return {
        totalFare,
        fareBreakdown,
        usesDayPass,
        dayPassFare: fareData.shimabus.day_pass.adult,
        dayPassSavings: usesDayPass ? shimaBusTotalFare - fareData.shimabus.day_pass.adult : 0,
        requiresContact,
        shimaBusTotalFare: shimaBusTotalFare
    };
}

// スクリーンショット推奨ポップアップを表示（セッション中1回のみ）
let screenshotPopupShown = false;

function showScreenshotPopup() {
    // すでに表示済みの場合はスキップ（ページリロードまで）
    if (screenshotPopupShown) {
        return;
    }

    // ポップアップを表示
    const message = t('screenshot_popup_message');
    const title = t('screenshot_popup_title');

    alert(`${title}\n\n${message}`);

    // 表示済みフラグを立てる
    screenshotPopupShown = true;
}

// ============================
// ドラム式ピッカー機能
// ============================

let timeMode = 'now'; // 'now', 'first', 'last', 'specify'
let searchType = 'departure'; // 'departure', 'arrival'
let selectedDate = null;
let selectedHour = new Date().getHours();
let selectedMinute = new Date().getMinutes();

// モーダル初期化
function initModal() {
    console.log('🔧 initModal() 開始');

    const modal = document.getElementById('time-modal');
    const timeSettingsBtn = document.getElementById('time-settings-btn');
    const modalClose = document.getElementById('modal-close');
    const modalOverlay = document.getElementById('modal-overlay');
    const modalApplyBtn = document.getElementById('modal-apply-btn');
    const pickerTabs = document.querySelectorAll('.picker-tab');

    console.log('要素確認:', {
        modal: !!modal,
        timeSettingsBtn: !!timeSettingsBtn,
        modalClose: !!modalClose,
        modalOverlay: !!modalOverlay,
        modalApplyBtn: !!modalApplyBtn,
        pickerTabs: pickerTabs.length
    });

    // 今日の日付を設定
    const today = new Date();
    selectedDate = formatDateString(today);

    // 初期状態は現在時刻モード
    // モーダルで設定するまでは 'now' のまま

    // ドラム式ピッカーを生成
    generateDrumPickers();

    // ドラムのスクロールイベントを設定
    setupDrumScrollEvents();

    // 時刻設定ボタンクリックでモーダルを開く
    if (timeSettingsBtn) {
        console.log('✓ 時刻設定ボタンにイベントリスナーを追加');
        timeSettingsBtn.addEventListener('click', () => {
            console.log('🔘 時刻設定ボタンがクリックされました');
            openModal();
        });
    } else {
        console.error('❌ 時刻設定ボタンが見つかりません');
    }

    // モーダルを閉じる
    const closeModal = () => {
        if (modal) {
            modal.classList.add('hidden');
        }
    };

    if (modalClose) {
        modalClose.addEventListener('click', closeModal);
    }

    if (modalOverlay) {
        modalOverlay.addEventListener('click', closeModal);
    }

    // タブ切り替え
    pickerTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const mode = tab.dataset.tab;

            // タブに応じてtimeModeとsearchTypeを設定
            if (mode === 'departure' || mode === 'arrival') {
                timeMode = 'specify';
                searchType = mode; // 'departure' または 'arrival'
            } else {
                timeMode = mode; // first, last
                searchType = 'departure'; // 始発・最終は出発扱い
            }

            // アクティブ状態を更新
            pickerTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            // 時刻の表示/非表示を切り替え
            const drumHour = document.getElementById('drum-hour');
            const drumMinute = document.getElementById('drum-minute');

            if (mode === 'first' || mode === 'last') {
                // 始発・最終の場合は時刻ピッカーを非表示
                if (drumHour) drumHour.parentElement.style.display = 'none';
                if (drumMinute) drumMinute.parentElement.style.display = 'none';
            } else {
                // 出発・到着の場合は時刻ピッカーを表示
                if (drumHour) drumHour.parentElement.style.display = 'block';
                if (drumMinute) drumMinute.parentElement.style.display = 'block';
            }
        });
    });

    // 適用ボタン
    if (modalApplyBtn) {
        modalApplyBtn.addEventListener('click', () => {
            applySettings();
            closeModal();
        });
    }

    // 初期表示を更新
    updateSearchButtonText();
    updateCurrentDateDisplay();
}

// モーダルを開く
function openModal() {
    console.log('📂 openModal() が呼ばれました');
    const modal = document.getElementById('time-modal');
    console.log('モーダル要素:', modal);
    if (modal) {
        // 言語切り替えに対応するため、ドラムを再生成
        generateDateDrum();

        // 選択位置を復元
        setTimeout(() => {
            scrollToSelectedDate();
            scrollToSelectedHour();
            scrollToSelectedMinute();
        }, 0);

        console.log('✓ モーダルを表示します');
        modal.classList.remove('hidden');
        console.log('モーダルのクラス:', modal.className);
    } else {
        console.error('❌ モーダル要素が見つかりません');
    }
}

// 設定を適用
function applySettings() {
    // 現在選択されているタブを確認
    const activeTab = document.querySelector('.picker-tab.active');
    if (activeTab) {
        const mode = activeTab.dataset.tab;
        console.log('📋 適用時のアクティブタブ:', mode);

        // タブに応じてtimeModeとsearchTypeを設定
        if (mode === 'departure' || mode === 'arrival') {
            timeMode = 'specify';
            searchType = mode;
        } else {
            timeMode = mode; // first, last
            searchType = 'departure';
        }
    }

    console.log('✅ 設定適用:', { timeMode, searchType, selectedDate, selectedHour, selectedMinute });

    // 検索ボタンのテキストを更新
    updateSearchButtonText();

    // 日付表示を更新
    updateCurrentDateDisplay();
}

// 検索ボタンのテキストを更新
function updateSearchButtonText() {
    const searchBtnTime = document.getElementById('search-btn-time');
    const timeSettingsDetail = document.getElementById('time-settings-detail');

    if (!searchBtnTime || !timeSettingsDetail) {
        console.log('検索ボタンの要素が見つかりません');
        return;
    }

    let timeText = '';
    let detailText = '';

    if (timeMode === 'now') {
        timeText = currentLang === 'ja' ? '現在時刻' : 'Now';
        detailText = ''; // 出発表記を削除
    } else if (timeMode === 'specify') {
        // 選択された日付と時刻を表示
        const time = `${String(selectedHour).padStart(2, '0')}:${String(selectedMinute).padStart(2, '0')}`;

        // 選択された日付を解析
        const dateObj = new Date(selectedDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selectedDateObj = new Date(dateObj);
        selectedDateObj.setHours(0, 0, 0, 0);

        const isToday = selectedDateObj.getTime() === today.getTime();

        // 出発/到着のテキスト
        const typeText = searchType === 'arrival'
            ? (currentLang === 'ja' ? '到着' : 'Arrival')
            : (currentLang === 'ja' ? '出発' : 'Departure');

        const month = dateObj.getMonth() + 1;
        const day = dateObj.getDate();
        const dayOfWeek = ['日', '月', '火', '水', '木', '金', '土'][dateObj.getDay()];
        const dayOfWeekEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dateObj.getDay()];

        if (currentLang === 'ja') {
            timeText = `${month}月${day}日 (${dayOfWeek}) ${time} ${typeText}`;
        } else {
            timeText = `${month}/${day} (${dayOfWeekEn}) ${time} ${typeText}`;
        }
        detailText = ''; // 時刻に含めたので不要
    } else if (timeMode === 'first') {
        timeText = currentLang === 'ja' ? '始発' : 'First';
        detailText = ''; // 出発表記を削除
    } else if (timeMode === 'last') {
        timeText = currentLang === 'ja' ? '最終' : 'Last';
        detailText = ''; // 出発表記を削除
    }

    searchBtnTime.textContent = timeText;
    timeSettingsDetail.textContent = detailText;
}

// 現在の日付表示を更新（日付表示は削除されたため、この関数は何もしない）
function updateCurrentDateDisplay() {
    // 日付表示要素が削除されたため、処理不要
    return;
}

// 日付を'YYYY-MM-DD'形式の文字列に変換
function formatDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// ドラム式ピッカーを生成
function generateDrumPickers() {
    generateDateDrum();
    generateHourDrum();
    generateMinuteDrum();
}

// 日付ドラムを生成
function generateDateDrum() {
    const drumDate = document.getElementById('drum-date');
    if (!drumDate) return;

    const today = new Date();
    const todayString = formatDateString(today);

    drumDate.innerHTML = '';

    console.log('📅 日付ドラムを生成: 365日分');

    // 今日から365日分の日付を生成（1年分）
    for (let i = 0; i < 365; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        const dateString = formatDateString(date);
        const isToday = dateString === todayString;

        const month = date.getMonth() + 1;
        const day = date.getDate();
        const dayOfWeek = ['日', '月', '火', '水', '木', '金', '土'][date.getDay()];
        const dayOfWeekEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];

        const item = document.createElement('div');
        item.className = `drum-item ${isToday ? 'today' : ''}`;
        item.dataset.date = dateString;

        // 曜日の色クラスを決定（土曜日=青、日祝日=赤）
        const dayOfWeekIndex = date.getDay();
        let dayColorClass = '';
        if (dayOfWeekIndex === 0) { // 日曜日
            dayColorClass = 'sunday';
        } else if (dayOfWeekIndex === 6) { // 土曜日
            dayColorClass = 'saturday';
        }

        let mainText, subText;
        if (currentLang === 'ja') {
            mainText = `${month}月${day}日`;
            subText = `(${dayOfWeek})`;
        } else {
            mainText = `${month}/${day}`;
            subText = `(${dayOfWeekEn})`;
        }

        item.innerHTML = `
            <div class="drum-date-inline">
                <span class="drum-date-main">${mainText}</span>
                <span class="drum-date-sub ${dayColorClass}">${subText}</span>
            </div>
        `;

        drumDate.appendChild(item);
    }

    console.log(`✅ 日付ドラム生成完了: ${drumDate.children.length}個の日付`);
}

// 時間ドラムを生成
function generateHourDrum() {
    const drumHour = document.getElementById('drum-hour');
    if (!drumHour) return;

    drumHour.innerHTML = '';

    for (let i = 0; i < 24; i++) {
        const item = document.createElement('div');
        item.className = 'drum-item';
        item.dataset.hour = i;
        item.textContent = String(i).padStart(2, '0');
        drumHour.appendChild(item);
    }
}

// 分ドラムを生成
function generateMinuteDrum() {
    const drumMinute = document.getElementById('drum-minute');
    if (!drumMinute) return;

    drumMinute.innerHTML = '';

    for (let i = 0; i < 60; i++) {
        const item = document.createElement('div');
        item.className = 'drum-item';
        item.dataset.minute = i;
        item.textContent = String(i).padStart(2, '0');
        drumMinute.appendChild(item);
    }
}

// ドラムのスクロールイベントを設定
function setupDrumScrollEvents() {
    const drumDate = document.getElementById('drum-date');
    const drumHour = document.getElementById('drum-hour');
    const drumMinute = document.getElementById('drum-minute');

    // 日付ドラム
    if (drumDate) {
        drumDate.addEventListener('scroll', () => {
            updateDrumActive(drumDate, (item) => {
                selectedDate = item.dataset.date;
                updateCurrentDateDisplay();
            });
        });

        // 初期位置にスクロール
        setTimeout(() => scrollToCenter(drumDate, 0), 100);
    }

    // 時間ドラム
    if (drumHour) {
        drumHour.addEventListener('scroll', () => {
            updateDrumActive(drumHour, (item) => {
                selectedHour = parseInt(item.dataset.hour);
            });
        });

        // 現在時刻にスクロール
        setTimeout(() => scrollToCenter(drumHour, selectedHour), 100);
    }

    // 分ドラム
    if (drumMinute) {
        drumMinute.addEventListener('scroll', () => {
            updateDrumActive(drumMinute, (item) => {
                selectedMinute = parseInt(item.dataset.minute);
            });
        });

        // 現在の分にスクロール（5分単位に丸める）
        const roundedMinute = Math.round(selectedMinute / 5) * 5;
        setTimeout(() => scrollToCenter(drumMinute, roundedMinute), 100);
    }
}

// ドラムの中央にスクロール
function scrollToCenter(drumElement, index) {
    const items = drumElement.querySelectorAll('.drum-item');
    if (items[index]) {
        items[index].scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
}

// ドラムのアクティブ状態を更新
function updateDrumActive(drumElement, onSelect) {
    const items = drumElement.querySelectorAll('.drum-item');
    const drumRect = drumElement.getBoundingClientRect();
    const drumCenter = drumRect.top + drumRect.height / 2;

    let closestItem = null;
    let closestDistance = Infinity;

    items.forEach(item => {
        const itemRect = item.getBoundingClientRect();
        const itemCenter = itemRect.top + itemRect.height / 2;
        const distance = Math.abs(itemCenter - drumCenter);

        if (distance < closestDistance) {
            closestDistance = distance;
            closestItem = item;
        }

        item.classList.remove('active');
    });

    if (closestItem) {
        closestItem.classList.add('active');
        if (onSelect) {
            onSelect(closestItem);
        }
    }
}
