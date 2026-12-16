import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const sourceDescriptionsExpressionResolvedLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_RUNTIME_EXPRESSION_SOURCE_DESCRIPTION_RESOLVED,
  source: 'apilint',
  message: "'$sourceDescriptions' expression must name a declared source description",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoSourceDescriptionReferencesResolved',
  linterParams: [],
  marker: 'value',
  data: {},
  targetSpecs: [...Arazzo],
};

export default sourceDescriptionsExpressionResolvedLint;
