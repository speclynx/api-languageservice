import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo, AsyncAPI3 } from '../../target-specs.ts';

const operationIdResolvedAsyncapi3Lint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_OPERATION_ID_RESOLVED,
  source: 'apilint',
  message: 'operationId must name an existing operation of its source description',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoOperationIdResolvedAsyncAPI3',
  linterParams: [],
  marker: 'value',
  target: 'operationId',
  conditions: [
    {
      function: 'apilintArazzoStepSourceSpec',
      params: [AsyncAPI3],
    },
  ],
  data: {},
  targetSpecs: [...Arazzo],
};

export default operationIdResolvedAsyncapi3Lint;
