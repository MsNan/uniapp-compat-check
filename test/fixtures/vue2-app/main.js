import Vue from 'vue';
import App from './App';

// Vue 2 项目从网页代码搬来的挂载写法
const vm = new Vue({
  el: '#app',
  ...App,
});
vm.$mount();
