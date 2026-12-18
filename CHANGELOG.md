# 更新履歴

## 2026-12-19　ホームの風景表示（版番号維持）

中断時も風景の位置を保つため、再開操作を単語帳タブの教材一覧に移動。保存形式と再開時の処理は維持。

## v2.19.8　2026-12-19　分析表示とテーマ調整のパッチ公開

直前の表示改善に合わせて版番号とPWAキャッシュを更新。古文帖とホーム・下部ナビの並びを統一し、英語は青系とロンドンの風景を使用。出題形式・範囲選択は「選ぶ」から利用可能。オフラインHTMLの書き出し名も更新。Newsの追加なし。

## 2026-12-19　分析表示とテーマの調整（版番号維持）

版名のはみ出しとテーマ切替時のずれを抑え、優先10問の配色と外観操作を調整。6段階の分布を円グラフで表示し、日別7日・週別5週（月曜始まり）・月別12か月に集約。保存期間、採点、復習予定、Newsは変更なし。

## v2.19.7　演習画面の改善

2026-12-18

10問の結果から全教材の優先10問へ進めるようにし、直前のカードを除いて再選定。

## v2.19.6 PWA起動の安定化

2026-12-18

CloudflareのHTML正規化リダイレクト後のキャッシュをナビゲーションに安全な応答へ変換し、キャッシュ取得失敗時は元のナビゲーション要求で通信する。起動URLをルートに戻し、旧起動URLとクエリ付きURLにも対応。キャッシュは配布ファイルのハッシュで識別。学習記録・教材・Newsは変更しない。

Node回帰テスト：全22ファイル（英語12・古文10）合格。リダイレクト済みキャッシュ、通信フォールバック、オフライン、保存互換性を模擬環境で検証。実端末PWAの更新は未検証。

## v2.19.4 全体分析の改善

2026-12-18

成長履歴の表示復旧、検索と連続学習記録の配置改善。Newsの通知対象外。

## 2026-12-18 全体分析・成長履歴の修正候補（公開前）

教材構成変更で比較対象外になった実測の成長履歴を、旧構成の記録として破線・一覧に復帰。日別・月別の表示と自動縮尺を維持し、未保存の現在値は白抜きで区別。過去の記録を推定・補完せず、保存形式や採点処理は変更しない。検索の直後に連続学習日数を移動。実装を直接呼ぶ回帰テストを追加し、全12テストファイルの成功およびPWAシェルの整合性を確認。実端末の描画は未確認。公開前のため版番号・Newsは変更しない。

## 2026-12-18 公開候補の照合完了

前回の自動検証に使用した本体・サービスワーカー・マニフェスト・運用指令・テスト11ファイルについて、候補ブランチから再取得した Git blob SHA と作業用ファイルが一致。公開版 index.html も前回の照合値と一致。既存機能の修正としてパッチ候補。版番号は未変更。

実機での保存・再起動、画面表示、PWA更新後のオフライン起動は未確認。Web Locks 非対応時は共有保存を停止する。公開時は版番号変更後に sw.js の配布ファイルのハッシュも更新する。

## 開発候補・単一画面での引き継ぎと復元（2026-12-18）

- 読み取り専用環境の正常な記録を別の環境で復元できる形式で書き出す。破損データの生文字列は保全する。新しい語彙版のバックアップによる上書きも拒否する。
- 旧 main で四択1問を解き、候補版で9問を続け、再起動後に10問分を確認。Web Locks 非対応を模擬した環境で書き出し、別の保存領域に復元して、採点数・メモ・別解・お気に入りを検証した。
- Node 24 の模擬 DOM・Storage で HTTPS と file の各経路を確認。両アプリ計20テスト合格。複数タブの実機検収は公開条件から除外。端末での永続保存、PWA実更新、表示は未検証。公開版と版番号は変更なし。

## 開発候補・旧版共存とオフライン検収（2026-12-18）

