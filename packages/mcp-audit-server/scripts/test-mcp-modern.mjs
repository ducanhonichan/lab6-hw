import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";

const child = spawn(
  process.execPath,
  ["dist/index.js"],
  {
    stdio: ["pipe", "pipe", "inherit"],
  }
);

const lines = createInterface({
  input: child.stdout,
});

const iterator = lines[Symbol.asyncIterator]();

const timeout = setTimeout(() => {
  child.kill();
}, 20000);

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

    if (message.id !== requestId) {
      continue;
    }

    assert.equal(message.jsonrpc, "2.0");
    assert.ok(!message.error);

    return message.result;
  }
}

try {
  console.log("Protocol:", protocolVersion);

  const listed = await request("tools/list");

  const names = listed.tools.map(
    (tool) => tool.name
  );

  assert.ok(names.includes("check_env_leaks"));
  assert.ok(names.includes("audit_wcag_buttons"));

  console.log("[PASS] Modern MCP tools/list");
  console.log("Tools:", names);

  const secrets = await request("tools/call", {
    name: "check_env_leaks",

    arguments: {
      dir: "apps/web",
    },
  });

  assert.equal(secrets.isError, false);
  assert.equal(secrets.resultType, "complete");
  assert.equal(
    secrets.structuredContent.findingCount,
    0
  );

  console.log("[PASS] check_env_leaks");
  console.log(secrets.structuredContent);

  const wcag = await request("tools/call", {
    name: "audit_wcag_buttons",

    arguments: {
      dir: "apps/web/src",
    },
  });

  assert.equal(wcag.isError, false);
  assert.equal(wcag.resultType, "complete");
  assert.equal(
    wcag.structuredContent.violationCount,
    0
  );

  console.log("[PASS] audit_wcag_buttons");
  console.log(wcag.structuredContent);

  const invalid = await request("tools/call", {
    name: "check_env_leaks",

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