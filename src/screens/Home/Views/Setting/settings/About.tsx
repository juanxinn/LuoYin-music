import { memo } from 'react'
import { Image, View } from 'react-native'

import Section from '../components/Section'
// import Button from './components/Button'

import { createStyle, openUrl } from '@/utils/tools'
// import { showPactModal } from '@/navigation'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { showPactModal } from '@/core/common'
import Button from '@/components/common/Button'
import { APP_UPDATE, openUpdateDownload } from '@/config/appUpdate'
import { Q_TOUCH_HIT_SLOP } from '@/theme/ui'

const PROJECT_URL = 'https://github.com/juanxinn/LuoYin-music'

// const qqGroupUrl = 'mqqopensdkapi://bizAgent/qm/qr?url=http%3A%2F%2Fqm.qq.com%2Fcgi-bin%2Fqm%2Fqr%3Ffrom%3Dapp%26p%3Dandroid%26jump_from%3Dwebapi%26k%3Du1zyxek8roQAwic44nOkBXtG9CfbAxFw'
// const qqGroupUrl2 = 'mqqopensdkapi://bizAgent/qm/qr?url=http%3A%2F%2Fqm.qq.com%2Fcgi-bin%2Fqm%2Fqr%3Ffrom%3Dapp%26p%3Dandroid%26jump_from%3Dwebapi%26k%3D-l4kNZ2bPQAuvfCQFFhl1UoibvF5wcrQ'
// const qqGroupWebUrl = 'https://qm.qq.com/cgi-bin/qm/qr?k=jRZkyFSZ4FmUuTHA3P_RAXbbUO_Rrn5e&jump_from=webapi'
// const qqGroupWebUrl2 = 'https://qm.qq.com/cgi-bin/qm/qr?k=HPNJEfrZpBZ9T8szYWbe2d5JrAAeOt_l&jump_from=webapi'

