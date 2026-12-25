import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const env = { ...process.env };
delete env.LAB6_A11Y_APPROVAL_ID;

const child = spawn(
  process.execPath,
  ["dist/index.js"],
  {
    stdio: ["pipe", "pipe", "inherit"],
    env,
  }
);

const lines = createInterface({
  input: child.stdout,
});

const iterator = lines[Symbol.asyncIterator]();

const timeout = setTimeout(() => {
  child.kill();
}, 30000);

const protocolVersion = "2026-07-28";

const meta = {
  "io.modelcontextprotocol/protocolVersion":
    protocolVersion,

  "io.modelcontextprotocol/clientCapabilities": {},
};

let id = 0;

async function request(method, params = {}) {
  const requestId = ++id;

  child.stdin.write(
    JSON.stringify({
      jsonrpc: "2.0",
      id: requestId,
      method,
      params: {
        ...params,
        _meta: meta,
      },
    }) + "\n"
  );

  while (true) {
    const line = await iterator.next();

    if (line.done) {
      throw new Error("MCP connection closed.");
    }

    const message = JSON.parse(line.value);

    if (message.id !== requestId) continue;

    assert.equal(message.jsonrpc, "2.0");
    assert.ok(!message.error);

    return message.result;
  }
}

try {
  console.log("Protocol:", protocolVersion);

  const listed = await request("tools/list");

  assert.deepEqual(
    listed.tools.map(tool => tool.name).sort(),
    [
      "audit_wcag_route",
      "propose_a11y_patch",
      "scan_env_secrets",
    ]
  );

  console.log("[PASS] Modern MCP tools/list");

  const secrets = await request("tools/call", {
    name: "scan_env_secrets",
    arguments: {
      dir: "apps/web",
    },
  });

  assert.notEqual(secrets.isError, true);
  assert.equal(secrets.resultType, "complete");
  assert.equal(secrets.structuredContent.findingCount, 0);

  console.log("[PASS] Modern typed tool response");
  console.log(secrets.structuredContent);

  const invalid = await request("tools/call", {
    name: "scan_env_secrets",
    arguments: {
      dir: "nonexistent-audit-directory",
    },
  });

  assert.equal(invalid.isError, true);

  console.log("[PASS] Recoverable error handling");
  console.log("ALL MODERN MCP TESTS PASSED");
} finally {
  clearTimeout(timeout);
  lines.close();
  child.kill();
}
