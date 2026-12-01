<template>
  <view>{{ title }} {{ payload }}</view>
</template>

<script>
export default {
  props: {
    data: { type: Object, default: () => ({}) },
    payload: { type: String, default: '' },
  },
  data: () => ({
    title: 'ok',
  }),
  methods: {
    data() {
      return this.title;
    },
  },
};
</script>
