import {
  deleteArchivedChat,
  listArchivedChats,
} from '../../features/chat/api/chatApi.js';
import { normalizeArchiveList } from '../../features/chat/archive/archive.js';
import { describeFailure } from '../../features/chat/events/failure.js';

// ultima richiesta di elenco: una risposta piu' vecchia non sovrascrive la lista
let latestLoad = 0;

// status: idle | loading | ready | error
export default {
  namespaced: true,

  state: () => ({
    chats: [],
    status: 'idle',
    actionFailure: null, // errore dell'ultima cancellazione (409, rete, ...)
  }),

  mutations: {
    setLoading(state) {
      state.status = 'loading';
    },
    setChats(state, chats) {
      state.chats = chats;
      state.status = 'ready';
    },
    setLoadFailed(state) {
      state.status = 'error';
    },
    setActionFailure(state, failure) {
      state.actionFailure = failure;
    },
    clearActionFailure(state) {
      state.actionFailure = null;
    },
  },

  actions: {
    async load({ commit }) {
      const token = ++latestLoad;

      commit('setLoading');

      try {
        const raw = await listArchivedChats();

        if (token === latestLoad) {
          commit('setChats', normalizeArchiveList(raw));
        }
      } catch (error) {
        if (token === latestLoad) {
          commit('setLoadFailed');
        }
      }
    },

    // cancella dall'archivio; se e' la chat aperta la vista torna a una nuova chat
    async remove({ commit, dispatch, rootState }, chatId) {
      commit('clearActionFailure');

      try {
        await deleteArchivedChat(chatId);
      } catch (error) {
        // gia' cancellata altrove: l'esito voluto e' lo stesso
        if (error.code !== 'archive_chat_not_found') {
          commit('setActionFailure', describeFailure(error));
          return;
        }
      }

      if (rootState.chat.conversationId === chatId) {
        await dispatch('chat/startNewChat', null, { root: true });
      }

      await dispatch('load');
    },
  },
};
