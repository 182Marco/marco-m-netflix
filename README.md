# Netflix Reproduction Project

A front-end streaming-style interface (Marcoflix) and some of its main functionalities, developed as a learning project and subsequently migrated from **Vue 2 to Vue 3**.

The project reproduces the main browsing experience of a streaming platform, including authentication simulation, movie and TV show discovery, search, details pages, favourites, ratings and trailers.

## Features

**Browsing (TMDB data)**

* Featured title with an **Interstellar** background and trailer
* Lists of popular movies and popular TV shows
* Live search by title (movies and series together, as you type)
* Interface language selector (EN / IT / ES / DE / FR, with SVG flags): every UI text switches language and the TMDB calls (popular lists, search, trailers) use the matching `language` tag
* Card preview with poster, star rating (1-5), synopsis, release date and original language flag
* Trailer playback (YouTube embed) with a large, always-visible round close button (top right) so it is obvious the trailer can be closed, even after YouTube goes fullscreen
* Favourites lists for movies and series (add / remove from the card); **My List** appears in the header and on the page only once there is at least one favourite
* Working navbar links: Home, TV Series, Movies, New & Popular and My List scroll smoothly to their section (the list title stops 15px under the fixed header); clicking the logo scrolls back to the top
* Bell menu in the navbar (`NotificationMenu`): opens on hover, has a red "1" badge until first opened, and the message about the new AI bot opens the chat directly
* Header that changes colour on scroll

**AI chat assistant — "Marcoflix Scout"** *(new)*

* Chat window opened from the AI icon next to the search bar
* Real-time answers streamed from the NetflixScout backend (Server-Sent Events), rendered as Markdown
* Collapsible **Agent Process** panel that shows the bot's progress and steps live (retrieval, reranking, API calls, SQL), with data-source attributions; Wikipedia sources are shown with clickable page and licence links (CC BY-SA); the local cinema database and the TV-series catalogue (`series_index`, with its wide-K / rerank / narrow-K phases) steps are shown too, with sources and licences
* **Results window** above the input with the films and series the answer presents (reuses `Card` at 70% size; YouTube videos get a small tile). Results accumulate across turns without duplicates; it works as an accordion (header with count and chevron) that can be collapsed and reopened
* Settings drawer that slides in from the side (Default / Apply buttons) with a form built from the backend `GET /settings`; the current preferences are sent with every message
* Every opening of the chat, and the "New chat" button, starts a new conversation and clears the results; "close bot" ends the session
* Auto-scroll to the latest message; page scroll is locked while the chat is open
* The chat component is preloaded in idle time so it opens instantly

> **Backend:** start the NetflixScout `web_api` (`uvicorn web_api.main:app --port 8000`, one worker) and set `VUE_APP_CHAT_API_URL` if it is not on `http://localhost:8000`. The settings form is built from `GET /settings`; if it fails the chat still works and messages go out without `preferences`.

Search and content data are retrieved through requests to the public TMDB REST API. The backend service, including its database and data processing, is external to the project and is not under the application's control.

From a title's detail page, users can view information such as the cover image and plot synopsis. The original intention was to provide access to the content itself, but for copyright reasons this functionality has been replaced with trailer playback.

## Interactive Map

Open [`mappa.html`](./mappa.html) in a browser for a visual guide to the project:

* **Grafico concettuale** tab — how the frontend and the chat fit together, with the build and Docker files
* **File e cartelle** tab — a VS Code-style file tree; click any file or folder to read a plain-language explanation with examples
* **Link di avvio** tab — where each service answers in local and Docker mode, and the start, stop and check commands, each with a copy button

## For AI agents

See [`AGENTS.md`](./AGENTS.md) for conventions, commands and gotchas.

## Technical Overview

This is a **front-end-only application**.

The application communicates with a public REST API to retrieve movie and TV show data. There is no custom backend, database or server-side data processing implemented in this repository. The AI chat is designed to talk to an external bot backend (not part of this repo) once connected.

The application state is managed through **Vuex**.

## Technologies

* **Vue 3.5.43** — front-end framework
* **Vuex 4.1.0** — centralized state management
* **JavaScript** — application logic
* **HTML** — markup
* **SCSS / CSS** — styling
* **Axios** — HTTP requests
* **Vue CLI** — development and build tooling
* **ESLint** — code linting

