import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

// In lists, the parser makes an object with a `reference` a Reusable Object. Only entries of
// `components`, which must be definitions, are still a Parameter Object with a `reference`.
const referenceNotAllowedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_PARAMETER_FIELD_REFERENCE_NOT_ALLOWED,
  source: 'apilint',
  message:
    "'reference' is not allowed in 'components.parameters', each entry must be a full Parameter Object",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'missingField',
  linterParams: ['reference'],
  marker: 'key',
  markerTarget: 'reference',
  conditions: [
    {
      function: 'apilintElementOrClass',
      params: [['reusable']],
      negate: true,
    },
  ],
  targetSpecs: [...Arazzo],
};

export default referenceNotAllowedLint;
