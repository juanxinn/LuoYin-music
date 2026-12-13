<template>
  <dt id="webdav_backup">{{ $t('setting__webdav_backup') }}</dt>
  <dd>
    <section :class="$style.card">
      <h3>备份到自己的 WebDAV</h3>
      <p>把全部歌单与设置上传到坚果云、Nextcloud 等任意 WebDAV 服务；换设备或重装后在这里手动恢复。账号密码只保存在本机安全存储中。</p>
      <div :class="$style.row">
        <input v-model.trim="config.url" :class="$style.input" type="url" :disabled="busy" autocomplete="off" placeholder="https://dav.example.com/dav" aria-label="WebDAV 地址">
      </div>
      <div :class="$style.row">
        <input v-model.trim="config.username" :class="$style.input" :disabled="busy" autocomplete="username" placeholder="用户名" aria-label="WebDAV 用户名">
        <input v-model="config.password" :class="$style.input" :type="showPassword ? 'text' : 'password'" :disabled="busy" autocomplete="current-password" :placeholder="info.configured ? '密码（留空表示不修改）' : '密码'" aria-label="WebDAV 密码">
        <base-btn min :disabled="busy" @click="showPassword = !showPassword">{{ showPassword ? '隐藏' : '显示' }}</base-btn>
      </div>
      <div :class="$style.row">
        <input v-model.trim="config.path" :class="$style.input" :disabled="busy" autocomplete="off" placeholder="备份目录，例如 /QMusic" aria-label="WebDAV 备份目录">
      </div>
      <div :class="$style.row">
        <base-btn min :disabled="busy" @click="save(true)">保存并测试连接</base-btn>
        <base-btn min :disabled="busy || !info.configured" @click="test()">测试连接</base-btn>
      </div>
      <p v-if="info.lastUploadAt" :class="$style.meta">上次上传：{{ formatTime(info.lastUploadAt) }} · {{ formatSize(info.lastUploadSize) }}</p>
      <div :class="$style.row">
        <base-btn min :disabled="busy || !info.configured" @click="upload()">上传备份</base-btn>
        <base-btn min :disabled="busy || !info.configured" @click="restore()">从云端恢复</base-btn>
        <base-btn min :disabled="busy || !info.configured" @click="restore('qmusic-backup.json.bak')">恢复上一份</base-btn>
      </div>
      <p>恢复会用云端数据覆盖本地歌单，并写入备份中的通用设置；账号、Cookie、密钥类设置和音源脚本不会进入备份。</p>
      <p v-if="status" :class="[$style.status, statusKind == 'error' ? $style.error : null]" role="status" aria-live="polite">{{ status }}</p>
    </section>
  </dd>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { dialog } from '@renderer/plugins/Dialog'
import { downloadWebdavBackup, getWebdavBackupConfig, saveWebdavBackupConfig, testWebdavBackup, uploadWebdavBackup } from '@renderer/utils/ipc'
import { applyWebdavBackup, buildWebdavBackupPayload, readWebdavBackupSummary } from '@renderer/core/webdavBackup'

const config = reactive({ url: '', username: '', password: '', path: '/QMusic' })
const info = reactive({ configured: false, lastUploadAt: 0, lastUploadSize: 0 })
const showPassword = ref(false)
const busy = ref(false)
const status = ref('')
const statusKind = ref('info')

const formatTime = value => new Date(value).toLocaleString()
const formatSize = value => value >= 1024 * 1024 ? `${(value / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(value / 1024))} KB`

const run = async(task, message = '') => {
  if (busy.value) return
  busy.value = true
  status.value = message
  statusKind.value = 'info'
  try {
    await task()
  } catch (error) {
    statusKind.value = 'error'
    const text = error?.message || 'WebDAV 操作失败，请重试'
    status.value = text.includes('系统安全存储不可用')
      ? '当前系统不支持安全存储，无法保存 WebDAV 密码；请升级系统或换一台设备。'
      : text
  } finally {
    busy.value = false
  }
}

const applyInfo = (value) => {
  info.configured = Boolean(value?.configured)
  info.lastUploadAt = value?.lastUploadAt ?? 0
  info.lastUploadSize = value?.lastUploadSize ?? 0
  config.url = value?.url ?? ''
  config.username = value?.username ?? ''
  config.path = value?.path || '/QMusic'
}

onMounted(() => {
  void run(async() => {
    applyInfo(await getWebdavBackupConfig())
  })
})

const save = async(testAfter = false) => run(async() => {
  applyInfo(await saveWebdavBackupConfig({ ...config }))
  config.password = ''
  if (testAfter) {
    const result = await testWebdavBackup()
    status.value = result.ok ? '配置已保存，连接正常' : result.message
  } else {
    status.value = '配置已保存'
  }
})

const test = async() => run(async() => {
  const result = await testWebdavBackup()
  status.value = result.ok ? '连接正常' : result.message
})

const upload = async() => run(async() => {
  if (!await dialog.confirm({ message: '上传会使用本地歌单与设置覆盖云端备份文件，确定继续吗？', confirmButtonText: '上传', cancelButtonText: '取消' })) return
  status.value = '正在打包并上传备份…'
  const payload = await buildWebdavBackupPayload()
  const result = await uploadWebdavBackup(payload)
  info.lastUploadAt = result.uploadedAt
  info.lastUploadSize = result.size
  status.value = `备份已上传（${formatSize(result.size)}），其他设备可使用相同配置恢复。`
})

const restore = async(fileName) => run(async() => {
  status.value = fileName ? '正在读取上一份云端备份…' : '正在读取云端备份…'
  const result = await downloadWebdavBackup(fileName)
  if (!result) {
    statusKind.value = 'error'
    status.value = fileName ? '云端没有上一份备份。' : '云端还没有备份文件，请先上传一次。'
    return
  }
  const summary = readWebdavBackupSummary(result.payload)
  const time = result.lastModified ? formatTime(result.lastModified) : '未知时间'
  const confirmed = await dialog.confirm({
    message: `${fileName ? '上一份备份' : '云端备份'}创建于 ${time}，包含 ${summary.listCount} 个歌单 / ${summary.songCount} 首歌曲、${summary.settingCount} 项设置。恢复会覆盖本地歌单；如果中途出错会自动回滚到恢复前状态。确定继续吗？`,
    confirmButtonText: '恢复',
    cancelButtonText: '取消',
  })
  if (!confirmed) {
    status.value = ''
    return
  }
  status.value = '正在恢复…'
  await applyWebdavBackup(result.payload)
  status.value = '恢复完成，部分设置需要重启应用后生效。'
})
</script>

<style lang="less" module>
.card { max-width: 650px; margin: 22px 0; padding: 18px; border: 1px solid var(--q-outline); border-radius: 14px; background: var(--q-surface); }
.card h3 { font-size: 15px; margin-bottom: 10px; }
.card p { font-size: 12px; line-height: 1.7; color: var(--color-font-label); margin: 10px 0; overflow-wrap: anywhere; }
.row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; margin: 12px 0; }
.input { min-width: 0; flex: 1 1 200px; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--q-outline); background: var(--color-content-background); color: var(--color-font); }
.meta { color: var(--color-button-font); }
.status { max-width: 100%; padding: 12px 14px; box-sizing: border-box; border-radius: 10px; background: var(--color-primary-background-hover); color: var(--color-font); overflow-wrap: anywhere; }
.error { border-left: 3px solid #d45757; }
</style>
