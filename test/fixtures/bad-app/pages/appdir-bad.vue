<template>
  <view></view>
</template>

<script>
import { createApp as createVueApp } from 'vue';

export default {
  onLoad() {
    const vueApp = createVueApp({});
    vueApp.directive('focus', {});
    app?.directive('hl', {});
    app['directive']('pin', {});
    app.use({}).directive('chain', {});
    createSSRApp({}).directive('direct', {});
  },
  directives: {
    local: {},
  },
};

// 不应报：注释、字符串、其他对象上的 directive、不带调用的 app.directive、Vue.directive（由 VUE007 报）
// app.directive('comment', {});
const text = "app.directive('str', {})";
editor.directive('other', {});
const reg = app.directive;
Vue.directive('legacy', {});
app.directive('ignored', {}); // compat-check-ignore
</script>
