const path = require('path');

// Il sito è servito dal dominio personalizzato netflixscout.site (GitHub Pages), quindi dalla radice.
// Senza dominio personalizzato servirebbe /<nome-repository>/ (es. '/marco-m-netflix/').
const PAGES_BASE_PATH = '/';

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
