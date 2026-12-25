# 研习日历

> 为公考备考而做的每日学习工作台：阅读、计时、打卡、笔记，安静地陪你走完每一天。

研习日历是一套本地优先的学习日历应用。它把「今日任务 + 专注计时 + 打卡日历 + 学习笔记 + 自动朗读 + 备份迁移」放在同一个界面里，默认全屏启动，支持 Windows 11 和鸿蒙 7 手机/平板浏览器，也可以安装为 PWA。

![桌面端今日学习](docs/screenshots/desktop-today.png)

## 功能一览

| 需求 | 实现 |
| --- | --- |
| 完成任务后打卡，右侧日历显示打卡日期 | 当天所有任务完成后解锁「今日打卡」，每天只能打卡一次；日历默认在右侧，已打卡日期用绿色圆形标记，同时保留连续打卡、当月打卡、累计打卡统计 |
| 打开默认全屏，学习链接在应用内展示 | Windows 桌面版默认全屏启动，链接在内置浏览器窗口中打开；网页/PWA 版使用应用内嵌浏览层。桌面版内置浏览器不受网站 `X-Frame-Options` 限制 |
| 点击任务开始计时，到时提醒 | 每个任务有独立目标时长；开始学习即计时，支持暂停/继续；达到目标后弹出「已完成学习」，播放提示音并发送系统通知，同时自动将任务记为完成 |
| 八类默认学习任务 | 阅读半月谈新闻、观看新闻联播、阅读人民日报、学习新华时评、学习人民时评、面试题目学习、申论学习、笔试题学习 |
| 新建/编辑任务 | 可设置任务名称、时长（1–480 分钟）、分类、学习方式（网址学习 / 书本学习）、跳转链接或书本名称；支持删除 |
| 调整 UI 布局 | 可切换日历在左/右侧、调整日历宽度、切换舒展/标准/紧凑密度、收起侧边导航；布局随备份一起迁移 |
| 适配 Windows 11 与鸿蒙 7 | Windows 11：Electron 37 便携桌面版；鸿蒙 7：响应式网页 + PWA + 单文件离线版；布局覆盖 320–1600px |
| 学习笔记与自动朗读 | 笔记支持标题、正文、自动保存、搜索、删除；连续朗读会读完一篇自动接下一篇，支持暂停、继续、上一篇、下一篇、语速和停止 |
| 备份，方便电脑和手机一致 | 导出/导入 JSON 备份文件；压缩备份码，可复制到微信/便签；导入支持「合并导入」和「覆盖导入」 |

## 界面预览

| 学习笔记与自动朗读 | 数据与设置 |
| --- | --- |
| ![笔记](docs/screenshots/desktop-notes.png) | ![数据](docs/screenshots/desktop-data.png) |

| 打卡成功 | 应用内浏览器与完成提醒 |
| --- | --- |
| ![打卡](docs/screenshots/desktop-checkin.png) | ![内置浏览器](docs/screenshots/desktop-browser.png) |

| 鸿蒙手机今日学习（390px） | 鸿蒙手机笔记与朗读（390px） |
| --- | --- |
| ![手机今日](docs/screenshots/mobile-today.png) | ![手机笔记](docs/screenshots/mobile-notes.png) |

更多截图见 [docs/screenshots](docs/screenshots/)。

## 快速开始

### Windows 11

1. 从 [Releases](../../releases/latest) 下载 `研习日历-Windows11便携版.zip` 并完整解压（本地构建时文件位于 `release/`）。压缩包内同时附带一份 `研习日历-单文件版.html` 作为无法运行 exe 时的应急入口。
2. 双击 `研习日历.exe`。窗口默认全屏启动；按 `F11` 或点击页面右上角的全屏按钮可切换。
3. 第一次打开会自带 8 个默认学习任务；直接点击任务右侧的「开始学习」即可。

桌面版使用 Electron 37（Chromium 138）便携运行时，不要求安装 Node.js 或其他依赖。应用内浏览器窗口顶部有后退、前进、刷新、外部浏览器、全屏和「返回研习日历」按钮。

