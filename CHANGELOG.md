# Change Log

## [Unreleased]

- Add Filter view (search box, filter picker for overdue/project/context/tag); remove the Tags/Projects/Contexts views
- Rename tag/project/context is now available from the command palette
- Task tooltip shows indented notes (URLs become links); completed tasks show their completion date
- Status bar click shows overdue tasks
- Add `todomd.archiveHeadings`: sections under `## Archive` / `## Archived` are ignored
- Add **Archive Completed Tasks** command
- Right-click menu on sidebar tasks (toggle, priority, due date, project, context, tag)
- Webview sidebar is now the default (`todomd.sidebarStyle`)
- Group tasks by Markdown heading (`todomd.groupByHeading`)
- Search supports `#tag`, `+project` and `@context` (prefix match)
- Add experimental all-in-one Webview sidebar (`todomd.sidebarStyle`)
- Priority shown as a pill; tags/projects/contexts and notes moved to the hover; nested tasks start collapsed
- Limit completion and shortcuts to the todo file; remove generic snippets
- Date presets reduced to Today / Tomorrow / Next Week
- Fix: `overdue:` was matched as `due:`; `#123` is no longer a tag; custom metadata values may contain `:`

## [0.0.3] - 2026-05-10

- Add `showStatusBar` setting to toggle status bar visibility (default: true)
- Fix: decorations

## [0.0.2] - 2026-05-10

- Add welcome view
- Add Add-Task command
- Add status bar
- Fix: command palette titles
- Fix: `due:` matching pattern
- Fix: tab size resolving
- Fix: date completion
- Fix: metadata filter and indent level calculation

## [0.0.1] - 2026-05-09

- Initial release
