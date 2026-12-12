import { loadState, saveState } from "./storage.js";
import {
  localDateString, parseDate, addDays, mondayOf, formatDate, sortActivities,
  renderActivityList, renderWeek
} from "./timetable.js";
import { renderTasks, updateTaskCounts } from "./tasks.js";
import { renderCalendar } from "./calendar.js";

const state = loadState();
let today = localDateString();
let selectedDate = today;
let weekStart = mondayOf(new Date());
let calendarMonth = new Date();
let activeView = "dashboard";
let taskFilter = "all";
const sentReminders = new Set();
let toastTimer;

const byId = (id) => document.getElementById(id);
const activityForm = byId("activityForm");
const taskForm = byId("taskForm");
const welcomeForm = byId("welcomeForm");
const nameForm = byId("nameForm");
const toast = byId("toast");

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function persist() {
  try {
    saveState(state);
    return true;
  } catch (error) {
    console.error("Taskora could not save planner data.", error);
    notify("Could not save your changes. Check browser storage settings.");
    return false;
  }
}

function getActivitiesFor(date) {
  return sortActivities(state.activities.filter((activity) => activity.date === date));
}

function getActivityStatus(now = new Date()) {
  const pendingActivities = getActivitiesFor(localDateString(now)).filter((activity) => !activity.completed);
  const atTime = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    const date = new Date(now);
    date.setHours(hours, minutes, 0, 0);
    return date;
  };
  const current = pendingActivities.find((activity) =>
    now >= atTime(activity.startTime) && now < atTime(activity.endTime)
  ) || null;
  const next = pendingActivities.find((activity) => atTime(activity.startTime) > now) || null;
  const remainingUntil = current
    ? atTime(current.endTime)
    : next
      ? atTime(next.startTime)
      : null;

  return {
    current,
    next,
    remainingMilliseconds: remainingUntil ? Math.max(0, remainingUntil - now) : null
  };
}

