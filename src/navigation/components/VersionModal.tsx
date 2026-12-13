import { useMemo, useEffect, memo } from 'react'
import { BackHandler, View, ScrollView } from 'react-native'

import { compareVer } from '@/utils'

import Button from '@/components/common/Button'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { type VersionInfo } from '@/store/version/state'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useVersionInfo } from '@/store/version/hook'
import ModalContent from './ModalContent'
import ReleaseNotes from './ReleaseNotes'
import { downloadUpdate, hideModal, setIgnoreVersion } from '@/core/version'
import { saveIgnoreVersionTime } from '@/utils/data'
import { APP_UPDATE } from '@/config/appUpdate'

const VersionItem = ({ version, desc }: VersionInfo) => {
  return (
    <View style={styles.versionItem}>
      <Text style={styles.label}>v{version}</Text>
      <ReleaseNotes>{desc}</ReleaseNotes>
    </View>
  )
}

const Content = memo(({ title, newVersionInfo }: {
  title: string
  newVersionInfo: VersionInfo | null
}) => {
  const t = useI18n()

  const history = useMemo(() => {
    if (!newVersionInfo?.history) return []
    let arr = []
    for (const ver of newVersionInfo.history) {
      if (compareVer(currentVer, ver.version) < 0) arr.push(ver)
    }
    return arr
  }, [newVersionInfo])

  return (
    <View style={styles.main}>
      <Text style={styles.title}>{title}</Text>
      <ScrollView style={styles.content} keyboardShouldPersistTaps={'always'}>
        <Text style={styles.label}>{t('version_label_latest_ver')}{newVersionInfo?.version}</Text>
        <Text style={styles.label}>{t('version_label_current_ver')}{currentVer}</Text>
        {
          newVersionInfo?.desc
            ? (
                <View>
                  <Text style={styles.label}>{t('version_label_change_log')}</Text>
                  <View style={{ marginTop: 5 }}>
                    <ReleaseNotes>{newVersionInfo.desc}</ReleaseNotes>
                  </View>
                </View>
              )
            : null
        }
        {
          history.length
            ? (
                <View style={styles.history}>
                  <Text style={styles.label}>{t('version_label_history')}</Text>
                  <View style={{ marginTop: 5 }}>
                    {history.map((item, index) => <VersionItem key={index} version={item.version} desc={item.desc} />)}
                  </View>
                </View>
              )
            : null
        }
      </ScrollView>
    </View>
  )
})

const currentVer = process.versions.app
const VersionModal = ({ componentId }: { componentId: string }) => {
  const theme = useTheme()
  const t = useI18n()
  const versionInfo = useVersionInfo()
  const latestVersion = versionInfo.newVersion?.version
  const minVersion = versionInfo.newVersion?.minVersion
  // 只有低于最低支持版本才拦住用户，普通更新必须允许稍后。
  const force = Boolean(minVersion && !versionInfo.isLatest && compareVer(currentVer, minVersion) < 0)

  useEffect(() => {
    if (!force) return
    const listener = BackHandler.addEventListener('hardwareBackPress', () => true)
    return () => { listener.remove() }
  }, [force])

  const title = force
    ? `${APP_UPDATE.name} · ${t('version_title_force')}`
    : versionInfo.isLatest
      ? `${APP_UPDATE.name} · ${t('version_title_latest')}`
      : `${APP_UPDATE.name} · ${t('version_title_new')}`

  const handleLater = () => {
    if (latestVersion) {
      setIgnoreVersion(latestVersion)
      void saveIgnoreVersionTime(Date.now())
    }
    hideModal(componentId)
  }
  const handleDownload = () => {
    void downloadUpdate()
    // 强制更新时保留弹窗，安装完成前旧版本不能继续使用。
    if (!force) hideModal(componentId)
  }

  return (
    <ModalContent>
      <Content title={title} newVersionInfo={versionInfo.newVersion} />
      <Text style={styles.tip} color={theme['c-primary-font']}>{force ? t('version_tip_force') : t('version_tip_quark')}</Text>
      <View style={styles.btns}>
        {force ? null : (
          <Button style={{ ...styles.btn, backgroundColor: theme['c-button-background'] }} onPress={handleLater}>
            <Text color={theme['c-button-font']}>{t('version_btn_later')}</Text>
          </Button>
        )}
        <Button style={{ ...styles.btn, backgroundColor: theme['c-button-background'] }} onPress={handleDownload}>
          <Text color={theme['c-button-font']}>{t('version_btn_download_page')}</Text>
        </Button>
      </View>
    </ModalContent>
  )
}

const styles = createStyle({
  main: {
    flexShrink: 1,
    marginTop: 15,
    marginLeft: 15,
    marginRight: 15,
    marginBottom: 10,
  },
  content: {
    flexGrow: 0,
  },
  title: {
    fontSize: 18,
    textAlign: 'center',
    marginBottom: 15,
  },
  history: {
    marginTop: 15,
  },
  versionItem: {
    marginBottom: 10,
  },
  label: {
    fontSize: 14,
    marginBottom: 2,
  },
  tip: {
    paddingLeft: 15,
    paddingRight: 15,
    paddingBottom: 10,
    lineHeight: 19,
  },
  btns: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingBottom: 15,
    paddingLeft: 15,
  },
  btn: {
    flex: 1,
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 10,
    paddingRight: 10,
    alignItems: 'center',
    borderRadius: 4,
    marginRight: 15,
  },
})

export default VersionModal