- 旧版の外部更新と全消去を storage イベントで検出し、共有保存と復元を停止。旧版そのものの書き込みや通知前の競合は防げないため、旧タブを閉じてから使用する。
- PWA は以前のクライアントが閉じるまで新ワーカーの有効化を待つ。キャッシュ名にスコープと配布ファイルの SHA-256 先頭16桁を含め、更新時の混在を抑制。配布ファイルを変更したら SHELL 順の連結バイトからハッシュを再計算し sw.js を更新する。旧方式のキャッシュは他スコープとの識別ができないため削除しない。
- HTML 書き出し時に外部アイコンとマニフェストへの参照を外し、ヘッダー高さの同期処理を含める。
- Node 24 の Web Locks と模擬 DOM／Storage／CacheStorage で両アプリ計20テストが通過。LEGACY_HTML に検証対象の旧 main HTML を指定して共存を再検証可能。今回の旧版 blob は 38a287b5270d7a369db38bb09f354c3e78820f7a。
- 実ブラウザのイベント配送・PWA更新・file URL の永続化・端末表示は未検収。Web Locks 非対応時は共有保存不可。公開反映・版番号変更なし。

## 開発候補・タブ単位の排他保存（2026-12-17）

- Web Locks の排他ロックを起動時に取得し、取得した文書だけが共有保存領域を書き換える。採点、移行、復元、中断・設定、初期化、バックアップ退避、News/配色などの直接保存を保護。既存のジャーナル／保存値照合も維持。
- ロックが未取得・競合・非対応・取得失敗の場合は読み取り専用。タブ内退避と書き出しを残す。pagehide で既存のタイマー保存後に解放し、BFCache 復帰では再読み込みして再取得する。
- Node の実 Web Locks API および模擬ロック管理器で競合拒否、解放後の取得、失敗、非対応、起動順を検証。両アプリ16テストファイル合格、HTML内JavaScript構文検査合格。
- 旧公開版などロックに参加しない文書との競合や別ブラウザ・別端末間の排他は保証しない。端末・file: URL・実ブラウザ複数タブ・PWA/BFCacheでの実機検収未実施。非対応環境は保存不可になるため公開前に互換性判定が必要。公開反映・版番号変更なし。

## 開発候補・教材追加と中断記録の競合対策（2026-12-17）

- 追加TSVの読み込み開始時の生データを照合し、別タブや同一タブの先行インポートによる更新を上書きしない。共通ジャーナルを使用し、書き込みロック・破損・保存失敗時は追加を中断する。
- 中断記録の保存前に study と round の保存値を照合。競合時・ロック時・容量不足時はタブ内 sessionStorage に退避し、再読み込み後にも共有中断記録を上書きしない。退避失敗時は書き出しを案内する。
- バックアップ復元前の照合対象に追加教材と中断記録を追加。破損時の生データ書き出しに教材・中断記録を含める。
- 実際のインポートイベントと中断保存関数で競合・失敗注入を検証。両アプリ14テストファイルと抽出JavaScript構文検査に合格。
- 比較・書き込みは localStorage の楽観的競合検出であり、同時実行の完全な排他を保証しない。実ブラウザ複数タブ・端末・PWA検収は未実施。公開反映・版番号変更なし。

## 開発候補・最終監査（2026-12-17）

- 英語の自動採点が学習記録を先行保存し、後続保存失敗でも進行していた経路を修正。study・marks・history を共通ジャーナルの一括処理に統合し、失敗時は問題状態とメモリを復元し、次の問題に進まない。ロック中のタイマー始動も停止。
- 3形式×4か所の書き込み失敗、再試行、二重採点禁止、永続的失敗時のロックを実際の採点関数で検証。両アプリのローカルテスト13ファイル合格。
- 残課題：複数タブの実ブラウザ競合、端末・テーマ・PWA実機検収、追加教材の同時インポート競合。公開反映なし。