function formatRemainingTime(milliseconds) {
  if (milliseconds === null) return "—";
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function setView(view) {
  activeView = view;
  document.querySelectorAll(".view-section").forEach((section) => {
    section.classList.toggle("active", section.id === `view-${view}`);
  });
  document.querySelectorAll(".nav-item[data-view]").forEach((item) => {
    item.classList.toggle("active", item.dataset.view === view);
  });
  const activeNav = document.querySelector(`.nav-item[data-view="${view}"]`);
  byId("breadcrumbTitle").textContent = activeNav ? activeNav.lastChild.textContent.trim() : "Dashboard";
  document.title = `Taskora — ${byId("breadcrumbTitle").textContent}`;
  document.querySelector(".sidebar").classList.remove("open");
  byId("menuToggle").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function formatTime(time) {
  if (!time) return "";
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date);
}

function updateDateTime(now = new Date()) {
  const currentDate = localDateString(now);
  if (currentDate !== today) {
    const previousToday = today;
    today = currentDate;
    if (selectedDate === previousToday) selectedDate = currentDate;
    weekStart = mondayOf(now);
    calendarMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    updateDashboard(now);
    updateDailyView(now);
    updateWeeklyView();
    updateCalendarView();
    updateProductivity();
  }
  byId("liveClock").textContent = new Intl.DateTimeFormat("en-US", {
    hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true
  }).format(now);
  byId("todayLong").textContent = new Intl.DateTimeFormat("en-US", {
    weekday: "long", month: "long", day: "numeric", year: "numeric"
  }).format(now).toUpperCase();
  const greeting = getTimeGreeting(now);
  const name = state.preferences.name || "there";
  byId("greetingTitle").textContent = `${greeting.text}, ${name}! ${greeting.emoji}`;
  updateActivityStatus(now);
}

function getTimeGreeting(date) {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return { text: "Good Morning", emoji: "☀️" };
  if (hour >= 12 && hour < 17) return { text: "Good Afternoon", emoji: "🌤️" };
  if (hour >= 17 && hour < 21) return { text: "Good Evening", emoji: "🌆" };
  return { text: "Good Night", emoji: "🌙" };
}

function updateActivityStatus(now = new Date()) {
  const { current, next, remainingMilliseconds } = getActivityStatus(now);
  byId("currentActivityValue").textContent = current?.title || "No activity in progress";
  byId("currentActivityMeta").textContent = current
    ? `${formatTime(current.startTime)} – ${formatTime(current.endTime)}`
    : "Nothing scheduled right now.";
  byId("nextActivityValue").textContent = next?.title || "No upcoming activity";
  byId("nextActivityMeta").textContent = next
    ? `Starts at ${formatTime(next.startTime)}`
    : "No more activities today.";
  byId("remainingTimeValue").textContent = formatRemainingTime(remainingMilliseconds);
  byId("remainingTimeMeta").textContent = current
    ? "left in the current activity"
    : next
      ? "until the next activity"
      : "No remaining time today.";

  const currentId = current?.id || "";
  [byId("dashboardSchedule"), byId("dailySchedule")].forEach((container) => {
    container.querySelectorAll(".timeline-entry[data-activity-id]").forEach((entry) => {
      const isCurrent = entry.dataset.activityId === currentId;
      entry.classList.toggle("is-current", isCurrent);
      const titleRow = entry.querySelector(".timeline-title-row");
      const badge = titleRow?.querySelector(".current-activity-badge");
      if (isCurrent && !badge && titleRow) {
        const currentBadge = document.createElement("span");
        currentBadge.className = "current-activity-badge";
        currentBadge.textContent = "NOW";
        titleRow.append(currentBadge);
      } else if (!isCurrent && badge) {
        badge.remove();
      }
    });
  });
}

function updateProfileDisplay() {
  const name = state.preferences.name.trim();
  const initials = name ? name.charAt(0).toUpperCase() : "T";
  byId("profileName").textContent = name || "Taskora user";
  byId("profileAvatar").textContent = initials;
  byId("topAvatar").textContent = initials;
  if (document.activeElement !== byId("settingsNameInput")) {
    byId("settingsNameInput").value = name;
  }
}

function saveProfileName(value, message) {
  const name = value.trim();
  if (!name) {
    notify("Please enter your name.");
    return false;
  }

  const previousName = state.preferences.name;
  state.preferences.name = name.slice(0, 40);
  if (!persist()) {
    state.preferences.name = previousName;
    return false;
  }

  renderAll();
  notify(message);
  return true;
}

function initializeProfile() {
  const hasName = Boolean(state.preferences.name.trim());
  byId("welcomeScreen").hidden = hasName;
  if (!hasName) {
    setTimeout(() => byId("welcomeName").focus(), 0);
  }
}

function updateDashboard(now = new Date()) {
  const activities = getActivitiesFor(today);
  const completed = activities.filter((activity) => activity.completed).length;
  const pending = activities.length - completed;
  const progress = activities.length ? Math.round((completed / activities.length) * 100) : 0;

  byId("todayTotal").textContent = activities.length;
  byId("todayCompleted").textContent = completed;
  byId("todayPending").textContent = pending;
  byId("todayProgress").textContent = progress;
  byId("todayProgressBar").style.width = `${progress}%`;
  byId("focusRing").style.background = `conic-gradient(var(--violet) ${progress}%, #efeff5 ${progress}%)`;
  byId("focusRingText").textContent = `${progress}%`;
  byId("focusCompleted").textContent = completed;
  byId("focusPending").textContent = pending;
  byId("focusMessage").textContent = progress === 100
    ? "Amazing work — you've completed today's plan."
    : progress > 0
      ? "You're making great progress. Keep it up!"
      : "Every completed step is progress.";

  const currentActivityId = getActivityStatus(now).current?.id || "";
  renderActivityList(byId("dashboardSchedule"), activities.slice(0, 5), {
    actions: true,
    currentActivityId
  });

  const taskCandidates = state.tasks
    .filter((task) => !task.completed && (!task.dueDate || task.dueDate === today))
    .slice(0, 4);
  const taskList = byId("dashboardTasks");
  if (!taskCandidates.length) {
    taskList.innerHTML = '<div class="empty-hint">No tasks due today. Enjoy the breathing room.</div>';
  } else {
    taskList.innerHTML = taskCandidates.map((task) => `
      <label class="compact-task" data-task-id="${task.id}">
        <input type="checkbox" data-task-action="toggle" aria-label="Complete ${escapeText(task.title)}">
        <span>${escapeText(task.title)}</span><small>${task.dueDate ? "Due today" : "No due date"}</small>
      </label>
    `).join("");
  }
}

function escapeText(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function updateDailyView(now = new Date()) {
  byId("dailyDateLabel").textContent = formatDate(selectedDate);
  byId("dailyDatePicker").value = selectedDate;
  byId("dailyScheduleTitle").textContent = selectedDate === today ? "Today's schedule" : formatDate(selectedDate);
  const activities = getActivitiesFor(selectedDate);
  byId("dailyActivityCount").textContent = `${activities.length} ${activities.length === 1 ? "activity" : "activities"}`;
  const currentActivityId = selectedDate === localDateString(now)
    ? getActivityStatus(now).current?.id || ""
    : "";
  renderActivityList(byId("dailySchedule"), activities, { currentActivityId });
}

function updateWeeklyView() {
  const sunday = new Date(weekStart);
  sunday.setDate(sunday.getDate() + 6);
  byId("weekLabel").textContent = `${formatDate(localDateString(weekStart), { month: "short", day: "numeric" })} – ${formatDate(localDateString(sunday), { month: "short", day: "numeric", year: "numeric" })}`;
  renderWeek(byId("weekGrid"), weekStart, state.activities, today);
}

function updateCalendarView() {
  renderCalendar(
    byId("calendarGrid"),
    byId("calendarMonthLabel"),
    calendarMonth,
    state.activities,
    selectedDate,
    today
  );
  byId("selectedDateLabel").textContent = formatDate(selectedDate, { weekday: "short", month: "short", day: "numeric" });
  renderActivityList(byId("selectedDateActivities"), getActivitiesFor(selectedDate), { actions: false });
}

function updateProductivity() {
  const todayActivities = getActivitiesFor(today);
  const completedToday = todayActivities.filter((activity) => activity.completed).length;
  const todayPercent = todayActivities.length ? Math.round(completedToday / todayActivities.length * 100) : 0;
  const endOfWeek = new Date(weekStart);
  endOfWeek.setDate(endOfWeek.getDate() + 7);
  const weekActivities = state.activities.filter((activity) => {
    const date = parseDate(activity.date);
    return date >= weekStart && date < endOfWeek;
  });
  const completedWeek = weekActivities.filter((activity) => activity.completed).length;
  const weekPercent = weekActivities.length ? Math.round(completedWeek / weekActivities.length * 100) : 0;
  const completedAll = state.activities.filter((activity) => activity.completed).length;
  const completedTasks = state.tasks.filter((task) => task.completed).length;
  const pendingTasks = state.tasks.length - completedTasks;

  byId("productivityDaily").textContent = `${todayPercent}%`;
  byId("productivityDailyBar").style.width = `${todayPercent}%`;
  byId("productivityDailyDetail").textContent = `${completedToday} of ${todayActivities.length} activities complete`;
  byId("productivityWeekly").textContent = `${weekPercent}%`;
  byId("productivityWeeklyBar").style.width = `${weekPercent}%`;
  byId("productivityWeeklyDetail").textContent = `${completedWeek} of ${weekActivities.length} activities complete`;
  byId("productivityCompleted").textContent = completedAll;
  byId("productivityTasks").textContent = completedTasks;
  byId("productivityTasksDetail").textContent = `${pendingTasks} ${pendingTasks === 1 ? "task" : "tasks"} still pending`;
  byId("productivityMessage").textContent = state.activities.length
    ? `You've completed ${completedAll} ${completedAll === 1 ? "activity" : "activities"} so far. Keep building a routine that works for you — steady progress matters more than a perfect day.`
    : "Your plan is ready when you are. Add an activity to get started.";
}

function updateTaskView() {
  updateTaskCounts(state.tasks);
  renderTasks(byId("taskList"), state.tasks, taskFilter, byId("taskSearch").value);
  document.querySelectorAll("[data-task-filter]").forEach((button) => {
    button.classList.toggle("active", button.dataset.taskFilter === taskFilter);
  });
}

function renderAll(now = new Date()) {
  updateProfileDisplay();
  updateDateTime(now);
  updateDashboard(now);
  updateDailyView(now);
  updateWeeklyView();
  updateCalendarView();
  updateTaskView();
  updateProductivity();
  syncReminderSettings();
}

welcomeForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = byId("welcomeName").value.trim();
  if (!name) {
    byId("welcomeError").textContent = "Please enter your name to get started.";
    byId("welcomeName").focus();
    return;
  }

  if (saveProfileName(name, `Welcome to Taskora, ${name}!`)) {
    byId("welcomeError").textContent = "";
    byId("welcomeScreen").hidden = true;
  }
});

