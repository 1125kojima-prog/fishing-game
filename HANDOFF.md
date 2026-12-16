# 引き継ぎメモ（develop 側＝仕組みの開発）

このファイルは、続きを書く人（人でも Claude でも）が最初に読むためのもの。**先に `PROCEDURES.md`（事故を防ぐ手順書: ブランチ・公開・巻き戻し・やってはいけないこと）を読む。**
ゲームの説明とファイル一覧は `README.md`、見た目の担当と id/クラスは `DESIGN.md`。

## まず動かす・確かめる
- 遊ぶ: `index.html` をブラウザで開くだけ（ビルドなし・サーバー不要。`file://` で動く）。
- テスト: `npm test`（= `node test.js` ＋ 画面テスト `node tests/e2e/run.js`）。全部で約1分。
  - `node test.js` … ロジック（DOMなし）。釣り・お金・夜・大会・マップ・建物の大きさ・フォントの文字まで。
  - `tests/e2e/` … Playwright の chromium で実際に画面を開いて操作する。1つだけなら `node tests/e2e/run.js ui`。
    playwright が無い環境では `npm i -D playwright && npx playwright install chromium`。
- **変更したら必ず `npm test` を通してから push。** 見た目を変えたら Playwright でスクリーンショットを撮って目で確かめる。

## ブランチの分担
- `design` ブランチ: 3Dモデル・見た目（`css/`・`assets/`・`js/render3d.js`・`js/render.js`）。
- このブランチ（develop 側）: ゲームの仕組み。
- ただし依頼で、このブランチでも `js/render3d.js`（建物の実物大・カーペット・扉・駐輪場・自販機・木の透け）と
  `css/style.css`（明朝体・メニュー・売却ボタン・自販機）をかなり変えている。**design と合流するときはここがぶつかる**ので、先に相談する。

## 約束ごと（コードを読むだけでは分かりにくいもの）
- **1タイル = 32px = 3Dの1m**。キャラは約1.7m。建物・木は実物大（ホテル 14×9m・3階、釣具屋 9×7m）。
- ロジック（`data` `core` `world` `fishing` `tournament` `player` `flow`）は **DOMを触らない**。node でテストできるように保つ。
- 画面は `js/ui/*.js`。どれも `GameUI.<名前> = app => ({...})` の形で、`main.js` が `app` に組み込む。
  ほかの画面の関数は `app.openBag()` `app.openMap()` `app.say()` などで呼ぶ。
- テスト・デバッグ用に `window.__game`（`game` / `state()` / `app` / `switchArea` / `startEvent` など）がある。消さない。
- **文字は明朝体**（しっぽり明朝 B1 を必要な文字だけに絞って `assets/fonts/` に同梱）。
  画面に**新しい漢字などを足したら `npm run font`**（`pip install fonttools brotli` が要る）。忘れると `node test.js` が落ちて教えてくれる。
  canvas に文字を書くときは `GameFont.family` を使う。
- 歩きモーションは `game.moving` だけを見る（`js/player.js` が毎フレーム決める）。釣り中・見せびらかし中は必ず false。
- ヒットの手ごたえ（振動・画面のゆれ）は `js/feel.js`（強さとゆれの計算、DOMなし）と `js/ui/feel.js`（`navigator.vibrate` と `#world` の CSS transform）。3D描画のカメラは触っていない。
- 1日の流れは `js/flow.js`: 18:15 に予告、19時に夜。ファイト中・見せびらかし中は待ち、巻き中は最大20秒待ってからホテルへ。15秒ごとに自動保存。
- いた場所（`state.pos`）も保存され、再読み込みで続きから始まる（建物の中ならドアの前、大型ボートならホテル前、大会中は会場の入口）。`GameFlow.placeOf` / `resume`。
- 保存は localStorage の `fishing-collection-v3`（`state` を丸ごと）。**`state` に項目を足すときは `C.newState()` に初期値を書く**（`load()` が `Object.assign(newState(), 保存データ)` するので、古いセーブにも入る）。入れ子の中身（配列・オブジェクトの中）は自動で補われないので `load()` で補う。
- メニュー（`#menu-panel`）は3つのモード: `mode-hub`（プロフィール＋タイル）/ `mode-view`（タイルから開いた画面）/ `mode-shop`（釣具屋）。
- 町の配置は `world.js` の町づくり（ホテルの位置 `c, r` からの相対）。ホテル前に駐輪場 `area.parking`、その左に自販機 `area.vending`（タイル `'v'`）。

