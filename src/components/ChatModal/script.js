import { mapActions, mapGetters, mapMutations, mapState } from 'vuex';
import ChatModalHeader from '@/components/ChatModalHeader';
import ChatMenuDrawer from '@/components/ChatMenuDrawer';
import ChatHistory from '@/components/ChatHistory';
import SettingsForm from '@/components/SettingsForm';
import MovieResultsPanel from '@/components/MovieResultsPanel';
import { MAX_MESSAGE_CHARS } from '@/features/chat/config';
import { renderMarkdown } from '@/features/chat/messages/markdown';
import { levelIcon } from '@/features/chat/messages/render';

// distance from the bottom under which new content keeps the chat pinned
const STICK_THRESHOLD = 80;

// sotto questa larghezza il menu copre tutta la chat: parte chiuso
const MOBILE_QUERY = '(max-width: 700px)';

// menu laterale su desktop: larghezza iniziale e limiti del trascinamento (px)
const MENU_DEFAULT_WIDTH = 360;
const MENU_MIN_WIDTH = 280;
const MENU_MAX_WIDTH = 640;

const isMobileViewport = () =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia) &&
  window.matchMedia(MOBILE_QUERY).matches;

export default {
  name: 'ChatModal',
  emits: ['close'],

  components: {
    ChatModalHeader,
    ChatMenuDrawer,
    ChatHistory,
    SettingsForm,
    MovieResultsPanel,
  },

  data() {
    return {
      currentMessage: '',
      // la chat si apre con il menu aperto, tranne su mobile (ChatModal si rimonta a ogni apertura)
      isMenuOpen: !isMobileViewport(),
      menuWidth: MENU_DEFAULT_WIDTH,
      // ogni apertura del menu parte dalla scheda "vecchie chat"
      menuTab: 'history',
      maxMessageChars: MAX_MESSAGE_CHARS,
      forceStick: false,
      isMobile: false,
    };
  },

  computed: {
    // un testo incollato troppo lungo non si taglia in silenzio: resta nel campo e l'invio è bloccato
    isTooLong() {
      return this.currentMessage.length > this.maxMessageChars;
    },
    ...mapState('chat', [
      'messages',
      'notice',
      'failedTurn',
      'movies',
      'moviesPanelVisible',
      'conversationId',
    ]),
    ...mapState('archive', {
      archiveChats: 'chats',
      archiveStatus: 'status',
      archiveActionFailure: 'actionFailure',
    }),
    ...mapGetters('chat', ['isBusy']),
    ...mapGetters('chatSettings', { isSettingsReady: 'isReady' }),
  },

  watch: {
    messages: {
      deep: true,
      handler() {
        this.syncScrollAfterRender();
      },
    },
    isBusy(busy) {
      if (!busy) {
        this.focusInput();
        // il turno ha archiviato una chat nuova o aggiornato una esistente
        if (this.isMenuOpen) {
          this.loadArchive();
        }
      }
    },
  },

  mounted() {
    this.syncScrollAfterRender();
    if (this.isMenuOpen) {
      this.loadArchive();
    }
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.mobileQuery = window.matchMedia(MOBILE_QUERY);
      this.isMobile = this.mobileQuery.matches;
      this.mobileQuery.addEventListener('change', this.onMobileChange);
    }
  },

  beforeUnmount() {
    if (this.mobileQuery) {
      this.mobileQuery.removeEventListener('change', this.onMobileChange);
    }
  },

  methods: {
    onMobileChange(e) {
      this.isMobile = e.matches;
    },

    ...mapActions('chat', [
      'send',
      'stop',
      'retry',
      'startNewChat',
      'openArchived',
    ]),
    ...mapActions('archive', { loadArchive: 'load', removeArchive: 'remove' }),
    ...mapMutations('chatSettings', ['restoreDefaults']),
    ...mapMutations('chat', [
      'toggleProcess',
      'clearNotice',
      'setMoviesPanelVisible',
    ]),

    renderMarkdown,
    levelIcon,

    handleModalClose() {
      this.isMenuOpen = false;
      this.$emit('close');
    },

    resetChat() {
      this.currentMessage = '';
      // nuovo contesto: preferenze ai default, schema gia' caricato
      this.restoreDefaults();
      this.startNewChat();
    },

    // larghezza del menu su desktop, tenuta fra un minimo e il 60% della finestra
    resizeMenu(px) {
      const max = Math.min(MENU_MAX_WIDTH, window.innerWidth * 0.6);
      this.menuWidth = Math.round(Math.max(MENU_MIN_WIDTH, Math.min(px, max)));
    },

    closeMenu() {
      this.isMenuOpen = false;
    },

    toggleMenu() {
      this.isMenuOpen = !this.isMenuOpen;

      if (this.isMenuOpen) {
        this.menuTab = 'history';
        this.loadArchive();
      }
    },

    // riapre la chat dall'archivio (stesso id) e chiude il menu per mostrarla
    openArchivedChat(chatId) {
      this.isMenuOpen = false;

      this.openArchived(chatId);
    },

    removeArchivedChat(chatId) {
      this.removeArchive(chatId);
    },

    sendMessage() {
      if (!this.currentMessage || this.isBusy || this.isTooLong) {
        return;
      }

      this.forceStick = true;
      this.send(this.currentMessage);
      this.currentMessage = '';
      this.$nextTick(this.fitInput);
    },

    // Invio invia, Maiusc+Invio va a capo (e non si invia durante la composizione IME)
    onEnter(event) {
      if (event.isComposing) {
        return;
      }

      event.preventDefault();
      this.sendMessage();
    },

    // il campo cresce con il testo fino a un massimo, poi scorre
    fitInput() {
      const el = this.$refs.input;

      if (!el) {
        return;
      }

      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
    },

    focusInput() {
      this.$nextTick(() => {
        if (this.$refs.input) {
          this.$refs.input.focus();
        }
      });
    },

    // keep pinned to the bottom only if the user is already there (or just sent)
    syncScrollAfterRender() {
      const container = this.$refs.messagesContainer;
      const nearBottom =
        !container ||
        container.scrollHeight - container.scrollTop - container.clientHeight <
          STICK_THRESHOLD;
      const stick = nearBottom || this.forceStick;

      this.forceStick = false;

      this.$nextTick(() => {
        if (stick) {
          this.scrollToBottom();
        }
        this.scrollAllOpenProcessesToBottom();
      });
    },

    scrollToBottom() {
      const container = this.$refs.messagesContainer;

      if (!container) {
        return;
      }

      container.scrollTop = container.scrollHeight;
    },

    scrollAllOpenProcessesToBottom() {
      this.messages
        .filter((message) => message.role === 'agent-process' && message.isOpen)
        .forEach((message) => {
          this.scrollProcessToBottom(message.id);
        });
    },

    scrollProcessToBottom(messageId) {
      const container = this.$refs[`agentContent-${messageId}`];

      if (!container) {
        return;
      }

      const element = Array.isArray(container) ? container[0] : container;

      if (element) {
        element.scrollTop = element.scrollHeight;
      }
    },
  },
};
