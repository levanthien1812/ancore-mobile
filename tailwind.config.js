const palette = require('./src/shared/theme/palette.json');

module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: { extend: { colors: palette } },
};
