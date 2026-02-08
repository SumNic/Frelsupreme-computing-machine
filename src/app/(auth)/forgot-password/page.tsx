'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import AuthLayout from '@/components/Auth/AuthLayout';
import AuthForm, { ELoginFormFields } from '@/components/Auth/AuthForm';
import { getFormData, showAlert } from '@/shared/utils';
import { useAuthStore } from '@/shared/store/auth.store';

export default function ForgotPasswordPage() {
  const t = useTranslations();
  const router = useRouter();

  const handleRemind = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const formData = getFormData<Record<`${ELoginFormFields}`, string>>(e.currentTarget);

    if (!formData.email) {
      showAlert({ text: [t('auth.forgot.errors.emptyFields')] }, 2000);
      return;
    }

    const data = new FormData();
    data.set('u_email', formData.email);

    try {
      await useAuthStore.getState().remindPassword(data);
      showAlert(
        { text: [t('auth.forgot.success')], textBtn: t('common.close') },
        2500
      );
      setTimeout(() => router.push('/login'), 300);
    } catch (err) {
      const error = err as { message?: string | string[] };
      let errorMessage = t('auth.forgot.errors.unknown');
      if (error?.message) {
        errorMessage = Array.isArray(error.message) ? error.message[0] : error.message;
      }
      showAlert({ text: [errorMessage], textBtn: t('common.close') }, 3000);
    }
  };

  return (
    <AuthLayout
      logo={t('auth.branding')}
      title={t('auth.forgot.title')}
      subtitle={t('auth.forgot.subtitle')}
    >
      <AuthForm type="forgot" onSubmit={handleRemind} />
    </AuthLayout>
  );
}
