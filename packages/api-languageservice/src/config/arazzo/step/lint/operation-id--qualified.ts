import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const operationIdQualifiedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_OPERATION_ID_QUALIFIED,
  source: 'apilint',
  message:
    "operationId must be specified as '$sourceDescriptions.<name>.<operationId>' when there are multiple source descriptions with operations",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoOperationIdQualified',
  linterParams: [],
  marker: 'value',
  target: 'operationId',
  data: {},
  targetSpecs: [...Arazzo],
};

export default operationIdQualifiedLint;
