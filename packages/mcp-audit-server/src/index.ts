import { McpServer } from "@modelcontextprotocol/server";
import {
  serveStdio,
  StdioServerTransport,
} from "@modelcontextprotocol/server/stdio";

import { z } from "zod/v4";
import { checkEnvLeaks } from "./tools/checkEnvLeaks.js";
import { auditWcagRoute } from "./tools/auditWcagRoute.js";
import { proposeA11yPatch } from "./tools/proposeA11yPatch.js";

const server = new McpServer({
  name: "lab6-hw-mcp-audit-server",
  version: "2.0.0",
});

server.registerTool(
  "scan_env_secrets",
  {
    description: "Scan project files for exposed credentials without revealing secret values.",

    inputSchema: z.object({
      dir: z.string().min(1).default("."),
    }),

    outputSchema: z.object({
      scannedFiles: z.number().int().nonnegative(),
      findingCount: z.number().int().nonnegative(),
      findings: z.array(z.object({
        file: z.string(),
        line: z.number().int().nonnegative(),
        rule: z.string(),
      })),
    }),

    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },

  async ({ dir }) => {
    console.error("[MCP] Running scan_env_secrets");

    try {
      const result = await checkEnvLeaks(dir);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch {
      return {
        isError: true,
        content: [{ type: "text" as const, text: "Secret scan failed." }],
      };
    }
  }
);

server.registerTool(
  "audit_wcag_route",
  {
    description: "Audit an approved local route using Playwright accessibility snapshots and axe-core.",

    inputSchema: z.object({
      url: z.url().default("http://localhost:5173/"),
    }),

    outputSchema: z.object({
      url: z.string(),
      violationCount: z.number().int().nonnegative(),
      snapshot: z.string(),
      violations: z.array(z.object({
        id: z.string(),
        impact: z.string(),
        description: z.string(),
        help: z.string(),
        affectedNodes: z.number(),
        targets: z.array(z.string()),
      })),
    }),

    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      openWorldHint: false,
    },
  },

  async ({ url }) => {
    console.error("[MCP] Running audit_wcag_route");

    try {
      const result = await auditWcagRoute(url);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch {
      return {
        isError: true,
        content: [{ type: "text" as const, text: "Route audit failed." }],
      };
    }
  }
);

server.registerTool(
  "propose_a11y_patch",
  {
    description: "Generate a unified accessibility patch. Apply only after explicit developer approval.",

    inputSchema: z.object({
      file: z.string().min(1),
      oldText: z.string().min(1).max(10000),
      newText: z.string().max(10000),
    }),

    outputSchema: z.object({
      applied: z.boolean(),
      status: z.enum(["approval_required", "applied"]),
      file: z.string(),
      approvalId: z.string(),
      diff: z.string(),
    }),

    annotations: {
      readOnlyHint: false,
      destructiveHint: true,
      openWorldHint: false,
    },
  },

  async (input) => {
    console.error("[MCP] Running propose_a11y_patch");

    try {
      const result = await proposeA11yPatch(input);
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch {
      return {
        isError: true,
        content: [{ type: "text" as const, text: "Patch rejected." }],
      };
    }
  }
);

serveStdio(() => server, {
  transport: new StdioServerTransport(),
  onerror: error => {
    console.error("[MCP] Transport error:", error);
  },
});

console.error("[MCP] Homework 2 server ready via stdio.");