## 非公開データ保護レビュー修正

採点保存を3キー一括更新とロールバックに変更し、保存失敗時は読み取り専用で起動できるようにしました。新しい語彙版のデータは旧版で上書きせず、失敗注入テストを追加しました。


## v2.19.3 成長グラフの表示改善

2026-12-17

成長グラフを日別・月別に切り替え、変化が見やすい自動縮尺を追加。

## v2.19.2 用法注釈の補足

2026-12-17

comprise、orientation、revelation の用法説明を補足。外部教材と内蔵教材を同期。

## v2.15.0 メニューの改善

2026-12-15

メニューを5等分し、「選ぶ」で単語帳一覧を画面内に表示。設定も通常のページに変更しました。

## v2.14.0 戻る操作とNews通知

2026-12-15

端末やブラウザの「戻る」で一つ上の画面へ戻れます。学習中は中断位置を保存します。Newsの赤い丸はメジャー更新とマイナー更新で表示します。末尾だけが変わるパッチ更新も履歴に残り、既読・未読の状態を引き継ぎます。

## v2.13.0 メニューと配色の改善

2026-12-15

教材一覧・単語帳を選ぶ・全体分析・News・設定の順に統一。設定を右上からメニューに移動。明暗両モードの配色を調整し、旧版の更新履歴を追加。

## v2.12.0 Newsに未読マークを追加

2026-12-15

- 未読の更新があると、Newsに赤い丸が付きます。開くと消え、次の更新で再び表示されます。

## v2.11.0（旧表記 2.10.1） 復習する意味の順番を調整

2026-12-15

- 自動採点で同じ単語に複数の意味があるときは、誤答した意味、復習日が来た意味、未確認の意味の順に優先します。
- 復習日前に正解しても、その意味の復習段階と次回予定が先に進まないようにしました。
- バージョン番号を3段階に統一しました。

## v2.10.0 Newsと使い方

記録日 2026-12-15

- ナビゲーションにNewsを追加。
- 右上に使い方を追加。学習形式・達成度・復習・保存を説明。

## v2.9.0 語義ごとの達成度

記録日 2026-12-15

- 意味を1つ覚えるたびに達成度と進捗バーが増える表示に変更。
- 全義習得のカード数と四択で確認した語義数を補助表示。

## v2.8.0 単語と熟語の整理

記録日 2026-12-15

- account forやrun intoなどを独立した熟語カードへ移動。
- 移した語義の正誤履歴を引き継ぐ処理を追加。

## v2.7.1 四択に「分からない」を追加

復習対象に入れ、平均解答時間の集計から除外。

## v2.7.0 自己採点で全語義を確認

例文から答える形式を自動採点に限定し、活用形の下線表示を調整。

## v2.6.0 例文で意味を判定

自動採点で例文に合う訳を1つ入力し、該当する意味の復習予定を更新。

## v2.5.0 ダークモード

月と太陽のボタンで配色を切り替え、選択を保存。

## v2.4.0 単語検索

全体分析で英語・日本語の両方から検索できるように変更。

## v2.3.0 単語帳ごとの出題設定

上段で出題形式、下段で復習のみ・すべてを選べる配置に変更。

## v2.2.0 出題形式の切り替え

学習中に四択・自己採点・自動採点を選べるように変更。

## v2.1.0 出題形式の案内

教材一覧に出題形式の説明と学習をすぐに始めるボタンを配置。

## Smart版 入力時間の補正

自動採点では入力開始までの時間から3秒を引いて復習判定に利用。

## Auto版 日本語の入力採点

入力した訳を自動採点し、未登録の訳は自分で確認できるように変更。

## Plus版 四択と自己採点

13冊・272枚の教材で、選択肢を使う練習と自力で思い出す練習に対応。

## 2026-12-17 Draft data-protection and dictionary review

