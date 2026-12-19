// schede del menu: la prima e' quella aperta di default (vedi ChatModal)
const TABS = [
  { id: 'history', labelKey: 'menu.history' },
  { id: 'settings', labelKey: 'menu.settings' },
];

// passo del ridimensionamento da tastiera (px)
const KEY_STEP = 16;

export default {
  name: 'ChatMenuDrawer',
  emits: ['update:modelValue', 'toggle', 'default-click', 'close', 'resize'],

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
      KEY_STEP,
    };
  },

  beforeUnmount() {
    this.stopResize();
  },

  methods: {
    drawerEl() {
      return this.$el && this.$el.nodeType === 1 ? this.$el : null;
    },

    width() {
      const el = this.drawerEl();
      return el ? el.getBoundingClientRect().width : 0;
    },

    // trascinamento del bordo: la larghezza e' la distanza dal bordo sinistro
    startResize(e) {
      const el = this.drawerEl();
      if (!el || typeof window === 'undefined') {
        return;
      }
      this.dragLeft = el.getBoundingClientRect().left;
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
      window.addEventListener('pointermove', this.onResizeMove);
      window.addEventListener('pointerup', this.stopResize);
      window.addEventListener('pointercancel', this.stopResize);
      this.onResizeMove(e);
    },

    onResizeMove(e) {
      this.$emit('resize', e.clientX - this.dragLeft);
    },

    stopResize() {
      if (typeof window === 'undefined') {
        return;
      }
      window.removeEventListener('pointermove', this.onResizeMove);
      window.removeEventListener('pointerup', this.stopResize);
      window.removeEventListener('pointercancel', this.stopResize);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    },
  },
};
