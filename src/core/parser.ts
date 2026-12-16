import { TaskItem } from './task-item';
import { Config } from './config';
import {
    TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN,
    PROJECT_PATTERN, CONTEXT_PATTERN, PRIORITY_PATTERN, META_PATTERN, TAG_PATTERN,
    DUE_KEY, COMPLETED_KEY, isStandardMetaKey,
} from '../shared/constants';
import { getIndentLevel } from '../shared/text-utils';

interface ParsedMetadata {
    priority?: string;
    projects: string[];
    contexts: string[];
    tags: string[];
    due?: string;
    completedAt?: string;
    metadata: Record<string, string>;
    label: string;
}

function parseLine(text: string, allowedKeys: string[]): ParsedMetadata {
    const maskedText = maskMarkdown(text);

    const rangesToRemove: { start: number, end: number }[] = [];
    const markForRemoval = (index: number, length: number) => {
        rangesToRemove.push({ start: index, end: index + length });
    };

    let priority: string | undefined;
    const priorityMatch = PRIORITY_PATTERN.exec(maskedText);
    if (priorityMatch) {
        priority = priorityMatch[1].replace(/[()]/g, '');
        markForRemoval(priorityMatch.index, priorityMatch[0].length);
    }

    const projects: string[] = [];
    const contexts: string[] = [];
    const tags: string[] = [];
    let due: string | undefined;
    let completedAt: string | undefined;
    const metadata: Record<string, string> = {};

    for (const m of maskedText.matchAll(PROJECT_PATTERN)) {
        projects.push(m[1]);
        markForRemoval(m.index, m[0].length);
    }

    for (const m of maskedText.matchAll(CONTEXT_PATTERN)) {
        contexts.push(m[1]);
        markForRemoval(m.index, m[0].length);
    }

    for (const m of maskedText.matchAll(TAG_PATTERN)) {
        tags.push(m[2]);
        markForRemoval(m.index, m[0].length);
    }

    for (const m of maskedText.matchAll(META_PATTERN)) {
        // 値にコロンを含められるよう最初のコロンだけで分割する
        const sep = m[0].indexOf(':');
        const key = m[0].slice(0, sep);
        const value = m[0].slice(sep + 1);
        if (!key || !value) { continue; }
        if (!isStandardMetaKey(key) && !allowedKeys.includes(key)) { continue; }

        if (key === DUE_KEY) { due = value; }
        else if (key === COMPLETED_KEY) { completedAt = value; }
        else { metadata[key] = value; }

        markForRemoval(m.index, m[0].length);
    }

    const label = extractLabel(text, rangesToRemove);
    return { priority, projects, contexts, tags, due, completedAt, metadata, label };
}

function maskMarkdown(text: string): string {
    let masked = text;
    masked = masked.replace(/(`{1,3})[\s\S]*?\1/g, m => ' '.repeat(m.length));
    masked = masked.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => `[${label}](${' '.repeat(url.length)})`);
    return masked;
}

function extractLabel(text: string, rangesToRemove: { start: number, end: number }[]): string {
    rangesToRemove.sort((a, b) => b.start - a.start);
    let currentText = text;
    for (const range of rangesToRemove) {
        if (range.start >= 0 && range.end <= currentText.length) {
            currentText = currentText.substring(0, range.start) + currentText.substring(range.end);
        }
    }
    return currentText.replace(/\s+/g, ' ').trim();
}

export function parse(content: string, tabSize: number, config: Config): TaskItem[] {
    const lines = content.split(/\r?\n/);
    const rootTasks: TaskItem[] = [];
    const stack: { level: number, task: TaskItem }[] = [];
    let inCodeBlock = false;
    let heading: string | undefined;
    // アーカイブ見出し配下を読み飛ばす間、その見出しの階層(#の数)を持つ
    let archiveLevel: number | undefined;
    const archiveNames = config.archiveHeadings.map(h => h.toLowerCase());

    lines.forEach((line, index) => {
        if (/^\s*```/.test(line)) {
            inCodeBlock = !inCodeBlock;
            return;
        }
        if (inCodeBlock) { return; }

        const headingMatch = /^ {0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/.exec(line);
        if (headingMatch) {
            const headingLevel = headingMatch[1].length;
            if (archiveLevel !== undefined && headingLevel <= archiveLevel) { archiveLevel = undefined; }
            if (archiveLevel === undefined && archiveNames.includes(headingMatch[2].toLowerCase())) { archiveLevel = headingLevel; }
            heading = headingMatch[2];
            // 見出しをまたいだ行をメモやサブタスクとして前のタスクに結び付けない
            stack.length = 0;
            return;
        }
        if (archiveLevel !== undefined) { return; }

        if (!TASK_LINE_PATTERN.test(line)) {
            // 直近でインデントの浅い親タスクにぶら下がる非タスク行はメモとして保持する
            const text = line.trim();
            if (!text) { return; }
            const noteLevel = getIndentLevel(line, tabSize);
            const owner = [...stack].reverse().find(e => e.level < noteLevel);
            if (owner) { owner.task.notes.push(text.replace(/^[-*]\s+/, '')); }
            return;
        }

        const level = getIndentLevel(line, tabSize);

        const isCompleted = COMPLETED_TASK_PATTERN.test(line);
        const label = line.replace(/^\s*-\s*\[[ xX]\]\s*/, '');
        const parsed = parseLine(label, config.metadataKeys);
        const newTask = new TaskItem({
            label: parsed.label || label,
            isCompleted,
            lineIndex: index,
            priority: parsed.priority,
            projects: parsed.projects,
            contexts: parsed.contexts,
            tags: parsed.tags,
            due: parsed.due,
            completedAt: parsed.completedAt,
            metadata: parsed.metadata,
            heading,
        });

        while (stack.length > 0 && stack[stack.length - 1].level >= level) { stack.pop(); }

        if (stack.length === 0) { rootTasks.push(newTask); }
        else { stack[stack.length - 1].task.children.push(newTask); }

        stack.push({ level, task: newTask });
    });
    return rootTasks;
}
