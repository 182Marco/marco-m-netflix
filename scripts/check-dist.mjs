// Controlli sul build di produzione, prima della pubblicazione su GitHub Pages.
// Nessuna dipendenza: solo Node e la cartella dist/.
//   node scripts/check-dist.mjs [cartella] [--base /marco-m-netflix/] [--api https://...]
// Esce con codice 1 al primo controllo fallito, con il motivo (mai il contenuto dei file).

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const dir = args[0] && !args[0].startsWith('--') ? args[0] : 'dist';
const base = option('--base', '/marco-m-netflix/');
const api = option('--api', '');

const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};

const walk = (path) =>
  statSync(path).isDirectory()
    ? readdirSync(path).flatMap((name) => walk(join(path, name)))
    : [path];

const files = walk(dir);
const text = (file) => readFileSync(file, 'utf8');
const html = files
  .filter((f) => f.endsWith('index.html'))
  .map(text)
  .join('\n');
const code = files
  .filter((f) => ['.js', '.css', '.html'].includes(extname(f)))
  .map(text)
  .join('\n');

check(html.length > 0, 'index.html mancante in ' + dir);
check(
  html.includes(`${base}js/`) || html.includes(`${base}css/`),
  `gli asset non usano il base path ${base}`,
);
check(
  !/(src|href)="\/(js|css|img|favicon)/.test(html),
  'riferimenti assoluti alla radice trovati in index.html',
);
check(
  !/api_key=|VUE_APP_TMDB|TMDB_API_KEY/i.test(code),
  'chiave o nome della chiave TMDb nel bundle',
);
check(
  !code.includes('localhost:8000'),
  'URL di sviluppo (localhost:8000) nel bundle di produzione',
);
if (api) {
  check(
    api.startsWith('https://'),
    '--api deve essere HTTPS (contenuto misto da GitHub Pages)',
  );
  check(code.includes(api), 'URL del backend non presente nel bundle');
}

if (failures.length) {
  console.error('check-dist: FALLITO');
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log(
  `check-dist: OK (${files.length} file in ${dir}, base ${base}${
    api ? ', API ' + api : ''
  })`,
);
