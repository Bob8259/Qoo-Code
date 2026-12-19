# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Qoo Codeがあなたのためにできること

- 自然言語の記述からコードを生成
- モードで適応：コード、アーキテクト、質問、デバッグ、カスタムモード
- 既存のコードのリファクタリングとデバッグ
- ドキュメントの作成と更新
- コードベースに関する質問への回答
- 反復的なタスクの自動化
- MCPサーバーの活用

## モード

Qoo Codeは、あなたの働き方に合わせるように適応します。

- コードモード：日常的なコーディング、編集、ファイル操作
- アーキテクトモード：システム、仕様、移行の計画
- 質問モード：迅速な回答、説明、ドキュメント
- デバッグモード：問題の追跡、ログの追加、根本原因の特定
- カスタムモード：チームやワークフローに特化したモードの構築

詳しくは: [モードの使い方](https://docs.zoocode.dev/basic-usage/using-modes) • [カスタムモード](https://docs.zoocode.dev/advanced-usage/custom-modes)

## ローカルセットアップと開発

1. **リポジトリをクローンする**:

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **依存関係をインストールする**:

```sh
pnpm install
```

3. **拡張機能を実行する**:

Qoo Code拡張機能を実行するにはいくつかの方法があります：

### 開発モード (F5)

アクティブな開発には、VSCodeの内蔵デバッグ機能を使用します：

VSCodeで`F5`キーを押すか、**実行** → **デバッグの開始**に移動します。これにより、Qoo Code拡張機能が実行されている新しいVSCodeウィンドウが開きます。

- ウェブビューのビルドが完了したら、**Developer: Reload Webviews** を実行して変更を確認します。
- コア拡張機能への変更も自動的にホットリロードされます。

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
