import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const requestBodyNotWithWorkflowIdLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_REQUEST_BODY_NOT_WITH_WORKFLOW_ID,
  source: 'apilint',
  message:
    'requestBody is passed to an operation, it is not allowed in a step that targets a workflow',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'missingField',
  linterParams: ['requestBody'],
  marker: 'key',
  markerTarget: 'requestBody',
  conditions: [
    {
      function: 'missingField',
      params: ['workflowId'],
      negate: true,
    },
  ],
  data: {},
  targetSpecs: [...Arazzo],
};

export default requestBodyNotWithWorkflowIdLint;
