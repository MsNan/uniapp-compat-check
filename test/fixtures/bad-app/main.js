import Vue from 'vue';

Vue.filter('cap', (v) => v);
Vue.directive('focus', {});
Vue.compile('<view></view>');
Vue.nextTick(() => {});

const quoted = "Vue.filter('nope', (v) => v)";
// Vue.filter('comment', (v) => v);
// Vue.nextTick(() => {});

// Vue 3 入口写法：app.config.performance
import { createSSRApp } from 'vue';
export function createApp() {
  const app = createSSRApp({});
  app.config.performance = true;
  return { app };
}

// Vue 3 全局自定义指令：app.directive(
app.directive('focus', {
  mounted(el) {},
});
