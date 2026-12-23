interface LessonLink {
  id: string;
  path: string;
}

interface Progress {
  completed: string[];
  last: string | null;
}

for (const panel of document.querySelectorAll<HTMLElement>(
  "[data-academy-progress]",
)) {
  const lessonLinks: LessonLink[] = JSON.parse(panel.dataset.lessons ?? "[]");
  const lessonIds = new Set(lessonLinks.map(({ id }) => id));
  const current = panel.dataset.current;
  const key = `uberpeixes.academia.${panel.dataset.course}.v1`;
  const controls = panel.querySelector<HTMLElement>(
    "[data-progress-controls]",
  )!;
  const meter = panel.querySelector("progress")!;
  const count = panel.querySelector<HTMLElement>("[data-progress-count]")!;
  const resume = panel.querySelector<HTMLAnchorElement>("[data-resume]");
  const complete = panel.querySelector<HTMLButtonElement>("[data-complete]");
  const reset = panel.querySelector<HTMLButtonElement>("[data-reset]")!;
  const warning = panel.querySelector<HTMLElement>("[data-storage-warning]")!;
  const course = panel.closest("[data-academy-course]");

  let progress: Progress = { completed: [], last: null };
  let storageAvailable = true;

  function load() {
    if (!storageAvailable) return;
    let raw: string | null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      storageAvailable = false;
      warning.hidden = false;
      return;
    }
    try {
      const saved = raw ? JSON.parse(raw) : null;
      progress = {
        completed: Array.isArray(saved?.completed)
          ? [
              ...new Set<string>(
                saved.completed.filter((id: string) => lessonIds.has(id)),
              ),
            ]
          : [],
        last: lessonIds.has(saved?.last) ? saved.last : null,
      };
    } catch {
      progress = { completed: [], last: null };
    }
  }

  function save() {
    if (!storageAvailable) return;
    try {
      localStorage.setItem(key, JSON.stringify(progress));
    } catch {
      storageAvailable = false;
      warning.hidden = false;
    }
  }

  function render() {
    const completed = new Set(progress.completed);
    const total = lessonLinks.length;
    meter.value = completed.size;
    const percent = Math.round((completed.size / total) * 100);
    count.textContent = `${percent}% · ${completed.size}/${total} aulas`;
    reset.hidden = !progress.last && completed.size === 0;
    if (resume) {
      const remaining = lessonLinks.filter(({ id }) => !completed.has(id));
      const lastIndex = lessonLinks.findIndex(({ id }) => id === progress.last);
      const next =
        progress.last && !completed.has(progress.last)
          ? lessonLinks[lastIndex]
          : lessonLinks
              .slice(lastIndex + 1)
              .find(({ id }) => !completed.has(id));
      resume.href = (next ?? remaining[0] ?? lessonLinks[0]).path;
      resume.textContent =
        remaining.length === 0
          ? "Rever curso"
          : progress.last || completed.size > 0
            ? "Continuar de onde parei"
            : "Começar curso";
    }
    if (current && complete) {
      const done = completed.has(current);
      complete.setAttribute("aria-pressed", String(done));
      complete.textContent = done
        ? "Aula concluída"
        : "Marcar aula como concluída";
    }
    for (const status of course?.querySelectorAll<HTMLElement>(
      "[data-lesson-completed]",
    ) ?? []) {
      status.hidden = !completed.has(status.dataset.lessonCompleted ?? "");
    }
  }

  load();
  if (current && lessonIds.has(current)) {
    progress.last = current;
    save();
  }
  render();
  controls.hidden = false;

  complete?.addEventListener("click", () => {
    if (!current) return;
    load();
    const completed = new Set(progress.completed);
    if (completed.has(current)) completed.delete(current);
    else completed.add(current);
    progress = { completed: [...completed], last: current };
    save();
    render();
  });

  reset.addEventListener("click", () => {
    if (!window.confirm("Reiniciar o progresso deste curso neste navegador?"))
      return;
    progress = { completed: [], last: null };
    save();
    render();
    (resume ?? complete)?.focus();
  });

  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== key) return;
    load();
    render();
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    load();
    render();
  });
}
