import { expect, test } from "@playwright/test";

const academy = "/academia/";
const course = `${academy}aquarismo-agua-doce/`;
const first = `${course}meu-primeiro-aquario/`;
const second = `${course}tipos-de-filtros/`;
const third = `${course}escolhendo-o-substrato/`;
const production = "https://uberpeixes-institutional-site.pages.dev";

test("Academia is in the site navigation and searches the responsive curriculum", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(
    page.getByRole("link", { name: "Conhecer a Academia" }),
  ).toHaveAttribute("href", academy);
  await menu.getByRole("link", { name: "Academia" }).click();
  await expect(page).toHaveURL(new RegExp(`${academy}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Academia\s*Uberpeixes/,
  );
  const cards = page.locator(".academy-lesson-link");
  await expect(cards).toHaveCount(20);
  await expect(page.locator("[data-academy-module]")).toHaveCount(10);
  expect(
    await page.locator("html").evaluate((html) => html.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  const links = await cards.evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute("href")!),
  );
  expect(new Set(links).size).toBe(20);
  for (const link of links) {
    const response = await request.get(link);
    expect(response.ok(), link).toBeTruthy();
    expect(await response.text()).toContain(`href="${production}${link}"`);
  }
  const query = page.getByRole("searchbox", { name: "Buscar aulas" });
  await query.fill("ciclagem biologica");
  await expect(page.getByRole("status")).toHaveText("2 aulas encontradas.");
  await query.fill("nenhum resultado aqui");
  await expect(page.getByRole("status")).toHaveText("Nenhuma aula encontrada.");
  await page
    .getByRole("navigation", { name: "Módulos do curso" })
    .getByRole("link", { name: "Alimentação" })
    .click();
  await expect(query).toHaveValue("");
  await expect(
    page.getByRole("heading", { name: "Alimentação", exact: true }),
  ).toBeInViewport();
  await page.goto("/especies/");
  await expect(menu.getByRole("link", { name: "Academia" })).toHaveAttribute(
    "href",
    academy,
  );
});

test("progress resumes in the browser, syncs across tabs, and resets", async ({
  page,
  context,
}) => {
  await page.goto(academy);
  await page.getByRole("link", { name: "Começar curso" }).click();
  await expect(page).toHaveURL(new RegExp(`${first}$`));
  expect(
    await page.locator("html").evaluate((html) => html.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page
    .getByRole("button", { name: "Marcar aula como concluída" })
    .click();
  await expect(
    page.getByRole("button", { name: "Aula concluída" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-progress-count]")).toHaveText(
    "5% · 1/20 aulas",
  );
  await page.getByRole("link", { name: /Próxima aula/ }).click();
  await expect(page).toHaveURL(new RegExp(`${second}$`));
  await expect(
    page.getByRole("link", { name: /Aula anterior/ }),
  ).toHaveAttribute("href", first);
  const overview = await context.newPage();
  await overview.goto(academy);
  await expect(
    overview.getByRole("link", { name: "Continuar de onde parei" }),
  ).toHaveAttribute("href", second);
  await page
    .getByRole("button", { name: "Marcar aula como concluída" })
    .click();
  await expect(
    overview.getByRole("link", { name: "Continuar de onde parei" }),
  ).toHaveAttribute("href", third);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Aula concluída" }),
  ).toBeVisible();
  overview.once("dialog", (dialog) => dialog.accept());
  await overview.getByRole("button", { name: "Reiniciar progresso" }).click();
  await expect(
    overview.getByRole("link", { name: "Começar curso" }),
  ).toHaveAttribute("href", first);
  await expect(
    page.getByRole("button", { name: "Marcar aula como concluída" }),
  ).toBeVisible();
});

test("catalog videos play in place after opt-in and the lesson player keeps its official links", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route(
    /^https:\/\/(?:i\.ytimg\.com|www\.youtube-nocookie\.com)\//,
    (route) => {
      const url = route.request().url();
      requests.push(url);
      if (url.startsWith("https://i.ytimg.com/")) {
        return route.fulfill({ path: "public/icons/official-v2/icon-32.png" });
      }
      return route.fulfill({ status: 200, body: "" });
    },
  );
  await page.goto(academy);
  expect(requests).toEqual([]);
  await expect(page.locator("iframe")).toHaveCount(0);
  const cards = page.locator("[data-academy-lesson]");
  const firstCard = cards.nth(0);
  const secondCard = cards.nth(1);
  const stage = firstCard.locator("[data-card-stage]");
  const bounds = (await stage.boundingBox())!;
  expect(bounds.height).toBeCloseTo((bounds.width * 9) / 16, 0);
  const thumbnails = page.getByRole("button", {
    name: "Exibir miniaturas do YouTube",
  });
  await thumbnails.click();
  await stage.scrollIntoViewIfNeeded();
  const poster = stage.locator("img");
  await expect(poster).toHaveAttribute(
    "src",
    /^https:\/\/i\.ytimg\.com\/vi\/H1REbShqQlI\//,
  );
  await expect
    .poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  expect(
    requests.some((url) => url.includes("youtube-nocookie.com")),
  ).toBeFalsy();
  await thumbnails.click();
  await expect(page.locator("[data-card-stage] img")).toHaveCount(0);

  await firstCard.getByRole("button", { name: /Reproduzir aqui/ }).click();
  await expect(page).toHaveURL(new RegExp(`${academy}$`));
  await expect(firstCard.locator("iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/H1REbShqQlI?autoplay=1&playsinline=1",
  );
  await expect
    .poll(() => requests.some((url) => url.includes("H1REbShqQlI?autoplay=1")))
    .toBeTruthy();
  const frame = (await firstCard.locator("iframe").boundingBox())!;
  expect(frame.height).toBeCloseTo(Math.max(200, (frame.width * 9) / 16), 0);
  expect(frame.width).toBeGreaterThanOrEqual(200);
  expect(frame.width).toBeCloseTo(bounds.width, 0);
  expect(
    await page.locator("html").evaluate((html) => html.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(
    firstCard.getByRole("link", { name: /Meu primeiro aquário/ }),
  ).toHaveAttribute("href", first);

  const playSecond = secondCard.getByRole("button", {
    name: /Reproduzir aqui/,
  });
  await playSecond.click();
  await expect(firstCard.locator("iframe")).toHaveCount(0);
  await expect(secondCard.locator("iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/k1jjDymmq7E?autoplay=1&playsinline=1",
  );
  await secondCard.getByRole("button", { name: "Fechar player" }).click();
  await expect(playSecond).toBeFocused();
  await expect(page.locator("iframe")).toHaveCount(0);

  await playSecond.click();
  await page
    .getByRole("searchbox", { name: "Buscar aulas" })
    .fill("quarentena");
  await expect(secondCard).toBeHidden();
  await expect(page.locator("iframe")).toHaveCount(0);

  await page.goto(first);
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Assistir no YouTube" }),
  ).toHaveAttribute("href", "https://www.youtube.com/watch?v=H1REbShqQlI");
  await expect(
    page.getByRole("link", { name: "Canal Amantes do Aquarismo" }),
  ).toHaveAttribute("href", "https://www.youtube.com/@AmantesdoAquarismo");
  const embedCount = requests.filter((url) =>
    url.includes("youtube-nocookie.com"),
  ).length;
  await page
    .getByRole("button", { name: "Carregar player do YouTube" })
    .click();
  await expect(page.locator("iframe")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/H1REbShqQlI",
  );
  await expect
    .poll(
      () =>
        requests.filter((url) => url.includes("youtube-nocookie.com")).length,
    )
    .toBeGreaterThan(embedCount);
  await page.getByRole("button", { name: "Ocultar player" }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Carregar player do YouTube" }),
  ).toBeFocused();
});

test("lesson navigation and reading work with JavaScript disabled", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(academy);
  await expect(
    page
      .locator("[data-academy-lesson]")
      .first()
      .getByRole("link", { name: "Assistir no YouTube" }),
  ).toHaveAttribute("href", "https://www.youtube.com/watch?v=H1REbShqQlI");
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Pular para o conteúdo" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#conteudo$/);
  await page.getByRole("link", { name: "Começar curso" }).click();
  await expect(
    page.getByRole("heading", { name: "Material da aula" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Checklist" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Assistir no YouTube" }),
  ).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await page.getByRole("link", { name: /Próxima aula/ }).click();
  await expect(page).toHaveURL(new RegExp(`${second}$`));
  await context.close();
});
