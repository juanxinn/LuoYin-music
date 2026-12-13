import { memo } from 'react'
import { Image, StyleSheet, View } from 'react-native'

import Section from '../components/Section'

import { createStyle, openUrl } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import Text from '@/components/common/Text'
import Button from '@/components/common/Button'
import { Icon } from '@/components/common/Icon'
import { openUpdateDownload } from '@/config/appUpdate'

const PROJECT_URL = 'https://github.com/juanxinn/LuoYin-music'

const Divider = () => {
  const theme = useTheme()
  return <View style={[styles.divider, { backgroundColor: theme['q-outline'] }]} />
}

const LinkRow = ({ title, subtitle, onPress, accessibilityLabel }: {
  title: string
  subtitle: string
  onPress: () => void
  accessibilityLabel: string
}) => {
  const theme = useTheme()
  return (
    <Button accessibilityLabel={accessibilityLabel} style={styles.row} onPress={onPress}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.rowSubtitle} color={theme['q-text-secondary']} size={12} numberOfLines={1}>{subtitle}</Text>
      </View>
      <Icon accessible={false} name="chevron-right" rawSize={16} color={theme['q-text-secondary']} />
    </Button>
  )
}

const CreditRow = ({ name, detail }: { name: string, detail: string }) => {
  const theme = useTheme()
  return (
    <View style={styles.creditRow}>
      <Text style={styles.creditName}>{name}</Text>
      <Text style={styles.creditDetail} color={theme['q-text-secondary']} size={12}>{detail}</Text>
    </View>
  )
}

export default memo(() => {
  const theme = useTheme()

  const openHomePage = () => {
    void openUrl(PROJECT_URL)
  }
  const openIssuePage = () => {
    void openUrl(`${PROJECT_URL}/issues`)
  }
  const openDownloadPage = () => {
    void openUpdateDownload()
  }
  const openLicensePage = () => {
    void openUrl(`${PROJECT_URL}/blob/main/LICENSE`)
  }

  return (
    <View style={styles.page}>
      <Section>
        <View style={styles.hero}>
          <Image source={require('../../../../../resources/images/q-music.png')} style={[styles.logo, { borderColor: theme['q-outline'] }]} resizeMode="contain" />
          <Text style={styles.name} size={22}>落音</Text>
          <Text style={styles.slogan} color={theme['q-text-secondary']} size={12}>把喜欢的音乐，留在自己的播放器里。</Text>
          <View style={[styles.pill, { backgroundColor: theme['q-surface-tint'] }]}>
            <Text style={styles.pillText} color={theme['q-accent-text']} size={11}>v{process.versions.app}</Text>
          </View>
        </View>
        <Divider />
        <LinkRow title="下载最新版" subtitle="夸克网盘 · 先转存再安装" accessibilityLabel="下载最新版" onPress={openDownloadPage} />
        <Divider />
        <LinkRow title="开源仓库" subtitle="github.com/juanxinn/LuoYin-music" accessibilityLabel="打开开源仓库" onPress={openHomePage} />
        <Divider />
        <LinkRow title="问题反馈" subtitle="提交 Issue，附上系统与版本信息" accessibilityLabel="提交问题反馈" onPress={openIssuePage} />
        <Divider />
        <LinkRow title="许可协议" subtitle="Apache License 2.0" accessibilityLabel="查看许可协议" onPress={openLicensePage} />
      </Section>

      <Section title="关于落音">
        <View style={styles.body}>
          <Text style={styles.bodyText}>落音是一款免费的二次开发版本，没有广告，也不会要求加群、关注公众号或付费升级。开发初衷是学习与研究，请支持正版音乐。</Text>
          <Text style={[styles.bodyText, styles.muted]} color={theme['q-text-secondary']} size={12}>
            发布渠道只有夸克网盘和 GitHub 仓库。遇到收费、引流，或升级时提示签名不一致，说明不是本项目的安装包，请谨慎处理。
          </Text>
        </View>
      </Section>

      <Section title="开源与致谢">
        <View style={styles.credits}>
          <CreditRow name="落音" detail="欢迎页与发现页、每日推荐、雷达推荐、推荐新歌、热门歌手、QQ 音乐账号与 WebDAV 备份" />
          <Divider />
          <CreditRow name="Q-music" detail="Nshpiter · 上游桌面与安卓实现" />
          <Divider />
          <CreditRow name="LX Music Mobile" detail="lyswhut · 上游基础与音乐 SDK" />
          <Divider />
          <CreditRow name="开源依赖" detail="以及所有上游贡献者与本项目使用的开源项目" />
        </View>
      </Section>

      <Text style={styles.footer} color={theme['q-text-secondary']} size={11}>
        落音基于 Q-music（Nshpiter）与 LX Music Mobile（lyswhut）二次开发，遵循 Apache License 2.0，保留原始署名与修改说明。
      </Text>
    </View>
  )
})

const styles = createStyle({
  page: {
    paddingBottom: 16,
  },
  hero: {
    alignItems: 'center',
    paddingTop: 22,
    paddingBottom: 18,
    paddingHorizontal: 20,
  },
  logo: {
    width: 88,
    height: 88,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
  },
  name: {
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 12,
  },
  slogan: {
    marginTop: 5,
    lineHeight: 18,
    textAlign: 'center',
  },
  pill: {
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillText: {
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 0,
  },
  rowText: {
    flex: 1,
    paddingRight: 10,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 2,
  },
  rowSubtitle: {
    lineHeight: 16,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 20,
  },
  muted: {
    marginTop: 8,
    lineHeight: 18,
  },
  credits: {
    paddingTop: 2,
  },
  creditRow: {
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  creditName: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  creditDetail: {
    lineHeight: 17,
  },
  footer: {
    paddingHorizontal: 8,
    lineHeight: 17,
  },
})
