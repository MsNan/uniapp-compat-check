import Vue from 'vue';

Vue.filter('cap', (v) => v);
Vue.directive('focus', {});
Vue.compile('<view></view>');
Vue.nextTick(() => {});

const quoted = "Vue.filter('nope', (v) => v)";
// Vue.filter('comment', (v) => v);
// Vue.nextTick(() => {});
