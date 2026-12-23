const { getDefaultConfig } = require('expo/metro-config');
const { withDevkit } = require('miaoda-expo-devkit/metro');

const config = getDefaultConfig(__dirname);

// 排除 CDP 测试产物与浏览器 profile：Edge 退出时会动态删除 profile 子目录，
// 若被 Metro 的 watcher 监控会导致 ENOENT 崩溃。
config.watcher.blockList = [
  ...(config.watcher.blockList || []),
  /[/\\]\.autotest[/\\]/,
];

module.exports = withDevkit(config);
