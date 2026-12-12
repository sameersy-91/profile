// Portfolio renderer — reads resume.json (JSON Resume schema) and renders every
// populated section. Empty sections stay hidden. No framework, no build step.

// Minimal escaping so résumé text can't inject markup.
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function show(sectionId) {
  const el = document.getElementById(sectionId);
  if (el) el.hidden = false;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2025-08" -> "Aug 2025"; "2012" -> "2012"; anything else is shown as-is.
function fmtDate(d) {
  if (!d) return "";
  const m = /^(\d{4})-(\d{2})(?:-\d{2})?$/.exec(d);
  if (m && +m[2] >= 1 && +m[2] <= 12) return `${MONTHS[+m[2] - 1]} ${m[1]}`;
  return d;
}

// Returns a <time>-wrapped range, or "" if there is no start date.
function range(start, end, openEnded) {
  if (!start && !end) return "";
  const s = start ? `<time datetime="${esc(start)}">${esc(fmtDate(start))}</time>` : "";
  const e = end
    ? `<time datetime="${esc(end)}">${esc(fmtDate(end))}</time>`
    : openEnded ? "Present" : "";
  return `<span class="dates">${s}${s && e ? " – " : ""}${e}</span>`;
}

async function loadPortfolio() {
  let data;
  try {
    const res = await fetch("resume.json");
    if (!res.ok) throw new Error(res.statusText);
    data = await res.json();
  } catch (e) {
    document.body.innerHTML =
      "<main style='padding:2rem'><p>Could not load <code>resume.json</code> — check that it exists and is valid JSON, and that the page is served over http (not opened as a file).</p></main>";
    return;
  }

  const b = data.basics || {};
  document.title = b.name ? `${b.name} — Portfolio` : "Portfolio";

  // Hero
  const linkedin = (b.profiles || []).find((p) => /linkedin/i.test(p.network || "") && p.url);
  const loc = b.location
    ? [b.location.city, b.location.region].filter(Boolean).map(esc).join(", ")
    : "";
  const phoneHref = b.phone ? String(b.phone).replace(/[^\d+]/g, "") : "";
  document.getElementById("hero").innerHTML = `
    ${b.image ? `<img src="${esc(b.image)}" alt="${esc(b.name ? "Portrait of " + b.name : "Portrait")}" class="avatar" onerror="this.remove()" />` : ""}
    ${b.name ? `<h1>${esc(b.name)}</h1>` : ""}
    ${b.label ? `<p class="label">${esc(b.label)}</p>` : ""}
    ${loc ? `<p class="location">${loc}</p>` : ""}
    ${b.email || b.phone || linkedin ? `<nav class="links" aria-label="Contact links">
      ${b.email ? `<a href="mailto:${esc(b.email)}">Email</a>` : ""}
      ${b.phone ? `<a href="tel:${esc(phoneHref)}">Call</a>` : ""}
      ${linkedin ? `<a href="${esc(linkedin.url)}" target="_blank" rel="noopener">LinkedIn<span class="sr"> (opens in a new tab)</span></a>` : ""}
    </nav>` : ""}
  `;

  // Summary
  if (b.summary) {
    document.getElementById("summary").textContent = b.summary;
    show("summary-section");
  }

  // Experience
  if ((data.work || []).length) {
    document.getElementById("work-list").innerHTML = data.work.map((w) => `
      <article class="entry">
        <h3>${esc(w.position)}${w.name ? " · " + esc(w.name) : ""}</h3>
        ${range(w.startDate, w.endDate, true)}
        ${w.summary ? `<p>${esc(w.summary)}</p>` : ""}
        ${(w.highlights || []).length ? `<ul>${w.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>` : ""}
      </article>`).join("");
    show("experience-section");
  }

  // Projects
  if ((data.projects || []).length) {
    document.getElementById("project-list").innerHTML = data.projects.map((p) => `
      <article class="entry">
        <h3>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>` : esc(p.name)}</h3>
        ${p.description ? `<p>${esc(p.description)}</p>` : ""}
      </article>`).join("");
    show("projects-section");
  }

  // Skills
  const skills = (data.skills || []).filter((s) => s.name || (s.keywords || []).length);
  if (skills.length) {
    document.getElementById("skill-list").innerHTML = skills.map((s) => `
      <div class="skill">
        ${s.name ? `<h3>${esc(s.name)}</h3>` : ""}
        ${(s.keywords || []).length ? `<ul class="tags">${s.keywords.map((k) => `<li>${esc(k)}</li>`).join("")}</ul>` : ""}
      </div>`).join("");
    show("skills-section");
  }

  // Education
  if ((data.education || []).length) {
    document.getElementById("edu-list").innerHTML = data.education.map((e) => {
      const title = [e.studyType, e.area].filter(Boolean).map(esc).join(" · ");
      return `
      <article class="entry">
        <h3>${title || esc(e.institution)}</h3>
        ${range(e.startDate, e.endDate, false)}
        ${title && e.institution ? `<p>${esc(e.institution)}</p>` : ""}
        ${e.score ? `<p class="meta">${esc(e.score)}</p>` : ""}
      </article>`;
    }).join("");
    show("education-section");
  }

  // Certificates
  if ((data.certificates || []).length) {
    document.getElementById("cert-list").innerHTML = data.certificates.map((c) => `
      <div class="skill"><strong>${c.url ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.name)}</a>` : esc(c.name)}</strong>${c.issuer ? " — " + esc(c.issuer) : ""}${c.date ? ` (${esc(fmtDate(c.date))})` : ""}</div>
    `).join("");
    show("certificates-section");
  }

  // Languages
  const langs = (data.languages || []).filter((l) => l.language);
  if (langs.length) {
    document.getElementById("lang-list").innerHTML = langs.map((l) => `
      <div class="skill"><strong>${esc(l.language)}</strong>${l.fluency ? " — " + esc(l.fluency) : ""}</div>
    `).join("");
    show("languages-section");
  }

  // Contact
  if (b.email) {
    document.getElementById("contact-btn").href = `mailto:${b.email}`;
    show("contact-section");
  }
}

loadPortfolio();
