import { memo, useEffect } from 'react'
import { StyleSheet, View } from 'react-native'

import Section from '../components/Section'
import SubTitle from '../components/SubTitle'
import Button from '../components/Button'

import { useI18n } from '@/lang'
import { useVersionInfo } from '@/store/version/hook'
import Text from '@/components/common/Text'
import { checkUpdate, downloadUpdate } from '@/core/version'
import { APP_UPDATE } from '@/config/appUpdate'

const currentVer = process.versions.app
export default memo(() => {
  const t = useI18n()
  const versionInfo = useVersionInfo()

  useEffect(() => { void checkUpdate(true) }, [])

  const handleCheck = () => {
    void checkUpdate(false, true)
  }

  const title = versionInfo.isLatest ? t('version_tip_latest') : t('version_title_new')

  return (
    <Section title={t('setting_version')}>
      <SubTitle title={title}>
        <View style={styles.desc}>
          <Text size={14}>{t('version_label_latest_ver')}{versionInfo.newVersion?.version ?? APP_UPDATE.version}</Text>
          <Text size={14}>{t('version_label_current_ver')}{currentVer}</Text>
          <Text size={13} style={styles.note}>{t('version_tip_quark')}</Text>
        </View>
        <View style={styles.btn}>
          <Button style={styles.actionBtn} onPress={handleCheck}>{t('version_btn_check')}</Button>
          <Button onPress={() => { void downloadUpdate() }}>{t('version_btn_download_page')}</Button>
        </View>
      </SubTitle>
    </Section>
  )
})

const styles = StyleSheet.create({
  desc: {
    marginBottom: 8,
  },
  note: {
    marginTop: 4,
    lineHeight: 19,
  },
  btn: {
    flexDirection: 'row',
  },
  actionBtn: {
    marginRight: 10,
  },
})
