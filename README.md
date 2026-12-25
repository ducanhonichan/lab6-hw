# Lab 6 Homework - Social Evidence Platform

**Student:** Tran Ha Duc Anh - 24520128

## Project Links

- GitHub: https://github.com/ducanhonichan/lab6-hw
- Live Website: https://lab6-hw-web.onrender.com
- Backend API: https://lab6-hw-api.onrender.com
- API Health: https://lab6-hw-api.onrender.com/api/v2/health
- GitHub Actions: https://github.com/ducanhonichan/lab6-hw/actions
- Successful CI Run: https://github.com/ducanhonichan/lab6-hw/actions/runs/51839950094

## Homework 1 - Social Evidence Platform

- React 19, TypeScript and Zod validation.
- Firebase Authentication and authenticated API operations.
- Express 5 and MongoDB Atlas persistence.
- Signed Cloudinary media uploads with progress feedback.
- Optimistic user interactions and rollback handling.
- Pusher realtime updates with deduplication and cleanup.
- Keyboard-accessible stories carousel.

## Homework 2 - MCP QA Agent

- Custom MCP audit server using stdio transport.
- scan_env_secrets: read-only environment secret scanning.
- audit_wcag_route: Playwright and axe accessibility auditing.
- propose_a11y_patch: accessibility patch proposals with explicit approval.
- AI-powered QA agent with a maximum of 15 steps.
- Human approval before source modifications.
- Repository-level AGENTS.md instructions.

## Homework 3 - Man Dan FC Tracker

- Simulated football match results.
- Consecutive losing streak calculation.
- League position and recent match history.
- Accessible fan reaction stories.
- Realtime match updates.
- GitHub Actions quality gate.
- Sentry error monitoring and browser tracing.
- Core Web Vitals instrumentation.
- Public deployment on Render.

## Repository Structure

    apps/
      api/                Express backend
      web/                React frontend
    packages/
      mcp-audit-server/   MCP accessibility and security tools
      qa-agent/           AI-powered QA agent
    .github/workflows/    CI quality gate
    AGENTS.md
    AI_FAILURE_AUDIT.md

## Local Development

Requirements: Node.js 26, npm, MongoDB Atlas,
Firebase, Cloudinary and Pusher.

Install dependencies from the repository root:

    npm ci
    npx playwright install chromium

Configure local environment files using the
.env.example templates. Keep all real credentials
and Firebase service account files outside Git.

Start API and frontend in separate terminals:

    npm run dev --workspace api
    npm run dev --workspace web

Local frontend: http://localhost:5173
Local backend: http://localhost:3001

## Testing

    npm run typecheck --workspaces
    npm run build --workspaces
    npm run lint --workspace web
    npm run test --workspace web
    npm run test:e2e --workspace web
    npm run test --workspace mcp-audit-server
    npm run test --workspace qa-agent

For the live QA agent, configure its required environment
variables and start the local frontend before running:

    npm run build --workspaces
    npm run start --workspace qa-agent -- --check

## Verified Results

| Check | Result |
|---|---|
| TypeScript type checking | PASS |
| Production builds | PASS |
| ESLint | PASS |
| Vitest | 17/17 PASS |
| Playwright E2E | 7/7 PASS |
| MCP and QA agent tests | PASS |
| Automated WCAG route audit | 0 violations |
| Local Lighthouse Accessibility | 100/100 |
| Environment leak scan | 0 findings |
| npm dependency audit | 0 vulnerabilities at verification |
| GitHub Actions | SUCCESS |
| Sentry test error | Received |
| Render backend deployment | SUCCESS |
| Render frontend deployment | SUCCESS |

## Limitations and Security

- Football results are fictional simulation data.
- Mongoose 9.13.6 was selected instead of Mongoose 8
  after dependency security issues were identified.
- Accessibility scores are automated measurements,
  not proof of complete WCAG conformance.
- Local measurements showed good LCP and INP,
  but CLS requires further improvement.
- The frontend build reports a large JavaScript bundle warning.
- Render Free services may experience cold starts.
- Monitoring configuration requires continued privacy review.
- Never commit real credentials. Rotate exposed credentials.
