import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const conditionJSONPathValidLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_CRITERION_FIELD_CONDITION_JSONPATH_VALID,
  source: 'apilint',
  message:
    'Criterion "condition" must be a valid JSONPath expression (RFC 9535) when type is "jsonpath".',
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoConditionJSONPathValid',
  linterParams: [],
  marker: 'value',
  target: 'condition',
  data: {},
  targetSpecs: [...Arazzo],
};

export default conditionJSONPathValidLint;