> GitHub Releases 中的 Windows 便携版 exe 由本仓库的 GitHub Actions 构建，并通过 SignPath Foundation 免费代码签名（见 [Code signing policy](#code-signing-policy)）。签名申请尚未完成时的版本，以及本地自行构建的 exe 仍未签名。Windows 首次运行时仍可能显示 SmartScreen 提示（信誉需要累积）；如果确认来源是自己/朋友提供的文件，可选择「更多信息 → 仍要运行」。如果点击后仍无法启动，请继续看下面的「如果 Windows 阻止启动」。

### 如果 Windows 阻止启动

Windows 11 的提示不只一种，处理方式也不同。请按顺序尝试：

1. **确保完整解压**：不要只复制 `研习日历.exe`，也不要在压缩包预览窗口里直接双击。`研习日历.exe`、`resources` 文件夹和其他文件必须在同一个文件夹内。
2. **解除下载锁定**：右键压缩包 → 属性 → 常规 → 勾选「解除锁定」→ 应用，然后重新解压。或者解压后对文件夹执行 `Get-ChildItem -Recurse | Unblock-File`。
3. **检查智能应用控制**：打开 Windows 安全中心 → 应用和浏览器控制 → 智能应用控制。若显示「开」，Windows 可能直接禁止启动未签名程序，而且这里通常没有「仍要运行」的例外选项。可以选择：
   - **推荐**：先双击本文件夹内的 `研习日历-单文件版.html`，用 Edge 打开使用；具体网页若禁止被嵌入，会显示外部打开提示。
   - 如果希望它看起来像一个独立应用窗口，可以右键桌面空白处 → 新建 → 快捷方式，把目标设为（把路径换成你实际存放 HTML 的文件夹）：

     ```text
     "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --app="file:///C:/StudyCalendar/研习日历-单文件版.html" --start-fullscreen
     ```

     快捷方式名称设为「研习日历」。这样启动的是微软签名的 Edge 窗口，不需要运行未签名的 exe。
   - 如果确实需要桌面版，可以在确认来源可信后关闭智能应用控制，再运行 `研习日历.exe`。关闭后通常需要重装或重置 Windows 才能重新开启。
4. **检查杀毒软件隔离**：Windows 安全中心 → 病毒和威胁防护 → 保护历史，确认 `研习日历.exe` 是否被隔离。只有在确认文件来源可信时，才还原或添加排除项。
5. **检查 S 模式**：设置 → 系统 → 关于，查看 Windows 版本是否为 S 模式。S 模式不能运行普通 exe，需要在 Microsoft Store 中退出 S 模式（不可逆）。
6. 如果仍未解决，请提供**弹窗原文截图**以及第 3 步中智能应用控制的当前状态；不同拦截来源（SmartScreen / 智能应用控制 / 杀毒软件 / 应用控制策略）需要不同处理。

参考：[Microsoft Q&A：智能应用控制与未签名应用](https://learn.microsoft.com/en-us/answers/questions/6063687/smart-app-control-and-smart-screen-are-not-blockin)、[Microsoft Q&A：智能应用控制只能关闭或使用受信任应用](https://learn.microsoft.com/en-us/answers/questions/5913253/how-to-bypass-smart-ap-control-to-run-a-batch-file)。

### 鸿蒙 7 / 手机 / 平板

有两种使用方式：

1. **单文件版（最省事）**：把 `release/研习日历-单文件版.html` 发到手机，用系统浏览器打开。文件自带全部样式、脚本和图标，不依赖电脑，也不需要联网。建议打开后使用浏览器菜单里的「添加到桌面」。（为方便在不支持中文文件名的系统中传输，同一份内容也保存为 `release/yanxi-calendar-single.html`。）
2. **PWA 版（体验更完整）**：将 `app/` 目录放到任意 HTTPS 静态托管（GitHub Pages、Cloudflare Pages、对象存储静态站点等），用鸿蒙系统浏览器打开并按提示「添加到桌面」。清单已设置 `display: fullscreen`、离线缓存与 192/384/512 图标。

局域网测试可以在电脑上执行 `npm run serve`，按终端提示的地址让同一 Wi-Fi 下的手机访问。注意：局域网 HTTP 可以浏览，但浏览器通常只在 HTTPS 或 localhost 下允许安装 PWA 和注册 Service Worker。

> 鸿蒙端交付的是标准的响应式 Web App / PWA，未打包成 `.hap` 原生工程；因此不需要 DevEco Studio 或签名配置即可使用。若后续需要上架华为应用市场，可以把 `app/` 目录作为本地 H5 资源嵌入 ArkWeb 容器。

### 浏览器直接访问（开发/局域网）

```bash
npm install
npm run serve
# 打开终端输出的 http://localhost:8787/
```

## 学习任务与计时规则

- 默认任务及目标时长：半月谈新闻 20 分钟、新闻联播 30 分钟、人民日报 20 分钟、新华时评 15 分钟、人民时评 15 分钟、面试题目 30 分钟、申论 45 分钟、笔试题 45 分钟。均可修改。
- 点击「开始学习」：目标时长从 0 开始累计；网址学习会同时打开应用内网页，书本学习只计时。
- 计时支持暂停、继续、结束和任务间切换。任务未完成时，已累计的时长会保留；之后点击「继续学习」接着计时。
- 达到目标时长会自动完成任务并弹出「已完成学习」。任务结束后，也可手动勾选完成，用于没有使用计时器的学习场景。
- 全部任务完成后，右侧日历的打卡按钮才会解锁；同一天只能打卡一次。若之后取消某个任务的完成勾选，已经获得的打卡记录不会撤销。
- 关闭或刷新应用时，正在运行的计时会自动暂停并保存在本机；重新打开后显示「已暂停」，可继续计时。应用在后台运行时计时不会暂停。
- 完成提示音默认开启，系统通知可在「数据与设置 → 偏好设置」中控制。

## 学习笔记与自动朗读

- 点击「新建笔记」创建标题和正文；输入内容会自动保存。
- 「连续朗读」会按列表顺序从第一篇开始；「从这条朗读」从当前选中的笔记开始，读完一篇后自动接着下一篇。
- 朗读使用浏览器/系统的 Web Speech API。语音与语速控制：0.8×、1.0×、1.2×、1.5×。
- 暂停后会记住当前段落，继续时从该段开始；支持直接跳上一篇/下一篇。
- 如果当前设备没有中文语音、没有音频输出设备或浏览器不支持 Web Speech，应用会提示「无法使用语音朗读」，不会误报「已全部读完」。Windows 11 通常自带 Microsoft Huihui/Yaoyao/Kangkang 中文语音，可在系统设置里检查语音包。
- 语音朗读不需要联网；应用不会把笔记上传到任何服务器。

## 备份与跨设备迁移

数据保存在当前设备的本地存储中，不登录、不联网上传。要让电脑和手机数据一致，在「数据与设置 → 备份与迁移」中操作：

- **导出备份文件**：生成 `研习日历备份-YYYY-MM-DD.json`，包含任务、学习记录、打卡、笔记、布局和偏好。
- **导入备份文件**：选择另一台设备的备份文件后，可选择：
  - **合并导入**（推荐）：保留本机数据，与备份中的任务、打卡、笔记按 ID 和时间合并；本机布局和偏好保持不变。
  - **覆盖导入**：用备份完整替换本机数据，适合让两台设备完全一致。
- **复制备份码**：把整份数据压缩成一个以 `YX1:` 开头的字符串，自动复制到剪贴板，也会显示在弹窗里供手动复制。它在微信、便签、邮件里传递比文件更轻量。
- **使用备份码恢复**：粘贴备份码后同样可以选择合并或覆盖。
- 备份数据不包含正在运行的倒计时；应用关闭时计时会自动暂停，进度已保存在本机。

### Windows 数据位置

`%APPDATA%\YanxiCalendar`

- 删除/重装应用前先导出备份。
- 不要直接手动改这个目录下的 LevelDB 文件；使用应用内的导入/导出即可。
- 应用本体、Electron 运行时和本地数据互相独立；替换新版便携文件夹不会清除 `%APPDATA%` 里的数据。

## 布局与适配

- **桌面端**：左侧导航 + 任务区 + 右侧日历；三栏在宽度不足时自动把侧边栏收为图标栏，更窄时把日历移到任务下方。
- **布局抽屉**（右上角滑块图标或「数据与设置」里的入口）：
  - 日历在右侧 / 左侧
  - 日历宽度 300–460px
  - 界面密度：舒展 / 标准 / 紧凑
  - 收起侧边导航
  - 一键恢复默认布局
- **手机端（≤900px）**：底部导航、单列任务、日历在任务下方、笔记列表和编辑器互相切换、触控友好的按钮与弹窗。
- **安全区**：适配刘海/挖孔屏和手势导航条，底部导航、内嵌网页层和主内容都避让系统安全区。
- 页面在 320、360、414、640、768、900、1024、1280、1600px 宽度下会进行横向溢出检查（见测试脚本）。

## 内置浏览器的边界说明

这是 Web 平台本身的限制，需要知道：

- **Windows 桌面版**使用 Electron 的独立 WebView 窗口打开学习链接，站点页面不会因为 `X-Frame-Options` 被拒绝，适合打开政府网站、新闻网站、视频专题页等。
- **浏览器/PWA 版**使用同页内嵌 `iframe` 打开链接。大多数常见的新闻网站可以内嵌，但少数网站（例如半月谈 `banyuetan.org`）会使用 `X-Frame-Options` 或 `Content-Security-Policy: frame-ancestors` 明确禁止被嵌入。对于已知会被拒绝的站点，应用会直接显示说明和「在新窗口打开」按钮，而不会显示空白页面；未知站点如果空白，可以使用浏览器层底部/右上角的「在新窗口打开 / 外部打开」。计时不受关闭网页层的影响。
- 通过 HTTPS 部署 PWA 时，浏览器会阻止内嵌 HTTP 页面；这类链接同样会进入回退提示。Windows 桌面版和本机 `http://localhost` 不受这个限制。

## 项目结构

```text
study-calendar/
├─ app/                     网页/PWA 源文件
│  ├─ index.html            主界面、弹窗、内嵌网页层、SVG 图标
│  ├─ styles.css            响应式主题与布局
│  ├─ app.js                任务/计时/打卡/日历/笔记/TTS/备份/布局
│  ├─ browser.html/css/js   Electron 应用内浏览器窗口
│  ├─ manifest.webmanifest  PWA 清单（全屏、图标、快捷方式）
│  ├─ sw.js                 Service Worker 离线缓存
│  └─ icons/                应用图标与 favicon
├─ main.js                  Electron 主进程（全屏、内置浏览器、通知、备份对话框）
├─ preload.js               主窗口安全桥接
├─ browser-preload.js       应用内浏览器窗口安全桥接
├─ scripts/                 构建、图标生成、测试与演示截图脚本
├─ docs/screenshots/        README 使用的截图
├─ release/                 便携版、单文件版与打包产物
├─ package.json
└─ README.md
```

## 开发与测试

环境：Node.js 20+（本项目在 Node 24 下验证）、Electron 37.2.6、Playwright Core（仅测试使用）。

```bash
npm install                 # 安装 Electron 与测试依赖
npm start                   # 开发模式启动桌面版（默认全屏）
npm run start:windowed      # 以窗口模式启动，方便调试
npm run serve               # 启动局域网网页版
npm run build:single        # 生成 release/研习日历-单文件版.html
npm run build:portable      # 生成 release/研习日历-win32-x64/
npm run make:icons          # 重新生成图标（需要 Python + Pillow）
```

测试脚本（Windows 上默认使用本机 Edge，部分需要浏览器/桌面自动化权限）：

```bash
npm run test:core           # 任务、计时、打卡、应用内网页、布局
npm run test:notes          # 笔记、自动朗读、跨篇连读、暂停恢复、删除
npm run test:backup         # 导出文件、备份码、合并/覆盖导入、非法备份
npm run test:iframe         # 浏览器版内嵌浏览与回退
npm run test:pwa            # Manifest、Service Worker、断网启动
npm run test:mobile         # 390px 手机视口交互与溢出
npm run test:responsive     # 320–1600px 横向溢出检查
npm run test:single         # 单文件版：离线启动、任务持久化、备份码
npm run test:electron       # 桌面版：内置浏览器、网页跳转、完成提醒、备份保存、全屏
npm run test:electron-timer # 桌面版：浏览器打开时计时完成不丢提醒
npm run test:packaged       # 启动已打包的便携版 exe 做一次快速检查
```

本次交付前全部测试通过：核心 9 项、笔记 6 项、备份 6 项、内嵌浏览 2 项、PWA 3 项、手机 6 项、响应式 9 个宽度、单文件版 3 项、桌面版 7 项、桌面计时 5 项、打包版启动检查 1 项。验证过程中，桌面版默认启动全屏、应用内 WebView 打开本地网页并跳转、计时在 WebView 打开期间完成、备份文件写出到磁盘等路径都已实际运行。

## 数据格式与版本

- 本地状态通过 `localStorage` 持久化，键名为 `yanxi-calendar-v1`；计时器状态键名为 `yanxi-calendar-timer-v1`。
- 备份顶层包含 `app: "yanxi-calendar"`、`version: 1`、`exportedAt` 和 `data`；`data` 中保存 `tasks`、`records`、`checkins`、`notes`、`settings` 和 `meta`。
- 任务/笔记删除会保留一个带时间戳的删除标记，以便「合并导入」时正确传播较新的删除操作。
- 版本升级时保留 `schema` 字段，便于未来迁移。

## 已知限制与说明

- **没有自动云同步**：为了防止无账号、无服务器带来的隐私和稳定性问题，跨设备同步采用「文件/备份码」手动迁移。应用不发送遥测数据。
- **Web Speech 可用性**：自动朗读依赖系统/浏览器语音引擎。桌面版已验证能枚举到中文语音；在没有音频输出设备或缺少中文语音包的机器上，语音引擎会失败，应用会显示明确提示。
- **HarmonyOS 形态**：交付标准 PWA + 单文件 H5，不包含需要 DevEco Studio 的 `.hap` 工程；没有在真实鸿蒙 7 手机上运行过本仓库自动化测试，只做了 390px 手机视口、UA 和 PWA/离线路径验证。若需要原生应用市场上架，建议用 ArkWeb 容器封装 `app/` 资源并补充原生权限配置。
- **内置网页的可访问性**：浏览器版对少数禁止嵌入的网站不能强行嵌入，这是浏览器安全模型决定的；请使用回退按钮或 Windows 桌面版。
- **便携版代码签名与系统策略**：GitHub Release 中的正式 Windows 版 exe 通过 SignPath Foundation 免费签名；Electron 运行时自带的 DLL 等第三方文件不在签名范围内。签名申请或发布构建尚未就绪时，仍可能被 SmartScreen / Windows 11「智能应用控制」拦截，此时请使用单文件网页版，或在确认风险后关闭智能应用控制。申请与发布流程见 [docs/SIGNPATH.md](docs/SIGNPATH.md)。
- **单文件版**：没有 Service Worker 与 PWA 安装清单；适合直接把 HTML 发到手机离线使用。数据仍按浏览器对本地文件的存储策略保存在打开它的浏览器中，清除站点数据会导致丢失，建议定期导出备份。

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

- Committers and reviewers: [@huihuangtiankong](https://github.com/huihuangtiankong) (repository owner).
- Approvers: [@huihuangtiankong](https://github.com/huihuangtiankong) (repository owner).
- Privacy policy: This program will not transfer any information to any other networked systems unless specifically requested by the user or the person installing or operating it. Study data stays on the local device; network access only happens for web pages the user explicitly opens in the built-in browser.

Only the application executable `研习日历.exe` built by GitHub Actions from this repository is signed. Upstream Electron runtime files included in the portable folder (DLLs, pak files, etc.) are not covered by this signature. Setup and operating instructions are in [docs/SIGNPATH.md](docs/SIGNPATH.md); the SignPath artifact configuration is kept in `.signpath/artifact-configuration.xml`.

## 许可

MIT License，见 [LICENSE](LICENSE)。界面与文档为本项目原创；内置的 Electron 运行时遵循其自身许可，随便携版一同保留了 `LICENSES.chromium.html` 和 `LICENSE.txt`。
