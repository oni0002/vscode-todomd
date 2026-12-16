// Symbols
export const CONTEXT_SYMBOL = '@';
export const PROJECT_SYMBOL = '+';
export const TAG_SYMBOL = '#';

// Metadata keys
export const DUE_KEY = 'due';
export const COMPLETED_KEY = 'completed';
export function isStandardMetaKey(key: string): boolean {
    return key === DUE_KEY || key === COMPLETED_KEY;
}

// Task lines: "- [ ] " or "- [x] "
export const TASK_LINE_PATTERN = /^\s*-\s*\[([ xX])\]/;
// Completed Task lines: "- [x] " or "- [X] "
export const COMPLETED_TASK_PATTERN = /^\s*-\s*\[[xX]\]/;
// List lines that are NOT tasks: "- "
export const LIST_LINE_PATTERN = /^\s*-\s+(?!\[[ xX]\])/;
// Projects: +Project
export const PROJECT_PATTERN = /(?:^|\s)\+([\p{L}\p{N}_-]+)/gu;
// Contexts: @Context
export const CONTEXT_PATTERN = /(?:^|\s)@([\p{L}\p{N}_-]+)/gu;
// Priority: (A) - (Z) at the beginning of the text
export const PRIORITY_PATTERN = /^\s*(\([A-Z]\))\s+/;
// Metadata: key:value (value must not start with '/' to avoid matching URL schemes like https://)
export const META_PATTERN = /[a-zA-Z][a-zA-Z0-9_-]*:[^\s/][^\s]*/g;
// Tags: #tag (Issue番号のような数字だけの #123 は除外)
export const TAG_PATTERN = /(^|\s)#(?!\d+(?![\p{L}\p{N}_-]))([\p{L}\p{N}_-]+)/gu;
// due:YYYY-MM-DD (with optional leading whitespace, global). Group 1 captures the date value.
export const DUE_DATE_PATTERN = /\s*(?<![\w-])due:(\d{4}-\d{2}-\d{2})/g;
// completed:YYYY-MM-DD value (with optional leading whitespace, global)
export const COMPLETED_DATE_PATTERN = /\s*(?<![\w-])completed:\d{4}-\d{2}-\d{2}/g;
