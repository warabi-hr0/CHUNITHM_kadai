# 音楽ゲーム課題曲管理サイト

## ファイル構成

- `index.html`
- `style.css`
- `main.js`
- `songs.json`
- `sambnail/`

## サムネイル画像の置き方

`songs.json` の `thumbnailUrl` に合わせて、`sambnail` フォルダ内に画像を置いてください。

例：

```json
{
  "id": "song-001",
  "thumbnailUrl": "sambnail/song-001.jpg"
}
```

この場合は以下に画像を配置します。

```txt
sambnail/song-001.jpg
```

## 注意

`fetch("songs.json")` を使っているため、PCで直接 `index.html` をダブルクリックするとブラウザによっては読み込めない場合があります。
VS Code の Live Server など、ローカルサーバー経由で開くのがおすすめです。


## スコア保存について

現在スコアはブラウザの `localStorage` に保存されます。
同じ端末・同じブラウザであれば、ページを再読み込みしても入力したスコアが残ります。

注意：iPhone Safari と PC Chrome など、別端末・別ブラウザ間では自動同期されません。


## 今回の追加仕様

- 平均スコアは、現在スコアが `0` の未プレイ曲を除外して計算します。
- スコア `1007500` 以上は `SSS` として扱います。
- 表示モードで以下を切り替えできます。
  - 全曲表示する
  - SSSをとった曲は一覧から消去する


## サムネイル画像の取得

`download_thumbnails.bat` をダブルクリックすると、Wikiからジャケット画像を取得して `sambnail` フォルダへ保存します。

内部では以下を行います。

1. `songs.json` の `wikiPageTitle` を読む
2. `https://wikiwiki.jp/chunithmwiki/曲名` を開く
3. ジャケット画像を探す
4. `sambnail/song-001.webp` のように保存する

うまく取得できない曲がある場合は、`songs.json` の `wikiPageTitle` を実際のWikiページ名に修正してください。


## Pythonが無い場合

この版では `download_thumbnails.bat` が PowerShell を使って動くため、Pythonのインストールは不要です。
`download_thumbnails.bat` をダブルクリックしてください。


## 今回の修正

- スコア入力中にカード一覧を再描画しないように変更しました。
- これにより、数値入力時に画面が勝手にスクロールする問題を修正しました。
- SSS非表示モード中は、スコア入力確定後にだけ一覧を更新します。