## 知っておくこと（気になっている点）
- `js/render3d.js` が約1100行と大きい。建物・小物・プレイヤー・カメラで分けたい（design と相談のうえ）。
- 降りた場所のバイク（`game.bikePark`）は保存されない。読み込むと駐輪場に戻る（今はそれで困っていない）。
- 釣り人ランク（`C.anglerRank`）: 図鑑＋依頼の経験値（`state.bonusExp`）。ランク5/15/25で限定の服、10でエピック・20で伝説の竿とリールが買える（`js/quest.js`）。依頼の報酬・ランク条件の数字は仮（KKさんとバランス確認が必要）。
- 画面テストは headless だとタイマーが遅い。固定の待ち時間ではなく `waitForFunction` で「そうなるまで待つ」。
- GitHub Actions（`.github/workflows/test.yml`）が push のたびに `npm test` を回す。失敗したときの画面は Actions の「test-results」に残る。ローカルでも `npm ci` で playwright（1.63.0 固定）が入る（ブラウザは `npx playwright install chromium`）。Actions で WebGL（swiftshader）が動くかは、最初の実行結果で確かめる。

## これからやるとよいこと（効果が大きい順）
1. （済 #8）ランクで竿・リール・服を解放、エリア図鑑を埋めると称号。エリアは5ランクごとに1つ解放（砂浜1・港5・渓流10・北の湖15・磯20・ビーチ25・アマゾン30。`C.AREA_RANK`）。ワープだけを止める（歩いては行けない）。
2. （済 #8）毎日の依頼は掲示板に出る。依頼は掲示板に置く（KK さん決定）。
   - #7: アタリ・あわせ（`F.strike`）は実装済み。竿を振りあげるモーション（`js/render3d.js` の `P.rod`）は未実装（見た目担当に相談してから）。
   - #6/#10: 魚と道具のレア度の差で難しさが変わる（`F.TUNE`）。暴れている間に巻くのをやめると、差が大きいほど魚が糸を出して逃げやすい（`F.grip`）。目安はシミュレーション値で、KK さんが実機で調整する。
3. **アタリの駆け引き**: 魚影がルアーに寄って、何度かつついてから食う。早く合わせると逃げる。
4. **手ごたえの演出**: ~~ヒットでスマホを振動・画面のゆれ~~（済み: `js/feel.js` と `js/ui/feel.js`）。残りは竿のしなり、大物で音の変化。
5. **BGM**: エリア・時間帯ごと（今は環境音と効果音だけ）。
6. **最初の5分の案内**: なげる → 巻く → 売る → 買う を一度だけ案内。
7. **PWA**: manifest と service worker でホーム画面に置けて、オフラインでも動くように（meta はもうある）。
8. **設定画面**: 音量の段階・カメラの速さ・左利き用の配置・文字の大きさ。メニュー左の帯に置ける。
9. **お金のバランスを確かめる**: node で数日分を自動で遊ばせ、何日で何が買えるかを出す（ロジックが DOM なしなので作りやすい）。

## 最近の変更（新しい順）
- 再読み込みで、いた場所から続く（Duet の issue #4）。大会中は会場から。`tests/e2e/resume.js`
- GitHub Actions で `npm test`（issue #3）。画面テストが失敗したときは画面を保存
- 画面のゆれで、横向きのスマホ（大物）の上下に一瞬すき間が出ていたのを修正（ゆれ幅に合わせて広げる `GameFeel.coverScale`）。画面テスト `tests/e2e/feel.js` を追加
- ヒットでスマホを振動（`navigator.vibrate`、iPhone の Safari は非対応）＋画面（`#world`）のゆれ。強さは魚の手ごわさと大きさで決まる（`GameFeel.hitStrength`）。「視差効果を減らす」の端末ではゆらさない
- バイクは駐輪場の自販機で買う（釣具屋では売らない）
- ホテル前に駐輪場（はじめからある）
- 売却画面に「早送り」「一気に売る」
- メニューをプロフィール＋タイルの形に（釣り記録・遊び方・サウンド・セーブ・名前の変更）
- 文字を明朝体に
- 建物・木を実物大に、カメラと重なる木や建物は透ける
- ホテル・部屋・釣具屋に扉とカーペット、部屋にクローゼット
- `main.js` の分割（`player` / `flow` / `js/ui/*`）、夜の予告と猶予、自動保存、歩きモーションの修正

