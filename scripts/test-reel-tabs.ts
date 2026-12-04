import { runTest } from "./auth";

// Reel Studio tab bar (Michael 11-12 "make this more noticeable"): black active pill with icons,
// equal-width tabs that fit a phone without sideways scrolling.
runTest("Reel Studio tab bar", async helper => {
  const { page } = helper;
  const requests: string[] = [];
  page.on("request", request => {
    const { pathname, search } = new URL(request.url());
    if (request.method() === "GET" && pathname.startsWith("/api/v1/")) requests.push(pathname + search);
  });
  page.on("pageerror", e => console.log("PAGEERROR", e.message));
  for (const [w, h, name] of [[1280, 900, "desktop"], [390, 800, "phone"]] as const) {
    await page.setViewportSize({ width: w, height: h });
    requests.length = 0;
    await helper.goto("/reels");
    await page.getByRole("heading", { name: "Reel Studio" }).waitFor({ timeout: 20000 });
    const bar = page.getByTestId("reel-tabs");
    await bar.waitFor();
    for (const t of ["New Reel", "My Reels", "Ledger"]) await page.getByRole("tab", { name: t }).waitFor();
    await page.getByRole("tab", { name: /Orders/ }).waitFor();
    const box = await bar.boundingBox();
    if (!box) throw new Error("no tab bar");
    if (box.x < 0 || box.x + box.width > w + 1) throw new Error(`tab bar wider than the screen at ${w}px`);
    if (await bar.evaluate(el => el.scrollWidth > el.clientWidth + 1)) throw new Error(`tab bar scrolls sideways at ${w}px`);
    for (const tab of await page.getByRole("tab").all()) {
      const b = await tab.boundingBox();
      if (!b || b.height < 44) throw new Error(`tab shorter than 44px at ${w}px`);
      if (await tab.locator("span.truncate").evaluate(el => el.scrollWidth > el.clientWidth + 1)) throw new Error(`label cut off at ${w}px: ${await tab.innerText()}`);
    }
    const preloaded = requests.filter(url => /\/api\/v1\/(forms\/counts|ad-orders\/config|seller-lists\/config|reel-studio\/(orders|ledger|music|assets))(\?|$)/.test(url));
    if (preloaded.length) throw new Error(`Inactive views fetched on New Reel: ${preloaded.join(", ")}`);
    if (requests.filter(url => url === "/api/v1/reel-studio/config").length !== 1) throw new Error("Reel config fetched more than once");
    const orders = page.waitForRequest(request => new URL(request.url()).pathname === "/api/v1/reel-studio/orders");
    await page.getByRole("tab", { name: "My Reels" }).click();
    await orders;
    await page.getByRole("tab", { name: "My Reels", selected: true }).waitFor();
    await page.waitForTimeout(400); // colour transition
    const bg = await page.getByRole("tab", { name: "My Reels" }).evaluate(el => getComputedStyle(el).backgroundColor);
    if (bg !== "rgb(10, 10, 10)") throw new Error(`active tab not black: ${bg}`);
    await page.getByRole("tab", { name: "New Reel" }).click();
    await page.getByRole("tab", { name: "New Reel", selected: true }).waitFor();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/reel-tabs-${name}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(h, 520) } });
  }
  requests.length = 0;
  await helper.goto("/listings");
  await page.getByRole("heading", { name: "Listings" }).waitFor();
  if (requests.some(url => /\/(reel-studio|ad-orders|seller-lists)\/|forms\/counts|showing-inbox/.test(url))) {
    throw new Error(`Unrelated requests on listings: ${requests.join(", ")}`);
  }

  requests.length = 0;
  const inbox = page.waitForRequest(request => new URL(request.url()).searchParams.get("status") === "new");
  await helper.goto("/inbox");
  await inbox;
  if (requests.some(url => /\/(reel-studio|ad-orders|seller-lists)\/|forms\/(counts|agents)/.test(url))) {
    throw new Error(`Unrelated requests on inbox: ${requests.join(", ")}`);
  }
  const contacted = page.waitForRequest(request => new URL(request.url()).searchParams.get("status") === "contacted");
  await page.getByRole("button", { name: /Contacted/ }).click();
  await contacted;
});
