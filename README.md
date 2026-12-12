# Taskora

Taskora is a responsive daily and weekly timetable planner for organizing activities, tasks, and personal productivity. It runs as a static website using browser-native HTML, CSS, and JavaScript, and stores planner data in Local Storage.

## Features

- Personalized welcome and saved username
- Dashboard with local date, time-based greeting, and a live clock
- Live current-activity, next-activity, and remaining-time status
- Daily and weekly timetables with activity categories and priorities
- Calendar with activity indicators
- Task creation, completion, search, and status filters
- Productivity summaries and browser reminders
- Responsive layout for desktop, tablet, and mobile
- Local Storage persistence in the current browser

## Technology

- HTML5
- CSS3
- Vanilla JavaScript using ES modules
- Browser Local Storage

## Project structure

```text
Taskora/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── calendar.js
│   ├── storage.js
│   ├── tasks.js
│   └── timetable.js
├── render.yaml
└── README.md
```

## Run locally

The JavaScript modules need to be served over HTTP; opening `index.html` directly as a file may block module loading.

From the project directory, run:

```powershell
python -m http.server 4173
```

Then open <http://localhost:4173/>. You can also use the VS Code Live Server extension.

## Screenshots

Screenshots are not currently bundled with the source. To add a preview, save a desktop or mobile capture under `docs/screenshots/` and embed it here, for example:

```markdown
![Taskora dashboard](docs/screenshots/dashboard.png)
```

## Deploy to Render

This repository is configured as a Render Static Site in [`render.yaml`](./render.yaml):

- Branch: `main`
- Build command: none
- Publish directory: repository root (`.`)
- Automatic deploys: on each commit to `main`

Connect the repository in Render and create or sync the Static Site Blueprint. No Node installation or build step is required.

## Data and privacy

Taskora stores schedules, tasks, completion states, and preferences in Local Storage. This data is specific to the browser and origin on the current device; it is not synchronized between users or devices. Clearing browser data removes the locally stored planner data.
