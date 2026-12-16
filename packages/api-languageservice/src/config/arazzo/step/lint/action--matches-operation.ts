import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo11 } from '../../target-specs.ts';

// A warning, as the specification does not say that the two must match: an AsyncAPI document describes
// its operations from the point of view of one application, which may be the other side of the step.
const actionMatchesOperationLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_ACTION_MATCHES_OPERATION,
  source: 'apilint',
  message: 'action differs from the action of the AsyncAPI operation',
  severity: DiagnosticSeverity.Warning,
  linterFunction: 'apilintArazzoActionMatchesOperation',
  linterParams: [],
  marker: 'value',
  target: 'action',
  data: {},
  targetSpecs: [...Arazzo11],
};

export default actionMatchesOperationLint;