byId("welcomeName").addEventListener("input", () => {
  byId("welcomeError").textContent = "";
});

nameForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = byId("settingsNameInput").value;
  if (!name.trim()) {
    notify("Please enter your name.");
    byId("settingsNameInput").focus();
    return;
  }
  saveProfileName(name, "Your name has been updated.");
});

function resetActivityForm() {
  activityForm.reset();
  byId("activityId").value = "";
  byId("activityFormTitle").textContent = "New activity";
  byId("activitySubmit").textContent = "Add to timetable";
  byId("activityCancel").hidden = true;
  byId("activityError").textContent = "";
}

function beginActivityEdit(activity) {
  selectedDate = activity.date;
  setView("daily");
  byId("activityId").value = activity.id;
  byId("activityName").value = activity.title;
  byId("activityStart").value = activity.startTime;
  byId("activityEnd").value = activity.endTime;
  byId("activityDescription").value = activity.description || "";
  byId("activityCategory").value = activity.category || "Other";
  byId("activityPriority").value = activity.priority || "medium";
  byId("activityFormTitle").textContent = "Edit activity";
  byId("activitySubmit").textContent = "Save changes";
  byId("activityCancel").hidden = false;
  renderAll();
  byId("activityName").focus();
}

function addActivityAt(date) {
  selectedDate = date || today;
  resetActivityForm();
  setView("daily");
  renderAll();
  byId("activityName").focus();
}

