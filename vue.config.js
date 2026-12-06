const path = require('path');

// GitHub Pages serve il progetto sotto /<nome-repository>/ (nessun dominio personalizzato).
// In sviluppo (`npm run serve`) resta la radice.
const PAGES_BASE_PATH = '/marco-m-netflix/';

module.exports = {
  publicPath: process.env.NODE_ENV === 'production' ? PAGES_BASE_PATH : '/',
  configureWebpack: {
    resolve: {
      alias: {
        // testi in 5 lingue, fuori da src
        '@locales': path.resolve(__dirname, 'locales'),
      },
    },
    module: {
      rules: [
        // Your custom rules
      ],
    },
    plugins: [
      // Your custom plugins
    ],
  },
};
