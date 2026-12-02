const root = document.documentElement;
const savedTheme = localStorage.getItem("theme");

if (savedTheme) {
  root.dataset.theme = savedTheme;
}

document.querySelectorAll(".theme-toggle").forEach((button) => {
  button.addEventListener("click", () => {
    const current = root.dataset.theme || "auto";
    const next = current === "dark" ? "light" : current === "light" ? "auto" : "dark";
    root.dataset.theme = next;
    if (next === "auto") {
      localStorage.removeItem("theme");
    } else {
      localStorage.setItem("theme", next);
    }
  });
});

const navToggle = document.querySelector(".nav-toggle");
const menu = document.querySelector("#menu");

if (navToggle && menu) {
  navToggle.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

const searchInput = document.querySelector("[data-search-input]");
const searchResults = document.querySelector("[data-search-results]");

if (searchInput && searchResults && window.BLOG_SEARCH_DATA) {
  const render = (items) => {
    searchResults.innerHTML = items.map((item) => `
      <article class="entry">
        <a href="${item.url}">
          <h3>${item.title}</h3>
          <p>${item.summary}</p>
        </a>
      </article>
    `).join("");
  };

  render(window.BLOG_SEARCH_DATA);

  searchInput.addEventListener("input", () => {
    const keyword = searchInput.value.trim().toLowerCase();
    const items = window.BLOG_SEARCH_DATA.filter((item) => {
      const haystack = `${item.title} ${item.summary} ${item.tags.join(" ")}`.toLowerCase();
      return haystack.includes(keyword);
    });
    render(items);
  });
}

const codeModules = document.querySelector("[data-code-modules]");

if (codeModules && window.SMART_CAR_CODE_SECTIONS) {
  const escapeHtml = (value) => String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

  codeModules.innerHTML = window.SMART_CAR_CODE_SECTIONS.map((section, index) => `
    <details class="code-module" ${index === 0 ? "open" : ""}>
      <summary>
        <span>${escapeHtml(section.title)}</span>
        <small>${section.code.split("\\n").length} 行代码</small>
      </summary>
      <p>${escapeHtml(section.summary)}</p>
      <pre><code>${escapeHtml(section.code)}</code></pre>
    </details>
  `).join("");
}

// Start project covers on first view. Native controls remain available for replay.
if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const coverObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        const video = entry.target;
        coverObserver.unobserve(video);
        if (video.paused && video.currentTime === 0) {
          video.play().catch(() => {});
        }
      }
    }
  }, { threshold: 0.35 });
  document.querySelectorAll('video[data-project-cover]').forEach((video) => coverObserver.observe(video));
}
