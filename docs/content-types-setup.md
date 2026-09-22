# 投稿コンテンツ案：Firebase 設定

このサブタブは既存の Firebase プロジェクト `pr-platform-harmoq` を使います。GitHub Pages 上の JSON やブラウザの localStorage は投票・コメント・提案の保存先ではありません。追加の秘密鍵や Supabase プロジェクトは不要です。新しい投稿案はアカウント作成・ログインなしで追加できます。投票・コメントには広報メンバーのログインが必要です。

## 1. 認証を有効にする

Firebase Console → **Authentication → Sign-in method** で **Email/Password** を有効にします。既存の **Anonymous** も他のタブが使うため、そのまま有効にしてください。

**Authentication → Users → Add user** から、広報メンバーごとに別のメールアドレスとパスワードを作成します。ひとつのアカウントを共有しないでください。各ユーザーの **UID** を控えます。パスワードは安全な経路で本人に伝え、GitHub に保存しないでください。

## 2. メンバー登録

Cloud Firestore の `rooms/harmoq-cb4486680fc9479faae2eac8497318bf/members` に、ユーザーの UID をドキュメント ID とするドキュメントを作成します。フィールドは次のとおりです。

| フィールド | 型 | 例 |
| --- | --- | --- |
| `displayName` | string | `まなみ` |
| `role` | string | `member` または `admin` |
| `active` | boolean | `true` |

少なくとも一人を `admin` にします。管理者は最初の12件をデータベースに登録し、内容の編集や不適切なコメント・重複提案の非表示ができます。通常のメンバーは自分のコメントと投票だけを変更できます。投稿案は未ログインの訪問者も追加でき、同じブラウザの匿名 Firebase セッションが続く間は自分の案を編集・アーカイブできます。ブラウザデータを消すとその所有者識別子を失います。退会時は `active` を `false` にします。

メンバードキュメントは Firebase Console または Admin SDK でのみ作成・変更できます。公開サイトから自己登録できない設計です。

## 3. Firestore ルールを公開

Firebase Console → **Firestore Database → Rules** で、リポジトリの [`firestore.rules`](../firestore.rules) の全内容を貼り付けて **Publish** します。既存のルール全体を置き換えるため、公開前に現在のルールを確認してください。新しい `contentTypes`、`contentVotes`、`contentComments` と `members` のアクセス制御が必要です。コードだけを GitHub に push してもルールは自動で公開されません。

Firebase CLI で既存プロジェクトにログイン済みなら、プロジェクト ID を明示して `npx firebase-tools deploy --only firestore:rules --project pr-platform-harmoq` でも公開できます。

## 4. 初期12件を登録

サイトの **01 企画・資料 → Content Types / 投稿コンテンツ案** を開き、`admin` としてログインします。[`data/content-types-seed.json`](../data/content-types-seed.json) にある12件が安定した ID で不足分のみ Firestore に作成されます。同じ管理者が再訪問しても重複しません。既存の DB の内容は JSON 更新で上書きされません。

登録後、通常メンバーはログインして投票・コメントできます。投稿案はログインなしで追加できます。データは Firestore のリアルタイム購読で更新されます。管理者が初期カードを登録するまでは、サイトには12件の閲覧用プレビューが表示されます。プレビューへの投票・コメントはできません。

## 確認項目

1. 管理者でログイン後、12件が3つのカテゴリーに表示される。
2. メンバーで 👍 → 👎 → 👎 の順に押し、1票だけが切り替わって最後に取り消される。
3. コメントを投稿・編集・非表示にし、別のアカウントではその編集ができない。
4. ログインなしで新しい案を追加し、別ブラウザでも表示されることを確認する。
5. 未登録の訪問者は投票・コメントできず、Firebase ルールでも他人の UID を指定した書き込みが拒否される。
6. ページを再読み込みしても票・コメント・提案が残る。

既存の `admin.html` は他の JSON 文書用のままです。投稿コンテンツ案の編集・アーカイブは、このサブタブに管理者としてログインして行います。削除はソフト削除なので、議論の履歴は保持されます。
