const asArray = (value) => (Array.isArray(value) ? value : []);
const str = (value) => (typeof value === 'string' ? value : '');
const words = (...parts) => parts.map(str).filter(Boolean).join(' ');

const ICONS = { progress: '…', info: 'i', ok: '✓', warn: '!' };

export const levelIcon = (level) => ICONS[level] || ICONS.info;

export const storyToEntry = ({ level, text }) => ({
  kind: 'story',
  level: str(level) || 'info',
  text: str(text),
});

// ---- righe per tipo di step (campi: presenters/web/<tool>/serializer.py)
// ogni chiamata HTTP di un tool, nell'ordine in cui è avvenuta: metodo e URL completo
// (path e query) cosi' come li ha inviati il backend, che maschera solo la chiave (***)
const callLine = (call) =>
  typeof call === 'string'
    ? call
    : words(call && call.method, call && call.url);

const callLines = (step) => asArray(step.calls).map(callLine);

const tmdbLines = (step) => callLines(step);

const tmdbAttributions = (step) =>
  asArray(step.attributions).map((item) => str(item.text));

const videoLine = (video) =>
  words(
    video.kind_label,
    video.title,
    '-',
    video.channel,
    video.published,
    video.url,
  );

const searchLine = (search) =>
  words(
    `${str(search.kind_label)}:`,
    `"${str(search.q)}"`,
    '-',
    search.summary,
    search.error ? `(${str(search.error)})` : '',
  );

const youtubeLines = (step) => [
  ...callLines(step),
  ...asArray(step.searches).map(searchLine),
  ...asArray(step.groups).flatMap((group) =>
    [...asArray(group.confirmed), ...asArray(group.to_verify)].map(videoLine),
  ),
  ...asArray(step.hints).map(str),
];

const dbLines = (step) =>
  asArray(step.queries).map((query) => str(query.display_sql || query.sql));

const fixed = (value) => (typeof value === 'number' ? value.toFixed(3) : '');

// Ogni numero ha la sua chiave. K largo: `similarity` (coseno 0-1). Rerank e K stretto:
// `score` (del reranker; nel rerank e' la posizione inversa, nel K stretto la
// similarity eventualmente penalizzata) e `similarity` che il film aveva nel K largo.
const chunkLine = (chunk, step = {}) => {
  const isRetrieval = step.kind === 'retrieval';
  const similarity = isRetrieval ? chunk.score : chunk.similarity;
  return words(
    chunk.title || chunk.id,
    chunk.year ? `(${str(chunk.year)})` : '',
    !isRetrieval && typeof chunk.score === 'number'
      ? `· score: ${fixed(chunk.score)}`
      : '',
    typeof similarity === 'number' ? `similarity: ${fixed(similarity)}` : '',
  );
};

const ragLines = (step) => [
  ...(step.embedded_text ? [`"${str(step.embedded_text)}"`] : []),
  ...asArray(step.chunks).map((chunk) => chunkLine(chunk, step)),
];

const labelsOf = (step) =>
  typeof step.labels === 'object' && step.labels !== null ? step.labels : {};

const wikipediaSearchLine = (search) =>
  words(
    `[${str(search.language)}]`,
    str(search.q),
    '-',
    search.summary,
    search.error ? `(${str(search.error)})` : '',
  );

const wikipediaOpenLine = (open, labels) =>
  words(
    `${str(labels.open)}:`,
    `[${str(open.language)}]`,
    str(open.title),
    '-',
    open.result,
    open.error ? `(${str(open.error)})` : '',
  );

const wikipediaPageLines = (page, labels) => [
  words(
    `[${str(page.language)}]`,
    page.title,
    page.chars ? `(${str(page.chars)})` : '',
  ),
  ...(asArray(page.sections).length
    ? [`${str(labels.sections)}: ${asArray(page.sections).map(str).join(', ')}`]
    : []),
  ...(page.omitted ? [`${page.omitted} ${str(labels.omitted)}`] : []),
  ...(asArray(page.notes).length
    ? [`${str(labels.notes)}: ${asArray(page.notes).map(str).join(', ')}`]
    : []),
];

