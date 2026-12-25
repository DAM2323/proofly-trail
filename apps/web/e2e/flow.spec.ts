import { expect, test, type Browser, type Page } from "@playwright/test";

/** Opens a fresh sandbox with the guided simulation switched off. */
async function openSandbox(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    localStorage.setItem("pt_tour_person", "done");
    localStorage.setItem("pt_tour_lender", "done");
  });
  const page = await context.newPage();
  await page.goto("/en");
  await page.getByRole("button", { name: "Try it", exact: true }).first().click();
  await page.waitForURL("**/en/app");
  await expect(page.locator('[data-tour="quota"]')).toContainText("577.48");
  return page;
}

async function createLink(page: Page): Promise<{ url: string; shareId: string; reportId: string }> {
  await page.goto("/en/app?tab=share");
  const [response] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/shares")),
    page.locator('[data-tour-act="share"]').click(),
  ]);
  expect(response.status()).toBe(200);
  return { ...(await response.json()), reportId: response.request().postDataJSON().reportId };
}

const send = (page: Page, path: string, method: string, body?: unknown) =>
  page.evaluate(
    async ([p, m, b]) => (await fetch(p!, { method: m!, headers: { "content-type": "application/json" }, body: b })).status,
    [path, method, body === undefined ? undefined : JSON.stringify(body)] as const,
  );

test("the whole flow: upload, explain, share, decide, dispute, revoke", async ({ browser }) => {
  const person = await openSandbox(browser);

  await person.goto("/en/app?tab=documents");
  await person.locator('[data-tour-act="sample-electricity"]').click();
  await expect(person.locator('[data-tour-result=""]').first()).toBeVisible();
  await person.goto("/en/app");
  await expect(person.locator('[data-tour="quota"]')).toContainText("590.90");

  await person.locator('[data-tour-act="coach"]').click();
  await expect(person.locator('[data-tour="coach"]')).toContainText("590.9");

  const { url, shareId } = await createLink(person);
  const lender = await (await browser.newContext()).newPage();
  await lender.addInitScript(() => localStorage.setItem("pt_tour_lender", "done"));
  await lender.goto(new URL(url).pathname);
  await expect(lender.locator('[data-tour="quota"]')).toContainText("590.90");
  // The lender never receives transactions or who paid.
  expect(await lender.content()).not.toMatch(/Transfer from client|occurredOn|counterpartyHash/);
  await lender.locator('[data-tour="decide"] textarea').fill("A smaller amount fits better.");
  await lender.locator('[data-tour-act="counter"]').click();
  await expect(lender.locator('[data-tour="decide"] [data-tour-result]')).toBeVisible();

  await person.goto("/en/app?tab=share");
  await expect(person.locator('[data-tour="decisions"]')).toContainText("A smaller amount fits better.");

  await person.goto("/en/app?tab=history");
  await person.locator('[data-tour="disputes"] textarea').fill("The October water bill was paid on time.");
  await person.locator('[data-tour-act="appeal"]').click();
  await expect(person.locator('[data-tour="disputes"]')).toContainText("The October water bill was paid on time.");

  expect(await send(person, `/api/shares/${shareId}`, "DELETE")).toBe(200);
  await lender.reload();
  await expect(lender.getByRole("heading", { name: "This link is no longer valid" })).toBeVisible();
});

test("one visitor cannot touch another visitor's file", async ({ browser }) => {
  const [owner, other] = await Promise.all([openSandbox(browser), openSandbox(browser)]);
  const { shareId, reportId } = await createLink(owner);
  expect(await send(other, "/api/appeals", "POST", { reportId, field: "monthly_income", explanation: "This is not my report." })).toBe(404);
  expect(await send(other, `/api/shares/${shareId}`, "DELETE")).toBe(404);
});

test("bad input and missing sessions are refused", async ({ browser, request }) => {
  expect((await request.post("/api/debt", { data: { amount: 1 } })).status()).toBe(401);
  expect((await request.post("/api/demo", { headers: { origin: "https://other.example" } })).status()).toBe(403);
  const person = await openSandbox(browser);
  expect(await send(person, "/api/debt", "POST", { amount: "x" })).toBe(400);
  expect(await send(person, "/api/documents", "POST", {})).toBe(400);
});

test("the guided simulation runs from start to end in Spanish", async ({ page }) => {
  await page.goto("/es");
  await page.getByRole("button", { name: "Probar", exact: true }).first().click();
  await page.waitForURL("**/es/app");
  const card = page.getByRole("dialog");
  const total = 17;
  for (let step = 1; step <= total; step++) {
    await expect(card).toContainText(`Paso ${step} de ${total}`, { timeout: 20_000 });
    const next = card.getByRole("button", { name: /^(Siguiente|Empezar simulación|Explorar por mi cuenta)$/ });
    const example = card.locator("button.bg-inverse").filter({ hasNotText: /^(Siguiente|Empezar simulación|Explorar por mi cuenta)$/ });
    if (await example.count()) {
      const crossesSides = /vista/.test(await example.innerText());
      await example.click();
      if (crossesSides) continue;
      await expect(card.getByRole("status")).toContainText("✓", { timeout: 20_000 });
    }
    await next.click();
  }
  await expect(card).toHaveCount(0);
});

test("an unknown address shows the not-found page in its language", async ({ page }) => {
  await page.goto("/es/no-existe");
  await expect(page.getByRole("heading", { name: "Esta página no existe" })).toBeVisible();
});
