# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Qoo Code 能為您做什麼？

- 從自然語言描述生成程式碼
- 使用模式進行調整：程式碼、架構師、詢問、偵錯和自訂模式
- 重構和偵錯現有程式碼
- 編寫和更新文件
- 回答關於您程式碼庫的問題
- 自動化重複性任務
- 使用 MCP 伺服器

## 模式

Qoo Code 會配合您的工作方式，而非要您配合它：

- 程式碼模式：日常開發、編輯和檔案操作
- 架構師模式：規劃系統、規格和遷移
- 詢問模式：快速回答、解釋和文件
- 偵錯模式：追蹤問題、新增日誌、鎖定根本原因
- 自訂模式：為您的團隊或工作流程建置專門的模式

更多資訊：[使用模式](https://docs.zoocode.dev/basic-usage/using-modes) • [自訂模式](https://docs.zoocode.dev/advanced-usage/custom-modes)

## 本機設定與開發

1. **複製**儲存庫：

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **安裝相依套件**:

```sh
pnpm install
```

3. **執行擴充功能**:

有幾種方法可以執行 Qoo Code 擴充功能：

### 開發模式（F5）

若要進行開發，請使用 VSCode 的內建偵錯功能：

在 VSCode 中按 `F5`（或前往 **執行** → **開始偵錯**）。這將在執行 Qoo Code 擴充功能的新 VSCode 視窗中開啟。

- webview 建置完成後，執行 **Developer: Reload Webviews** 以查看變更。
- 對核心擴充功能的變更也將自動熱重載。

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
