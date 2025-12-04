# WordPress埋め込み手順書

奄美空港→加計呂麻島 乗り換え案内システムをWordPressサイトに埋め込む手順です。

## 📋 必要なファイル

以下のファイルをWordPressサーバーにアップロードする必要があります：

### メインファイル
- `transit.js` - メインJavaScriptファイル
- `transit.css` - スタイルシート
- `translations.json` - 多言語翻訳データ
- `transit_data.json` - バス・フェリー時刻表データ
- `locations_master.json` - 地名マスターデータ
- `fare_data.json` - 料金データ

### 画像ファイル（imgフォルダ）
- `top.jpg` - 背景画像
- `download_Appstore.png` - App Storeダウンロードボタン
- `download_googleplay.png` - Google Playダウンロードボタン
- `JALmaas.png` - JAL MaaSロゴ
- `IMG_1732.jpg` - アプリ使用方法の画像（複数）
- `IMG_2087.jpg`
- `IMG_2088.jpg`
- `IMG_2089.jpg`
- `IMG_2090.jpg`
- `IMG_2091.jpg`

---

## 🚀 セットアップ手順

### ステップ1: ファイルのアップロード

1. **FTPまたはWordPressのファイルマネージャーを使用**
2. **アップロード先ディレクトリを作成**
   ```
   /wp-content/uploads/transit/
   ```

3. **ファイル構造**
   ```
   /wp-content/uploads/transit/
   ├── transit.js
   ├── transit.css
   ├── translations.json
   ├── transit_data.json
   ├── locations_master.json
   ├── fare_data.json
   └── img/
       ├── top.jpg
       ├── download_Appstore.png
       ├── download_googleplay.png
       ├── JALmaas.png
       ├── IMG_1732.jpg
       ├── IMG_2087.jpg
       ├── IMG_2088.jpg
       ├── IMG_2089.jpg
       ├── IMG_2090.jpg
       └── IMG_2091.jpg
   ```

### ステップ2: WordPress固定ページの作成

1. **WordPressダッシュボードにログイン**

2. **固定ページ → 新規追加**

3. **ページタイトルを設定**
   ```
   例: 乗り換え案内
   ```

4. **「カスタムHTML」ブロックを追加**
   - 「+」ボタンをクリック
   - 「カスタムHTML」を検索して選択

5. **`transit-embed.html`の内容をコピー＆ペースト**
   - ただし、URLを修正する必要があります（下記参照）

### ステップ3: URLの修正

`transit-embed.html`内のURLを、実際のアップロード先に合わせて修正します。

#### 修正前（サンプル）
```html
<link rel="stylesheet" href="https://kakeromamocca.com/transit/transit.css?v=2025011535">
<script src="https://kakeromamocca.com/transit/transit.js?v=2025011535"></script>
<img src="https://kakeromamocca.com/transit/img/download_Appstore.png">
```

#### 修正後（例: wp-content/uploadsにアップロードした場合）
```html
<link rel="stylesheet" href="https://あなたのドメイン.com/wp-content/uploads/transit/transit.css?v=2025011535">
<script src="https://あなたのドメイン.com/wp-content/uploads/transit/transit.js?v=2025011535"></script>
<img src="https://あなたのドメイン.com/wp-content/uploads/transit/img/download_Appstore.png">
```

**一括置換する場合:**
```
置換前: https://kakeromamocca.com/transit/
置換後: https://あなたのドメイン.com/wp-content/uploads/transit/
```

### ステップ4: 公開

1. **プレビューで動作確認**
2. **問題なければ「公開」をクリック**

---

## 🎨 オプション設定

### ページ幅を全幅にする

多くのWordPressテーマでは、固定ページに左右の余白があります。
乗り換え案内システムを全幅で表示したい場合：

**方法1: テーマのページテンプレート設定**
1. ページ編集画面の右サイドバー
2. 「ページ属性」→「テンプレート」
3. 「全幅」「Full Width」などを選択

**方法2: カスタムCSS追加**
WordPress ダッシュボード → 外観 → カスタマイズ → 追加CSS
```css
/* 乗り換え案内ページを全幅表示 */
.page-id-XXX .entry-content {
    max-width: 100%;
    padding: 0;
}

.page-id-XXX .transit-app-container {
    width: 100%;
}
```
※ `XXX` は固定ページのIDに置き換えてください

### WordPressテーマとのスタイル競合を避ける

`transit-embed.html`には既に以下のスコープCSSが含まれています：

```css
.transit-app-container {
    all: initial;
    display: block;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
}

.transit-app-container * {
    box-sizing: border-box;
}
```

これにより、WordPressテーマのCSSとの競合を最小限に抑えます。

---

## 📱 モバイル対応

システムは完全レスポンシブ対応です。特別な設定は不要です。

---

## 🔧 トラブルシューティング

### 問題1: CSSが適用されない

**原因:** ファイルパスが間違っている

**解決策:**
1. ブラウザの開発者ツール（F12）を開く
2. Consoleタブでエラーを確認
3. `404 Not Found` エラーがある場合、URLを修正

### 問題2: JavaScriptが動作しない

**原因:** transit.jsが読み込まれていない、またはJSONファイルが見つからない

**解決策:**
1. ブラウザの開発者ツール → Networkタブ
2. `transit.js`, `translations.json`, `transit_data.json` などが正しく読み込まれているか確認
3. 404エラーがある場合、ファイルパスを修正

### 問題3: 画像が表示されない

**原因:** imgフォルダのパスが間違っている

**解決策:**
`transit-embed.html`内の全ての画像URLを確認
```html
<img src="https://あなたのドメイン.com/wp-content/uploads/transit/img/download_Appstore.png">
```

### 問題4: WordPressテーマのスタイルと競合する

**原因:** テーマのCSSが乗り換え案内システムに影響している

**解決策:**
追加CSSで上書き
```css
.transit-app-container {
    all: initial !important;
}
```

---

## 📞 サポート

問題が解決しない場合は、以下を確認してください：

1. **ブラウザのコンソールエラー** (F12 → Console)
2. **Networkタブで404エラーがないか**
3. **ファイルのアップロード場所とHTML内のURLが一致しているか**

---

## ✅ チェックリスト

セットアップ完了前に以下を確認：

- [ ] 全ファイルがサーバーにアップロードされている
- [ ] `transit-embed.html`内のURLがすべて正しいパスに修正されている
- [ ] 固定ページが公開されている
- [ ] モバイルでも正しく表示される
- [ ] 検索機能が動作する
- [ ] 言語切り替えボタンが動作する
- [ ] 時刻設定モーダルが開く
- [ ] 画像がすべて表示されている

---

## 🌐 サンプルURL構成

### オリジナルサイト（参考）
```
https://kakeromamocca.com/transit/
├── transit.js
├── transit.css
├── translations.json
├── transit_data.json
├── locations_master.json
├── fare_data.json
└── img/...
```

### WordPress埋め込み例
```
https://あなたのドメイン.com/wp-content/uploads/transit/
├── transit.js
├── transit.css
├── translations.json
├── transit_data.json
├── locations_master.json
├── fare_data.json
└── img/...
```

固定ページURL:
```
https://あなたのドメイン.com/transit/
または
https://あなたのドメイン.com/norikae/
```

---

**以上でセットアップ完了です！**
