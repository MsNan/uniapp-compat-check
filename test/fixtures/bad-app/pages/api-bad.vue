<template functional>
  <view v-bind="$attrs" v-on="$listeners">{{ title | cap }}</view>
</template>

<script>
import { defineAsyncComponent, defineComponent, onActivated, onDeactivated } from 'vue';

export default {
  functional: true,
  delimiters: ['[[', ']]'],
  extends: {},
  model: { prop: 'title', event: 'change' },
  inheritAttrs: false,
  directives: {
    focus: {},
  },
  filters: {
    cap(v) {
      return v;
    },
  },
  template: '<view>{{ title }}</view>',
  render(h) {
    return h('view', this.title);
  },
  activated() {},
  deactivated() {},
  mounted() {
    Vue.nextTick(() => {});
    Vue.extend({});
    console.log(this.$attrs, this.$listeners, this.$el);
    onActivated(() => {});
  },
};
</script>
