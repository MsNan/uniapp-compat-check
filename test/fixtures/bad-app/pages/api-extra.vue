<template>
  <view v-if="$isServer"></view>
</template>

<script>
import { resolveComponent } from 'vue';

Vue.config.devtools = true;
Vue.config.keyCodes = { f1: 112 };
Vue.config.performance = true;
Vue.config.productionTip = false;

export default {
  comments: true,
  data() {
    return { comments: [] };
  },
  mounted() {
    console.log(this.$isServer);
    resolveComponent('MyCard');
    resolveDynamicComponent('MyCard');
    resolveDirective('focus');
    withDirectives(null, []);
    createRenderer({});
  },
};
</script>
