export default {
  name: 'ChatHistory',
  emits: ['select', 'delete', 'retry'],

  props: {
    // [{ id, title, turns, live }] dal contratto GET /archive/chats
    chats: {
      type: Array,
      default: () => [],
    },
    // idle | loading | ready | error
    status: {
      type: String,
      default: 'idle',
    },
    // id della chat aperta nella vista (evidenziata)
    activeId: {
      type: String,
      default: null,
    },
    // { messageKey } dell'ultima cancellazione fallita
    actionFailure: {
      type: Object,
      default: null,
    },
  },

  data() {
    return {
      // id della chat in attesa di conferma di cancellazione
      pendingDelete: null,
    };
  },

  computed: {
    items() {
      return this.chats.map((chat) => ({
        id: chat.id,
        title: chat.title || this.$t('menu.untitledChat'),
      }));
    },
  },

  methods: {
    confirmDelete(id) {
      this.pendingDelete = null;
      this.$emit('delete', id);
    },
  },
};