const wikipediaLines = (step) => {
  const labels = labelsOf(step);
  const calls = callLines(step);

  return [
    ...(calls.length ? calls : [str(labels.none)]),
    ...asArray(step.searches).map(wikipediaSearchLine),
    ...asArray(step.opens).map((open) => wikipediaOpenLine(open, labels)),
    ...asArray(step.pages).flatMap((page) => wikipediaPageLines(page, labels)),
    ...asArray(step.hints).map(str),
  ];
};

const omdbRatingLine = (rating) =>
  words(
    `${str(rating.source_label)}${
      rating.kind_label ? ` [${str(rating.kind_label)}]` : ''
    }:`,
    rating.value,
    rating.votes ? `(${str(rating.votes)})` : '',
  );

// opere citate senza scheda con locandina: il motivo e' gia' testo nella lingua del turno
const postersLines = (step) => [
  str(step.intro) ? `${str(step.intro)}:` : '',
  ...asArray(step.items).map(
    (item) =>
      `- ${words(item.title, item.year ? `(${str(item.year)})` : '')}: ${str(
        item.reason,
      )}`,
  ),
];

const omdbLines = (step) => {
  const labels = labelsOf(step);
  const calls = callLines(step);
  const candidates = asArray(step.candidates);

  return [
    ...(calls.length ? calls : [str(labels.no_calls)]),
    words(
      step.status_label,
      step.work ? `- ${str(step.work)}` : '',
      step.imdb_id ? `(${str(step.imdb_id)})` : '',
    ),
    ...(step.reason ? [str(step.reason)] : []),
    ...asArray(step.ratings).map(omdbRatingLine),
    ...(candidates.length
      ? [
          `${str(labels.candidates)}:`,
          ...candidates.map((item) => `- ${str(item.text)}`),
        ]
      : []),
  ];
};

const tvmazeLines = (step) => {
  const labels = labelsOf(step);
  const calls = callLines(step);
  const candidates = asArray(step.candidates);
  const show = typeof step.show === 'object' && step.show ? step.show : null;

  return [
    ...(calls.length ? calls : [str(labels.no_calls)]),
    words(
      step.status_label,
      show ? `- ${str(show.name)}` : '',
      show && show.summary ? `(${str(show.summary)})` : '',
    ),
    ...(step.reason ? [str(step.reason)] : []),
    ...(asArray(step.read).length
      ? [`${str(labels.read)}: ${asArray(step.read).map(str).join(', ')}`]
      : []),
    ...(candidates.length
      ? [
          `${str(labels.candidates)}:`,
          ...candidates.map((item) => `- ${str(item.text)}`),
        ]
      : []),
  ];
};

const wikidataLines = (step) => {
  const labels = labelsOf(step);
  const calls = callLines(step);
  const work = typeof step.work === 'object' && step.work ? step.work : null;
  const candidates = asArray(step.candidates);

  return [
    ...(calls.length ? calls : [str(labels.no_calls)]),
    words(
      step.status_label,
      work ? `- ${str(work.name)}` : '',
      work && work.summary ? `(${str(work.summary)})` : '',
    ),
    ...(step.reason ? [str(step.reason)] : []),
    ...asArray(step.groups).flatMap((group) => [
      `${str(group.label)}:`,
      ...asArray(group.items).map((item) => `- ${str(item.text)}`),
    ]),
    ...(asArray(step.unavailable).length
      ? [
          `${str(labels.unavailable)}: ${asArray(step.unavailable)
            .map(str)
            .join('; ')}`,
        ]
      : []),
    ...(candidates.length
      ? [
          `${str(labels.candidates)}:`,
          ...candidates.map((item) => `- ${str(item.text)}`),
        ]
      : []),
    ...(step.partial && step.partial_label ? [str(step.partial_label)] : []),
  ];
};

