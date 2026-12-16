import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const messageExpressionNotOpenapiLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_RUNTIME_EXPRESSION_MESSAGE_NOT_OPENAPI,
  source: 'apilint',
  message: "'$message' expression is not defined in a step that targets an OpenAPI operation",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoMessageExpressionAllowed',
  linterParams: [],
  marker: 'value',
  data: {},
  targetSpecs: [...Arazzo],
};

export default messageExpressionNotOpenapiLint;