function activityOverlaps(date, startTime, endTime, excludedId = "") {
  return state.activities.some((activity) =>
    activity.date === date &&
    activity.id !== excludedId &&
    startTime < activity.endTime &&
    endTime > activity.startTime
  );
}

activityForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = byId("activityName").value.trim();
  const startTime = byId("activityStart").value;
  const endTime = byId("activityEnd").value;
  const editingId = byId("activityId").value;
  const error = !title
    ? "Please enter an activity name."
    : !startTime || !endTime
      ? "Choose both a start and end time."
      : endTime <= startTime
        ? "End time must be later than start time."
        : activityOverlaps(selectedDate, startTime, endTime, editingId)
          ? "This time overlaps another activity on this day."
          : "";

  if (error) {
    byId("activityError").textContent = error;
    return;
  }

  const record = {
    id: editingId || createId(),
    date: selectedDate,
    title,
    startTime,
    endTime,
    description: byId("activityDescription").value.trim(),
    category: byId("activityCategory").value,
    priority: byId("activityPriority").value,
    completed: editingId
      ? Boolean(state.activities.find((activity) => activity.id === editingId)?.completed)
      : false
  };
  if (editingId) {
    state.activities = state.activities.map((activity) => activity.id === editingId ? record : activity);
  } else {
    state.activities.push(record);
  }
  if (persist()) {
    resetActivityForm();
    renderAll();
    notify(editingId ? "Activity updated" : "Activity added to your timetable");
  }
});