## 2026-12-16 の追加（見た目担当への連絡を含む）
- 見た目担当（design ブランチ）にお願い: ①港の防波堤の南端の **船の売主と船のモデル**（位置は `Wd.areas.harbor.boatSale.seller / .boat` の x・y・yaw）。いまは当たり判定と「話しかける」ボタンだけで、3D の姿はない。②あわせるボタン `#btn-strike`（css/style.css の末尾に最小のスタイルを足してある）と、竿を振りあげるモーション（#7）。
- 持ち主の依頼で `js/render3d.js` の魚影を変えた: 魚種ごとのシルエット（`fishart.js` の silhouette）・濃さ・大物の背びれ。数値は render3d.js の `SHADOW`。アタリ中は仕掛けへ寄ってくる影も出る。design と合流するときはここがぶつかるかもしれない。
- 見た目担当にお願い（#19 時合い）: 鳥が群れて飛ぶ様子と水面のしぶきを `js/render3d.js` に。場所は `state.jiai`（{ area, x, y, until }、x・y はピクセル）。効く範囲は `C.JIAI.radius` タイル。いまはミニマップと地図の印（js/ui/map.js）と知らせだけ。
- 泳ぐ魚影（#33）: 位置と魚種は `js/shoal.js`（`game.shoal`）が持つようにした。`render3d.js` の魚影の描画は `game.shoal[i]`（x・z はタイル、rot、fish、size、wet）を描くだけに変えてある（動きの計算は消した）。design 側で魚影まわりを触っているなら、ここの差分に注意。数字は `C.SHOAL`。
- エリアの主（#20）: データは `js/data.js` の `NUSHI`（出る確率・値段の倍率・7匹の条件）。主の魚は、もとの魚の id と絵のまま名前・大きさ・値段だけ変えたもの（`C.nushiFish`）。条件の「釣り座」は場所（例: 砂浜の近く `sand` と遠投 `sandfar`）で見ている。主の専用の絵・3Dはまだない。
- 性別: `state.gender`（'m' | 'f'、はじめは 'm'）。クローゼット（バッグの「服」タブ）でいつでも変えられる。女性の見た目は `js/render3d.js` の buildPlayer に長い後ろ髪を足しただけの**仮モデル**。持ち主が男女のアバターを用意するので、見た目担当はそれに差し替える（作り直しの合図は `P.key` に gender が入っている）。
- 北の湖のカヤック: 10万コイン（`C.KAYAK_PRICE`、`state.ownedKayak`）。南の桟橋の先の横に置いてあり（`boatSpots` の `kayak: true`）、桟橋の上の売主から買う。買うと、小型ボートと同じように「のる」でいつでも乗れる（湖は `boatWater: 'k'`）。カヤックの 3D は Blender の `boat_kayak`。売主は仮（`area.kayakSale.seller` の npc）で、見た目担当が作り直す。
- 餌は有限: `state.baitCount`。ミミズとルアーは無限。ショップは10個・100個単位（`C.buyBait`）。古いセーブの餌は30個ずつ。
- 昇格試験: 釣り人ランクは 5×`state.worldRank` で止まる。掲示板で試験（`Q.startExam`）。合格で世界ランク+1。古いセーブは今のランクまで試験なし。
- 登場人物の依頼: `Q.NPCS`（ミヨ・ゲン・ユキ・トウマ）。掲示板から受ける。
- 自家用の船: 1000万コイン（`C.buyBoat`、`state.ownedBoat`）。港（ランク5で行ける）の堤防の端の売主から買える。**乗れるのは今後**。
- お金の桁: 船（1000万コイン）に合わせて、船以外の値段・売値・報酬・賞金・バイク・大型ボートの参加費を **20倍**（`D.PRICE_SCALE`、`js/data.js` で一度だけ掛ける）。新しい値段を足すときは「20倍前の数字」で書けば自動で20倍になる（data.js の price）。古いセーブは所持金・クーラーも20倍にして引き継ぐ（`state.priceScale`）。上達した人で1日約10万コイン、船まではおよそ20〜30時間の見込み（遊んで調整）。

## Blender のモデルをゲームに入れた
- 形は `tools/blender_*.py` → `assets/models/*.blend` → `tools/blender_export.py` → `js/models.js`。ホテルはエリアごと、釣具店・灯台・カヤック・遊漁船（港に停泊・飾り）・クルーザー（大型ボート）。
- 当たり判定は `js/world.js` の `SHOP_SOLIDS` / `HOTEL_SOLIDS`（矩形）。建物の外に出る飾りを動かしたら合わせて直す。港の遊漁船は見た目だけ。
- ボート: カヤックは全長3m、クルーザーは全長11m（キャラは船尾のいす。船尾が釣る方向を向く）。
- 木は `tools/blender_trees.py`（エリアごとに2種類）。間引く割合は `js/world.js` の `TREE_THIN` / `JUNGLE_THIN`。
- 港の売り物の船（`boatSale`）の 3D はまだない。
