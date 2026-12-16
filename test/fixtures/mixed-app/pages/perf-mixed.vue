<template>
  <view></view>
</template>

<script>
// #ifdef H5
app.config.performance = true;
// #endif
// #ifdef APP-PLUS
app.config.performance = true;
// #endif
// #ifdef H5 || MP-WEIXIN
app.config.performance = true;
// #endif
// #ifndef H5
app.config.performance = true;
// #endif
</script>
