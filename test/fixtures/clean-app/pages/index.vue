<template>
  <view class="page" v-model="title">
    <text>{{ title }}</text>
    <view :id="'item-' + title"></view>
    <!-- comment should not flag: <view id="item-{{id}}"></view> -->
    <!-- comment should not flag: v-bind="$attrs" or this.$listeners -->
    <!-- #ifdef H5 || APP-PLUS -->
    <view v-pre id="item-{{title}}"></view>
    <view v-once>{{ title }}</view>
    <component :is="title"></component>
    <view v-bind="$attrs"></view>
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <view v-html="html"></view>
    <view id="h5-{{title}}"></view>
    <view v-cloak></view>
    <keep-alive><view /></keep-alive>
    <transition name="fade"><view /></transition>
    <view v-bind="$attrs" v-on="$listeners"></view>
    <!-- #endif -->
    <uni-transition name="fade"></uni-transition>
    <view :is-preview="title"></view>
    <!-- #ifdef APP-PLUS -->
    <view v-html="html"></view>
    <!-- #endif -->
  </view>
</template>

<script>
import { nextTick } from 'vue';

export default {
  data() {
    return {
      title: 'ok',
      html: '<p>hi</p>',
      model: { prop: 'x' },
    };
  },
  filters: {
    cap(v) {
      return v;
    },
  },
  methods: {
    activated() {
      return this.title;
    },
  },
  onLoad() {
    uni.setStorageSync('k', 'v');
    const info = uni.getSystemInfoSync();
    this.title = info.platform;
    this.$nextTick(() => {
      nextTick(() => {});
    });
    // #ifdef H5
    document.title = 'ok';
    window.scrollTo(0, 0);
    localStorage.setItem('k', 'v');
    Vue.filter('h5', (v) => v);
    Vue.directive('h5', {});
    Vue.compile('<view/>');
    defineAsyncComponent(() => import('./x.vue'));
    Vue.nextTick(() => {});
    console.log(this.$attrs, this.$listeners);
    // #endif
    // #ifdef WEB
    window.__clean = true;
    // #endif
    // #ifdef APP-PLUS
    plus.runtime.getProperty(plus.runtime.appid, () => {});
    // #endif
  },
};
</script>

<script module="chart" lang="renderjs">
export default {
  mounted() {
    // renderjs 运行在 App 视图层，可以使用浏览器对象
    if (typeof document !== 'undefined') {
      document.createElement('canvas');
    }
  },
};
</script>

<style>
.page { padding-bottom: var(--window-bottom); padding-top: var(--window-top); }
</style>

<style>
.item[class*="foo"] { color: red; }
.body, #body, tbody td { color: #333; }
.page { background: url(https://example.com/a.png); }
.row { width: 10px * 2; }
li:nth-child(2n * 1) { opacity: 1; }
/* #ifdef H5 */
* { box-sizing: border-box; }
body { margin: 0; background: url(//cdn.example.com/h5.png); }
/* #endif */
/* #ifdef MP-WEIXIN */
.page { background: url(//cdn.example.com/mp.png); }
/* #endif */
</style>
