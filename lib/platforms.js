'use strict';

/** Official %PLATFORM% values from https://uniapp.dcloud.io/tutorial/platform */
const PLATFORM_IDS = [
  'VUE3',
  'VUE3-VAPOR',
  'VUE2',
  'UNI-APP-X',
  'uniVersion',
  'APP',
  'APP-PLUS',
  'APP-PLUS-NVUE',
  'APP-NVUE',
  'APP-ANDROID',
  'APP-IOS',
  'APP-HARMONY',
  'H5',
  'WEB',
  'MP-WEIXIN',
  'MP-ALIPAY',
  'MP-BAIDU',
  'MP-TOUTIAO',
  'MP-LARK',
  'MP-QQ',
  'MP-KUAISHOU',
  'MP-JD',
  'MP-360',
  'MP-HARMONY',
  'MP-XHS',
  'MP',
  'QUICKAPP-WEBVIEW',
  'QUICKAPP-WEBVIEW-UNION',
  'QUICKAPP-WEBVIEW-HUAWEI',
];

const PLATFORM_SET = new Set(PLATFORM_IDS);
const MODE_FLAGS = new Set(['VUE3', 'VUE3-VAPOR', 'VUE2', 'UNI-APP-X']);
const WEB_IDS = new Set(['H5', 'WEB']);

/** Concrete compile targets used to test whether a condition can be true. */
const TARGETS = {
  web: ['H5'],
  appPlus: ['APP-PLUS'],
  appNvue: ['APP-NVUE'],
  appAndroid: ['APP-ANDROID'],
  appIos: ['APP-IOS'],
  appHarmony: ['APP-HARMONY'],
  mpWeixin: ['MP-WEIXIN'],
  mpAlipay: ['MP-ALIPAY'],
  mpBaidu: ['MP-BAIDU'],
  mpToutiao: ['MP-TOUTIAO'],
  mpLark: ['MP-LARK'],
  mpQq: ['MP-QQ'],
  mpKuaishou: ['MP-KUAISHOU'],
  mpJd: ['MP-JD'],
  mp360: ['MP-360'],
  mpHarmony: ['MP-HARMONY'],
  mpXhs: ['MP-XHS'],
  quickUnion: ['QUICKAPP-WEBVIEW-UNION'],
  quickHuawei: ['QUICKAPP-WEBVIEW-HUAWEI'],
};

function isOfficialPlatform(id) {
  return PLATFORM_SET.has(id);
}

/**
 * Official implications (tutorial/platform):
 * - H5 and WEB are the same web target
 * - APP is true for any App compile
 * - APP-PLUS includes APP-NVUE and APP-VUE
 * - APP-PLUS-NVUE and APP-NVUE are the same
 * - MP is true for any mini-program / 元服务 listed under MP
 * - QUICKAPP-WEBVIEW includes the union and Huawei variants
 */
function definedSetFor(primary) {
  const s = new Set();
  if (primary === 'H5' || primary === 'WEB') {
    s.add('H5');
    s.add('WEB');
  } else if (primary === 'APP-PLUS') {
    s.add('APP');
    s.add('APP-PLUS');
  } else if (primary === 'APP-NVUE' || primary === 'APP-PLUS-NVUE') {
    s.add('APP');
    s.add('APP-NVUE');
    s.add('APP-PLUS-NVUE');
    s.add('APP-PLUS');
  } else if (primary === 'APP-ANDROID' || primary === 'APP-IOS' || primary === 'APP-HARMONY') {
    s.add('APP');
    s.add(primary);
    // Android/iOS/Harmony may be js-engine (APP-PLUS) or uni-app x; treat as possibly APP-PLUS.
    s.add('APP-PLUS');
  } else if (primary === 'APP') {
    s.add('APP');
    s.add('APP-PLUS');
  } else if (primary === 'MP') {
    s.add('MP');
    s.add('MP-WEIXIN');
  } else if (String(primary).startsWith('MP-')) {
    s.add('MP');
    s.add(primary);
  } else if (primary === 'QUICKAPP-WEBVIEW') {
    s.add('QUICKAPP-WEBVIEW');
  } else if (String(primary).startsWith('QUICKAPP-WEBVIEW-')) {
    s.add('QUICKAPP-WEBVIEW');
    s.add(primary);
  } else if (primary) {
    s.add(primary);
  }
  return s;
}

const MP_TARGETS = Object.keys(TARGETS).filter((k) => k.startsWith('mp'));
const APP_TARGETS = ['appPlus', 'appNvue', 'appAndroid', 'appIos', 'appHarmony'];
const NONWEB_TARGETS = Object.keys(TARGETS).filter((k) => k !== 'web');

module.exports = {
  PLATFORM_IDS,
  PLATFORM_SET,
  MODE_FLAGS,
  WEB_IDS,
  TARGETS,
  MP_TARGETS,
  APP_TARGETS,
  NONWEB_TARGETS,
  isOfficialPlatform,
  definedSetFor,
};