export default memo(() => {
  const theme = useTheme()
  const t = useI18n()
  const openHomePage = () => {
    void openUrl(PROJECT_URL)
  }
  const openIssuePage = () => {
    void openUrl(`${PROJECT_URL}/issues`)
  }
  const openDownloadPage = () => {
    void openUpdateDownload()
  }
  // const openIssuesPage = () => {
  //   openUrl('https://github.com/lyswhut/lx-music-mobile/issues')
  // }
  const openPactModal = () => {
    showPactModal()
  }
  const openPartPage = () => {
    void openUrl(`${PROJECT_URL}#%E8%AE%B8%E5%8F%AF%E4%B8%8E%E5%85%8D%E8%B4%A3%E5%A3%B0%E6%98%8E`)
  }

  // const goToQQGroup = () => {
  //   openUrl(qqGroupUrl).catch(() => {
  //     void openUrl(qqGroupWebUrl)
  //   })
  // }
  // const goToQQGroup2 = () => {
  //   openUrl(qqGroupUrl2).catch(() => {
  //     void openUrl(qqGroupWebUrl2)
  //   })
  // }

  const textLinkStyle = {
    ...styles.text,
    textDecorationLine: 'underline',
    color: theme['c-primary-font'],
    // fontSize: 14,
  } as const


  return (
    <Section title={t('setting_about')}>
      <View style={styles.brand}>
        <Image source={require('../../../../../resources/images/luoyin-logo.png')} style={styles.brandLogo} resizeMode="contain" />
        <Text size={12} color={theme['c-primary-font']}>版本 {process.versions.app} · 落音 · 复刻与二改</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text} >本软件完全免费，代码已开源。开源地址：</Text>
        <Button accessibilityLabel={PROJECT_URL} hitSlop={Q_TOUCH_HIT_SLOP} style={styles.linkButton} onPress={openHomePage}>
          <Text style={textLinkStyle}>{PROJECT_URL}</Text>
        </Button>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>最新版下载地址（夸克网盘）：</Text>
        <Button accessibilityLabel="夸克网盘下载" hitSlop={Q_TOUCH_HIT_SLOP} style={styles.linkButton} onPress={openDownloadPage}>
          <Text style={textLinkStyle}>{APP_UPDATE.downloadUrl}</Text>
        </Button>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}><Text style={styles.boldText}>本软件没有客服</Text>，遇到问题可到当前项目的 GitHub </Text>
        <Button accessibilityLabel="提交 Issue" hitSlop={Q_TOUCH_HIT_SLOP} style={styles.linkButton} onPress={openIssuePage}>
          <Text style={textLinkStyle}>提交 Issue</Text>
        </Button>
        <Text style={styles.text}>。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>由于软件开发的初衷仅是为了对新技术的学习与研究，因此软件直至停止维护都将会一直保持纯净。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>目前本项目的原始发布地址<Text style={styles.boldText}>只有 GitHub</Text>，其他渠道均为第三方转载发布，可信度请自行鉴别。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}><Text style={styles.boldText}>本项目没有微信公众号之类的所谓「官方账号」，也未在小米、华为、vivo 等应用商店发布同名应用，谨防被骗！</Text></Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>若你使用过程中遇到<Text style={styles.boldText}>广告</Text>或者<Text style={styles.boldText}>引流</Text>（如需要加群、关注公众号之类才能使用或者升级）的信息，则表明你当前运行的软件是「第三方修改版」。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>若在升级新版本时提示「<Text style={styles.boldText}>签名不一致</Text>」，则表明你手机上的旧版本或者将要安装的新版本中<Text style={styles.boldText}>有一方</Text>是「<Text style={styles.boldText}>第三方修改版</Text>」。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>你已签署本软件的</Text>
        <Button accessibilityLabel="许可协议" hitSlop={Q_TOUCH_HIT_SLOP} style={styles.linkButton} onPress={openPactModal}><Text style={styles.text} color={theme['c-primary-font']}>许可协议</Text></Button>
        <Text style={styles.text}>，协议的在线版本在</Text>
        <Button accessibilityLabel="在线许可协议" hitSlop={Q_TOUCH_HIT_SLOP} style={styles.linkButton} onPress={openPartPage}><Text style={textLinkStyle}>这里</Text></Button>
        <Text style={styles.text}>。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.boldText}>开源名单</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>· <Text style={styles.boldText}>落音（复刻与二改）</Text>：欢迎页与发现页、每日推荐、雷达推荐、推荐新歌、热门歌手（QQ 音乐歌手榜）、QQ 音乐账号与歌手页、WebDAV 备份恢复、随机换批和批量详情等。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>· <Text style={styles.boldText}>Q-music</Text>（Nshpiter）：本项目上游，桌面与安卓的原始实现。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>· <Text style={styles.boldText}>LX Music Mobile</Text>（lyswhut）：更早的上游基础与音乐 SDK 实现。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>· 以及所有上游贡献者与本项目使用的开源依赖。</Text>
      </View>
      <View style={styles.part}>
        <Text style={styles.text}>落音基于 Q-music（Nshpiter）与 LX Music Mobile（lyswhut）二次开发，保留原有开源许可与署名，感谢所有上游贡献者。</Text>
      </View>
    </Section>
  )
})

const styles = createStyle({
  brand: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 16,
    gap: 8,
  },
  brandLogo: {
    width: 148,
    height: 148,
    borderRadius: 24,
  },
  part: {
    marginLeft: 15,
    marginRight: 15,
    marginBottom: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  text: {
    fontSize: 14,
    textAlignVertical: 'bottom',
  },
  boldText: {
    fontSize: 14,
    fontWeight: 'bold',
    textAlignVertical: 'bottom',
  },
  throughText: {
    fontSize: 14,
    textDecorationLine: 'line-through',
    textAlignVertical: 'bottom',
  },
  btn: {
    flexDirection: 'row',
  },
  linkButton: {
    minHeight: 32,
    paddingVertical: 4,
    justifyContent: 'center',
    borderRadius: 8,
  },
})