// archivio locale (cinema_sql): nessuna richiesta di rete, quindi nessun `calls`; la riga di provenienza dei dati sta in `attributions`
const cinemaLines = (step) => {
  const labels = labelsOf(step);
  const subject =
    typeof step.subject === 'object' && step.subject ? step.subject : null;
  const candidates = asArray(step.candidates);

  return [
    str(step.no_network) || str(labels.no_network),
    words(
      str(step.local),
      step.operation_label ? `- ${str(step.operation_label)}` : '',
    ),
    words(
      step.status_label,
      subject ? `- ${str(subject.name)}` : '',
      subject && subject.summary ? `(${str(subject.summary)})` : '',
    ),
    ...(step.reason ? [str(step.reason)] : []),
    ...(step.counts ? [str(step.counts)] : []),
    ...(candidates.length
      ? [
          `${str(labels.candidates)}:`,
          ...candidates.map((item) => `- ${str(item.text || item)}`),
        ]
      : []),
    ...(asArray(step.notes).length
      ? [
          `${str(labels.notes)}:`,
          ...asArray(step.notes).map((note) => `- ${str(note)}`),
        ]
      : []),
    // le query SQL realmente eseguite (mai quelle solo pianificate), come per db_query
    ...(asArray(step.queries).length
      ? [
          `${str(labels.sql_executed)}:`,
          ...asArray(step.queries).map((query) =>
            words(
              str(query.display_sql || query.sql),
              query.detail ? `(${str(query.detail)})` : '',
            ),
          ),
        ]
      : []),
  ];
};

// link cliccabili: solo https (mai javascript: o http:), gli stessi che il backend ha costruito
const isHttps = (url) => {
  try {
    return new URL(url).protocol === 'https:';
  } catch (error) {
    return false;
  }
};

const wikipediaLinks = (step) => {
  const labels = labelsOf(step);
  const license = typeof step.license === 'object' ? step.license : null;

  return [
    ...asArray(step.pages).map((page) => ({
      label: `${str(page.title)} (${str(page.language)}.wikipedia.org)`,
      url: str(page.url),
    })),
    ...(license
      ? [
          {
            label: `${str(labels.license)}: ${str(license.name)}`,
            url: str(license.url),
          },
        ]
      : []),
  ];
};

// attribuzione TVmaze (CC BY-SA 4.0): link alla pagina della serie e alla licenza, come li invia il backend
const tvmazeLinks = (step) => {
  const labels = labelsOf(step);
  const show = typeof step.show === 'object' && step.show ? step.show : null;
  const license =
    typeof step.license === 'object' && step.license ? step.license : null;

  return [
    ...(show && show.url
      ? [
          {
            label: `${str(labels.page)}: ${str(show.name)}`,
            url: str(show.url),
          },
        ]
      : []),
    ...(license
      ? [
          {
            label: `${str(labels.license)}: ${str(license.name)}`,
            url: str(license.url),
          },
        ]
      : []),
  ];
};

// attribuzione Wikidata (CC0): link alla pagina dell'opera, a ogni opera collegata e alla licenza, come li invia il backend
const wikidataLinks = (step) => {
  const labels = labelsOf(step);
  const work = typeof step.work === 'object' && step.work ? step.work : null;
  const license =
    typeof step.license === 'object' && step.license ? step.license : null;

  return [
    ...(work && work.url
      ? [
          {
            label: `${str(labels.page)}: ${str(work.name)}`,
            url: str(work.url),
          },
        ]
      : []),
    ...asArray(step.groups).flatMap((group) =>
      asArray(group.items)
        .filter((item) => item.url)
        .map((item) => ({
          label: `${str(group.label)}: ${str(item.text)}`,
          url: str(item.url),
        })),
    ),
    ...(license
      ? [
          {
            label: `${str(labels.license)}: ${str(license.name)}`,
            url: str(license.url),
          },
        ]
      : []),
  ];
};

// attribuzione dei dati dell'archivio locale: pagine pubbliche Wikipedia e Wikidata dell'entità (costruite dal backend) e le due licenze
const cinemaLinks = (step) => {
  const subject =
    typeof step.subject === 'object' && step.subject ? step.subject : null;

  return [
    ...asArray(subject && subject.links).map((link) => ({
      label: `${str(link.label)}: ${str(subject.name)}`,
      url: str(link.url),
    })),
    ...asArray(step.licenses).map((license) => ({
      label: str(license.name),
      url: str(license.url),
    })),
  ];
};

