import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);

export async function auditWcagRoute(url: string) {
  const target = new URL(url);

  if (
    !ALLOWED_ORIGINS.has(target.origin) ||
    target.username ||
    target.password
  ) {
    throw new Error("Only approved local application routes are allowed.");
  }

  const browser = await chromium.launch({ headless: true });

  try {
    const context = await browser.newContext({
      serviceWorkers: "block",
    });

    await context.route("**/*", async (route) => {
      const request = route.request();

      if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
        await route.abort();
        return;
      }

      if (
        request.isNavigationRequest() &&
        !ALLOWED_ORIGINS.has(new URL(request.url()).origin)
      ) {
        await route.abort();
        return;
      }

      await route.continue();
    });

    const page = await context.newPage();

    const response = await page.goto(target.href, {
      waitUntil: "domcontentloaded",
      timeout: 15000,
    });

    if (!response?.ok()) {
      throw new Error("Unable to load the requested route.");
    }

    await page.locator("#root > *").first().waitFor({
      state: "visible",
      timeout: 10000,
    });

    const snapshot = await page.locator("body").ariaSnapshot();

    const results = await new AxeBuilder({ page })
      .withTags([
        "wcag2a",
        "wcag2aa",
        "wcag21a",
        "wcag21aa",
        "wcag22aa",
      ])
      .analyze();

    const violations = results.violations.map(violation => ({
      id: violation.id,
      impact: violation.impact ?? "unknown",
      description: violation.description,
      help: violation.help,
      affectedNodes: violation.nodes.length,
      targets: violation.nodes.flatMap(node =>
        node.target.map(target => String(target))
      ),
    }));

    return {
      url: target.href,
      violationCount: violations.length,
      violations,
      snapshot: snapshot.slice(0, 12000),
    };
  } finally {
    await browser.close();
  }
}
