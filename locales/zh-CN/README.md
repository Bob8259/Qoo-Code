# Qoo Code

Qoo Code is a fork of [Zoo Code](https://github.com/Zoo-Code-Org/Zoo-Code), which builds on [Roo Code](https://github.com/RooCodeInc/Roo-Code). This page retains selected translated information from Zoo Code. For the current Qoo features and setup, see the [English README](../../README.md).

## Qoo Code 能为您做什么？

- 从自然语言描述生成代码
- 使用模式进行调整：代码、架构师、提问、调试和自定义模式
- 重构和调试现有代码
- 编写和更新文档
- 回答关于您的代码库的问题
- 自动化重复性任务
- 使用 MCP 服务器

## 模式

Qoo Code 适应您的工作方式，而不是相反：

- 代码模式：日常编码、编辑和文件操作
- 架构师模式：规划系统、规范和迁移
- 提问模式：快速回答、解释和文档
- 调试模式：跟踪问题、添加日志、隔离根本原因
- 自定义模式：为您的团队或工作流程构建专门的模式

了解更多：[使用模式](https://docs.zoocode.dev/basic-usage/using-modes) • [自定义模式](https://docs.zoocode.dev/advanced-usage/custom-modes)

## 本地设置与开发

1. **克隆**仓库：

```sh
git clone https://github.com/Bob8259/Qoo-Code.git
```

2. **安装依赖项**:

```sh
pnpm install
```

3. **运行扩展程序**:

有几种方法可以运行 Qoo Code 扩展程序：

### 开发模式（F5）

对于积极开发，请使用 VSCode 的内置调试功能：

在 VSCode 中按 `F5`（或转到 **Run** → **Start Debugging**）。这将在运行 Qoo Code 扩展程序的新 VSCode 窗口中打开。

- webview 构建完成后，运行 **Developer: Reload Webviews** 以查看更改。
- 对核心扩展程序的更改也会自动热重载。

## License

[Apache 2.0 © 2026 Qoo Code](../../LICENSE)
