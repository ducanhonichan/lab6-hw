import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import {
  mkdtemp,
  writeFile,
  unlink,
  rmdir,
} from "node:fs/promises";
import { relative, resolve } from "node:path";

const root = resolve("../..");

const fixture = await mkdtemp(
  resolve("mcp-test-")
);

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

let nextId = 1;

const timeout = setTimeout(() => {
  child.kill();
}, 20000);

async function request(method, params = {}) {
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

    const message = JSON.parse(line.value);

    if (message.id !== id) {
      continue;
    }

    assert.equal(message.jsonrpc, "2.0");

    if (message.error) {
      throw new Error(JSON.stringify(message.error));
    }

    return message.result;
  }
}

try {
  const init = await request("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: {
      name: "lab6-mcp-test",
      version: "1.0.0",
    },
  });

  child.stdin.write(
    JSON.stringify({
      jsonrpc: "2.0",
      method: "notifications/initialized",
    }) + "\n"
  );

  console.log("[PASS] MCP initialization");
  console.log("Protocol:", init.protocolVersion);
  console.log("Server:", init.serverInfo);

  const listed = await request("tools/list");

  const toolNames = listed.tools.map(
    (tool) => tool.name
  );

  assert.ok(toolNames.includes("check_env_leaks"));
  assert.ok(toolNames.includes("audit_wcag_buttons"));

  for (const tool of listed.tools) {
    assert.ok(tool.inputSchema);
    assert.ok(tool.outputSchema);
  }

  console.log("[PASS] Tool registration and schemas");
  console.log("Tools:", toolNames);

  const cleanSecrets = await request("tools/call", {
    name: "check_env_leaks",
    arguments: { dir: "apps/web" },
  });

  assert.equal(
    cleanSecrets.structuredContent.findingCount,
    0
  );

  console.log("[PASS] Clean secret scan");

  const cleanWcag = await request("tools/call", {
    name: "audit_wcag_buttons",
    arguments: { dir: "apps/web/src" },
  });

  assert.equal(
    cleanWcag.structuredContent.violationCount,
    0
  );

  console.log("[PASS] Clean accessibility scan");

  await writeFile(
    resolve(fixture, "secret.ts"),
    'const apiKey = "FAKE_TEST_SECRET_123456789";'
  );

  await writeFile(
    resolve(fixture, "bad.tsx"),
    'export const Bad = () => <><div onClick={() => {}}>Click</div><button /></>;'
  );

  const dir = relative(root, fixture);

  const badSecrets = await request("tools/call", {
    name: "check_env_leaks",
    arguments: { dir },
  });

  assert.equal(badSecrets.isError, true);
  assert.equal(
    badSecrets.structuredContent.findingCount,
    1
  );

  console.log("[PASS] Secret detection and isError");
  console.log(badSecrets.structuredContent);

  const badWcag = await request("tools/call", {
    name: "audit_wcag_buttons",
    arguments: { dir },
  });

  assert.equal(badWcag.isError, true);
  assert.equal(
    badWcag.structuredContent.violationCount,
    2
  );

  console.log("[PASS] WCAG detection and isError");
  console.log(badWcag.structuredContent);

  const invalidDir = await request("tools/call", {
    name: "check_env_leaks",
    arguments: {
      dir: `${dir}/missing-directory`,
    },
  });

  assert.equal(invalidDir.isError, true);

  console.log("[PASS] Recoverable tool error");
  console.log("ALL MCP TESTS PASSED");
} finally {
  clearTimeout(timeout);
  lines.close();
  child.kill();

  await unlink(
    resolve(fixture, "secret.ts")
  ).catch(() => {});

  await unlink(
    resolve(fixture, "bad.tsx")
  ).catch(() => {});

  await rmdir(fixture);
}