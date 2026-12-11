const path = require('path');
const fieldModulesConfig = require('../../field-modules');

module.exports = fieldModulesConfig({
	entry: { index: path.resolve(__dirname, 'src/admin-dataview/fields.jsx') },
	outputPath: path.resolve(__dirname, 'build/admin-dataview-fields'),
});
