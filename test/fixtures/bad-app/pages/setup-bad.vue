<script setup>
import { ref, onLoad, onShow } from 'vue';
import { onReady } from '@vue/composition-api';

const title = ref('bad');
onLoad(() => {});
onShow(() => {});
onReady(() => {});
</script>

<template>
  <view>{{ title }}</view>
</template>