byId("activityCancel").addEventListener("click", resetActivityForm);
byId("activityName").addEventListener("input", () => { byId("activityError").textContent = ""; });
byId("dailyDatePicker").addEventListener("change", (event) => {
  if (!event.target.value) return;
  selectedDate = event.target.value;
  renderAll();
});
byId("dailyDateLabel").addEventListener("click", () => {
  selectedDate = today;
  renderAll();
});

function copyPreviousDay(targetDate) {
  const sourceDate = addDays(targetDate, -1);
  const source = getActivitiesFor(sourceDate);
  if (!source.length) {
    notify("There are no activities on the previous day to copy.");
    return;
  }
  const alreadyPlanned = getActivitiesFor(targetDate);
  if (alreadyPlanned.length) {
    notify("Copying is available only when the target day is empty.");
    return;
  }
  const copies = source.map((activity) => ({
    ...activity,
    id: createId(),
    date: targetDate,
    completed: false
  }));
  state.activities.push(...copies);
  if (persist()) {
    renderAll();
    notify(`Copied ${copies.length} ${copies.length === 1 ? "activity" : "activities"} from the previous day.`);
  }
}

function deleteActivity(id) {
  const activity = state.activities.find((item) => item.id === id);
  if (!activity) return;
  state.activities = state.activities.filter((item) => item.id !== id);
  if (byId("activityId").value === id) resetActivityForm();
  if (persist()) {
    renderAll();
    notify("Activity deleted");
  }
}

function handleActivityAction(target) {
  const action = target.closest("[data-activity-action]");
  if (!action) return false;
  const activity = state.activities.find((item) => item.id === action.dataset.activityId);
  if (!activity) return true;

  if (action.dataset.activityAction === "edit") {
    beginActivityEdit(activity);
  } else if (action.dataset.activityAction === "delete") {
    deleteActivity(activity.id);
  } else if (action.dataset.activityAction === "toggle") {
    activity.completed = !activity.completed;
    if (persist()) {
      renderAll();
      notify(activity.completed ? "Activity completed" : "Activity marked incomplete");
    }
  }
  return true;
}

function resetTaskForm() {
  taskForm.reset();
  byId("taskId").value = "";
  byId("taskSubmit").textContent = "＋ Add task";
  byId("taskCancel").hidden = true;
  byId("taskError").textContent = "";
}

function saveTask(event) {
  event.preventDefault();
  const title = byId("taskName").value.trim();
  const editingId = byId("taskId").value;
  const duplicate = state.tasks.some((task) =>
    task.id !== editingId && task.title.trim().toLowerCase() === title.toLowerCase()
  );
  const error = !title ? "Please enter a task name." : duplicate ? "A task with this name already exists." : "";
  if (error) {
    byId("taskError").textContent = error;
    return;
  }
  const existing = state.tasks.find((task) => task.id === editingId);
  const task = {
    id: editingId || createId(),
    title,
    priority: byId("taskPriority").value,
    dueDate: byId("taskDueDate").value,
    completed: existing ? existing.completed : false,
    createdAt: existing ? existing.createdAt : new Date().toISOString()
  };
  if (existing) {
    state.tasks = state.tasks.map((item) => item.id === editingId ? task : item);
  } else {
    state.tasks.unshift(task);
  }
  if (persist()) {
    resetTaskForm();
    renderAll();
    notify(existing ? "Task updated" : "Task added");
  }
}

taskForm.addEventListener("submit", saveTask);
byId("taskCancel").addEventListener("click", resetTaskForm);
byId("taskName").addEventListener("input", () => { byId("taskError").textContent = ""; });
byId("taskSearch").addEventListener("input", updateTaskView);
document.querySelectorAll("[data-task-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    taskFilter = button.dataset.taskFilter;
    updateTaskView();
  });
});

