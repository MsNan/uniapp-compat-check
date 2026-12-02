<template>
  <view>
    <view id="item-{{id}}"></view>
    <image src='{{url}}'></image>
  </view>
</template>

<script>
export default {
  data() {
    return { id: 1, url: '' };
  },
};
</script>
