const config = require('openmrs/default-rspack-config');

module.exports = (env, argv = {}) => {
  if (argv.mode === 'production') {
    // The style loader would inline the styles' source maps into the JavaScript that students download.
    // The rule configs are merged with lodash merge, which merges arrays by index, so the undefined entry leaves
    // the style loader alone.
    const withoutSourceMap = { options: { sourceMap: false } };
    Object.assign(config.cssRuleConfig, { use: [undefined, withoutSourceMap] });
    Object.assign(config.scssRuleConfig, { use: [undefined, withoutSourceMap, withoutSourceMap] });
  }
  return config(env, argv);
};
