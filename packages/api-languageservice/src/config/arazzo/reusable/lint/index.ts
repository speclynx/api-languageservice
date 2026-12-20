import referenceRequiredLint from './reference--required.ts';
import referenceTypeLint from './reference--type.ts';
import allowedFieldsLint from './allowed-fields.ts';
import referenceResolvedLint from './reference--resolved.ts';

const lints = [referenceRequiredLint, referenceTypeLint, referenceResolvedLint, allowedFieldsLint];

export default lints;
