<template>
  <view>
    <view v-once>{{ title }}</view>
    <view v-pre>raw</view>
    <view v-cloak></view>
    <view v-is="Foo"></view>
    <component :is="comp"></component>
    <view :is="comp"></view>
    <transition name="fade"><view /></transition>
    <transition-group name="list"><view /></transition-group>
    <keep-alive><comp /></keep-alive>
  </view>
</template>

<script>
export default {
  data() {
    return { title: 'x', comp: 'comp' };
  },
};
</script>
