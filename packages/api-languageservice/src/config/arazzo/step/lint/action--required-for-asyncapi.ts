import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo11 } from '../../target-specs.ts';

// The specification text does not mark the field as required, while the JSON Schema and the design
// discussions do. The rule follows the schema until OAI/Arazzo-Specification#692 is answered.
const actionRequiredForAsyncapiLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_ACTION_REQUIRED_FOR_ASYNCAPI,
  source: 'apilint',
  message: 'action is required in a step that targets an AsyncAPI operation',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'hasRequiredField',
  linterParams: ['action'],
  marker: 'key',
  markerTarget: 'operationId',
  conditions: [
    {
      function: 'missingField',
      params: ['operationId'],
      negate: true,
    },
    {
      function: 'apilintArazzoStepSourceType',
      params: [['asyncapi']],
    },
  ],
  data: {},
  targetSpecs: [...Arazzo11],
};

export default actionRequiredForAsyncapiLint;
