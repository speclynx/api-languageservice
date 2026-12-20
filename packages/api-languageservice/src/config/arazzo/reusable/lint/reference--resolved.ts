import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const referenceResolvedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_REUSABLE_FIELD_REFERENCE_RESOLVED,
  source: 'apilint',
  message:
    "reference must resolve to an existing entry of 'components', of the kind that the list takes",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoComponentReferenceResolved',
  linterParams: [],
  marker: 'value',
  target: 'reference',
  data: {},
  targetSpecs: [...Arazzo],
};

export default referenceResolvedLint;
