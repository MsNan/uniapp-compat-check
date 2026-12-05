<template>
  <view>
    <!-- #ifdef H5 || MP-WEIXIN -->
    <view v-html="html"></view>
    <view v-once>{{ html }}</view>
    <keep-alive><view /></keep-alive>
    <!-- #endif -->
    <!-- #ifdef H5 -->
    <view v-once>{{ html }}</view>
    <keep-alive><view /></keep-alive>
    <view v-cloak></view>
    <!-- #endif -->
    <!-- #ifdef APP-PLUS -->
    <view v-once>{{ html }}</view>
    <component :is="html"></component>
    <keep-alive><view /></keep-alive>
    <view v-cloak></view>
    <!-- #endif -->
  </view>
</template>

<script>
export default {
  data() {
    return { html: '<p>x</p>' };
  },
  onLoad() {
    // 会编进 H5 和小程序，document 仍应报错
    // #ifdef H5 || MP-WEIXIN
    document.title = 'both';
    // #ifdef H5
    document.body.className = 'only-h5';
    // #endif
    // #endif

    // typeof 特征检测不报 WEB001
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      uni.showToast({ title: 'feature-detect' });
    }

    const conf = { foo: 'document', window: 1 };
    const x = conf.window;

    // 行内忽略
    window.__ignored = true; // compat-check-ignore

    // 注释和字符串里的名字不应报警
    const s = "document.getElementById('x')";
    // document.getElementById('nope');
  },
};
</script>

<style>
/* #ifdef H5 || MP-WEIXIN */
/* 会编进小程序，* 和 body 仍应报；MP 不是 App，url(//) 不应报 CSS003 */
* { box-sizing: border-box; }
body { margin: 0; }
.hero { background: url(//cdn.example.com/mixed.png); }
/* #endif */
/* #ifdef H5 */
* { margin: 0; }
body { font-size: 14px; }
/* #endif */
</style>
