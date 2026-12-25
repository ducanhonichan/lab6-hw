import { createHash } from "node:crypto";
import { readFile, writeFile, realpath } from "node:fs/promises";
import { resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createTwoFilesPatch } from "diff";

const WEB_ROOT = fileURLToPath(
  new URL("../../../../apps/web/src/", import.meta.url)
);

interface PatchInput {
  file: string;
  oldText: string;
  newText: string;
}

export async function proposeA11yPatch(input: PatchInput) {
  const root = await realpath(WEB_ROOT);
  const target = await realpath(resolve(root, input.file));
  const rel = relative(root, target);

  if (
    rel === ".." ||
    rel.startsWith("../") ||
    rel.startsWith("..\\") ||
    isAbsolute(rel) ||
    !/\.(tsx|ts|css)$/.test(target)
  ) {
    throw new Error("Patch target is not allowed.");
  }

  if (
    !input.oldText ||
    input.oldText.length > 10000 ||
    input.newText.length > 10000
  ) {
    throw new Error("Invalid patch size.");
  }

  const before = await readFile(target, "utf8");

  if (before.split(input.oldText).length !== 2) {
    throw new Error("Patch must match exactly one source fragment.");
  }

  const after = before.replace(
    input.oldText,
    () => input.newText
  );

  if (before === after) {
    throw new Error("Patch contains no changes.");
  }

  const file = `apps/web/src/${rel.split(sep).join("/")}`;

  const diff = createTwoFilesPatch(
    `a/${file}`,
    `b/${file}`,
    before,
    after
  );

  const approvalId = createHash("sha256")
    .update(JSON.stringify([file, before, after]))
    .digest("hex");

  if (process.env.LAB6_A11Y_APPROVAL_ID !== approvalId) {
    return {
      applied: false,
      status: "approval_required",
      file,
      approvalId,
      diff,
    };
  }

  delete process.env.LAB6_A11Y_APPROVAL_ID;

  if (await readFile(target, "utf8") !== before) {
    throw new Error("Source changed during approval.");
  }

  await writeFile(target, after, "utf8");

  return {
    applied: true,
    status: "applied",
    file,
    approvalId,
    diff,
  };
}
