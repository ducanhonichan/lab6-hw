import assert from "node:assert/strict";
import { MockLanguageModelV4 } from "ai/test";
import { createQaAgent, MAX_STEPS } from "../dist/index.js";

function mockResponse(toolName, toolCallId, input) {
  return {
    content: [
      {
        type: "tool-call",
        toolCallId,
        toolName,
        input: JSON.stringify(input),
      },
    ],
    finishReason: {
      unified: "tool-calls",
      raw: "tool-calls",
    },
    usage: {
      inputTokens: {
        total: 10,
        noCache: 10,
        cacheRead: 0,
        cacheWrite: 0,
      },
      outputTokens: {
        total: 5,
        text: 5,
        reasoning: 0,
      },
    },
    warnings: [],
  };
}

// Test 1: Human approval gate
const approvalModel = new MockLanguageModelV4({
  doGenerate: async () =>
    mockResponse("propose_a11y_patch", "approval-1", {
      file: "__nonexistent__.tsx",
      oldText: "before",
      newText: "after",
    }),
});

const approvalResult = await createQaAgent(
  approvalModel
).generate({
  prompt: "Test approval gate.",
});

assert.ok(
  approvalResult.steps[0].content.some(
    (item) => item.type === "tool-approval-request"
  )
);

assert.equal(
  approvalResult.steps[0].toolResults.length,
  0
);

console.log("[PASS] Human approval required");
console.log("[PASS] No unauthorized patch executed");

// Test 2: Maximum agent steps
let calls = 0;

const loopModel = new MockLanguageModelV4({
  doGenerate: async () =>
    mockResponse(
      "scan_env_secrets",
      `loop-${++calls}`,
      {}
    ),
});

const loopResult = await createQaAgent(
  loopModel
).generate({
  prompt: "Test bounded tool loop.",
});

assert.equal(loopResult.steps.length, MAX_STEPS);
assert.equal(calls, MAX_STEPS);

console.log(`[PASS] Maximum step limit: ${MAX_STEPS}`);
console.log("ALL QA AGENT TESTS PASSED");