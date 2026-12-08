// schede del menu: la prima e' quella aperta di default (vedi ChatModal)
const TABS = [
  { id: 'history', labelKey: 'menu.history' },
  { id: 'settings', labelKey: 'menu.settings' },
];

export default {
  name: 'ChatMenuDrawer',
  emits: ['update:modelValue', 'toggle', 'default-click', 'close'],

  props: {
    open: {
      type: Boolean,
      default: false,
    },
    // id della scheda attiva: 'history' | 'settings'
    modelValue: {
      type: String,
      default: 'history',
    },
    // false finche' la configurazione non e' pronta
    ready: {
      type: Boolean,
      default: false,
    },
  },

  data() {
    return {
      tabs: TABS,
    };
  },
};
