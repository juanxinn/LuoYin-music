#!/usr/bin/env node
/**
 * 落音发布版本同步脚本。
 * 用法：node scripts/release-luoyin.cjs 0.1.3 80
 *      node scripts/release-luoyin.cjs --check
 *
 * 同步 package.json、package-lock.json、publish/luoyin-update.json 的版本号，
 * 避免更新弹窗、设置页和安装包版本不一致。更新说明请编辑 luoyin-update.json 的 notes。
 */
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
const write = (file, data) => fs.writeFileSync(path.join(root, file), JSON.stringify(data, null, 2) + '\n')

const pkg = read('package.json')
const lock = read('package-lock.json')
const update = read('publish/luoyin-update.json')
const mobileVersion = read('publish/mobile-version.json')

const fail = message => { console.error(`✖ ${message}`); process.exit(1) }

if (process.argv[2] === '--check') {
  const errors = []
  if (pkg.version != update.version) errors.push(`package.json ${pkg.version} != luoyin-update ${update.version}`)
  if (lock.version != pkg.version) errors.push(`package-lock ${lock.version} != package.json ${pkg.version}`)
  if (lock.packages?.['']?.version != pkg.version) errors.push(`lock root ${lock.packages?.['']?.version} != ${pkg.version}`)
  if (mobileVersion.version != pkg.version) errors.push(`mobile-version ${mobileVersion.version} != ${pkg.version}`)
  if (!update.downloadUrl.startsWith('https://pan.quark.cn/s/')) errors.push('下载地址不是夸克分享链接')
  if (errors.length) fail(errors.join('\n'))
  console.log(`✓ 版本一致：v${pkg.version} (${pkg.versionCode}) -> ${update.downloadUrl}`)
  process.exit(0)
}

const version = process.argv[2]
const versionCode = Number(process.argv[3])
if (!/^\d+\.\d+\.\d+$/.test(version || '')) fail('版本号格式应为 x.y.z')
if (!Number.isInteger(versionCode) || versionCode <= pkg.versionCode) fail(`versionCode 必须是大于 ${pkg.versionCode} 的整数`)

pkg.version = version
pkg.versionCode = versionCode
lock.version = version
if (lock.packages?.['']) { lock.packages[''].version = version; lock.packages[''].versionCode = versionCode }
update.version = version
mobileVersion.version = version
mobileVersion.desc = `# 落音 ${version}\n\n${update.notes}`
mobileVersion.downloadUrl = update.downloadUrl

write('package.json', pkg)
write('package-lock.json', lock)
write('publish/luoyin-update.json', update)
write('publish/mobile-version.json', mobileVersion)

console.log(`✓ 已更新到 v${version} (${versionCode})`)
console.log('下一步：')
console.log('  1. 编辑 publish/luoyin-update.json 的 notes（更新说明）')
console.log('  2. npm run lint && npx tsc --noEmit')
console.log('  3. 构建 APK，并上传到夸克网盘')
console.log(`  4. git tag -a v${version} -m "落音 v${version}" && git push origin main --tags`)
