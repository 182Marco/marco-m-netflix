import { chatTitle } from '@/features/chat/history/title';

export default {
  name: 'ChatHistory',

  props: {
    // [{ id, query }]: query = testo della prima domanda della chat
    chats: {
      type: Array,
      default: () => [],
    },
  },

  computed: {
    items() {
      return this.chats.map((chat) => ({
        id: chat.id,
        title: chatTitle(chat.query) || this.$t('menu.untitledChat'),
      }));
    },
  },
};
