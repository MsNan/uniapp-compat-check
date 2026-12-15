<template>
  <view></view>
</template>

<script>
import Vue from 'vue';

const a = new Vue({
  el: '#app',
  data() {
    return { el: 1 };
  },
});

const b = new Vue({
  ...{},
  el,
});

new window.Vue({
  'el': '#root',
});

// 不应报：注释、字符串、new Vue 以外的 el、方法名 el()、官方 Vue 2 入口写法
// const c = new Vue({ el: '#comment' });
const text = "new Vue({ el: '#string' })";
const config = { el: '#config' };
const d = new Vue({
  data() {
    return { el: '#data' };
  },
  methods: {
    el() {},
  },
});
const options = { el: '#var' };
const e = new Vue(options);
const app = new Vue({
  el: '#ignored', // compat-check-ignore
});
const f = new Vue({ // compat-check-ignore
  el: '#prev-ignored',
});
new Vue({
  ...{},
});
app.$mount();
</script>
