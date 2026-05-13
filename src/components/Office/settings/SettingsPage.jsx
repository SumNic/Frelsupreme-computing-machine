import OfficeSettings from '@/components/Office/settings/OfficeSettings'
import SectionContainer from '@/components/Office/SectionContainer'

export default function SettingsPage() {
  return (
    <div className="mainContent">
      <SectionContainer titleKey="sectionSettings">
        <OfficeSettings />
      </SectionContainer>
    </div>
  )
}
