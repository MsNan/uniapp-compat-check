import Vue from 'vue';

Vue.filter('cap', (v) => v);
Vue.directive('focus', {});
Vue.compile('<view></view>');

const quoted = "Vue.filter('nope', (v) => v)";
// Vue.filter('comment', (v) => v);
