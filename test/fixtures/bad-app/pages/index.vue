<style>
* { margin: 0; padding: 0; }
body { font-size: 16px; }
.hero { background: url(//cdn.example.com/hero.png); }
</style>

<template>
  <view>
    <view v-html="html"></view>
  </view>
</template>

<script>
import axios from 'axios';
import jQuery from 'jquery';

export default {
  data() {
    return { html: '<p>x</p>' };
  },
  onLoad() {
    document.getElementById('app');
    window.location.href = '/x';
    localStorage.setItem('k', 'v');
    sessionStorage.setItem('k', 'v');
    const xhr = new XMLHttpRequest();
    navigator.userAgent;
    indexedDB.open('db');
    axios.get('/api');
    jQuery('#app');
    plus.runtime.quit();
    // typo platform name:
    // #ifdef MP_WEIXIN
    uni.showToast({ title: 'typo' });
    // #endif
    // unclosed:
    // #ifdef H5
    window.__left_open = true;
  },
};
</script>
