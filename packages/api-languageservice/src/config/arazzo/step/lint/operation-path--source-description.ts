import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

const operationPathSourceDescriptionLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_STEP_FIELD_OPERATION_PATH_SOURCE_DESCRIPTION,
  source: 'apilint',
  message:
    "operationPath must identify a source description with a '$sourceDescriptions' Runtime Expression",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'apilintArazzoSourceDescriptionPath',
  linterParams: [],
  marker: 'value',
  target: 'operationPath',
  data: {},
  targetSpecs: [...Arazzo],
};

export default operationPathSourceDescriptionLint;
