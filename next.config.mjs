// next.config.mjs
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.js');

const nextConfig = {
  // Плагины и кастомизация Webpack
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': './src',
      '@components': './src/components',
      '@messages': './src/messages',
      '@utils': './src/utils'
    };
    return config;
  },

  experimental: {
    externalDir: true
  }
};

export default withNextIntl(nextConfig);
