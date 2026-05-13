import OverviewContent from '@/components/Office/overview/OverviewContent'
import SectionContainer from '@/components/Office/SectionContainer'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTranslations } from 'next-intl'
import styles from './OverviewPage.module.css'

export default function OverviewPage() {
  const t = useTranslations('sections')
  const lastOverviewFetchedAt = useOfficeStore(state => state.lastOverviewFetchedAt)
  const overviewLoadFailed = useOfficeStore(state => state.overviewLoadFailed)

  const showLoading = !lastOverviewFetchedAt && !overviewLoadFailed

  return (
    <div className="mainContent">
      <SectionContainer titleKey="sectionOverview">
        {showLoading ? (
          <p className={styles.loading}>{t('loading')}</p>
        ) : (
          <OverviewContent />
        )}
      </SectionContainer>
    </div>
  )
}
