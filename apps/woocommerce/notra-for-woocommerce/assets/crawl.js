(() => {
  const panel = document.getElementById("notra-crawl");
  if (!panel) return;

  const form = panel.querySelector("form");
  const status = panel.querySelector('[role="status"]');
  const button = form.querySelector("button");
  const spinner = form.querySelector(".spinner");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    spinner.classList.add("is-active");
    const body = new FormData(form);
    body.set("crawl_async", "1");
    status.textContent = status.dataset.start;

    try {
      while (true) {
        const response = await fetch(form.getAttribute("action"), {
          method: "POST",
          body,
          signal: AbortSignal.timeout?.(30000),
        });
        if (!response.ok) throw new Error();
        const { success, data } = await response.json();
        if (!success) throw new Error();
        if (data.redirect) {
          window.location.assign(data.redirect);
          return;
        }
        if (!data.id) throw new Error();
        body.set("crawl_id", data.id);
        status.textContent = data.progress;
      }
    } catch {
      form.querySelector('[name="crawl_id"]')?.remove();
      status.textContent = status.dataset.error;
      button.disabled = false;
      spinner.classList.remove("is-active");
    }
  });
})();
