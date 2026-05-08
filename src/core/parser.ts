import { TaskItem } from './task-item';
import type { ConfigStore } from './config';
import {
    TASK_LINE_PATTERN, LIST_LINE_PATTERN, COMPLETED_TASK_PATTERN,
    PROJECT_PATTERN, CONTEXT_PATTERN, PRIORITY_PATTERN, META_PATTERN, TAG_PATTERN,
    DUE_KEY, COMPLETED_KEY,
} from '../shared/constants';

interface ParsedMetadata {
    priority?: string;
    projects: string[];
    contexts: string[];
    tags: string[];
    due?: string;
    completedAt?: string;
    metadata: Record<string, string>;
    cleanText: string;
}

class TaskParser {
    constructor(private _config: ConfigStore) {}

    public parseLine(text: string): ParsedMetadata {
        const allowedKeys = this._config.metadataKeys;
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

        const extractMatches = (regex: RegExp, callback: (match: RegExpExecArray) => void) => {
            let m;
            regex.lastIndex = 0;
            while ((m = regex.exec(maskedText)) !== null) {
                callback(m);
                if (regex.lastIndex === m.index) {regex.lastIndex++;}
            }
        };

        extractMatches(PROJECT_PATTERN, (m) => {
            projects.push(m[1]);
            markForRemoval(m.index, m[0].length);
        });

        extractMatches(CONTEXT_PATTERN, (m) => {
            contexts.push(m[1]);
            markForRemoval(m.index, m[0].length);
        });

        extractMatches(TAG_PATTERN, (m) => {
            tags.push(m[2]);
            markForRemoval(m.index, m[0].length);
        });

        extractMatches(META_PATTERN, (m) => {
            const [key, value] = m[0].split(':');
            if (!key || !value) {return;}
            const isStandard = ([DUE_KEY, COMPLETED_KEY] as string[]).includes(key);
            if (allowedKeys.length > 0 && !isStandard && !allowedKeys.includes(key)) {return;}

            if (key === DUE_KEY) {due = value;}
            else if (key === COMPLETED_KEY) {completedAt = value;}
            else {metadata[key] = value;}

            markForRemoval(m.index, m[0].length);
        });

        const cleanText = generateCleanText(text, rangesToRemove);
        return { priority, projects, contexts, tags, due, completedAt, metadata, cleanText };
    }
}

function maskMarkdown(text: string): string {
    let masked = text;
    masked = masked.replace(/(`{1,3})[\s\S]*?\1/g, m => ' '.repeat(m.length));
    masked = masked.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, url) => `[${label}](${' '.repeat(url.length)})`);
    return masked;
}

function generateCleanText(text: string, rangesToRemove: { start: number, end: number }[]): string {
    rangesToRemove.sort((a, b) => b.start - a.start);
    let currentText = text;
    for (const range of rangesToRemove) {
        if (range.start >= 0 && range.end <= currentText.length) {
            currentText = currentText.substring(0, range.start) + currentText.substring(range.end);
        }
    }
    return currentText.replace(/\s+/g, ' ').trim();
}

export class TodoParser {
    private _lineParser: TaskParser;

    constructor(config: ConfigStore) {
        this._lineParser = new TaskParser(config);
    }

    public parse(content: string, tabSize: number): TaskItem[] {
        const lines = content.split(/\r?\n/);
        const rootTasks: TaskItem[] = [];
        const stack: { level: number, task: TaskItem }[] = [];
        let inCodeBlock = false;

        lines.forEach((line, index) => {
            if (/^\s*```/.test(line)) {
                inCodeBlock = !inCodeBlock;
                return;
            }
            if (inCodeBlock) {return;}

            let level = 0;
            const indentMatch = line.match(/^(\s*)/);
            if (indentMatch) {
                for (const char of indentMatch[1]) {
                    level += char === '\t' ? tabSize : 1;
                }
            }

            const isTask = TASK_LINE_PATTERN.test(line);
            const isList = LIST_LINE_PATTERN.test(line);

            if (isTask) {
                const isCompleted = COMPLETED_TASK_PATTERN.test(line);
                const label = line.replace(/^\s*-\s*\[[ xX]\]\s*/, '');
                const parsed = this._lineParser.parseLine(label);
                const newTask = new TaskItem({
                    label: parsed.cleanText || label,
                    isCompleted,
                    lineIndex: index,
                    priority: parsed.priority,
                    projects: parsed.projects,
                    contexts: parsed.contexts,
                    tags: parsed.tags,
                    due: parsed.due,
                    completedAt: parsed.completedAt,
                    metadata: parsed.metadata
                });

                while (stack.length > 0 && stack[stack.length - 1].level >= level) {stack.pop();}

                if (stack.length === 0) {rootTasks.push(newTask);}
                else {stack[stack.length - 1].task.children.push(newTask);}

                stack.push({ level, task: newTask });
            } else if (isList) {
                while (stack.length > 0 && stack[stack.length - 1].level >= level) {stack.pop();}

                if (stack.length > 0) {
                    const parentTask = stack[stack.length - 1].task;
                    const content = line.replace(/^\s*-\s+/, '');
                    const extracted = this._lineParser.parseLine(content);
                    this.mergeMetadata(parentTask, extracted);
                }
            }
        });
        return rootTasks;
    }

    private mergeMetadata(parent: TaskItem, childMeta: ParsedMetadata): void {
        parent.projects.push(...childMeta.projects);
        parent.contexts.push(...childMeta.contexts);

        const tagSet = new Set(parent.tags);
        childMeta.tags.forEach(t => tagSet.add(t));
        parent.tags = Array.from(tagSet);

        if (childMeta.due) {
            if (!parent.due || childMeta.due < parent.due) {parent.due = childMeta.due;}
        }
        if (childMeta.completedAt) {
            if (!parent.completedAt || childMeta.completedAt > parent.completedAt) {parent.completedAt = childMeta.completedAt;}
        }

        Object.assign(parent.metadata, childMeta.metadata);
    }

    public static findTaskItem(tasks: TaskItem[], targetLine: number): { task: TaskItem, parent: TaskItem | null } | undefined {
        for (const task of tasks) {
            if (task.lineIndex === targetLine) {return { task, parent: null };}
            if (task.children.length > 0) {
                const result = TodoParser.findTaskItem(task.children, targetLine);
                if (result) {return { task: result.task, parent: result.parent || task };}
            }
        }
        return undefined;
    }
}
