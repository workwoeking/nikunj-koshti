const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const defaultConfig = getDefaultConfig(__dirname);
const defaultBlockList = Array.isArray(defaultConfig.resolver.blockList)
  ? defaultConfig.resolver.blockList
  : defaultConfig.resolver.blockList
  ? [defaultConfig.resolver.blockList]
  : [];

const lucideShimPath = path.resolve(
  __dirname,
  'src/components/ui/LucideIcons.js',
);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  resolver: {
    blockList: [
      ...defaultBlockList,
      /.*[/\\]\.cxx[/\\].*/,
      /.*[/\\]android[/\\](app[/\\])?build[/\\].*/,
    ],
    resolveRequest: (context, moduleName, platform) => {
      if (moduleName === 'lucide-react-native') {
        return {
          filePath: lucideShimPath,
          type: 'sourceFile',
        };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(defaultConfig, config);
