'use client';

import { useRouter } from 'next/navigation';
import Header from '@/components/common/Header';
import { useTranslations } from 'next-intl';
import styles from './ProfileHeader.module.css'

export default function ProfileHeader() {
  const router = useRouter();
  const t = useTranslations('profile');
  
  // Кнопка "Назад" всегда возвращает на /office, а не использует историю браузера
  const handleBack = () => {
    router.push('/office');
  };

  return (
    <Header
      leftContent={
        <button onClick={handleBack} className={styles.backButton}>
          ← {t('back')}
        </button>
      }
    />
  );
}
