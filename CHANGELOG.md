# Change Log

All notable changes to the "todo.md" extension will be documented in this file.

## [0.0.2] - 2026-05-10

### Added

- **Welcome view**: Tasks view now shows a "Create todo.md" button when no todo file exists in the workspace
- **Add Task command**: Quickly add a task from anywhere via command palette (`Todo.md: Add Task`) or the `+` button in the Tasks view toolbar — no need to open the file first
- **Status bar item**: Displays incomplete task count at a glance; shows overdue count with warning highlight when tasks are past due. Click to open `todo.md`

### Fixed

- Command palette titles no longer show redundant "Todo.md:" prefix (category already provides it)
- `due:` metadata no longer incorrectly matched URL schemes (e.g. `https:`)
- Tab size now resolved from the visible editor or resource-scoped config instead of always falling back to the global default
- Completion date correctly refreshed on re-toggle instead of preserving a stale value
- Metadata filter and indent level calculation corrected

## [0.0.1] - 2026-05-09

- Initial release
