# Windows 代码签名（SignPath Foundation）

本仓库的 Windows 便携版 exe 通过 [SignPath Foundation](https://signpath.org/terms.html) 的免费开源项目签名计划签名。签名请求由 GitHub Actions 提交，签名后的 exe 由工作流重新打包并发布到 GitHub Releases。

计划中的公开仓库地址：<https://github.com/huihuangtiankong/yanxi-calendar>。

> **当前状态**：签名流程和仓库配置已经接好，还需要完成 SignPath 申请和下列一次性配置。在申请获批前，发布物仍是未签名构建。

## 结果与限制

- 免费，但证书签发给 **SignPath Foundation**，因此 Windows 里显示的“发布者”是 SignPath Foundation，而不是“研习日历”或个人姓名。
- 只有本仓库在 GitHub Actions 中构建的 `研习日历.exe` 会被签名。Electron 运行时自带的 DLL、pak 等上游文件不在签名范围内，仍是未签名文件。
- SignPath Foundation 的要求包括：公开仓库、OSI 认可的开源许可证（本项目是 MIT）、不得有商业双许可、项目在活跃维护、已经发布过、下载页有功能说明。**新项目可能因为“可验证的声誉”不足被拒绝**，是否通过由 SignPath 决定。
- 每个正式版本都需要在 SignPath 中人工批准一次。
- `test-signing` 使用自签名测试证书，Windows 不信任它，只能用于测试。**不要把 test-signed 的 exe 放到公开下载里。**
- 每个签名请求必须来自 GitHub 托管的运行器，并用本仓库的源代码构建；不要在本机或其他 CI 上签正式版。

## 一次性配置

### 0. 建公开仓库并做一次初始发布

1. 在 GitHub 建一个 **public** 仓库（例如 `yanxi-calendar`），把本目录推到 `main`。
   - `release/*` 已被 `.gitignore` 忽略，但 `release/icon.ico` 被保留；构建脚本需要它。
   - 仓库根目录的 `LICENSE`、`README.md`（含 Code signing policy）、`.signpath/` 和 `.github/workflows/` 都要提交。
2. 打开 GitHub 账号的两步验证（SignPath 要求仓库成员使用 MFA）。
3. 先创建一个公开的初始 Release（例如 `v1.0.0`，不要设为 draft），附上当前未签名的 `研习日历-Windows11便携版.zip`、`研习日历-单文件版.html` 和 `yanxi-calendar-single.html`。
   - Release 正文至少写明功能说明和下面的 Code signing policy，可参考 [initial-release-notes.md](initial-release-notes.md)。
   - SignPath 的条件是项目“已经以要签名的形式发布”，并能在下载页看到功能说明。
   - 在还没配置 GitHub 仓库变量时，推送 `v*` tag 不会自动发布（release 工作流会跳过），初始 Release 可以在 GitHub 网页里手动建立。

### 1. 向 SignPath 申请

在 <https://signpath.org/apply> 提交申请，准备好以下信息：

- 项目名：`研习日历` / `Yanxi Calendar`
- 公开仓库 URL 和初始 Release URL
- 许可证：MIT
- 平台/类型：Windows Electron 桌面应用
- 下载页：仓库的 GitHub Releases 页面
- 项目说明：本地优先的学习日历，包含每日任务、专注计时、打卡日历、笔记、朗读和备份
- 维护者信息和联系邮箱

申请通过后，SignPath 会为一个 **SignPath 组织**提供访问权限（通常会预置测试证书和 `test-signing` 策略）。也可能会要求先提交一次测试签名请求，再把请求链接发给他们以审核来源验证。

### 2. SignPath 控制台配置

登录 <https://app.signpath.io>（同时为账号开启 MFA）。下面的 slug 必须与 GitHub 仓库变量里配置的值一致；如果 SignPath 分配了其他 slug，就按实际值修改 GitHub 变量。

1. **组织 ID**：在右上角组织页面或 *Organization → Settings* 中记录 Organization ID。
2. **项目**：新建项目，建议 slug 为 `yanxi-calendar`，Repository URL 填 GitHub 仓库地址。
3. **可信构建系统**：把预定义的 `GitHub.com` 构建系统添加到组织（如果是新的组织），并关联到本项目的 [Trusted build systems](https://docs.signpath.io/projects#trusted-build-systems) 设置。需要基于审计日志的策略时，还要安装 [SignPath GitHub App](https://github.com/apps/signpath) 并授权本仓库。
4. **CI 用户**：在 *Users and Groups* 新建一个 CI user（例如 `yanxi-calendar-ci`），生成 API token。启用 trusted build system verification 的策略不允许把交互用户设为 Submitter，因此提交签名请求要用这个 CI 用户。token 只保存到 GitHub Secret。
5. **Artifact configuration**：新建 slug 为 `windows-exe` 的配置，粘贴本仓库 [.signpath/artifact-configuration.xml](../.signpath/artifact-configuration.xml) 的内容。该配置：
   - 只接受一个名为 `研习日历.exe` 的 PE 文件（GitHub artifact 外层是 zip）；
   - 要求 ProductName 为 `研习日历`、ProductVersion 和 FileVersion 为工作流传入的 `${version}`（即 `package.json` 的版本加 `.0`）；
   - 只对该 exe 执行 Authenticode 签名。
6. **签名策略**：
   - `test-signing`：用途 Test，使用测试证书；可以不开人工批准；启用 trusted build system verification 和 origin verification；允许的分支/引用为 `refs/heads/main`。Submitters 加入 CI 用户。
   - `release-signing`：用途 Release，使用 SignPath Foundation 的生产证书（SignPath 签发后才会出现在证书列表里）；**开启人工批准**，Approvers 设为你的交互用户；启用 trusted build system verification 和 origin verification；允许的引用设为 `refs/tags/v*`；Submitters 加入 CI 用户。建议关闭 CI 用户的自批准能力。
   - 如果 SignPath 的 Origin verification 没有“允许的引用/分支”输入框，就看它显示的实际 origin 形式填；`refs/tags/v*` 用于 tag 发布，`refs/heads/main` 用于手动测试。

### 3. GitHub 仓库配置

仓库 → *Settings → Secrets and variables → Actions*：

| 类型 | 名称 | 值 |
| --- | --- | --- |
| Variable | `SIGNPATH_ORGANIZATION_ID` | SignPath 组织 ID |
| Variable | `SIGNPATH_PROJECT_SLUG` | 项目 slug（建议 `yanxi-calendar`） |
| Variable | `SIGNPATH_ARTIFACT_CONFIGURATION_SLUG` | 产物配置 slug（建议 `windows-exe`） |
| Secret | `SIGNPATH_API_TOKEN` | CI 用户的 SignPath API token |

密钥只保存在 GitHub Secret 里，不要写进仓库、issue 或日志。

## 测试签名

1. 在 GitHub 仓库进入 *Actions → Test-sign Windows executable → Run workflow*，分支选 `main`。
2. 工作流会执行 `npm ci`、构建单文件版和便携版、校验 exe 元数据、上传未签名 exe，然后向 SignPath 的 `test-signing` 提交请求。
3. 成功后可以下载 `yanxi-calendar-exe-test-signed` artifact。测试证书是自签名的，Windows 上 `Get-AuthenticodeSignature` 通常会显示不受信任（例如 `UnknownError` / `UntrustedRoot`），**只有在测试机上安装测试根证书后才会显示受信任**。这不是正式签名。
4. 如果 SignPath 需要审核来源验证，把该次 workflow run 和 Signing request 的链接发给他们。

## 正式发布

1. 修改 `package.json`（以及 `package-lock.json`）里的版本号，提交到 `main`。
2. 推送与版本号一致的 tag，例如：

   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```

3. `.github/workflows/release.yml` 会构建、上传未签名 exe，并提交 `release-signing` 请求。此时会停在等待人工批准。
4. 登录 SignPath → *Signing requests*，批准本次请求（批准人需要是该策略的 Approver）。**工作流最多等待 60 分钟**；超时或拒绝都会让本次发布失败。
5. 签名完成后工作流会：
   - 校验签名状态为 `Valid` 且签发者包含 `SignPath Foundation`；
   - 把签名后的 exe 放回便携版文件夹，重新打包 zip；
   - 生成 `SHA256SUMS.txt`；
   - 创建/更新 GitHub Release，上传便携版 zip、单文件 HTML 和校验值。

发布后可以用下面的命令验证 exe：

```powershell
Get-AuthenticodeSignature -LiteralPath "研习日历-win32-x64\研习日历.exe" |
  Format-List Status, @{Name='Signer';Expression={$_.SignerCertificate.Subject}}
```

签名只覆盖 exe；便携版能否被 Windows 11 的智能应用控制接受，还和系统策略、下载信誉等有关。签名后第一次下载仍可能看到 SmartScreen 提示，需要时间累积信誉。

## 本地构建与故障排查

- `npm run build:portable` 默认不修改 Electron 原始 exe（元数据仍是 Electron）；签名工作流会设置 `YANXI_BRAND_EXE=1` 写出 `研习日历` 的 ProductName/ProductVersion。本地可以用：

  ```powershell
  $env:YANXI_BRAND_EXE = '1'
  $env:YANXI_SIGNED_RELEASE = '1'
  npm run build:single
  npm run build:portable
  npm run verify:metadata
  ```

  `YANXI_BRAND_EXE=1` 写入项目元数据（签名所需）；`YANXI_SIGNED_RELEASE=1` 只影响便携版中 `使用说明.txt` 的措辞，工作流会设置它。本地构建不会签名；签名只发生在 SignPath 请求成功后。
- 如果 SignPath 返回 origin/branch 相关错误，检查 `release-signing` 的 Verify origin 和允许的 references 是否为 `refs/tags/v*`，并确认发布 tag 是从 `main` 推出来的。
- 如果报 `ProductName`/`ProductVersion` 不匹配，检查 package.json 的版本、tag、`YANXI_BRAND_EXE=1` 以及 artifact configuration 中的 `${version}` 是否一致。
- 如果 workflow 卡在 SignPath 步骤，登录 SignPath 查看待批准的 Signing request；批准后工作流会自动继续。超时后建议提升版本号并重新推 tag，而不是复用旧 tag。
- 如果仓库还没有配置 SignPath 变量，release 工作流会直接跳过，这是预期行为；此时只能手动发布未签名版本。

## 参考

- [SignPath Foundation 条款](https://signpath.org/terms.html)
- [SignPath GitHub 集成](https://docs.signpath.io/trusted-build-systems/github)
- [SignPath 项目管理](https://docs.signpath.io/projects)
- [SignPath Artifact Configuration 示例](https://docs.signpath.io/artifact-configuration/examples)
- [SignPath Origin Verification](https://docs.signpath.io/origin-verification/)
