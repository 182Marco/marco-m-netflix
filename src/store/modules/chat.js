import {
  cancelTurn,
  createConversation,
  deleteConversation,
  getArchivedChat,
  getConversation,
  isAbortError,
  resumeArchivedChat,
  streamMessage,
} from '../../features/chat/api/chatApi.js';
import { archiveMessages } from '../../features/chat/archive/archive.js';
import { MAX_MESSAGE_CHARS, RECONCILE } from '../../features/chat/config.js';
import { describeFailure } from '../../features/chat/events/failure.js';
import { eventToIntent } from '../../features/chat/events/eventToIntent.js';
import { waitUntilIdle } from '../../features/chat/session/reconcile.js';
import { createTurnId } from '../../features/chat/session/turnId.js';
import * as reducer from '../../features/chat/state/turnReducer.js';

// Fuori dallo state reattivo: stream e creazione in corso della sessione attiva.
let activeStream = null;
let activeTurnId = null;
let pendingCreate = null;
// cancel in corso: il prossimo invio aspetta che il server abbia chiuso il turno
let pendingStop = null;

const abortActiveStream = () => {
  if (activeStream) {
    activeStream.abort();
  }
  activeStream = null;
  pendingCreate = null;
  pendingStop = null;
};

// chiusura best-effort lato server: non tocca mai lo stato
const discardConversation = (id) => {
  if (id) {
    deleteConversation(id).catch(() => {});
  }
};

// vero solo finche' la sessione che ha avviato la richiesta e' quella attiva
const sessionGuard = (state) => {
  const session = state.sessionId;

  return () => state.sessionId === session;
};

const patch =
  (name) =>
  (state, ...args) =>
    Object.assign(state, reducer[name](state, ...args));

// chiavi in locales/texts.js (categoria errors)
const LOST_REPLY = 'errors.lostReply';

const UNREACHABLE = 'errors.unreachable';

// il server non ha ancora chiuso il turno precedente (tipicamente dopo uno Stop)
const isTurnInProgress = (error) =>
  Boolean(error) && error.code === 'turn_in_progress';

