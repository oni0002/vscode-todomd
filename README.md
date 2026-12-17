# Todo.md

Manage tasks in plain Markdown, right in VS Code.
Inspired by [todo.txt](https://github.com/todotxt/todo.txt), but not strictly compliant - it uses Markdown checkbox syntax and extends the format with nesting and custom metadata.

![Overview: the Tasks sidebar next to todo.md](images/overview.png)

## Syntax

Tasks are standard Markdown checkboxes.
Enrich them with optional inline markers:

```
- [ ] (A) Task title +project @context #tag due:2025-06-01
- [x] Completed task completed:2025-05-20
  - [ ] Sub-task (indented child)
  - Any indented non-task line is treated as a note
```

| Marker | Example | Meaning |
|---|---|---|
| Priority | `(A)` `(B)` `(C)` | Priority level, A–Z |
| Project | `+project` | Project label |
| Context | `@context` | Context label |
| Tag | `#tag` | Freeform tag |
| Due date | `due:2025-06-01` | Due date in ISO format |
| Completion | `completed:2025-05-20` | Auto-appended on completion |
| Custom | `key:value` | Any key:value pair (configurable) |

## Example

```markdown
- [ ] (A) Prepare v2.0 release +release @writing due:2025-06-15
  - [ ] Write release notes +release @writing #draft
    - Keep it user-facing; skip internal refactors
  - [ ] Update landing page copy +release @frontend
  - [x] Freeze feature scope completed:2025-05-28

- [ ] (B) Refactor authentication +backend due:2025-06-30
  - [ ] Replace token library +backend @security #breaking-change
    - New library supports RS256 and ES256
  - [ ] Add refresh token endpoint +backend
  - [ ] Update integration tests +backend @ci

- [ ] Team retrospective @team due:2025-06-27
  - [ ] Send calendar invite @team
  - [ ] Prepare slide deck @writing
  - Async notes go here as plain indented lines

- [x] Set up CI pipeline +devops @ci completed:2025-05-10
  - [x] Configure GitHub Actions completed:2025-05-08
  - [x] Add lint and test steps completed:2025-05-09
```

## Views

The extension adds a **Tasks** sidebar view with a search box above the task list.

**Search and filter** - narrows down the list.
  Type in the search box to match labels and notes. Use `#tag`, `+project` and `@context` to match markers by prefix (OR within a kind, AND across kinds).
  Click the filter button in the box to pick **Overdue**, projects, contexts and tags (OR within a kind, AND across kinds).
  Clicking the status bar item applies the Overdue filter.

![Searching with #sec](images/search.png)

**Task list** - mirrors the structure of your `todo.md` file.
  Tasks are grouped under their Markdown headings (when the file has two or more). Hover a group to show a `+` button that adds a task under that heading.
  Each item shows the task label, its priority and its due date (relative or ISO), or the completion date for completed tasks. Overdue dates are shown in red.
  Hover a task to see its metadata and the indented notes under it (URLs are clickable).

![Hover popup with markers and notes](images/hover.png)

**Toolbar and menus**

- Add a new task (also available via command palette: **Todo.md: Add Task**)
- Sort by priority or due date
- Flat/tree layout and hiding completed tasks
- **Archive Completed Tasks** (in the `...` menu or command palette) moves completed tasks, with their notes and subtasks, to the end of the archive section (see `todomd.archiveHeadings`)

Right-click a task in the sidebar to toggle it or set its priority, due date, project, context and tag.

Rename a project, context or tag across the file with **Todo.md: Rename Project / Context / Tag** in the command palette.

## Keybindings

These shortcuts work when the cursor is on a task line in your todo file:

| Shortcut | Action |
|---|---|
| `Alt+X` | Toggle completion (`[ ]` <--> `[x]`) |
| `Alt+P` | Set priority (QuickPick A–Z or None) |
| `Alt+D` | Set due date (presets or custom input) |
| `Alt+J` | Add project tag |
| `Alt+C` | Add context tag |
| `Alt+T` | Add tag |

## Settings

| Setting | Default | Description |
|---|---|---|
| `todomd.todoFile` | `"todo.md"` | File name to track (relative to workspace root) |
| `todomd.metadataKeys` | `[]` | Additional `key:value` keys to highlight (`due` and `completed` are always highlighted) |
| `todomd.dateDisplayFormat` | `"relative"` | Due date display in the Tasks view: `"relative"` or `"iso"` |
| `todomd.recordCompletionDate` | `true` | Append `completed:YYYY-MM-DD` automatically when a task is completed |
| `todomd.showStatusBar` | `true` | Show incomplete and overdue task counts in the status bar |
| `todomd.archiveHeadings` | `["Archive", "Archived"]` | Sections under these headings (case-insensitive) are ignored: their tasks are not shown or counted |
| `todomd.groupByHeading` | `true` | Group tasks by Markdown heading (not applied in flat view or with a single heading) |
