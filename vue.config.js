const path = require('path');

// Base path: la radice ('/') per la VM; GitHub Pages senza dominio personalizzato la imposta
// a '/marco-m-netflix/' con la variabile PAGES_BASE_PATH nel workflow.
const PAGES_BASE_PATH = process.env.PAGES_BASE_PATH || '/';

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
