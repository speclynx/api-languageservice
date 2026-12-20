import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo11 } from '../../target-specs.ts';

const actionOnlyAsyncapiLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_ACTION_ONLY_ASYNCAPI,
  source: 'apilint',
  message: 'action only applies to steps that target an AsyncAPI source description',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'missingField',
  linterParams: ['action'],
  marker: 'key',
  markerTarget: 'action',
  conditions: [
    {
      function: 'apilintArazzoStepSourceType',
      params: [['openapi']],
    },
  ],
  data: {},
  targetSpecs: [...Arazzo11],
};

export default actionOnlyAsyncapiLint;
