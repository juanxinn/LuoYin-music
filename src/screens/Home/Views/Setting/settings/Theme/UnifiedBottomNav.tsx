import CheckBoxItem from '../../components/CheckBoxItem'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import useAdaptiveLayout from '@/utils/hooks/useAdaptiveLayout'

export default () => {
  const t = useI18n()
  const unified = useSettingValue('common.unifiedBottomNav')
  const { navigationPosition } = useAdaptiveLayout()
  if (navigationPosition != 'bottom') return null
  return (
    <CheckBoxItem
      label={t('setting_unified_bottom_nav')}
      description={t('setting_unified_bottom_nav_hint')}
      check={unified}
      onChange={value => { updateSetting({ 'common.unifiedBottomNav': value }) }}
    />
  )
}
