## 下载

- **Windows 11 便携版**：`研习日历-Windows11便携版.zip`。完整解压后运行 `研习日历.exe`。
- **单文件网页版**：`研习日历-单文件版.html`（同内容英文文件名：`yanxi-calendar-single.html`），用浏览器直接打开，无需运行 exe。
- 文件校验值见 `SHA256SUMS.txt`。

研习日历是一款本地优先的学习日历：每日任务、专注计时、打卡日历、学习笔记、自动朗读和备份迁移。数据默认只保存在本机，不发送遥测数据。

Windows 版 `研习日历.exe` 由本仓库的 GitHub Actions 构建，并通过 SignPath Foundation 的免费开源签名计划签名。随包附带的 Electron 运行时 DLL 等上游文件不在本次签名范围内。

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- Committers and reviewers: [@huihuangtiankong](https://github.com/huihuangtiankong) (repository owner).
- Approvers: [@huihuangtiankong](https://github.com/huihuangtiankong) (repository owner).
- Privacy policy: This program will not transfer any information to any other networked systems unless specifically requested by the user or the person installing or operating it. Study data stays on the local device; network access only happens for web pages the user explicitly opens in the built-in browser.

只有 GitHub Actions 构建的 `研习日历.exe` 被签名；测试证书签名的构建不会作为正式版本发布。
