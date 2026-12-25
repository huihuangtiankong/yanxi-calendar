import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const versionParts = pkg.version.split('-')[0].split('.');
while (versionParts.length < 4) versionParts.push('0');
const expectedVersion = versionParts.slice(0, 4).join('.');

const exePath = path.resolve(
  process.argv[2] || path.join(root, 'release', '研习日历-win32-x64', '研习日历.exe')
);
if (!fs.existsSync(exePath)) {
  throw new Error(`未找到要检查的可执行文件：${exePath}`);
}

const PELibrary = await import('pe-library');
const ResEdit = await import('resedit');

const exe = PELibrary.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
const resources = PELibrary.NtExecutableResource.from(exe);
const versionInfo = ResEdit.Resource.VersionInfo.fromEntries(resources.entries)[0];
if (!versionInfo) {
  throw new Error('可执行文件没有版本信息资源。请以 YANXI_BRAND_EXE=1 重新构建。');
}

const strings = versionInfo.getStringValues({ lang: 1033, codepage: 1200 });
const expected = {
  ProductName: '研习日历',
  ProductVersion: expectedVersion,
  FileVersion: expectedVersion,
  OriginalFilename: '研习日历.exe'
};

const actual = {};
const failures = [];
for (const [key, value] of Object.entries(expected)) {
  actual[key] = strings[key];
  if (strings[key] !== value) {
    failures.push(`${key}: expected "${value}", got "${strings[key] ?? '(missing)'}"`);
  }
}

console.log(JSON.stringify({ file: exePath, packageVersion: pkg.version, ...actual }, null, 2));
if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
