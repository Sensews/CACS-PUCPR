const matrices = window.matrixData || [];
const tabsContainer = document.querySelector("[data-matrix-tabs]");
const summaryContainer = document.querySelector("[data-matrix-summary]");
const periodsContainer = document.querySelector("[data-periods-grid]");
const periodNav = document.querySelector("[data-period-nav]");
const docLink = document.querySelector("[data-matrix-doc]");

let activeMatrixId = matrices.find((matrix) => matrix.current)?.id || matrices[0]?.id;

function formatValue(value, fallback = "0") {
  return value === "" || value === undefined || value === null ? fallback : value;
}

function renderTabs() {
  tabsContainer.innerHTML = matrices
    .map(
      (matrix) => `
        <button class="matrix-tab ${matrix.id === activeMatrixId ? "is-active" : ""}" type="button" data-matrix-id="${matrix.id}">
          <span>${matrix.label}</span>
          ${matrix.current ? "<strong>Atual</strong>" : ""}
        </button>
      `
    )
    .join("");

  tabsContainer.querySelectorAll("[data-matrix-id]").forEach((button) => {
    button.addEventListener("click", () => {
      activeMatrixId = button.dataset.matrixId;
      renderMatrix();
    });
  });
}

function renderSummary(matrix) {
  const general = matrix.general;
  const extensionText = Number(general.ext) > 0 ? `${general.ext}h ext.` : "sem carga ext.";

  summaryContainer.innerHTML = `
    <article class="matrix-summary-card">
      <div>
        <p class="eyebrow">${matrix.current ? "Matriz atual" : "Matriz anterior"}</p>
        <h2>${matrix.title}</h2>
      </div>
      <dl>
        <div><dt>Créditos</dt><dd>${formatValue(general.cred)}</dd></div>
        <div><dt>Horas-aula</dt><dd>${formatValue(general.ha)}h</dd></div>
        <div><dt>Horas relógio</dt><dd>${formatValue(general.hr)}h</dd></div>
        <div><dt>Extensão</dt><dd>${extensionText}</dd></div>
      </dl>
    </article>
  `;
}

function renderPeriodNav(matrix) {
  periodNav.innerHTML = matrix.periods
    .map(
      (period) => `
        <a href="#periodo-${period.period}" class="period-nav-link">
          <span>${period.period}º Período</span>
          <strong>${period.total.hr || 0}h</strong>
        </a>
      `
    )
    .join("");
}

function renderSubject(subject) {
  const ext = Number(subject.ext) > 0 ? `<span>Ext. ${subject.ext}h</span>` : "";
  const ead = Number(subject.ead) > 0 ? `<span>EAD ${subject.ead}h</span>` : "";
  const req = subject.req ? subject.req : "Sem requisito";

  return `
    <article class="subject-card">
      <div class="subject-title">
        <span>${subject.order}</span>
        <h3>${subject.name}</h3>
      </div>
      <div class="subject-meta">
        <span>${subject.cred} cr.</span>
        <span>${subject.ha} HA</span>
        <span>${subject.hr} HR</span>
        ${ead}
        ${ext}
      </div>
      <p>${req}</p>
    </article>
  `;
}

function renderPeriods(matrix) {
  periodsContainer.innerHTML = matrix.periods
    .map(
      (period) => `
        <section class="period-card" id="periodo-${period.period}">
          <header>
            <div>
              <h2>${period.period}º período</h2>
              <p class="period-count">${period.subjects.length} disciplinas</p>
            </div>
            <dl>
              <div><dt>Créditos</dt><dd>${formatValue(period.total.cred)}</dd></div>
              <div><dt>HA</dt><dd>${formatValue(period.total.ha)}</dd></div>
              <div><dt>HR</dt><dd>${formatValue(period.total.hr)}</dd></div>
              <div><dt>Ext.</dt><dd>${formatValue(period.total.ext)}</dd></div>
            </dl>
          </header>
          <div class="subjects-list">
            ${period.subjects.map(renderSubject).join("")}
          </div>
        </section>
      `
    )
    .join("");
}

function renderMatrix() {
  const matrix = matrices.find((item) => item.id === activeMatrixId) || matrices[0];

  if (!matrix) {
    return;
  }

  docLink.href = matrix.doc;
  renderTabs();
  renderSummary(matrix);
  renderPeriodNav(matrix);
  renderPeriods(matrix);
}

renderMatrix();
