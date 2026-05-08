import * as vscode from 'vscode';
import * as path from 'path';
import { ConfigStore } from './config';
import { TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN, DUE_VALUE_PATTERN, REMOVE_DUE_PATTERN, DUE_KEY } from '../shared/constants';
import { formatDate } from '../shared/date-utils';
import { getToggledText, updatePriority, getIndentLevel } from '../shared/text-utils';

// ── Block edit ────────────────────────────────────────────────────────────────

export interface BlockLine {
    text: string;
    lineIndex: number;
}

export interface LineEdit {
    index: number;
    newText: string;
}

export async function applyBlockEdit(
    editor: vscode.TextEditor,
    handler: (lines: BlockLine[]) => LineEdit[]
): Promise<void> {
    const selection = editor.selection;
    const doc = editor.document;
    const allEdits: { range: vscode.Range, newText: string }[] = [];

    for (let i = selection.start.line; i <= selection.end.line; i++) {
        const lineText = doc.lineAt(i).text;
        if (!TASK_LINE_PATTERN.test(lineText)) {continue;}

        const block = getTaskMetadataBlock(doc, i);
        const lineEdits = handler(block);

        for (const edit of lineEdits) {
            const targetLineIndex = block[edit.index].lineIndex;
            const range = doc.lineAt(targetLineIndex).range;
            allEdits.push({ range, newText: edit.newText });
        }
    }

    await applyEdits(editor, allEdits);
}

export async function applyEdits(
    editor: vscode.TextEditor,
    edits: { range: vscode.Range, newText: string }[]
): Promise<void> {
    if (edits.length === 0) {return;}
    await editor.edit(editBuilder => {
        edits.forEach(e => editBuilder.replace(e.range, e.newText));
    });
}

export function getTaskMetadataBlock(doc: vscode.TextDocument, startLine: number): BlockLine[] {
    const lines: BlockLine[] = [];
    const rootLine = doc.lineAt(startLine);
    lines.push({ text: rootLine.text, lineIndex: startLine });

    const rootIndent = getIndentLevel(rootLine.text);

    for (let i = startLine + 1; i < doc.lineCount; i++) {
        const line = doc.lineAt(i);
        const text = line.text;

        if (text.trim() === '') {break;}

        const indent = getIndentLevel(text);
        if (indent <= rootIndent) {break;}
        if (TASK_LINE_PATTERN.test(text)) {break;}

        lines.push({ text, lineIndex: i });
    }
    return lines;
}

// ── Task toggle ───────────────────────────────────────────────────────────────

export async function toggleTask(
    editor: vscode.TextEditor,
    targetLine?: number,
    recordCompletionDate = true
): Promise<void> {
    if (targetLine !== undefined) {
        await toggleSingleLine(editor, targetLine, recordCompletionDate);
        return;
    }

    const selection = editor.selection;
    if (selection.isEmpty) {
        await toggleSingleLine(editor, selection.active.line, recordCompletionDate);
        return;
    }

    const startLine = selection.start.line;
    const endLine = selection.end.line;
    const linesToToggle: number[] = [];
    let hasIncomplete = false;

    for (let i = startLine; i <= endLine; i++) {
        const lineText = editor.document.lineAt(i).text;
        if (TASK_LINE_PATTERN.test(lineText)) {
            linesToToggle.push(i);
            if (!COMPLETED_TASK_PATTERN.test(lineText)) {hasIncomplete = true;}
        }
    }
    if (linesToToggle.length === 0) {return;}

    const shouldComplete = hasIncomplete;
    const edits: { range: vscode.Range, newText: string }[] = [];
    const doc = editor.document;

    for (const lineIndex of linesToToggle) {
        const line = doc.lineAt(lineIndex);
        const isCurrentlyCompleted = COMPLETED_TASK_PATTERN.test(line.text);
        let newText: string | undefined;

        if (shouldComplete && !isCurrentlyCompleted) {newText = getToggledText(line.text, true, recordCompletionDate);}
        else if (!shouldComplete && isCurrentlyCompleted) {newText = getToggledText(line.text, false);}

        if (newText !== undefined) {edits.push({ range: line.range, newText });}
    }

    await applyEdits(editor, edits);
}

export async function closeTask(editor: vscode.TextEditor, targetLine: number, recordCompletionDate = true): Promise<void> {
    const lineText = editor.document.lineAt(targetLine).text;
    if (!TASK_LINE_PATTERN.test(lineText) || COMPLETED_TASK_PATTERN.test(lineText)) {return;}
    const line = editor.document.lineAt(targetLine);
    await applyEdits(editor, [{ range: line.range, newText: getToggledText(lineText, true, recordCompletionDate) }]);
}

