import { escapeHtml } from "./timetable.js";

export function renderTasks(container, tasks, filter, searchText) {
  const query = searchText.trim().toLowerCase();
  const visible = tasks.filter((task) => {
    const matchesStatus = filter === "all" ||
      (filter === "completed" && task.completed) ||
      (filter === "pending" && !task.completed);
    return matchesStatus && task.title.toLowerCase().includes(query);
  });

  if (!visible.length) {
    container.innerHTML = `<div class="task-empty">${query ? "No tasks match your search." : "No tasks here yet. Add one above to get started."}</div>`;
    return;
  }

  container.innerHTML = visible.map((task) => `
    <article class="task-row${task.completed ? " is-complete" : ""}" data-task-id="${escapeHtml(task.id)}">
      <input type="checkbox" data-task-action="toggle" aria-label="Mark ${escapeHtml(task.title)} ${task.completed ? "pending" : "complete"}" ${task.completed ? "checked" : ""}>
      <div class="task-row-copy"><strong>${escapeHtml(task.title)}</strong><small>${task.dueDate ? `Due ${escapeHtml(task.dueDate)}` : "No due date"}</small></div>
      <span class="priority-chip ${escapeHtml(task.priority || "medium")}">${escapeHtml(task.priority || "medium")}</span>
      <div class="task-row-actions">
        <button class="mini-action" type="button" data-task-action="edit" aria-label="Edit task">✎</button>
        <button class="mini-action delete" type="button" data-task-action="delete" aria-label="Delete task">×</button>
      </div>
    </article>
  `).join("");
}

export function updateTaskCounts(tasks) {
  const completed = tasks.filter((task) => task.completed).length;
  document.getElementById("taskCountAll").textContent = tasks.length;
  document.getElementById("taskCountPending").textContent = tasks.length - completed;
  document.getElementById("taskCountCompleted").textContent = completed;
}
