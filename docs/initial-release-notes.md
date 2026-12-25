## 下载

- **Windows 11 便携版**：`研习日历-Windows11便携版.zip`。完整解压后运行 `研习日历.exe`。
- **单文件网页版**：`研习日历-单文件版.html`（同内容英文文件名：`yanxi-calendar-single.html`），用浏览器直接打开，无需运行 exe。

研习日历是一款本地优先的学习日历：每日任务、专注计时、打卡日历、学习笔记、自动朗读和备份迁移。数据默认只保存在本机，不发送遥测数据。

> **Windows 代码签名状态**：本版本（v1.0.0）是未签名构建。项目正在向 SignPath Foundation 申请免费的开源代码签名；签名通过后的正式版本会由 GitHub Actions 构建并签名。

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- Committers and reviewers: [@huihuangtiankong](https://github.com/huihuangtiankong).
- Approvers: [@huihuangtiankong](https://github.com/huihuangtiankong).
- Privacy policy: This program will not transfer any information to any other networked systems unless specifically requested by the user or the person installing or operating it. Study data stays on the local device; network access only happens for web pages the user explicitly opens in the built-in browser.

计划签名的范围仅限 GitHub Actions 构建的 `研习日历.exe`；Electron 运行时自带的 DLL 等上游文件不在签名范围内。
