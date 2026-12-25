import ts from "typescript";
import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve, relative, isAbsolute, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(
  new URL("../../../../", import.meta.url)
);

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "coverage",
]);

const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".json",
  ".mjs",
  ".cjs",
]);

const RULES = [
  {
    name: "Hardcoded credential",
    pattern:
      /(?:api[_-]?key|api[_-]?secret|password|secret|access[_-]?token)\s*["']?\s*[:=]\s*["'][^"'\r\n]{8,}["']/i,
  },
  {
    name: "Hardcoded MongoDB credentials",
    pattern: /mongodb(?:\+srv)?:\/\/[^:\s]+:[^@\s]+@/i,
  },
  {
    name: "Private key",
    pattern: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
  },
  {
    name: "AWS access key",
    pattern: /\bAKIA[A-Z0-9]{16}\b/,
  },
  {
    name: "Legacy Heroku endpoint",
    pattern: /https?:\/\/[a-z0-9.-]+\.herokuapp\.com/i,
  },
];

interface Finding {
  file: string;
  line: number;
  rule: string;
}

function isInsideRoot(path: string): boolean {
  const rel = relative(ROOT, path);

  return (
    rel !== ".." &&
    !rel.startsWith("../") &&
    !rel.startsWith("..\\") &&
    !isAbsolute(rel)
  );
}

function isGitIgnored(path: string): boolean {
  try {
    execFileSync(
      "git",
      ["check-ignore", "--quiet", "--", relative(ROOT, path)],
      {
        cwd: ROOT,
        stdio: "ignore",
      }
    );

    return true;
  } catch {
    return false;
  }
}

function findAstCredentials(
  file: string,
  path: string,
  content: string
): Finding[] {
  if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(path)) {
    return [];
  }

  const source = ts.createSourceFile(
    path,
    content,
    ts.ScriptTarget.Latest,
    true
  );

  const findings: Finding[] = [];

  const credentialName =
    /api[_-]?key|api[_-]?secret|password|secret|access[_-]?token|private[_-]?key/i;

  function visit(node: ts.Node) {
    if (
      ts.isVariableDeclaration(node) ||
      ts.isPropertyAssignment(node)
    ) {
      const initializer = node.initializer;

      if (
        credentialName.test(node.name.getText(source)) &&
        initializer &&
        ts.isStringLiteralLike(initializer) &&
        initializer.text.length >= 8 &&
        !/^(demo|dummy|example|placeholder|your[_-])/i.test(initializer.text)
      ) {
        findings.push({
          file,
          line: source.getLineAndCharacterOfPosition(
            node.getStart(source)
          ).line + 1,
          rule: "AST hardcoded credential",
        });
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(source);

  return findings;
}

export async function checkEnvLeaks(dir: string) {
  const target = await realpath(resolve(ROOT, dir));

  if (!isInsideRoot(target)) {
    throw new Error("Directory must be inside the project.");
  }

  const findings: Finding[] = [];
  let scannedFiles = 0;

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, {
      withFileTypes: true,
    });

    for (const entry of entries) {
      const path = resolve(directory, entry.name);
      const file = relative(ROOT, path);

      if (entry.isSymbolicLink()) {
        continue;
      }

      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) {
          await walk(path);
        }

        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const isPrivateFile =
        (entry.name === ".env" ||
          entry.name.startsWith(".env.")) &&
        entry.name !== ".env.example";

      if (
        isPrivateFile ||
        entry.name === "serviceAccountKey.json"
      ) {
        if (!isGitIgnored(path)) {
          findings.push({
            file,
            line: 0,
            rule: "Sensitive file is not Git-ignored",
          });
        }

        continue;
      }

      if (
        entry.name !== ".env.example" &&
        !SOURCE_EXTENSIONS.has(extname(entry.name))
      ) {
        continue;
      }

      if (entry.name === "package-lock.json") {
        continue;
      }

      if ((await stat(path)).size > 1024 * 1024) {
        continue;
      }

      const content = await readFile(path, "utf8");
      const lines = content.split(/\r?\n/);

      scannedFiles++;
      findings.push(...findAstCredentials(file, path, content));

      lines.forEach((line, index) => {
        for (const rule of RULES) {
          if (rule.pattern.test(line)) {
            findings.push({
              file,
              line: index + 1,
              rule: rule.name,
            });
          }
        }
      });
    }
  }

  await walk(target);

  return {
    scannedFiles,
    findingCount: findings.length,
    findings,
  };
}