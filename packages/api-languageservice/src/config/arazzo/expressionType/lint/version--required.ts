import { DiagnosticSeverity } from 'vscode-languageserver-types';

import ApilintCodes from '../../../codes.ts';
import { LinterMeta } from '../../../../apidom-language-types.ts';
import { Arazzo } from '../../target-specs.ts';

// The specification requires `version` in 1.0 and 1.1. The defaults 1.1 lists per type apply when
// no Expression Type Object is given, as in `type: jsonpath`. The descriptions in the 1.1 JSON
// Schema call `version` optional, but the schema requires it (OAI/Arazzo-Specification#558).
const versionRequiredLint: LinterMeta = {
  code: ApilintCodes.ARAZZO_EXPRESSION_TYPE_FIELD_VERSION_REQUIRED,
  source: 'apilint',
  message: "should always have a 'version'",
  severity: DiagnosticSeverity.Error,
  linterFunction: 'hasRequiredField',
  linterParams: ['version'],
  marker: 'key',
  data: {
    quickFix: [
      {
        message: "add 'version' field",
        action: 'addChild',
        snippetYaml: 'version: \n  ',
        snippetJson: '"version": "",\n    ',
      },
    ],
  },
  targetSpecs: [...Arazzo],
};

export default versionRequiredLint;
