const calendarTitle = document.querySelector("[data-calendar-title]");
const calendarGrid = document.querySelector("[data-calendar-grid]");
const eventList = document.querySelector("[data-event-list]");
const eventsTitle = document.querySelector("[data-events-title]");
const eventsStatus = document.querySelector("[data-events-status]");
const calendarPanel = document.querySelector(".calendar-panel");
const eventsPanel = document.querySelector(".events-panel");
const prevButton = document.querySelector("[data-calendar-prev]");
const nextButton = document.querySelector("[data-calendar-next]");

const state = {
  events: [],
  visibleDate: new Date(),
  selectedDate: null,
};

const initialEventLimit = 3;
const ctfMascots = {
  easy: "../Assets/Mascote/Mascote%20CTF%20f%C3%A1cil.svg",
  medium: "../Assets/Mascote/Mascote%20CTF%20m%C3%A9dio.svg",
  hard: "../Assets/Mascote/Mascote%20CTF%20d%C3%ADficil.svg",
};
const ctftimeEndpoint = "https://ctftime.org/api/v1/events/?limit=80";
const eventEndpoints = [
  ctftimeEndpoint,
  "../data/ctftime-events.json",
];

function monthStart(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function isBeforeCurrentMonth(date) {
  return monthStart(date) < monthStart(new Date());
}

function mascotForEvent(event) {
  if (!Number.isFinite(event.weight)) {
    return ctfMascots.medium;
  }

  if (event.weight <= 33) {
    return ctfMascots.easy;
  }

  if (event.weight <= 66) {
    return ctfMascots.medium;
  }

  return ctfMascots.hard;
}

function difficultyForEvent(event) {
  if (!Number.isFinite(event.weight)) {
    return "medium";
  }

  if (event.weight <= 33) {
    return "easy";
  }

  if (event.weight <= 66) {
    return "medium";
  }

  return "hard";
}

function formatMonth(date) {
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDay(date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function formatFullDay(date) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDateBadge(date) {
  return {
    day: new Intl.DateTimeFormat("pt-BR", { day: "2-digit" }).format(date),
    month: new Intl.DateTimeFormat("pt-BR", { month: "short" })
      .format(date)
      .replace(".", ""),
  };
}

function formatTime(date) {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function normalizeEvent(event) {
  const start = new Date(event.start);
  const finish = new Date(event.finish);

  return {
    title: event.title || "CTF sem titulo",
    url: event.ctftime_url || event.url || "https://ctftime.org/event/list/upcoming",
    format: event.format || "CTF",
    onsite: Boolean(event.onsite),
    weight: Number(event.weight),
    start,
    finish,
  };
}

function sameDay(first, second) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function eventsForDay(day) {
  return state.events.filter((event) => sameDay(event.start, day));
}

function eventsForMonth(date) {
  return state.events.filter(
    (event) =>
      event.start.getFullYear() === date.getFullYear() &&
      event.start.getMonth() === date.getMonth()
  );
}

function getInitialEvents() {
  const monthEvents = eventsForMonth(state.visibleDate);
  const source = monthEvents.length > 0 ? monthEvents : state.events;

  return source.slice(0, initialEventLimit);
}

function updateCalendarControls() {
  prevButton.disabled = monthStart(state.visibleDate) <= monthStart(new Date());
}

function syncEventsHeight() {
  if (!calendarPanel || !eventsPanel) {
    return;
  }

  eventsPanel.style.maxHeight = `${calendarPanel.offsetHeight}px`;
}

async function fetchEvents(endpoint) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(endpoint, { signal: controller.signal });

    if (!response.ok) {
      throw new Error(`Resposta invalida: ${response.status}`);
    }

    return response.json();
  } finally {
    window.clearTimeout(timeout);
  }
}

async function fetchFirstAvailableEvents() {
  const errors = [];

  for (const endpoint of eventEndpoints) {
    try {
      return await fetchEvents(endpoint);
    } catch (error) {
      errors.push(error);
    }
  }

  throw errors[errors.length - 1] || new Error("Nenhuma fonte de CTF disponivel.");
}

function renderLoadingEvents() {
  eventsTitle.textContent = "Proximos CTFs";
  eventsStatus.textContent = "Sincronizando agenda do CTFtime...";
  eventList.innerHTML = Array.from({ length: 3 })
    .map(
      () => `
        <article class="event-card event-card-loading" aria-hidden="true">
          <div class="event-info">
            <div class="event-summary">
              <div class="event-date-box loading-block"></div>
              <div class="event-main">
                <span class="loading-line loading-line-title"></span>
              </div>
            </div>
            <div class="event-meta">
              <span class="loading-line"></span>
              <span class="loading-line loading-line-short"></span>
            </div>
            <span class="button button-secondary loading-button"></span>
          </div>
          <div class="event-mascot loading-mascot"></div>
        </article>
      `
    )
    .join("");
  syncEventsHeight();
}

function renderCalendar() {
  if (isBeforeCurrentMonth(state.visibleDate)) {
    state.visibleDate = new Date();
  }

  const year = state.visibleDate.getFullYear();
  const month = state.visibleDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = firstDay.getDay();
  const cells = startOffset + lastDay.getDate();

  calendarTitle.textContent = formatMonth(state.visibleDate);
  calendarGrid.innerHTML = "";
  updateCalendarControls();

  for (let index = 0; index < cells; index += 1) {
    const cell = document.createElement("button");
    cell.className = "calendar-day";
    cell.type = "button";

    if (index < startOffset) {
      cell.classList.add("is-empty");
      cell.disabled = true;
      cell.setAttribute("aria-hidden", "true");
      calendarGrid.appendChild(cell);
      continue;
    }

    const date = new Date(year, month, index - startOffset + 1);
    const dayEvents = eventsForDay(date);

    cell.textContent = String(date.getDate());
    cell.setAttribute("aria-label", `${date.getDate()} com ${dayEvents.length} CTFs`);

    if (sameDay(date, new Date())) {
      cell.classList.add("is-today");
    }

    if (state.selectedDate && sameDay(date, state.selectedDate)) {
      cell.classList.add("is-selected");
      cell.setAttribute("aria-current", "date");
    }

    if (dayEvents.length > 0) {
      cell.classList.add("has-event");
      const marker = document.createElement("span");
      marker.textContent = dayEvents.length > 3 ? "3+" : String(dayEvents.length);
      cell.appendChild(marker);
    }

    cell.addEventListener("click", () => {
      const isSelectedDay = state.selectedDate && sameDay(date, state.selectedDate);

      state.selectedDate = isSelectedDay ? null : date;
      renderCalendar();
      renderEvents(isSelectedDay ? getInitialEvents() : dayEvents, isSelectedDay ? null : date);
    });
    calendarGrid.appendChild(cell);
  }

  syncEventsHeight();
}

function renderEvents(events = getInitialEvents(), selectedDate = null) {
  eventList.innerHTML = "";

  if (selectedDate && events.length === 0) {
    eventsTitle.textContent = "Dia sem CTF";
    eventsStatus.textContent = `Nenhum CTF encontrado em ${formatFullDay(selectedDate)}. Escolha outro dia marcado no calendario.`;
  } else if (selectedDate) {
    eventsTitle.textContent = `CTFs em ${formatDay(selectedDate).replace(".", "")}`;
    eventsStatus.textContent = `${events.length} ${events.length === 1 ? "evento encontrado" : "eventos encontrados"} nesse dia.`;
  } else if (state.events.length > 0) {
    eventsTitle.textContent = "Proximos CTFs";
    eventsStatus.textContent = `Mostrando ${events.length} destaques. Clique em um dia marcado no calendario para filtrar.`;
  } else {
    eventsTitle.textContent = "Proximos CTFs";
  }

  if (events.length === 0) {
    eventList.innerHTML = selectedDate
      ? '<p class="empty-state">Esse dia esta livre na agenda. Os dias com marcador azul possuem CTFs cadastrados.</p>'
      : '<p class="empty-state">Nao foi possivel listar eventos no momento.</p>';
    syncEventsHeight();
    return;
  }

  events.forEach((event) => {
    const dateBadge = formatDateBadge(event.start);
    const mascotPath = mascotForEvent(event);
    const difficulty = difficultyForEvent(event);
    const item = document.createElement("article");
    item.className = `event-card difficulty-${difficulty}`;
    item.innerHTML = `
      <div class="event-info">
        <div class="event-summary">
          <div class="event-date-box">
            <strong>${dateBadge.day}</strong>
            <span>${dateBadge.month}</span>
          </div>
          <div class="event-main">
            <h3>${event.title}</h3>
          </div>
        </div>
        <div class="event-meta">
          <span>${formatTime(event.start)} - ${formatTime(event.finish)}</span>
          <span>${event.onsite ? "Local definido pelo evento" : "Remoto"}</span>
        </div>
        <a class="button button-secondary" href="${event.url}" target="_blank" rel="noreferrer" data-text="Ver no CTFtime">Ver no CTFtime</a>
      </div>
      <img class="event-mascot" src="${mascotPath}" alt="" loading="lazy" />
    `;
    eventList.appendChild(item);
  });

  syncEventsHeight();
}

async function loadEvents() {
  const now = new Date();
  const finish = new Date(now);
  finish.setMonth(finish.getMonth() + 6);

  renderCalendar();
  renderLoadingEvents();

  try {
    const data = await fetchFirstAvailableEvents();
    state.events = data
      .map(normalizeEvent)
      .filter((event) => event.start >= now && event.start <= finish)
      .sort((first, second) => first.start - second.start);

    if (state.events.length > 0 && eventsForMonth(state.visibleDate).length === 0) {
      state.visibleDate = new Date(state.events[0].start);
    }
  } catch (error) {
    eventsStatus.textContent = "Nao foi possivel carregar o CTFtime agora. Tente novamente em alguns instantes.";
    state.events = [];
  }

  renderCalendar();
  renderEvents();
}

prevButton.addEventListener("click", () => {
  if (monthStart(state.visibleDate) <= monthStart(new Date())) {
    return;
  }

  state.visibleDate.setMonth(state.visibleDate.getMonth() - 1);

  if (isBeforeCurrentMonth(state.visibleDate)) {
    state.visibleDate = new Date();
  }

  state.selectedDate = null;
  renderCalendar();
  renderEvents();
});

nextButton.addEventListener("click", () => {
  state.visibleDate.setMonth(state.visibleDate.getMonth() + 1);
  state.selectedDate = null;
  renderCalendar();
  renderEvents();
});

loadEvents();
window.addEventListener("resize", syncEventsHeight);
