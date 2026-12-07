<template>
  <view></view>
</template>

<script>
export default {
  data() {
    return { title: 'x' };
  },
  onLoad() {
    // #ifdef H5 || MP-WEIXIN
    Vue.filter('both', (v) => v);
    defineAsyncComponent(() => import('./x.vue'));
    Vue.nextTick(() => {});
    console.log(this.$attrs, this.$listeners);
    // #endif
    // #ifdef H5
    Vue.filter('h5', (v) => v);
    Vue.directive('h5', {});
    Vue.compile('<view/>');
    defineAsyncComponent(() => import('./h5.vue'));
    Vue.nextTick(() => {});
    console.log(this.$attrs);
    // #endif
    // #ifdef APP-PLUS
    Vue.filter('app', (v) => v);
    Vue.directive('app', {});
    defineAsyncComponent(() => import('./app.vue'));
    Vue.nextTick(() => {});
    console.log(this.$attrs);
    // #endif
  },
};
</script>