## Vue 3 Migration

The project was originally developed with **Vue 2** and has since been migrated to **Vue 3**.

The migration includes:

* Vue 2 → Vue 3
* Vuex 2 → Vuex 4
* `new Vue()` → `createApp()`
* Vue 2 application mounting → Vue 3 `app.mount()`
* `Vue.use(Vuex)` → Vue 3 application plugin registration
* `beforeDestroy` → `beforeUnmount`
* Vue 2 custom `v-model` API → Vue 3 `modelValue` / `update:modelValue`
* Vue 2 compiler → `@vue/compiler-sfc`
* Vue 2-specific APIs removed from the codebase
* Browser `window` / `document` usage aligned with the Vue 3 application lifecycle
* ESLint configured for browser globals

The original components intentionally retain the Vue2 syntax and coding style from when I first created them during my early developer training. ❤️

I decided to preserve them as a historical record of my development journey, allowing me to look back and clearly see how my skills and coding style have evolved over time. It also avoids introducing unnecessary risks by refactoring stable, working components purely for the sake of modernization.

The new AI features I am currently developing, however, will be implemented using the newer Vue3 syntax and development practices.


## Node.js

The project uses **Node.js 22 LTS**.

The repository contains an `.nvmrc` file specifying:

```text
22
```

If you use **nvm**, you can activate the project's Node version with:

```bash
nvm use
```

If Node 22 is not installed yet:

```bash
nvm install 22
nvm use 22
```

The project previously used Node 16, but this is no longer supported by the current development environment and caused issues with the old `--openssl-legacy-provider` configuration.

The legacy OpenSSL flag has been removed from the project scripts.

## Environment Variables

Copy `.env.example` to `.env` and set:

```text
VUE_APP_TMDB_API_KEY=<your TMDB API key>
VUE_APP_TMDB_BASE_URL=https://api.themoviedb.org/3
VUE_APP_CHAT_API_URL=http://localhost:8000
```

| Variable | Used by | Read at | Default |
| --- | --- | --- | --- |
| `VUE_APP_TMDB_API_KEY` | `src/features/auth/api/tmdbApi.js`, `src/store/store.js` | build time | empty |
| `VUE_APP_TMDB_BASE_URL` | same as above | build time | `https://api.themoviedb.org/3` |
| `VUE_APP_CHAT_API_URL` | `src/features/chat/config.js` (address of the NetflixScout backend) | build time | `http://localhost:8000`; use `http://localhost:8010` with the Docker stack |

All `VUE_APP_*` values are compiled into the JavaScript bundle, so they are public. A change needs a new build: restart `npm run serve`, run `npm run build` again, or run `docker compose up -d --build frontend`.

## Project Setup

Install the dependencies:

```bash
npm install
```

### Development

Use Node 22 (see `.nvmrc`), then start the development server with hot reload:

```bash
nvm use
npm run serve
```

The application is served on `http://localhost:8080` (Vue CLI default). To use another port, for example when 8080 is taken:

```bash
npx vue-cli-service serve --port 8091
```

Stop the server with `Ctrl+C`. The chat needs the NetflixScout backend on the address in `VUE_APP_CHAT_API_URL` (default `http://localhost:8000`).

### Production Build

Compile and minify the application for production:

```bash
npm run build
```

### Docker

The image builds the site with Node 22 and serves `dist/` with nginx on port 80. `VUE_APP_*` values are build arguments, so they are fixed inside the image.

Stand-alone image (serves the site only, with the backend address you pass):

```bash
docker build -t netflixscout-frontend:standalone --build-arg VUE_APP_CHAT_API_URL=http://localhost:8010 .
docker run --rm -p 8092:80 netflixscout-frontend:standalone
```

Recommended: the frontend as the third service of the NetflixScout stack. From the `NetflixScout` repository (next to this one), `docker compose up -d --build` builds this repository as service `frontend` on `http://localhost:8080`, with the values taken from NetflixScout's `.env`.

```bash
docker compose ps                        # from NetflixScout: frontend must be Up
docker compose logs -f frontend          # from NetflixScout: nginx access and error log
docker compose up -d --build frontend    # from NetflixScout: after code or VUE_APP_* changes
docker compose stop frontend             # from NetflixScout: stop, keep the image
```

