export default {
  name: 'ChatModalHeader',
  emits: ['close', 'reset-chat', 'toggle-menu'],
  props: {
    menuOpen: {
      type: Boolean,
      default: false,
    },
  },
};
