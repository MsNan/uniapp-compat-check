<template>
  <view></view>
</template>

<script>
import Vue from 'vue';

// #ifdef H5
new Vue({ el: '#h5' });
// #endif
// #ifdef APP-PLUS
new Vue({ el: '#app-plus' });
// #endif
// #ifdef H5 || MP-WEIXIN
new Vue({ el: '#h5-or-mp' });
// #endif
// #ifndef H5
new Vue({ el: '#not-h5' });
// #endif
</script>
