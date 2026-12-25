import { McpServer } from "@modelcontextprotocol/server";

import {
  serveStdio,
  StdioServerTransport,
} from "@modelcontextprotocol/server/stdio";

import { z } from "zod/v4";

import { checkEnvLeaks } from "./tools/checkEnvLeaks.js";
import { auditWcagButtons } from "./tools/auditWcagButtons.js";

const server = new McpServer({
  name: "mcp-audit-server",
  version: "2.0.0",
});

server.registerTool(
  "check_env_leaks",
  {
    description:
      "Scan project files for hardcoded credentials, exposed environment files, and legacy Heroku endpoints.",

    inputSchema: z.object({
      dir: z.string().min(1).default("."),
    }),

    outputSchema: z.object({
      scannedFiles: z.number().int().nonnegative(),
      findingCount: z.number().int().nonnegative(),
      findings: z.array(
        z.object({
          file: z.string(),
          line: z.number().int().nonnegative(),
          rule: z.string(),
        })
      ),
    }),

    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },

  async ({ dir }) => {
    console.error("[MCP] Running check_env_leaks");

    try {
      const result = await checkEnvLeaks(dir);

      return {
        isError: result.findingCount > 0,

        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result),
          },
        ],

        structuredContent: result,
      };
    } catch {
      return {
        isError: true,

        content: [
          {
            type: "text" as const,
            text: "Scan failed. Check the project directory.",
          },
        ],
      };
    }
  }
);

server.registerTool(
  "audit_wcag_buttons",
  {
    description:
      "Inspect React JSX and TSX for non-semantic clickable elements and buttons without accessible names.",

    inputSchema: z.object({
      dir: z.string().min(1).default("apps/web/src"),
    }),

    outputSchema: z.object({
      scannedFiles: z.number().int().nonnegative(),
      violationCount: z.number().int().nonnegative(),

      violations: z.array(
        z.object({
          file: z.string(),
          line: z.number().int().nonnegative(),
          rule: z.string(),
          message: z.string(),
        })
      ),
    }),

    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },

  async ({ dir }) => {
    console.error("[MCP] Running audit_wcag_buttons");

    try {
      const result = await auditWcagButtons(dir);

      return {
        isError: result.violationCount > 0,

        content: [
          {
            type: "text" as const,
            text: JSON.stringify(result),
          },
        ],

        structuredContent: result,
      };
    } catch {
      return {
        isError: true,

        content: [
          {
            type: "text" as const,
            text: "Accessibility audit failed. Check the directory.",
          },
        ],
      };
    }
  }
);

serveStdio(() => server, {
  transport: new StdioServerTransport(),

  onerror: (error) => {
    console.error("[MCP] Transport error:", error);
  },
});

console.error("[MCP] Audit server is running via stdio.");