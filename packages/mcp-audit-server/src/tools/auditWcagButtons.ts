import ts from "typescript";
import { readdir, readFile, realpath } from "node:fs/promises";
import { resolve, relative, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(
  new URL("../../../../", import.meta.url)
);

interface Violation {
  file: string;
  line: number;
  rule: string;
  message: string;
}

function hasAttribute(
  attributes: ts.JsxAttributes,
  name: string
): boolean {
  return attributes.properties.some(
    (attribute) =>
      ts.isJsxAttribute(attribute) &&
      attribute.name.getText() === name
  );
}

function hasLabel(attributes: ts.JsxAttributes): boolean {
  return attributes.properties.some((attribute) => {
    if (!ts.isJsxAttribute(attribute)) {
      return false;
    }

    const name = attribute.name.getText();

    if (
      name !== "aria-label" &&
      name !== "aria-labelledby"
    ) {
      return false;
    }

    const value = attribute.initializer;

    if (!value) {
      return false;
    }

    if (ts.isStringLiteral(value)) {
      return value.text.trim().length > 0;
    }

    return (
      ts.isJsxExpression(value) &&
      value.expression !== undefined
    );
  });
}

function hasVisibleContent(
  children: readonly ts.JsxChild[]
): boolean {
  return children.some((child) => {
    if (ts.isJsxText(child)) {
      return child.text.trim().length > 0;
    }

    if (ts.isJsxExpression(child)) {
      return child.expression !== undefined;
    }

    if (ts.isJsxElement(child)) {
      return hasVisibleContent(child.children);
    }

    if (ts.isJsxFragment(child)) {
      return hasVisibleContent(child.children);
    }

    return false;
  });
}

export async function auditWcagButtons(dir: string) {
  const target = await realpath(resolve(ROOT, dir));
  const rel = relative(ROOT, target);

  if (
    rel === ".." ||
    rel.startsWith("../") ||
    rel.startsWith("..\\") ||
    isAbsolute(rel)
  ) {
    throw new Error("Directory must be inside the project.");
  }

  const violations: Violation[] = [];
  let scannedFiles = 0;

  async function walk(directory: string): Promise<void> {
    const entries = await readdir(directory, {
      withFileTypes: true,
    });

    for (const entry of entries) {
      const path = resolve(directory, entry.name);

      if (entry.isSymbolicLink()) {
        continue;
      }

      if (entry.isDirectory()) {
        if (
          !["node_modules", ".git", "dist"].includes(entry.name)
        ) {
          await walk(path);
        }

        continue;
      }

      if (
        !entry.isFile() ||
        !/\.(tsx|jsx)$/.test(entry.name)
      ) {
        continue;
      }

      const content = await readFile(path, "utf8");

      const source = ts.createSourceFile(
        path,
        content,
        ts.ScriptTarget.Latest,
        true,
        entry.name.endsWith(".tsx")
          ? ts.ScriptKind.TSX
          : ts.ScriptKind.JSX
      );

      scannedFiles++;

      function visit(node: ts.Node): void {
        if (
          ts.isJsxOpeningElement(node) ||
          ts.isJsxSelfClosingElement(node)
        ) {
          const tag = node.tagName.getText(source);

          const line =
            source.getLineAndCharacterOfPosition(
              node.getStart(source)
            ).line + 1;

          const file = relative(ROOT, path);

          const clickable =
            hasAttribute(node.attributes, "onClick");

          if (
            clickable &&
            ["div", "span", "section", "article", "img"]
              .includes(tag)
          ) {
            violations.push({
              file,
              line,
              rule: "Non-semantic interactive element",
              message:
                `Replace clickable <${tag}> with a semantic button.`,
            });
          }

          if (tag === "button") {
            const children =
              ts.isJsxOpeningElement(node) &&
              ts.isJsxElement(node.parent)
                ? node.parent.children
                : [];

            if (
              !hasLabel(node.attributes) &&
              !hasVisibleContent(children)
            ) {
              violations.push({
                file,
                line,
                rule: "Missing accessible button name",
                message:
                  "Add visible text or an appropriate ARIA label.",
              });
            }
          }
        }

        ts.forEachChild(node, visit);
      }

      visit(source);
    }
  }

  await walk(target);

  return {
    scannedFiles,
    violationCount: violations.length,
    violations,
  };
}