- Detect stale study snapshots before automatic review writes and preserve in-session study, progress, history, and alternative-answer edits for recovery.
- Track backup export recency and expose the persistent-storage request result in the study UI.
- Add regression coverage for stale-tab recovery and dictionary structure; clarify the two senses of `yield to` with distinct examples and TSV guidance.
- Proofread five connector example translations (`in favor of`, `hence`, `meanwhile`, `indeed`, `albeit`) and assert the reviewed wording in the dictionary test.
- Review 68 2026 exam-deck entries; refine the glosses or translations for `commitment`, `construe`, `glimpse`, `revelation`, `understatement`, `sympathy`, `stack`, `foam`, and `burden`, with regression checks for the edited fields.
- Review 40 additional phrase and vocabulary entries; correct `impose on` so it conveys burdening someone rather than exploiting them, and align `regard` with its consideration/respect examples.
- Review 73 phrase entries in sets 01–04; clarify the Japanese examples for `not all`, `cast doubt on`, and `by doing` and pin those translations in regression checks.
- Review the remaining 153 phrases and 80 core words in sets 01–08/01–04; refine the translations for `draw attention to` and `refute` and add checks for them.
- Complete the first-pass visual review of all 388 entries across the 19 English dictionary TSV files; preserve the corrected examples and sense links in regression checks.
- Second-pass audit the sense-example highlighting: 749 pairs and 794 answer spans across 367 groups; all spans are in bounds, and sampled stem mismatches are expected inflections or pattern placeholders.
- Validation: all direct Node test scripts pass in both candidate worktrees; English dictionary integrity covers 19 TSV files, 388 entries, and 367 structurally checked sense groups linked to existing TSV entries.

## 非公開 英語四択の統計検査

現行のstartTestと組み込み教材で、388カード・768語義を固定seed 4321で6回生成。4,608問、選択肢不足0件。最短選択時の正答率17.49%、最長22.73%（同長は均等に選択する期待値）。実UIと外部TSV読み込みは未検証。最短30%未満を回帰条件に追加。

## 非公開 保存保護の追加検証

英語採点の2件目の書き込みと、その後の巻き戻しが続けて失敗する条件を注入し、ロック設定と以後の採点書き込み停止を確認した。実ブラウザでの競合・起動検証、破損した進捗や履歴の読み込みと生データ保全は未完了。

## 非公開 破損進捗の保護

進捗・学習履歴の破損や読み込み失敗を検知したら書き込みを停止し、起動時は移行前に全教材を確認します。読み取れた破損元文字列は通常の復元ファイルとは区別した復旧用JSONへ書き出します。読めなかった元データはその旨を通知します。異常注入で上書き停止と生データ出力を確認しました。実ブラウザ試験は未実施です。

- Draft: journal the three pre-grading storage values before any record write; block record/study writes on a surviving journal at startup, include it in raw recovery exports, and clear it only after a successful save/rollback or confirmed restore. Failure-injection tests cover journal creation, each record write, persistent rollback failure, clean completion, and renewed lock detection. This is not a cross-tab atomic lock; browser verification and migration/restore journaling remain pending.

## 非公開 語彙移行・バックアップ復元のジャーナル保護

- 移行先の進捗と学習記録をメモリで準備し、保存前に全更新対象の生データを退避する一括処理へ変更。語彙の再割当ては旧語彙版の移行時にのみ実行。
- 復元時は既存の未完了ジャーナルも新しい退避記録に保持し、正常終了または完全な巻き戻しまで削除しない。書き込み失敗とファイル読込失敗を区別する。
- 旧タブの学習記録を検出した場合、書き込みを開始しない。容量不足で退避不能なら元データを変更しない。
- 実装関数を Node VM で検証。移行3書込段階、復元8書込段階（旧ジャーナル有無）、正常終了、削除失敗、持続障害、古い保存状態を検査。実ブラウザ排他制御や古文帖の今回の追加検証は未実施。パッチ候補・公開禁止。
