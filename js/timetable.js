export function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(dateString, amount) {
  const date = parseDate(dateString);
  date.setDate(date.getDate() + amount);
  return localDateString(date);
}

export function mondayOf(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (result.getDay() + 6) % 7;
  result.setDate(result.getDate() - day);
  return result;
}

export function formatDate(dateString, options = { weekday: "long", month: "long", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", options).format(parseDate(dateString));
}

export function sortActivities(activities) {
  return [...activities].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
}

export function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

export function categoryClass(category = "") {
  return String(category).toLowerCase().replace(/[^a-z0-9-]/g, "");
}

export function renderActivityList(container, activities, { actions = true, currentActivityId = "" } = {}) {
  const sorted = sortActivities(activities);
  if (!sorted.length) {
    container.innerHTML = '<div class="empty-hint">Nothing planned here yet. Add an activity to get started.</div>';
    return;
  }

  container.innerHTML = sorted.map((activity) => {
    const isCurrent = activity.id === currentActivityId;
    return `
    <article class="timeline-entry${activity.completed ? " is-complete" : ""}${isCurrent ? " is-current" : ""}" data-activity-id="${escapeHtml(activity.id)}">
      <time class="time-label">${escapeHtml(activity.startTime)} – ${escapeHtml(activity.endTime)}</time>
      <span class="timeline-rail"><i></i></span>
      <div class="timeline-copy">
        <div class="timeline-title-row">
          <p class="timeline-title">${escapeHtml(activity.title)}</p>
          ${isCurrent ? '<span class="current-activity-badge">NOW</span>' : ""}
        </div>
        ${activity.description ? `<p class="timeline-description">${escapeHtml(activity.description)}</p>` : ""}
      </div>
      <div class="timeline-side">
        <span class="category-chip">${escapeHtml(activity.category || "Other")}</span>
        ${actions ? `<span class="priority-chip ${escapeHtml(activity.priority || "medium")}">${escapeHtml(activity.priority || "medium")}</span>
          <div class="timeline-actions">
            <button class="mini-action" type="button" data-activity-action="toggle" data-activity-id="${escapeHtml(activity.id)}" aria-label="${activity.completed ? "Mark incomplete" : "Mark complete"}">${activity.completed ? "✓" : "○"}</button>
            <button class="mini-action" type="button" data-activity-action="edit" data-activity-id="${escapeHtml(activity.id)}" aria-label="Edit activity">✎</button>
            <button class="mini-action delete" type="button" data-activity-action="delete" data-activity-id="${escapeHtml(activity.id)}" aria-label="Delete activity">×</button>
          </div>` : ""}
      </div>
    </article>
  `;
  }).join("");
}

export function renderWeek(container, weekStart, activities, today) {
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(date.getDate() + index);
    return localDateString(date);
  });

  container.innerHTML = dates.map((date) => {
    const dayActivities = sortActivities(activities.filter((activity) => activity.date === date));
    const parsed = parseDate(date);
    const dayName = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(parsed);
    const dayNumber = parsed.getDate();
    const cards = dayActivities.map((activity) => `
      <div class="week-activity cat-${categoryClass(activity.category)}${activity.completed ? " done" : ""}">
        <button class="week-activity-open" type="button" data-activity-action="edit" data-activity-id="${escapeHtml(activity.id)}"
          title="Edit ${escapeHtml(activity.title)}">
          <strong>${escapeHtml(activity.title)}</strong><span>${escapeHtml(activity.startTime)} – ${escapeHtml(activity.endTime)}</span>
        </button>
        <button class="week-delete" type="button" data-activity-action="delete" data-activity-id="${escapeHtml(activity.id)}"
          aria-label="Delete ${escapeHtml(activity.title)}" title="Delete activity">×</button>
      </div>
    `).join("");

    return `<article class="week-day${date === today ? " today" : ""}">
      <div class="week-day-head"><div class="week-day-name"><span>${dayName}</span>${dayActivities.length ? `<span>${dayActivities.length}</span>` : ""}</div><div class="week-day-number">${dayNumber}</div></div>
      <div class="week-day-body">${cards || '<div class="week-empty">No activities</div>'}</div>
      <div class="week-day-actions">
        <button class="week-action" type="button" data-add-date="${date}">＋ Add activity</button>
        <button class="week-action" type="button" data-copy-previous="${date}">Copy previous day</button>
      </div>
    </article>`;
  }).join("");
}
