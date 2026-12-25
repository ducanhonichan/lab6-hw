# AI Failure Audit - Lab 6 Homework

Student: Tran Ha Duc Anh - 24520128

This journal documents implementation problems, AI-assisted
corrections, human verification and remaining limitations.

## 1. Dependency and TypeScript Compatibility

Problem:
An incompatible TypeScript dependency caused ESLint failures.

Correction:
Compatible TypeScript versions were pinned for the
application and MCP/QA workspaces.

Verification:
Type checking, ESLint, production builds and CI succeeded.

## 2. Dependency Security

Problem:
The initially selected Mongoose 8 dependency tree
introduced reported security vulnerabilities.

Correction:
Mongoose was upgraded to version 9.13.6.

Verification:
npm audit reported zero vulnerabilities at verification.

Limitation:
This deliberately deviates from the original Mongoose 8
requirement and should be disclosed during assessment.

## 3. MCP Secret Scanner Validation

Problem:
Scanning logic needed to distinguish real secret findings
from legitimate templates and test fixtures.

Correction:
AST and regular-expression checks were refined.
Sensitive findings are redacted.

Verification:
MCP tests succeeded and the final repository scan
reported zero findings across 61 files.

## 4. Human Approval for Accessibility Patches

Problem:
An automated accessibility patch cannot be assumed
correct or allowed to modify source files without approval.

Correction:
Patch proposals use explicit human approval,
source validation and controlled file modification.

Verification:
Approval and rejection scenarios were exercised.
Rejected changes did not modify the source.
Approved test patches were applied.

## 5. Accessibility Corrections

Problem:
An initial accessibility patch did not fully resolve
the stories carousel labeling issue. A definition-list
structure also caused a serious automated violation.

Correction:
Redundant labels were corrected and the definition-list
markup was repaired.

Verification:
The automated route audit reported zero violations.
Local Lighthouse Accessibility reached 100/100.
Keyboard navigation was also exercised in E2E tests.

## 6. Sentry SDK Compatibility

Problem:
The installed Sentry SDK rejected the sendDefaultPii
configuration property during TypeScript compilation.

Correction:
The unsupported property was removed and event
filtering was retained in the monitoring configuration.

Verification:
Type checking, linting and builds passed.
Sentry received the intentional monitoring test error.

Limitation:
Client-side filtering alone does not guarantee that
Sentry stores no personal information. Server-side
privacy settings require review.

## 7. Vite and Environment Configuration

Problem:
A duplicate Vite process caused a command-lock error.
The monitoring test also failed before its configuration
was loaded correctly.

Correction:
The environment configuration was saved and the existing
Vite process was restarted.

Verification:
The monitoring test reached Sentry successfully.

## 8. Core Web Vitals

Observed local measurements:
- LCP: approximately 240 ms (good).
- INP: 8 ms in one interaction measurement (good).
- CLS: approximately 0.455 in another run (poor).

Limitation:
Layout stability requires additional optimization.
These are development measurements, not production
field performance guarantees.

## 9. Deployment

Problem:
A backend bound only to localhost could not serve
external Render traffic.

Correction:
A validated HOST environment variable was introduced.
Render uses 0.0.0.0 and its assigned PORT.
Firebase credentials are supplied through a secret file.

Verification:
Both Render deployments succeeded.
The deployed frontend supported authentication and
displayed persisted match data and realtime connectivity.

## Final Verification

- Vitest: 17/17 passed.
- Playwright: 7/7 passed.
- MCP and QA agent tests: passed.
- Automated WCAG audit: zero violations.
- Lighthouse Accessibility: 100/100 locally.
- GitHub Actions: successful.
- Sentry monitoring test: received.
- Live API and frontend: deployed.

AI assistance was used for implementation, debugging,
test generation and documentation. Results were checked
through actual commands, browser interactions and CI.

Remaining work includes credential rotation where needed,
monitoring privacy review, bundle size optimization and
improved layout stability.
