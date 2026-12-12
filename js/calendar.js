import { localDateString, parseDate, escapeHtml } from "./timetable.js";

export function renderCalendar(container, label, monthDate, activities, selectedDate, today) {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - mondayOffset);
  const dates = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return localDateString(date);
  });

  label.textContent = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(monthDate);
  container.innerHTML = dates.map((date) => {
    const dateObj = parseDate(date);
    const count = activities.filter((activity) => activity.date === date).length;
    const classes = [
      "calendar-day",
      dateObj.getMonth() !== month ? "outside" : "",
      date === today ? "today" : "",
      date === selectedDate ? "selected" : ""
    ].filter(Boolean).join(" ");
    const dots = Array.from({ length: Math.min(count, 3) }, () => "<i></i>").join("");
    return `<button type="button" class="${classes}" data-calendar-date="${date}" aria-label="${escapeHtml(new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(dateObj))}${count ? `, ${count} activities` : ""}">
      <span class="day-number">${dateObj.getDate()}</span><span class="day-dots">${dots}</span>
    </button>`;
  }).join("");
}
