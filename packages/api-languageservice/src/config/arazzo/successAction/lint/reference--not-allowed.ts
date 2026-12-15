import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

// In lists, the parser makes an object with a `reference` a Reusable Object. Only entries of
// `components`, which must be definitions, are still a Success Action Object with a `reference`.
const referenceNotAllowedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_SUCCESS_ACTION_FIELD_REFERENCE_NOT_ALLOWED,
  source: 'apilint',
  message:
    "'reference' is not allowed in 'components.successActions', each entry must be a full Success Action Object",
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
