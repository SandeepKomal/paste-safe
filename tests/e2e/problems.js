/** Collects console errors, uncaught exceptions and requests to another site, for a test to assert empty. */
export function watchProblems(page) {
  const problems = [];
  page.on("console", m => { if (m.type() === "error") problems.push(`console: ${m.text()}`); });
  page.on("pageerror", e => problems.push(`exception: ${e.message}`));
  page.on("request", r => {
    const url = new URL(r.url());
    if (!["data:", "blob:"].includes(url.protocol) && url.host !== "127.0.0.1:4173") problems.push(`external request: ${r.url()}`);
  });
  return problems;
}
