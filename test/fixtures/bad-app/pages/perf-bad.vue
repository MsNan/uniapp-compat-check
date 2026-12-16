<template>
  <view></view>
</template>

<script>
import { createApp as createVueApp } from 'vue';

export default {
  onLoad() {
    const vueApp = createVueApp({});
    vueApp.config.performance = true;
    app?.config?.['performance'] = false;
    createSSRApp({}).config.performance = true;
    app.config = {
      errorHandler() {},
      performance: true,
    };
  },
};

// 不应报：注释、字符串、其他对象的 config.performance、其他 app.config 配置项、Vue 2 的 Vue.config.performance
// app.config.performance = true;
const text = 'app.config.performance = true';
const settings = { config: { performance: true } };
settings.config.performance = false;
chart.config.performance = 1;
app.config.errorHandler = () => {};
app.config.globalProperties.$x = 1;
Vue.config.performance = true;
app.config.performance = false; // compat-check-ignore
</script>
