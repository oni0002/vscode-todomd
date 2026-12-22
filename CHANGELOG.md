# Change Log

## [0.1.3] - 2026-12-22

- Color `+project`/`@context`/`#tag` and `key:value` with semantic tokens, so they follow the theme (metadata uses the comment color); remove `todomd.marker` and `todomd.metadata` colors
- Priority and overdue colors default to the theme's error/warning/info colors
- Priority shown as colored text instead of a pill
- Relative dates shortened to `+3d` / `-5d` / `12d ago`

## [0.1.2] - 2026-12-17

- Status bar no longer uses a warning background for overdue tasks
- Fix: links in the hover popup opened twice (browser plus VS Code's link dialog)
- Fix: hover popup icons are vertically aligned with the text

## [0.1.1] - 2026-12-17

- Add a `+` button on group rows to add a task under that heading
- Hide view-only commands (sort, flat/tree, show/hide completed) from the command palette; flat/tree toggle moved to the `...` menu
- Status bar uses a clock icon for overdue tasks
- Priority badges are outlined for every letter; overdue due dates are red in the hover
- Fix: hover date icon alignment

## [0.1.0] - 2026-12-16

- Redesign the sidebar as a single webview with a search box and filter picker (overdue/project/context/tag); remove the Tags/Projects/Contexts views
- Rename tag/project/context is now available from the command palette
- Task tooltip shows indented notes (URLs become links); completed tasks show their completion date
- Status bar click shows overdue tasks
- Add `todomd.archiveHeadings`: sections under `## Archive` / `## Archived` are ignored
- Add **Archive Completed Tasks** command
- Right-click menu on sidebar tasks (toggle, priority, due date, project, context, tag)
- Group tasks by Markdown heading (`todomd.groupByHeading`)
- Search supports `#tag`, `+project` and `@context` (prefix match)
- Priority shown as a pill; tags/projects/contexts and notes moved to the hover; nested tasks start collapsed
- Limit completion and shortcuts to the todo file; remove the snippets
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
