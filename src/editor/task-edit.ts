import * as vscode from 'vscode';
import { TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN, DUE_VALUE_PATTERN, REMOVE_DUE_PATTERN, DUE_KEY } from '../shared/constants';
import { formatDate } from '../shared/date-utils';
import { getToggledText, updatePriority } from '../shared/text-utils';

/**
 * Applies multiple text edits to the given editor in a single operation.
 */
export async function applyEdits(
    editor: vscode.TextEditor,
    edits: { range: vscode.Range, newText: string }[]
): Promise<void> {
    if (edits.length === 0) { return; }
    await editor.edit(editBuilder => {
        edits.forEach(e => editBuilder.replace(e.range, e.newText));
    });
}

/**
 * Toggles the status of specific tasks.
 */
export async function toggleTask(
    editor: vscode.TextEditor,
    targetLine?: number,
    recordCompletionDate = true
): Promise<void> {
    // If a specific line is targeted, toggle only that line
    if (targetLine !== undefined) {
        await toggleSingleLine(editor, targetLine, recordCompletionDate);
        return;
    }

    // If selection is empty, toggle the line at the cursor
    const selection = editor.selection;
    if (selection.isEmpty) {
        await toggleSingleLine(editor, selection.active.line, recordCompletionDate);
        return;
    }

    // Otherwise, toggle all lines in the selection
    await toggleSelection(editor, recordCompletionDate);
}

/**
 * Toggles the status of all tasks within the current selection.
 */
async function toggleSelection(editor: vscode.TextEditor, recordCompletionDate: boolean): Promise<void> {
    const { start, end } = editor.selection;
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

    await applyEdits(editor, edits);
}

/**
 * Closes a open task, optionally records the completion date
 */
export async function closeTask(editor: vscode.TextEditor, targetLine: number, recordCompletionDate = true): Promise<void> {
    const line = editor.document.lineAt(targetLine);
    if (!TASK_LINE_PATTERN.test(line.text) || COMPLETED_TASK_PATTERN.test(line.text)) { return; }
    await applyEdits(editor, [{ range: line.range, newText: getToggledText(line.text, true, recordCompletionDate) }]);
}

/**
 * Reopens a completed task
 */
export async function openTask(editor: vscode.TextEditor, targetLine: number): Promise<void> {
    const line = editor.document.lineAt(targetLine);
    if (!TASK_LINE_PATTERN.test(line.text) || !COMPLETED_TASK_PATTERN.test(line.text)) { return; }
    await applyEdits(editor, [{ range: line.range, newText: getToggledText(line.text, false) }]);
}

/**
 * Toggles the status of a single line task
 */
function toggleSingleLine(editor: vscode.TextEditor, lineIndex: number, recordCompletionDate = true): Promise<void> {
    const lineText = editor.document.lineAt(lineIndex).text;
    if (COMPLETED_TASK_PATTERN.test(lineText)) {
        return openTask(editor, lineIndex);
    }
    return closeTask(editor, lineIndex, recordCompletionDate);
}

export async function setPriority(editor: vscode.TextEditor, priority: string): Promise<void> {
    const letter = priority ? priority.replace(/[()]/g, '') : undefined;
    await modifyTask(editor, (text) => updatePriority(text, letter));
}

export async function setDueDate(editor: vscode.TextEditor, date: string): Promise<void> {
    await modifyTask(editor, (text) => {
        if (DUE_VALUE_PATTERN.test(text)) {
            if (!date) { return text.replace(REMOVE_DUE_PATTERN, '').replace(/\s+$/, ''); }
            return text.replace(DUE_VALUE_PATTERN, `${DUE_KEY}:${date}`);
        }
        return date ? `${text} ${DUE_KEY}:${date}` : text;
    });
}

export async function addMetadata(editor: vscode.TextEditor, prefix: string, value: string): Promise<void> {
    await modifyTask(editor, (text) => {
        const escaped = (prefix + value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
        return regex.test(text) ? text : `${text} ${prefix}${value}`;
    });
}

export function getDueDate(editor: vscode.TextEditor): { current: string | undefined, today: string } {
    const lineText = editor.document.lineAt(editor.selection.active.line).text;
    const dueMatch = lineText.match(new RegExp(`${DUE_KEY}:(\\d{4}-\\d{2}-\\d{2})`));
    return { current: dueMatch ? dueMatch[1] : undefined, today: formatDate(new Date()) };
}

/**
 * Modify task lines based on a callback that transforms the text.
 */
async function modifyTask(editor: vscode.TextEditor, callback: (text: string) => string): Promise<void> {
    const selection = editor.selection;
    const edits: { range: vscode.Range, newText: string }[] = [];

    for (let i = selection.start.line; i <= selection.end.line; i++) {
        const line = editor.document.lineAt(i);
        if (TASK_LINE_PATTERN.test(line.text)) {
            const newText = callback(line.text);
            if (newText !== line.text) { edits.push({ range: line.range, newText }); }
        }
    }

    await applyEdits(editor, edits);
}
