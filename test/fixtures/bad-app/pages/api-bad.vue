<template functional>
  <view>{{ title | cap }}</view>
</template>

<script>
import { defineAsyncComponent, defineComponent } from 'vue';

export default {
  functional: true,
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
};
</script>
