export async function openSetting(page, name = "Board Settings") {
  const button = page.getByRole("button", { name, exact: true });
  if (await button.getAttribute("aria-expanded") !== "true") await button.click();
}
