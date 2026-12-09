<template>
  <view></view>
</template>

<script>
export default {
  onLoad() {
    // #ifdef H5 || MP-WEIXIN
    Vue.config.devtools = true;
    console.log(this.$isServer);
    resolveComponent('both');
    // #endif
    // #ifdef H5
    Vue.config.keyCodes = {};
    console.log(this.$isServer);
    resolveComponent('h5');
    // #endif
    // #ifdef APP-PLUS
    Vue.config.performance = true;
    console.log(this.$isServer);
    resolveComponent('app');
    // #endif
  },
};
</script>
