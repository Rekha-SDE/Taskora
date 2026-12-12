const STORAGE_KEY = "taskora_planner_v1";
const LEGACY_TASK_KEY = "taskora_tasks";

function emptyState() {
  return {
    activities: [],
    tasks: [],
    preferences: {
      name: "",
      remindersEnabled: false,
      reminderMinutes: 5
    }
  };
}

function isValidActivity(item) {
  return item && typeof item.id === "string" && typeof item.title === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date) && /^\d{2}:\d{2}$/.test(item.startTime) &&
    /^\d{2}:\d{2}$/.test(item.endTime);
}

function isValidTask(item) {
  return item && typeof item.id === "string" && typeof item.title === "string";
}

export function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const preferences = {
        ...emptyState().preferences,
        ...(parsed.preferences && typeof parsed.preferences === "object" ? parsed.preferences : {})
      };
      preferences.name = typeof preferences.name === "string"
        ? preferences.name.trim().slice(0, 40)
        : "";
      return {
        activities: Array.isArray(parsed.activities) ? parsed.activities.filter(isValidActivity) : [],
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks.filter(isValidTask) : [],
        preferences
      };
    }

    // Keep tasks created in the earlier Taskora todo-list version.
    const legacy = JSON.parse(localStorage.getItem(LEGACY_TASK_KEY) || "[]");
    const migrated = emptyState();
    if (Array.isArray(legacy)) {
      migrated.tasks = legacy
        .filter((task) => task && typeof task.title === "string")
        .map((task) => ({
          id: typeof task.id === "string"
            ? task.id
            : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          title: task.title,
          priority: ["high", "medium", "low"].includes(task.priority) ? task.priority : "medium",
          dueDate: task.dueDate || "",
          completed: Boolean(task.completed),
          createdAt: task.createdAt || new Date().toISOString()
        }));
    }
    return migrated;
  } catch (error) {
    console.error("Taskora could not read saved planner data.", error);
    return emptyState();
  }
}

export function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
