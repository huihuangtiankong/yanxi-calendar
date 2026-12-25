import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const releaseDir = path.join(root, 'release');
const target = path.join(releaseDir, '研习日历-win32-x64');
const electronDist = path.join(root, 'node_modules', 'electron', 'dist');
const exeName = '研习日历.exe';
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const versionParts = version.split('-')[0].split('.');
while (versionParts.length < 4) versionParts.push('0');
const fileVersion = versionParts.slice(0, 4).join('.');
const signedRelease = process.env.YANXI_SIGNED_RELEASE === '1';

if (!fs.existsSync(electronDist)) throw new Error('未找到 Electron 运行时，请先安装依赖。');
fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
fs.mkdirSync(path.join(target, 'resources'), { recursive: true });

// 1. Electron runtime files.
for (const entry of fs.readdirSync(electronDist)) {
  const source = path.join(electronDist, entry);
  if (entry === 'resources') continue;
  fs.cpSync(source, path.join(target, entry), { recursive: true });
}
fs.renameSync(path.join(target, 'electron.exe'), path.join(target, exeName));

// 1b. Optional executable branding (icon + version metadata). The default
// build deliberately keeps Electron's executable byte-for-byte untouched:
// some Windows 11 security setups (Smart App Control / reputation systems)
// are much more likely to allow the well-known original runtime than an
// unsigned binary whose PE resources were rewritten. Set YANXI_BRAND_EXE=1
// for builds that will be code-signed; SignPath requires the signed file to
// carry this project's ProductName and ProductVersion metadata.
if (process.env.YANXI_BRAND_EXE === '1') try {
  const PELibrary = await import('pe-library');
  const ResEdit = await import('resedit');
  const exePath = path.join(target, exeName);
  const exeData = fs.readFileSync(exePath);
  const exe = PELibrary.NtExecutable.from(exeData, { ignoreCert: true });
  const resources = PELibrary.NtExecutableResource.from(exe);
  const iconFile = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(releaseDir, 'icon.ico')));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(resources.entries, 1, 1033, iconFile.icons.map((item) => item.data));
  const versionInfo = ResEdit.Resource.VersionInfo.fromEntries(resources.entries)[0];
  if (versionInfo) {
    versionInfo.setFileVersion(fileVersion, 1033);
    versionInfo.setProductVersion(fileVersion, 1033);
    versionInfo.setStringValues(
      { lang: 1033, codepage: 1200 },
      {
        CompanyName: 'Yanxi Calendar',
        FileDescription: '研习日历 · 学习计划与打卡',
        FileVersion: fileVersion,
        InternalName: '研习日历',
        LegalCopyright: 'Copyright (C) 2026 Yanxi Calendar contributors. Electron is licensed under MIT.',
        OriginalFilename: exeName,
        ProductName: '研习日历',
        ProductVersion: fileVersion,
      }
    );
    versionInfo.outputToResourceEntries(resources.entries);
  }
  resources.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('branded executable icon and version info');
} catch (error) {
  console.warn('executable branding skipped:', error && error.message ? error.message : error);
}

// 2. Application resources. The packaged app only needs its own files; no
//    node_modules are required at runtime.
const appDir = path.join(target, 'resources', 'app');
fs.mkdirSync(appDir, { recursive: true });
fs.cpSync(path.join(root, 'app'), path.join(appDir, 'app'), { recursive: true });
for (const file of ['main.js', 'preload.js', 'browser-preload.js']) {
  fs.copyFileSync(path.join(root, file), path.join(appDir, file));
}
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  JSON.stringify({
    name: 'yanxi-calendar',
    productName: '研习日历',
    version,
    description: '研习日历：学习计划、专注计时、打卡、笔记与备份。',
    main: 'main.js',
    private: true,
    license: 'MIT',
  }, null, 2),
  'utf8'
);
const defaultApp = path.join(target, 'resources', 'default_app.asar');
if (fs.existsSync(defaultApp)) fs.rmSync(defaultApp);

// 3. A custom icon used by shortcuts / file association dialogs.
fs.copyFileSync(path.join(releaseDir, 'icon.ico'), path.join(target, '研习日历.ico'));
if (fs.existsSync(path.join(root, 'LICENSE'))) fs.copyFileSync(path.join(root, 'LICENSE'), path.join(target, 'LICENSE.txt'));
const singleFile = path.join(releaseDir, '研习日历-单文件版.html');
if (fs.existsSync(singleFile)) {
  fs.copyFileSync(singleFile, path.join(target, '研习日历-单文件版.html'));
} else {
  console.warn('single-file fallback not found in release; run build:single first');
}

const notes = `研习日历 ${version}（Windows 11 便携版）

启动
  双击“研习日历.exe”。窗口默认全屏启动。
  按 F11 或点击页面右上角的全屏按钮可切换全屏/窗口模式。

使用
  1. 点击任一任务的“开始学习”开始计时；网页类任务会在应用内浏览器中打开。
  2. 达到设定时长后会弹出“已完成学习”，并自动将该任务记为完成。
  3. 当天所有任务完成后，在右侧日历点击“今日打卡”。
  4. “学习笔记”支持标题、正文、自动保存和连续朗读（读完一篇自动下一篇）。
  5. “数据与设置”可导出备份文件、复制备份码，也能在另一台设备导入。

数据位置
  %APPDATA%\\YanxiCalendar
  卸载/迁移前请先导出备份。应用不联网上传数据。

如果 Windows 阻止启动
  1. 请先把压缩包完整解压。必须保留 exe 旁边的 resources 文件夹，
     不要只把 exe 单独复制到桌面，也不要在压缩包预览里直接双击。
  2. 右键压缩包 -> 属性 -> 常规 -> 勾选“解除锁定” -> 应用，再重新解压。
  3. 若仍被 Smart App Control（智能应用控制）或安全软件拦截：
     ${signedRelease
       ? `本正式发布版由 SignPath Foundation 免费签名，但系统策略或签名声誉
     仍可能导致拦截。此时可以直接双击本文件夹里的“研习日历-单文件版.html”，
     用 Edge 打开使用。`
       : `本程序是未购买代码签名的独立程序，Windows 可能不允许运行。此时可以
     直接双击本文件夹里的“研习日历-单文件版.html”，用 Edge 打开使用，
     也可以右键该 HTML -> 打开方式 -> Microsoft Edge。`}
  4. “智能应用控制”位于 Windows 安全中心 -> 应用和浏览器控制。
     它一旦拦截未签名程序通常没有“仍要运行”的例外；关闭它需要谨慎，
     且可能无法在不重装系统的情况下重新开启。

浏览器内网页
  在应用内浏览器中，网页顶部有“外部浏览器”和“返回研习日历”按钮。
  关闭浏览器窗口会回到学习日历；计时会继续进行。

提示
  自动朗读使用系统语音。如果提示设备无法朗读，请检查 Windows 的“设置 > 时间和语言 > 语音”中的中文语音包和声音输出设备。
`;
fs.writeFileSync(path.join(target, '使用说明.txt'), '\uFEFF' + notes, 'utf8');

const size = (dir) => {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? size(full) : fs.statSync(full).size;
  }
  return total;
};
console.log(`portable build written: ${target}`);
console.log(`size: ${(size(target) / 1024 / 1024).toFixed(1)} MB`);
