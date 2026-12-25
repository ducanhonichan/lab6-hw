import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { createServer } from "node:http";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import {
  mkdtemp,
  writeFile,
  readFile,
  rm,
} from "node:fs/promises";
import { relative, resolve } from "node:path";

const root = resolve("../..");
const webRoot = resolve(root, "apps/web/src");

const fixture = await mkdtemp(resolve("mcp-test-"));
const patchFixture = await mkdtemp(
  resolve(webRoot, "mcp-test-")
);

const server = createServer((req, res) => {
  const button = req.url === "/bad"
    ? '<button type="button"></button>'
    : '<button type="button">Verify</button>';

  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
  });

  res.end(`
    <!doctype html>
    <html lang="en">
      <head>
        <title>MCP Test</title>
      </head>
      <body>
        <div id="root">
          <main>
            <h1>Accessibility Test</h1>
            ${button}
          </main>
        </div>
      </body>
    </html>
  `);
});

async function withClient(callback, approvalId) {
  const env = { ...process.env };
  delete env.LAB6_A11Y_APPROVAL_ID;

  if (approvalId) {
    env.LAB6_A11Y_APPROVAL_ID = approvalId;
  }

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
  let nextId = 1;

  const timeout = setTimeout(
    () => child.kill(),
    60000
  );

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

      if (message.id !== id) continue;

      assert.equal(message.jsonrpc, "2.0");
      assert.ok(!message.error);

      return message.result;
    }
  }

  try {
    await request("initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: {
        name: "lab6-homework-test",
        version: "1.0.0",
      },
    });

    child.stdin.write(
      JSON.stringify({
        jsonrpc: "2.0",
        method: "notifications/initialized",
      }) + "\n"
    );

    return await callback(request);
  } finally {
    clearTimeout(timeout);
    lines.close();
    child.kill();
  }
}

const patchPath = resolve(patchFixture, "Demo.tsx");

const sourceBefore =
  'export const Demo = () => <button type="button">Verify</button>;';

const sourceAfter =
  'export const Demo = () => <button type="button" aria-label="Verify evidence">Verify</button>;';

const patchInput = {
  file: relative(webRoot, patchPath),
  oldText: sourceBefore,
  newText: sourceAfter,
};

try {
  server.listen(4173, "127.0.0.1");
  await once(server, "listening");

  await writeFile(patchPath, sourceBefore, "utf8");

  const approvalId = await withClient(async (request) => {
    const list = await request("tools/list");

    assert.deepEqual(
      list.tools.map(tool => tool.name).sort(),
      [
        "audit_wcag_route",
        "propose_a11y_patch",
        "scan_env_secrets",
      ]
    );

    for (const tool of list.tools) {
      assert.ok(tool.inputSchema);
      assert.ok(tool.outputSchema);
      assert.equal(
        tool.annotations.readOnlyHint,
        tool.name !== "propose_a11y_patch"
      );
    }

    console.log("[PASS] Three typed MCP tools registered");

    const dir = relative(root, fixture);

    await writeFile(
      resolve(fixture, "clean.ts"),
      'export const title = "Lab 6";',
      "utf8"
    );

    const clean = await request("tools/call", {
      name: "scan_env_secrets",
      arguments: { dir },
    });

    assert.equal(clean.structuredContent.findingCount, 0);

    console.log("[PASS] Clean secret scan");

    const sampleValue = randomBytes(20).toString("hex");
    const variable = ["api", "Key"].join("");

    await writeFile(
      resolve(fixture, "secret.ts"),
      `const ${variable} = ${JSON.stringify(sampleValue)};`,
      "utf8"
    );

    const detected = await request("tools/call", {
      name: "scan_env_secrets",
      arguments: { dir },
    });

    assert.ok(detected.structuredContent.findingCount > 0);
    assert.notEqual(detected.isError, true);
    assert.ok(!JSON.stringify(detected).includes(sampleValue));

    console.log("[PASS] Secret detected without value disclosure");

    const cleanWcag = await request("tools/call", {
      name: "audit_wcag_route",
      arguments: {
        url: "http://127.0.0.1:4173/",
      },
    });

    assert.equal(cleanWcag.structuredContent.violationCount, 0);
    assert.ok(cleanWcag.structuredContent.snapshot.length > 0);

    console.log("[PASS] Clean WCAG scan and accessibility snapshot");

    const badWcag = await request("tools/call", {
      name: "audit_wcag_route",
      arguments: {
        url: "http://127.0.0.1:4173/bad",
      },
    });

    assert.ok(badWcag.structuredContent.violationCount > 0);

    assert.ok(
      badWcag.structuredContent.violations.some(
        violation => violation.id === "button-name"
      )
    );

    console.log("[PASS] WCAG violation detected");

    const invalid = await request("tools/call", {
      name: "scan_env_secrets",
      arguments: {
        dir: "nonexistent-audit-directory",
      },
    });

    assert.equal(invalid.isError, true);

    const external = await request("tools/call", {
      name: "audit_wcag_route",
      arguments: {
        url: "https://example.invalid",
      },
    });

    assert.equal(external.isError, true);

    console.log("[PASS] Invalid paths and external URLs rejected");

    const preview = await request("tools/call", {
      name: "propose_a11y_patch",
      arguments: patchInput,
    });

    const proposal = preview.structuredContent;

    assert.equal(proposal.applied, false);
    assert.equal(proposal.status, "approval_required");
    assert.ok(proposal.diff.includes("Verify evidence"));

    assert.equal(
      await readFile(patchPath, "utf8"),
      sourceBefore
    );

    console.log("[PASS] Unified diff preview does not modify source");

    return proposal.approvalId;
  });

  await withClient(async (request) => {
    const applied = await request("tools/call", {
      name: "propose_a11y_patch",
      arguments: patchInput,
    });

    assert.equal(applied.structuredContent.applied, true);
    assert.equal(applied.structuredContent.status, "applied");

    assert.equal(
      await readFile(patchPath, "utf8"),
      sourceAfter
    );

    console.log("[PASS] Approved patch applied successfully");
  }, approvalId);

  console.log("ALL MCP TESTS PASSED");
} finally {
  if (server.listening) {
    await new Promise(resolve => server.close(resolve));
  }

  await rm(fixture, {
    recursive: true,
    force: true,
  });

  await rm(patchFixture, {
    recursive: true,
    force: true,
  });
}
