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
  model: { prop: 'title', event: 'change' },
  inheritAttrs: false,
  activated() {},
  mounted() {
    console.log(this.$attrs, this.$listeners);
  },
};
// #endif
</script>