// ricerca nel catalogo delle serie TV (series_rag_search): nessuna richiesta a terzi, quindi nessun `calls`; la fonte sta in `attributions`,
// le pagine pubbliche e la licenza nei `links`. Uno step arriva a ricerca finita: `status` e' ok, empty o error
// le tre fasi (K largo, riordino, K stretto) arrivano sempre in `phases`: titolo, primi candidati e quanti altri non sono mostrati
const seriesPhaseLines = (phase) => [
  str(phase.title),
  ...asArray(phase.items).map((item) =>
    words(
      `  ${item.n}.`,
      str(item.label),
      typeof item.score === 'number' ? `[${item.score.toFixed(2)}]` : '',
      item.note ? `(${str(item.note)})` : '',
    ),
  ),
  ...(phase.more ? [`  ${str(phase.more)}`] : []),
];

const seriesLines = (step) => {
  const results = asArray(step.results);
  const phases = asArray(step.phases);
  const notes = asArray(step.notes);

  return [
    words(
      str(step.search_label),
      '-',
      str(step.status_label),
      step.elapsed ? `(${str(step.elapsed)})` : '',
    ),
    ...(step.engine_label ? [str(step.engine_label)] : []),
    ...(step.reason ? [str(step.reason)] : []),
    ...(phases.length
      ? phases.flatMap(seriesPhaseLines)
      : results.map((item) =>
          words(
            `${item.n}.`,
            str(item.label),
            item.note ? `- ${str(item.note)}` : '',
          ),
        )),
    ...(notes.length
      ? [`${str(step.notes_title)}:`, ...notes.map((note) => `- ${str(note)}`)]
      : []),
  ];
};

// pagine pubbliche di Wikipedia dei risultati (costruite dal backend) e licenza CC BY-SA del testo
const seriesLinks = (step) => [
  ...asArray(step.results)
    .filter((item) => item.url)
    .map((item) => ({ label: str(item.label), url: str(item.url) })),
  ...(step.license_url
    ? [{ label: str(step.license_name), url: str(step.license_url) }]
    : []),
];

const LINES = {
  cinema_sql_calls: cinemaLines,
  series_index: seriesLines,
  tmdb_calls: tmdbLines,
  youtube_calls: youtubeLines,
  wikipedia_calls: wikipediaLines,
  omdb_calls: omdbLines,
  posters: postersLines,
  tvmaze_calls: tvmazeLines,
  wikidata_calls: wikidataLines,
  db_query: dbLines,
  retrieval: ragLines,
  rerank: ragLines,
  selection: ragLines,
};

// la fonte YouTube, le attribuzioni JustWatch, la fonte Wikipedia (testo CC BY-SA,
// con licenza e pagine linkate nei `links`), la fonte OMDb, la fonte TVmaze (CC BY-SA,
// con pagina della serie e licenza nei `links`) e la fonte Wikidata (CC0, con pagine e licenza nei `links`)
// devono restare visibili
const ATTRIBUTIONS = {
  cinema_sql_calls: (step) => [str(step.source)],
  series_index: (step) => [str(step.source)],
  tmdb_calls: tmdbAttributions,
  youtube_calls: (step) => [str(step.source)],
  wikipedia_calls: (step) => [str(step.source)],
  omdb_calls: (step) => [str(step.source)],
  tvmaze_calls: (step) => [str(step.source)],
  wikidata_calls: (step) => [str(step.source)],
};

const LINKS = {
  cinema_sql_calls: cinemaLinks,
  series_index: seriesLinks,
  wikipedia_calls: wikipediaLinks,
  tvmaze_calls: tvmazeLinks,
  wikidata_calls: wikidataLinks,
};

// un kind sconosciuto resta un blocco generico con il solo titolo
export const stepToEntry = (step) => {
  const lines = (LINES[step.kind] || (() => []))(step);
  const attributions = (ATTRIBUTIONS[step.kind] || (() => []))(step);
  const links = (LINKS[step.kind] || (() => []))(step);

  return {
    kind: 'step',
    stepKind: str(step.kind),
    title: str(step.title) || str(step.kind),
    lines: lines.filter(Boolean),
    attributions: attributions.filter(Boolean),
    links: links.filter((link) => isHttps(link.url)),
  };
};
