# Piano: rimozione del login finto

Il login (solo front-end, finto) e' stato ripristinato su `main` il 2026-12-18 solo per una presentazione. Questo file dice come toglierlo senza regressioni.

## Origine

Non esiste un ramo con il login: i file vengono dalla storia di `main`. Ultima versione con i file: `git show fe7660a^:<percorso>` (il commit `fe7660a` "remove unused" li aveva cancellati). Il commit di ripristino su `main` e' quello con messaggio "Restore fake login in front of the home page (temporary)": `git revert <hash>` e' il modo piu' rapido.

## Cosa e' stato aggiunto (da togliere)

1. Cartelle `src/components/LoginPage/`, `src/components/Account/`, `src/components/InitialBg/` (4 file ciascuna).
2. Immagini `src/assets/img/netflixBg.webp` e `src/assets/img/blueAvatar.webp`.
3. `src/store/store.js`: stato `loginDone`, `accountDone` e mutazioni `loginOk`, `accountChosen`.
4. `src/App/script.js`: import di `InitialBg`, `LoginPage`, `Account`, la loro voce in `components` e `'loginDone'`, `'accountDone'` in `mapState`.
5. `src/App/template.html`: il blocco `<InitialBg v-show="!accountDone">…</InitialBg>`, `v-show="accountDone"` su `div.appMenu-page` e su `<AppToggle>`.

## Come toglierlo (ordine)

1. Preferito: `git revert <hash del commit di ripristino>` (annulla tutto in un colpo). Se sono arrivati altri cambi sugli stessi file e ci sono conflitti, usare i punti 2-6.
2. Template: eliminare il blocco `InitialBg`, togliere `v-show="accountDone"` da `.appMenu-page` e da `AppToggle` (la home torna sempre visibile).
3. `App/script.js`: eliminare i 3 import, i 3 componenti e le 2 chiavi di `mapState`.
4. Store: eliminare i 2 campi di stato e le 2 mutazioni.
5. `git rm -r` delle 3 cartelle componente e delle 2 immagini.
6. Controllare con `grep -rn -E "loginDone|accountDone|LoginPage|InitialBg|Account'|netflixBg|blueAvatar" src` che non resti nulla (README e `mappa.html` non li citano: verificare).

## Verifiche (Node 22)

- `npm run lint`, `npm run format:check`, `npm run build` (poi `git checkout -- dist` se `dist` risultasse modificato).
- `npm run serve`: la home si apre subito, senza schermata Sign In ne' scelta account; navbar, ricerca, My List, chat e `AppToggle` funzionano.
- Il deploy parte dal push su `main` (workflow `pages.yml`).

## Note

- Nessun altro file dipende dal login (`HeaderComp`, `NavbarRight`, `List` non lo usano piu').
- Il login non e' una vera protezione: vedi `LoginPage/script.js` (`ceckSignIn` fa `loginOk` prima di controllare, quindi accetta qualsiasi credenziale).