export async function openTask(editor: vscode.TextEditor, targetLine: number): Promise<void> {
    const lineText = editor.document.lineAt(targetLine).text;
    if (!TASK_LINE_PATTERN.test(lineText) || !COMPLETED_TASK_PATTERN.test(lineText)) {return;}
    const line = editor.document.lineAt(targetLine);
    await applyEdits(editor, [{ range: line.range, newText: getToggledText(lineText, false) }]);
}

function toggleSingleLine(editor: vscode.TextEditor, lineIndex: number, recordCompletionDate = true): Promise<void> {
    const lineText = editor.document.lineAt(lineIndex).text;
    if (COMPLETED_TASK_PATTERN.test(lineText)) {
        return openTask(editor, lineIndex);
    }
    return closeTask(editor, lineIndex, recordCompletionDate);
}

// ── Task metadata ─────────────────────────────────────────────────────────────

export async function setPriority(editor: vscode.TextEditor, priority: string): Promise<void> {
    const letter = priority ? priority.replace(/[()]/g, '') : undefined;
    await modifyTask(editor, (text) => updatePriority(text, letter));
}

export async function setDueDate(editor: vscode.TextEditor, date: string): Promise<void> {
    await applyBlockEdit(editor, (lines) => {
        let foundIndex = -1;
        for (let i = 0; i < lines.length; i++) {
            if (DUE_VALUE_PATTERN.test(lines[i].text)) {
                foundIndex = i;
                break;
            }
        }

        if (foundIndex !== -1) {
            const line = lines[foundIndex];
            let newText = line.text;
            if (!date) {
                newText = newText.replace(REMOVE_DUE_PATTERN, '');
            } else {
                newText = newText.replace(DUE_VALUE_PATTERN, `${DUE_KEY}:${date}`);
            }
            return newText !== line.text ? [{ index: foundIndex, newText }] : [];
        }
        if (date) {
            const main = lines[0];
            return [{ index: 0, newText: `${main.text} ${DUE_KEY}:${date}` }];
        }
        return [];
    });
}

export async function addMetadata(editor: vscode.TextEditor, prefix: string, value: string): Promise<void> {
    await applyBlockEdit(editor, (lines) => {
        const escaped = (prefix + value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(^|\\s)${escaped}(\\s|$)`);
        if (lines.some(l => regex.test(l.text))) {return [];}

        const main = lines[0];
        return [{ index: 0, newText: `${main.text} ${prefix}${value}` }];
    });
}

export function getTaskDate(editor: vscode.TextEditor): { current: string | undefined, today: string } {
    const lineText = editor.document.lineAt(editor.selection.active.line).text;
    const dueMatch = lineText.match(new RegExp(`${DUE_KEY}:(\\d{4}-\\d{2}-\\d{2})`));
    return { current: dueMatch ? dueMatch[1] : undefined, today: formatDate(new Date()) };
}

async function modifyTask(editor: vscode.TextEditor, callback: (text: string) => string): Promise<void> {
    const selection = editor.selection;
    const edits: { range: vscode.Range, newText: string }[] = [];

    for (let i = selection.start.line; i <= selection.end.line; i++) {
        const line = editor.document.lineAt(i);
        if (TASK_LINE_PATTERN.test(line.text)) {
            const newText = callback(line.text);
            if (newText !== line.text) {edits.push({ range: line.range, newText });}
        }
    }

    await applyEdits(editor, edits);
}

// ── Metadata rename ───────────────────────────────────────────────────────────

export async function renameMetadata(
    config: ConfigStore,
    oldName: string,
    newName: string,
    prefixes: string[]
): Promise<boolean> {
    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    if (!workspaceRoot) {return false;}

    const todoPath = path.join(workspaceRoot, config.todoFile);
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(todoPath));
    const edit = new vscode.WorkspaceEdit();

    const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const prefixGroup = prefixes.map(escapeRegExp).join('|');
    const regex = new RegExp(`(?<=^|\\s)(${prefixGroup})${escapeRegExp(oldName)}(?=\\s|$)`, 'g');

    for (let i = 0; i < doc.lineCount; i++) {
        const line = doc.lineAt(i);
        let match;
        while ((match = regex.exec(line.text)) !== null) {
            const startPos = new vscode.Position(i, match.index);
            const endPos = new vscode.Position(i, match.index + match[0].length);
            const matchedPrefix = match[1];
            edit.replace(doc.uri, new vscode.Range(startPos, endPos), `${matchedPrefix}${newName}`);
        }
    }

    return vscode.workspace.applyEdit(edit);
}

