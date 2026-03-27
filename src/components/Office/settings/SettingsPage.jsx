import OfficeSettings from '@/components/Office/settings/OfficeSettings'
import styles from './SettingsPage.module.css'

export default function SettingsPage() {
  return (
    <div className={styles.mainContent}>
      <OfficeSettings />
    </div>
  )
}
