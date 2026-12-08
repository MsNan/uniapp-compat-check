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
    Vue.extend({});
    console.log(this.$attrs, this.$listeners, this.$el);
    // #endif
    // #ifdef H5
    Vue.filter('h5', (v) => v);
    Vue.directive('h5', {});
    Vue.compile('<view/>');
    defineAsyncComponent(() => import('./h5.vue'));
    Vue.nextTick(() => {});
    Vue.extend({});
    console.log(this.$attrs, this.$el);
    // #endif
    // #ifdef APP-PLUS
    Vue.filter('app', (v) => v);
    Vue.directive('app', {});
    defineAsyncComponent(() => import('./app.vue'));
    Vue.nextTick(() => {});
    Vue.extend({});
    console.log(this.$attrs, this.$el);
    // #endif
  },
};
</script>
