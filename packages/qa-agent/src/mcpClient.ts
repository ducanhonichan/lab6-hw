import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod/v4";

const MCP_SERVER = fileURLToPath(
  new URL("../../mcp-audit-server/dist/index.js", import.meta.url)
);

const ResponseSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.number(), z.string()]).optional(),
  result: z.unknown().optional(),
  error: z.unknown().optional(),
});

type McpRequest = {
  name: string;
  arguments: Record<string, unknown>;
};

export async function callMcpTools(
  program: string,
  args: string[],
  requests: McpRequest[],
  approvedPatchId?: string
): Promise<unknown[]> {
  const env = { ...process.env };

  delete env.GOOGLE_GENERATIVE_AI_API_KEY;
  delete env.LAB6_A11Y_APPROVAL_ID;

  if (approvedPatchId) {
    env.LAB6_A11Y_APPROVAL_ID = approvedPatchId;
  }

  const child = spawn(
    process.execPath,
    [resolve(program), ...args],
    {
      stdio: ["pipe", "pipe", "inherit"],
      env,
    }
  );

  const lines = createInterface({
    input: child.stdout,
  });

  const iterator = lines[Symbol.asyncIterator]();
  let nextId = 1;

  const timeout = setTimeout(() => {
    child.kill();
  }, 120000);

  async function request(
    method: string,
    params: Record<string, unknown> = {}
  ): Promise<unknown> {
    const id = nextId++;

    child.stdin.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params,
      }) + "\n"
    );

    while (true) {
      const line = await iterator.next();

      if (line.done) {
        throw new Error("MCP connection closed.");
      }

      const parsed: unknown = JSON.parse(line.value);
      const response = ResponseSchema.safeParse(parsed);

      if (!response.success || response.data.id !== id) {
        continue;
      }

      if (response.data.error) {
        throw new Error("MCP request failed.");
      }

      return response.data.result;
    }
  }

  try {
    await request("initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: {
        name: "lab6-qa-agent",
        version: "1.0.0",
      },
    });

    child.stdin.write(
      JSON.stringify({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      }) + "\n"
    );

    const results: unknown[] = [];

    for (const tool of requests) {
      results.push(await request("tools/call", tool));
    }

    return results;
  } finally {
    clearTimeout(timeout);
    lines.close();
    child.kill();
  }
}

export async function scanSecrets() {
  return callMcpTools(MCP_SERVER, [], [
    {
      name: "scan_env_secrets",
      arguments: { dir: "." },
    },
  ]);
}

export async function auditWcag(
  url = "http://localhost:5173/"
) {
  return callMcpTools(MCP_SERVER, [], [
    {
      name: "audit_wcag_route",
      arguments: { url },
    },
  ]);
}

export interface A11yPatchInput {
  file: string;
  oldText: string;
  newText: string;
}

const PatchResponseSchema = z.object({
  isError: z.boolean().optional(),
  structuredContent: z.object({
    applied: z.boolean(),
    status: z.enum(["approval_required", "applied"]),
    file: z.string(),
    approvalId: z.string().regex(/^[a-f0-9]{64}$/),
    diff: z.string(),
  }),
});

export async function previewA11yPatch(
  input: A11yPatchInput
) {
  const [result] = await callMcpTools(MCP_SERVER, [], [
    {
      name: "propose_a11y_patch",
      arguments: { ...input },
    },
  ]);

  const response = PatchResponseSchema.parse(result);

  if (
    response.isError ||
    response.structuredContent.applied ||
    response.structuredContent.status !== "approval_required"
  ) {
    throw new Error("Invalid patch preview.");
  }

  return response.structuredContent;
}

export async function applyApprovedA11yPatch(
  input: A11yPatchInput,
  approvalId: string
) {
  const [result] = await callMcpTools(
    MCP_SERVER,
    [],
    [
      {
        name: "propose_a11y_patch",
        arguments: { ...input },
      },
    ],
    approvalId
  );

  const response = PatchResponseSchema.parse(result);

  if (
    response.isError ||
    !response.structuredContent.applied ||
    response.structuredContent.status !== "applied" ||
    response.structuredContent.approvalId !== approvalId
  ) {
    throw new Error("Patch approval failed.");
  }

  return response.structuredContent;
}

export async function browserSnapshot() {
  return callMcpTools(
    "./node_modules/@playwright/mcp/cli.js",
    ["--headless", "--isolated", "--browser", "chrome"],
    [
      {
        name: "browser_navigate",
        arguments: { url: "http://localhost:5173" },
      },
      {
        name: "browser_snapshot",
        arguments: {},
      },
    ]
  );
}

export async function auditDevTools() {
  return callMcpTools(
    "./node_modules/chrome-devtools-mcp/out/Default/gen/src/bin/chrome-devtools-mcp.js",
    [
      "--headless",
      "--isolated",
      "--no-page-id-routing",
      "--no-usage-statistics",
      "--no-performance-crux",
    ],
    [
      {
        name: "navigate_page",
        arguments: {
          type: "url",
          url: "http://localhost:5173",
        },
      },
      {
        name: "list_console_messages",
        arguments: {},
      },
      {
        name: "list_network_requests",
        arguments: {},
      },
      {
        name: "performance_start_trace",
        arguments: {
          reload: true,
          autoStop: true,
        },
      },
    ]
  );
}