### Lint

Run ESLint on the application source code:

```bash
npm run lint
```

## Deployment and Node versions

GitHub Pages is published by `.github/workflows/pages.yml` on Node 22, which matches `.nvmrc`. `netlify.toml` still declares Node 16 (`node_version = "16"`) and was not changed: it is not used for the Pages deployment.

## Project Structure

The application follows a component-based Vue architecture. Each component lives in its own folder with `index.vue`, `template.html`, `script.js` and `style.scss`.

* `src/main.js` — Vue application bootstrap
* `src/features/home/` — Home rows config (`sections.js`: TMDB calls per row, which rows load immediately, header links) and the movie+tv merge
* `src/App/` — root component: renders the Home rows (7 mixed movie/TV rows, only Trending and Popular load at start), opens/closes the chat, handles the navbar links (smooth scroll to each list) and the My List section (shown only when there are favourites)
* `src/components/` — UI components (`Card`, `List`, `HeaderComp`, `NavbarLeft`, `NavbarRight`, `HomeSection` (Home row: IntersectionObserver, lazy fetch), `PromoMovie`, `VideoComp`, `LanguageSelector`, `NotificationMenu`, `CloseXButton`, `AppToggle` (fixed circle bottom-left: toggles Home and chat), and the chat: `ChatModal`, `ChatModalHeader`, `ChatMenuDrawer` (two tabs: past chats and settings), `ChatHistory`, `SettingsForm`, `MovieResultsPanel`, `VideoResultTile`)
* `locales/` — all UI texts in one object (`texts.js`: categories × `en`/`it`/`es`/`de`/`fr`) and the supported-languages list; imported through the `@locales` alias. Use `$t('category.key')` in components; never hardcode visible strings
* `src/store/` — Vuex state (search, favourites, language code, navbar colour; getters `t` and `tmdbLanguage`) the `home` module (`modules/home.js`, per-row cache) and the `chat` module (`modules/chat.js`)
* `src/features/chat/` — chat client: HTTP (`api/`), SSE parser (`sse/`), event handling (`events/`), pure state transitions (`state/`), messages and Markdown (`messages/`), film list (`movies/`), reconnection (`session/`)
* `src/features/auth/api/` — all TMDB API calls (`tmdbApi.js`)
* `src/utils/` — small helpers (text clipping, scroll thresholds, `translate`)
* `src/data/` — static data (`flags.js`: SVG flag per language code)
* `src/scss/` — global SCSS variables, mixins, reset
* `src/assets/img/` — images and icons (flags: `gb`, `it`, `es`, `de`, `fr` `.svg`)

The exact organization reflects the original structure of the project and has been preserved where possible during the Vue 3 migration. A file-by-file explanation is available in [`mappa.html`](./mappa.html).

## Development Notes

This project was originally created during an earlier stage of my development journey. It should therefore be considered both a functional application and a record of my progression as a developer.

The original implementation predates my current approach to development and does not necessarily represent how I would structure a new application today.

In particular, the project was originally developed with Vue 2 and JavaScript. The subsequent migration to Vue 3 modernized the framework and build environment while intentionally preserving most of the original architecture and behaviour.

A new project developed today would likely use a more modern architecture, stronger typing with TypeScript, and a more modular approach to reusable components and application logic.

## Configuration

The project uses Vue CLI for its development and build configuration.

For additional Vue CLI configuration information, see the [Vue CLI documentation](https://cli.vuejs.org/config/).

## Continuous integration (GitHub Actions)

The workflows are in `.github/workflows/`, on every push and pull request to `main`:

- `ci.yml`: `npm run lint`, `npm run format:check` and `npm run build` on Node 22 (from `.nvmrc`).
- `docker.yml`: builds the nginx image and checks that it serves `/` and a single-page route.
- `security.yml`: `npm audit` on the runtime dependencies, as a report only (it does not block).

`dist/` is committed and rebuilt by `npm run build`: CI checks that the build succeeds, not that `dist/` matches. The `VUE_APP_*` values end up in the bundle, so they are public: the workflows pass empty values.

## License

This project is a personal learning and reproduction project inspired by the Netflix user interface. Netflix and its associated trademarks, logos and content belong to their respective owners.
