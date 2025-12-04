/**
 * データ管理モジュール
 * グローバルなデータとステートを管理
 */

// グローバルステート
export const state = {
    transitData: null,
    locationsMaster: null,
    fareData: null,
    selectedDeparture: null,
    selectedDestination: null,
    lastSearchResults: null,
    selectedDate: null
};

// 主要な場所のリスト（デフォルト候補）
export const majorLocations = [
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

/**
 * データ読み込み
 */
export async function loadData() {
    try {
        const version = '2025011216'; // キャッシュバスター用のバージョン
        const [transitResponse, locationsResponse, fareResponse] = await Promise.all([
            fetch(`transit_data.json?v=${version}`),
            fetch(`locations_master.json?v=${version}`),
            fetch(`fare_data.json?v=${version}`)
        ]);

        state.transitData = await transitResponse.json();
        state.locationsMaster = await locationsResponse.json();
        state.fareData = await fareResponse.json();

        console.log('✓ データ読み込み完了');
        return true;
    } catch (error) {
        console.error('データ読み込みエラー:', error);
        alert('データの読み込みに失敗しました。');
        return false;
    }
}

/**
 * 選択された出発地を設定
 */
export function setSelectedDeparture(locationId) {
    state.selectedDeparture = locationId;
}

/**
 * 選択された目的地を設定
 */
export function setSelectedDestination(locationId) {
    state.selectedDestination = locationId;
}

/**
 * 出発地と目的地を入れ替え
 */
export function swapLocations() {
    const temp = state.selectedDeparture;
    state.selectedDeparture = state.selectedDestination;
    state.selectedDestination = temp;
}

/**
 * 検索結果を保存
 */
export function setLastSearchResults(results) {
    state.lastSearchResults = results;
}

/**
 * 選択された日付を設定
 */
export function setSelectedDate(date) {
    state.selectedDate = date;
}
