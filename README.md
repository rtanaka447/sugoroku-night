# 乾杯すごろく

同じ卓の2〜6人で端末を回して遊ぶ、飲み会用のすごろくです。ダイスを振って進み、着地したカードに従って乾杯したり、飲む相手を指名したりします。24マス先のゴールに最初に着いた人が勝ちです。

## 開発

Node.js 22.13 以上で `npm ci` を実行します。

| コマンド | 用途 |
| --- | --- |
| `npm run dev` | Vite の開発サーバーを起動 |
| `npm run check` | TypeScript の型検査 |
| `npm test` | ゲームルールのテスト |
| `npm run build` | 型検査と本番ビルド |
| `npm run preview` | 本番ビルドをローカルで確認 |

ゲームルールは `src/game.ts`、画面と入力処理は `src/app.ts` にあります。画像や音は `public/` にあります。

## GitHub Pages

GitHub Pages の公開元は GitHub Actions です。`main` が更新されると、ゲームルールのテストと型検査を実行し、Vite が生成した `dist/` を GitHub Pages に公開します。ローカル確認では `npm run preview` を起動し、表示される `/sugoroku-night/` を開きます。
