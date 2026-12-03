module.exports = function configure(api) {
  const origin = api.cache.using(() => process.env.MOBILE_API_URL ?? '');

  return {
    presets: ['module:@react-native/babel-preset'],
    plugins: [function inlineMobileApiUrl({ types }) {
      // Only the public API URL is compiled into the app bundle.
      return {
        visitor: {
          ReferencedIdentifier(path) {
            if (path.node.name === 'CATERLY_MOBILE_API_URL' && !path.scope.hasBinding(path.node.name)) {
              path.replaceWith(types.stringLiteral(origin));
            }
          },
        },
      };
    }],
  };
};