function handleTaskAction(target, sourceEvent) {
  const control = target.closest("[data-task-action]");
  if (!control) return false;
  if (control.dataset.taskAction === "toggle" && sourceEvent.type === "click") return true;
  const row = control.closest("[data-task-id]");
  const id = row.dataset.taskId;
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return true;

  if (control.dataset.taskAction === "toggle") {
    task.completed = control.checked;
    if (persist()) {
      renderAll();
      notify(task.completed ? "Task completed" : "Task moved to pending");
    }
  } else if (control.dataset.taskAction === "edit") {
    byId("taskId").value = task.id;
    byId("taskName").value = task.title;
    byId("taskPriority").value = task.priority || "medium";
    byId("taskDueDate").value = task.dueDate || "";
    byId("taskSubmit").textContent = "Save changes";
    byId("taskCancel").hidden = false;
    setView("tasks");
    byId("taskName").focus();
  } else if (control.dataset.taskAction === "delete") {
    state.tasks = state.tasks.filter((item) => item.id !== task.id);
    if (byId("taskId").value === task.id) resetTaskForm();
    if (persist()) {
      renderAll();
      notify("Task deleted");
    }
  }
  return true;
}

document.addEventListener("click", (event) => {
  const target = event.target;
  const nav = target.closest("[data-view]");
  if (nav) {
    setView(nav.dataset.view);
    return;
  }

  const navigate = target.closest("[data-navigate]");
  if (navigate) {
    setView(navigate.dataset.navigate);
    return;
  }

  const action = target.closest("[data-action]");
  if (action) {
    if (action.dataset.action === "quick-add" || action.dataset.action === "focus-activity") {
      addActivityAt(action.dataset.action === "quick-add" ? today : selectedDate || today);
    } else if (action.dataset.action === "open-selected-day") {
      setView("daily");
      renderAll();
    }
    return;
  }

  const dateShift = target.closest("[data-date-shift]");
  if (dateShift) {
    selectedDate = addDays(selectedDate, Number(dateShift.dataset.dateShift));
    renderAll();
    return;
  }

  const weekShift = target.closest("[data-week-shift]");
  if (weekShift) {
    weekStart.setDate(weekStart.getDate() + Number(weekShift.dataset.weekShift) * 7);
    renderAll();
    return;
  }

  const addDate = target.closest("[data-add-date]");
  if (addDate) {
    addActivityAt(addDate.dataset.addDate);
    return;
  }

  const copyDate = target.closest("[data-copy-previous]");
  if (copyDate) {
    copyPreviousDay(copyDate.dataset.copyPrevious);
    return;
  }

  const monthShift = target.closest("[data-month-shift]");
  if (monthShift) {
    calendarMonth.setMonth(calendarMonth.getMonth() + Number(monthShift.dataset.monthShift), 1);
    selectedDate = localDateString(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1));
    renderAll();
    return;
  }

  const calendarDay = target.closest("[data-calendar-date]");
  if (calendarDay) {
    selectedDate = calendarDay.dataset.calendarDate;
    const pickedDate = parseDate(selectedDate);
    if (pickedDate.getMonth() !== calendarMonth.getMonth() || pickedDate.getFullYear() !== calendarMonth.getFullYear()) {
      calendarMonth = new Date(pickedDate.getFullYear(), pickedDate.getMonth(), 1);
    }
    renderAll();
    return;
  }

  if (target.closest("#calendarToday")) {
    calendarMonth = new Date();
    selectedDate = today;
    renderAll();
    return;
  }

  if (target.closest("#thisWeekButton")) {
    weekStart = mondayOf(new Date());
    renderAll();
    return;
  }

  if (handleActivityAction(target)) return;
  handleTaskAction(target, event);
});

document.addEventListener("change", (event) => {
  if (event.target.matches('[data-activity-action="toggle"]')) {
    handleActivityAction(event.target);
  } else if (event.target.matches('[data-task-action="toggle"]')) {
    handleTaskAction(event.target, event);
  }
});

