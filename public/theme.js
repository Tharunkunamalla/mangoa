// Apply the saved palette before the first paint. The side panel has its own UI.
if (!location.pathname.endsWith("/panel.html")) {
  let theme;
  try {
    theme = localStorage.getItem("mangoa-theme");
  } catch {}
  document.documentElement.dataset.theme =
    theme === "light" || theme === "dark"
      ? theme
      : matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}
