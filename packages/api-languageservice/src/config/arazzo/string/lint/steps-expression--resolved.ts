import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const stepsExpressionResolvedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_RUNTIME_EXPRESSION_STEP_RESOLVED,
  source: 'apilint',
  message: "'$steps' expression must refer to the outputs of an existing step of the same workflow",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoStepReferencesResolved',
  linterParams: [],
  marker: 'value',
  data: {},
  targetSpecs: [...Arazzo],
};

export default stepsExpressionResolvedLint;