byId("headerQuickAdd").addEventListener("click", () => addActivityAt(today));
byId("menuToggle").addEventListener("click", () => {
  const open = document.querySelector(".sidebar").classList.toggle("open");
  byId("menuToggle").setAttribute("aria-expanded", String(open));
});
byId("reminderToggle").addEventListener("change", async (event) => {
  if (event.target.checked) {
    if (!("Notification" in window)) {
      event.target.checked = false;
      state.preferences.remindersEnabled = false;
      persist();
      syncReminderSettings();
      notify("This browser does not support desktop notifications.");
      return;
    }
    try {
      const permission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
      if (permission !== "granted") {
        event.target.checked = false;
        state.preferences.remindersEnabled = false;
        persist();
        syncReminderSettings();
        notify("Notification permission was not granted.");
        return;
      }
      state.preferences.remindersEnabled = true;
      if (persist()) notify("Activity reminders are on");
    } catch (error) {
      console.error("Could not request notification permission.", error);
      event.target.checked = false;
      state.preferences.remindersEnabled = false;
      notify("Could not enable reminders in this browser.");
    }
  } else {
    state.preferences.remindersEnabled = false;
    if (persist()) notify("Activity reminders are off");
  }
  syncReminderSettings();
});
byId("reminderMinutes").addEventListener("change", (event) => {
  state.preferences.reminderMinutes = Number(event.target.value);
  persist();
  syncReminderSettings();
});

function syncReminderSettings() {
  byId("reminderToggle").checked = Boolean(state.preferences.remindersEnabled);
  const allowed = "Notification" in window && Notification.permission === "granted";
  byId("notificationStatus").textContent = state.preferences.remindersEnabled
    ? "Reminders are on for upcoming activities."
    : allowed
      ? "Permission is ready. Turn reminders on whenever you like."
      : "Reminders are currently off.";
  const minutes = [5, 10, 15, 30].includes(Number(state.preferences.reminderMinutes))
    ? Number(state.preferences.reminderMinutes)
    : 5;
  state.preferences.reminderMinutes = minutes;
  byId("reminderMinutes").value = String(minutes);
}

function checkReminders() {
  if (!state.preferences.remindersEnabled || !("Notification" in window) || Notification.permission !== "granted") return;
  const now = new Date();
  if (localDateString(now) !== today) {
    // Refresh today's clock and activity date after a page stays open over midnight.
    renderAll();
  }
  state.activities.filter((activity) => activity.date === localDateString(now) && !activity.completed).forEach((activity) => {
    const [hour, minute] = activity.startTime.split(":").map(Number);
    const start = new Date(now);
    start.setHours(hour, minute, 0, 0);
    const remindAt = new Date(start.getTime() - Number(state.preferences.reminderMinutes) * 60000);
    const key = `${activity.id}:${activity.date}`;
    if (now >= remindAt && now < start && !sentReminders.has(key)) {
      try {
        const remainingMinutes = Math.max(1, Math.ceil((start - now) / 60000));
        const notice = new Notification("Taskora activity reminder", {
          body: `${activity.title} starts in ${remainingMinutes} ${remainingMinutes === 1 ? "minute" : "minutes"}.`,
          tag: key
        });
        notice.onclick = () => {
          window.focus();
          selectedDate = activity.date;
          setView("daily");
          renderAll();
          notice.close();
        };
        sentReminders.add(key);
      } catch (error) {
        console.error("Taskora could not display a reminder.", error);
      }
    }
  });
}

initializeProfile();
renderAll();
setInterval(updateDateTime, 1000);
setInterval(checkReminders, 15000);
document.addEventListener("click", (event) => {
  if (
    window.innerWidth <= 820 &&
    document.querySelector(".sidebar").classList.contains("open") &&
    !event.target.closest(".sidebar") &&
    !event.target.closest("#menuToggle")
  ) {
    document.querySelector(".sidebar").classList.remove("open");
    byId("menuToggle").setAttribute("aria-expanded", "false");
  }
});
