<template>
  <view></view>
</template>

<script>
// #ifdef H5
app.directive('h5', {});
// #endif
// #ifdef APP-PLUS
app.directive('app', {});
// #endif
// #ifdef H5 || MP-WEIXIN
app.directive('h5mp', {});
// #endif
// #ifndef H5
app.directive('notH5', {});
// #endif
// #ifndef MP-WEIXIN
app.directive('notMp', {});
// #endif
</script>
