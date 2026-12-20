import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo11, AsyncAPI3 } from '../../target-specs.ts';

// An error, as the specification has a step send or receive "as defined by the referenced AsyncAPI
// description". Whether the two have to match is asked in OAI/Arazzo-Specification#692.
const actionMatchesOperationLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_ACTION_MATCHES_OPERATION,
  source: 'apilint',
  message: 'action differs from the action of the AsyncAPI operation',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoActionMatchesOperation',
  linterParams: [],
  marker: 'value',
  target: 'action',
  conditions: [
    {
      function: 'apilintArazzoStepSourceSpec',
      params: [AsyncAPI3],
    },
  ],
  data: {},
  targetSpecs: [...Arazzo11],
};

export default actionMatchesOperationLint;
