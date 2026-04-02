import OverviewContent from '@/components/Office/overview/OverviewContent'
import SectionContainer from '@/components/Office/SectionContainer'

export default function OverviewPage() {
  return (
    <div className="mainContent">
      <SectionContainer titleKey="sectionOverview">
        <OverviewContent />
      </SectionContainer>
    </div>
  )
}
