<script setup>
import { ref } from 'vue';
import { onLoad, onShow } from '@dcloudio/uni-app';

const title = ref('ok');
onLoad(() => {});
onShow(() => {});
</script>

<template>
  <view>{{ title }}</view>
</template>