export default {
  namespaced: true,

  state: reducer.initialState,

  getters: {
    isBusy: (state) => state.turnStatus !== 'idle',
  },

  mutations: {
    resetChat: patch('resetChat'),
    beginTurn: patch('beginTurn'),
    failTurn: patch('failTurn'),
    interruptTurn: patch('interruptTurn'),
    restoreAnswer: patch('restoreAnswer'),
    restoreLists: patch('restoreLists'),
    discardFailedTurn: patch('discardFailedTurn'),
    forgetConversation: patch('forgetConversation'),
    loadArchived: patch('loadArchived'),
    toggleProcess: patch('toggleProcess'),
    applyIntent: patch('applyIntent'),
    setConversation(state, id) {
      state.conversationId = id;
    },
    setNotice(state, notice) {
      state.notice = notice;
    },
    clearNotice(state) {
      state.notice = null;
    },
    setMoviesPanelVisible(state, visible) {
      state.moviesPanelVisible = visible;
    },
    setTurnsCompleted(state, count) {
      state.turnsCompleted = count;
    },
  },

  actions: {
    // nuova chat: azzera tutto, scarta la vecchia conversazione e ne apre una nuova
    async startNewChat({ commit, dispatch, state }) {
      const previousId = state.conversationId;

      abortActiveStream();
      commit('resetChat');
      discardConversation(previousId);

      const isCurrent = sessionGuard(state);

      try {
        await dispatch('ensureConversation');
      } catch (error) {
        if (isCurrent()) {
          commit('setNotice', describeFailure(error));
        }
      }
    },

    // apre una chat dell'archivio: stesso id, storia intera (il resume e' al primo invio)
    async openArchived({ commit, state }, chatId) {
      // gia' aperta: nessuna chiamata, il turno eventualmente in corso resta
      if (chatId === state.conversationId) {
        return;
      }

      const previousId = state.conversationId;

      abortActiveStream();
      commit('resetChat');
      discardConversation(previousId);

      const isCurrent = sessionGuard(state);

      try {
        const detail = await getArchivedChat(chatId);

        if (isCurrent()) {
          commit('loadArchived', {
            chatId,
            ...archiveMessages(detail, 1),
            turnsCompleted: detail.turns,
          });
        }
      } catch (error) {
        if (isCurrent()) {
          commit('setNotice', describeFailure(error));
        }
      }
    },

    // chiusura della modale: fine della sessione frontend
    endChat({ commit, state }) {
      const previousId = state.conversationId;

      abortActiveStream();
      commit('resetChat');
      discardConversation(previousId);
    },

    // id della conversazione attiva, creandola se serve (una sola creazione per sessione)
    async ensureConversation({ commit, state }) {
      if (state.conversationId) {
        return state.conversationId;
      }
      if (pendingCreate) {
        return pendingCreate;
      }

      const isCurrent = sessionGuard(state);
      const creation = createConversation()
        .then(({ conversation_id: id }) => {
          if (!isCurrent()) {
            discardConversation(id);
            return null;
          }
          commit('setConversation', id);
          return id;
        })
        .finally(() => {
          if (pendingCreate === creation) {
            pendingCreate = null;
          }
        });

      pendingCreate = creation;

      return creation;
    },

    // id pronto a ricevere il messaggio; una chat dell'archivio va riaperta (resume, idempotente)
    async prepareConversation({ commit, dispatch, state }) {
      const id = await dispatch('ensureConversation');

      if (id && state.archivedId === id) {
        const isCurrent = sessionGuard(state);
        const resumed = await resumeArchivedChat(id);

        if (isCurrent() && Number.isInteger(resumed.turns_completed)) {
          commit('setTurnsCompleted', resumed.turns_completed);
        }
      }

      return id;
    },

    async send({ commit, dispatch, state, rootGetters }, rawContent) {
      const content = `${rawContent}`.trim();

      if (
        !content ||
        content.length > MAX_MESSAGE_CHARS ||
        state.turnStatus !== 'idle'
      ) {
        return;
      }

      const isCurrent = sessionGuard(state);

      commit('beginTurn', content);

      let id;

      try {
        // uno Stop precedente deve aver chiuso il turno sul server (niente 409)
        await pendingStop;
        id = await dispatch('prepareConversation');
      } catch (error) {
        if (isCurrent()) {
          commit('failTurn', describeFailure(error));
        }
        return;
      }

      // fermato mentre si preparava la conversazione: nessun turno sul server
      if (!isCurrent() || !id || !state.turn) {
        return;
      }

      const turnsBefore = state.turnsCompleted;
      const stream = new AbortController();

      activeStream = stream;
      activeTurnId = createTurnId();

      const turnId = activeTurnId;

      const recover = (error) =>
        dispatch('recover', {
          id,
          turnsBefore,
          failure: describeFailure(error),
          isCurrent,
        });

      const open = () =>
        streamMessage(id, content, {
          // valori correnti della modale; null se la configurazione manca
          preferences: rootGetters['chatSettings/preferences'],
          signal: stream.signal,
          turnId,
          onEvent: (event) => {
            if (isCurrent() && event.name === 'turn_start') {
              commit(
                'chatSettings/alignIgnored',
                {
                  applied: event.data.preferences,
                  ignored: event.data.ignored_preferences,
                },
                { root: true },
              );
            }

            const intent = eventToIntent(event);

            if (isCurrent() && intent) {
              commit('applyIntent', intent);
            }
          },
        });

      try {
        try {
          await open();
        } catch (error) {
          // 409 prima di qualunque evento: il turno precedente e' ancora in chiusura sul server.
          // Si attende la fine e si reinvia lo stesso messaggio, senza farlo riscrivere all'utente.
          if (!isCurrent() || !isTurnInProgress(error)) {
            throw error;
          }

          const outcome = await waitUntilIdle({
            poll: () => getConversation(id),
            isCurrent,
            ...RECONCILE,
          });

          if (!isCurrent() || outcome.status === 'stale') {
            return;
          }
          if (outcome.status !== 'idle') {
            throw error;
          }

          await open();
        }
      } catch (error) {
        if (isCurrent() && !isAbortError(error)) {
          await recover(error);
        }
        return;
      }

      // lo stream si e' chiuso senza done/error
      if (isCurrent() && state.turn) {
        await recover({ code: 'stream_interrupted' });
      }
    },

    // Stop: chiude lo stream e chiede al server di fermare davvero l'agente.
    // La risposta parziale resta in chat (interrotta); il server la salva uguale.
    async stop({ commit, state }) {
      if (!state.turn) {
        return;
      }

      const id = state.conversationId;
      const turnId = activeTurnId;
      const { answerId } = state.turn;
      const streaming = activeStream !== null;
      const isCurrent = sessionGuard(state);

      if (activeStream) {
        activeStream.abort();
      }
      activeStream = null;
      commit('interruptTurn');

      if (!streaming || !id) {
        return;
      }

      const stopping = cancelTurn(id, turnId)
        .then((result) => {
          if (!isCurrent()) {
            return;
          }
          if (Number.isInteger(result.turns_completed)) {
            commit('setTurnsCompleted', result.turns_completed);
          }
          // il turno era gia' finito: chat e archivio mostrano la stessa risposta
          if (result.status === 'completed' && result.answer) {
            commit('restoreAnswer', { answerId, text: result.answer });
            if (Array.isArray(result.lists) && result.lists.length > 0) {
              commit('restoreLists', result.lists);
            }
          }
          if (result.persisted === false) {
            commit('setNotice', describeFailure({ code: 'reply_not_saved' }));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (pendingStop === stopping) {
            pendingStop = null;
          }
        });

      pendingStop = stopping;
      await stopping;
    },

    // dopo errore di rete: il turno potrebbe essere stato elaborato comunque
    async recover({ commit }, { id, turnsBefore, failure, isCurrent }) {
      if (failure.code === 'conversation_not_found') {
        commit('forgetConversation');
      }
      if (!failure.reconcile) {
        commit('failTurn', failure);
        return;
      }

      commit('setNotice', {
        ...failure,
        retryable: false,
        tone: 'info',
        messageKey: 'errors.checking',
      });

      const outcome = await waitUntilIdle({
        poll: () => getConversation(id),
        isCurrent,
        ...RECONCILE,
      });

      if (!isCurrent() || outcome.status === 'stale') {
        return;
      }
      if (outcome.status === 'gone') {
        commit('forgetConversation');
        commit('failTurn', describeFailure({ code: 'conversation_not_found' }));
      } else if (outcome.status === 'timeout') {
        commit('failTurn', {
          ...failure,
          messageKey: UNREACHABLE,
          retryable: false,
        });
      } else if (outcome.turnsCompleted > turnsBefore) {
        commit('setTurnsCompleted', outcome.turnsCompleted);
        commit('failTurn', {
          ...failure,
          messageKey: LOST_REPLY,
          retryable: false,
        });
      } else {
        commit('failTurn', failure);
      }
    },

    // reinvia l'ultimo messaggio dopo un errore con cronologia invariata
    async retry({ commit, dispatch, state }) {
      if (!state.failedTurn || state.turnStatus !== 'idle') {
        return;
      }

      const { content } = state.failedTurn;

      commit('discardFailedTurn');
      await dispatch('send', content);
    },
  },
};
