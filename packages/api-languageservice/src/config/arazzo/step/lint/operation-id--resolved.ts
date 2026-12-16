import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const operationIdResolvedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_OPERATION_ID_RESOLVED,
  source: 'apilint',
  message: 'operationId must name an existing operation of its source description',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoOperationIdResolved',
  linterParams: [],
  marker: 'value',
  target: 'operationId',
  data: {},
  targetSpecs: [...Arazzo],
};

export default operationIdResolvedLint;
