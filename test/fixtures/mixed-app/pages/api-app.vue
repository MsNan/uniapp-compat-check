<script>
// #ifdef APP-PLUS
export default {
  functional: true,
  directives: {
    focus: {},
  },
  template: '<view/>',
  render(h) {
    return h('view');
  },
  delimiters: ['[[', ']]'],
  model: { prop: 'title', event: 'change' },
  inheritAttrs: false,
  activated() {},
  mounted() {
    Vue.extend({});
    console.log(this.$attrs, this.$listeners, this.$el);
  },
};
// #endif
</script>
