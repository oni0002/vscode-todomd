import * as vscode from 'vscode';
import { TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN, DUE_DATE_PATTERN, DUE_KEY } from '../shared/constants';
import { formatDate } from '../shared/date-utils';
import { escapeRegExp, getToggledText, updatePriority } from '../shared/text-utils';

/**
 * Toggles the status of all task lines within the current selection.
 * If any task in the range is incomplete, all are completed; otherwise all are reopened.
 */
export async function toggleTask(editor: vscode.TextEditor, recordCompletionDate = true, line?: number): Promise<void> {
    const start = { line: line ?? editor.selection.start.line }, end = { line: line ?? editor.selection.end.line };
    const doc = editor.document;
    const linesToToggle: number[] = [];
    let hasIncomplete = false;

    for (let i = start.line; i <= end.line; i++) {
        const lineText = doc.lineAt(i).text;
        if (TASK_LINE_PATTERN.test(lineText)) {
            linesToToggle.push(i);
            if (!COMPLETED_TASK_PATTERN.test(lineText)) { hasIncomplete = true; }
        }
    }
    if (linesToToggle.length === 0) { return; }

    const shouldComplete = hasIncomplete;
    const edits: { range: vscode.Range, newText: string }[] = [];

    for (const lineIndex of linesToToggle) {
        const line = doc.lineAt(lineIndex);
        const isCurrentlyCompleted = COMPLETED_TASK_PATTERN.test(line.text);
        let newText: string | undefined;

        if (shouldComplete && !isCurrentlyCompleted) { newText = getToggledText(line.text, true, recordCompletionDate); }
        else if (!shouldComplete && isCurrentlyCompleted) { newText = getToggledText(line.text, false); }

        if (newText !== undefined) { edits.push({ range: line.range, newText }); }
    }

    if (edits.length === 0) { return; }
    await editor.edit(b => edits.forEach(e => b.replace(e.range, e.newText)));
}

/**
 * Closes a open task, optionally records the completion date
 */
export async function closeTask(editor: vscode.TextEditor, targetLine: number, recordCompletionDate = true): Promise<void> {
    const line = editor.document.lineAt(targetLine);
    if (!TASK_LINE_PATTERN.test(line.text) || COMPLETED_TASK_PATTERN.test(line.text)) { return; }
    await editor.edit(b => b.replace(line.range, getToggledText(line.text, true, recordCompletionDate)));
}

/**
 * Reopens a completed task
 */
export async function openTask(editor: vscode.TextEditor, targetLine: number): Promise<void> {
    const line = editor.document.lineAt(targetLine);
    if (!TASK_LINE_PATTERN.test(line.text) || !COMPLETED_TASK_PATTERN.test(line.text)) { return; }
    await editor.edit(b => b.replace(line.range, getToggledText(line.text, false)));
}

export async function setPriority(editor: vscode.TextEditor, priority: string, line?: number): Promise<void> {
    const letter = priority ? priority.replace(/[()]/g, '') : undefined;
    await modifyTask(editor, (text) => updatePriority(text, letter), line);
}

export async function setDueDate(editor: vscode.TextEditor, date: string, line?: number): Promise<void> {
    await modifyTask(editor, (text) => {
        const cleaned = text.replace(DUE_DATE_PATTERN, '').trimEnd();
        return date ? `${cleaned} ${DUE_KEY}:${date}` : cleaned;
    }, line);
}

export async function addMetadata(editor: vscode.TextEditor, prefix: string, value: string, line?: number): Promise<void> {
    await modifyTask(editor, (text) => {
        const escaped = escapeRegExp(prefix + value);
        const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
        return regex.test(text) ? text : `${text} ${prefix}${value}`;
    }, line);
}

export function getDueDate(editor: vscode.TextEditor, line?: number): { current: string | undefined, today: string } {
    const lineText = editor.document.lineAt(line ?? editor.selection.active.line).text;
    const dueMatch = lineText.matchAll(DUE_DATE_PATTERN).next().value;
    return { current: dueMatch ? dueMatch[1] : undefined, today: formatDate(new Date()) };
}

/**
 * Modify task lines based on a callback that transforms the text.
 */
async function modifyTask(editor: vscode.TextEditor, callback: (text: string) => string, line?: number): Promise<void> {
    const selection = editor.selection;
    const edits: { range: vscode.Range, newText: string }[] = [];

    for (let i = line ?? selection.start.line; i <= (line ?? selection.end.line); i++) {
        const line = editor.document.lineAt(i);
        if (TASK_LINE_PATTERN.test(line.text)) {
            const newText = callback(line.text);
            if (newText !== line.text) { edits.push({ range: line.range, newText }); }
        }
    }

    if (edits.length === 0) { return; }
    await editor.edit(b => edits.forEach(e => b.replace(e.range, e.newText)));
}
