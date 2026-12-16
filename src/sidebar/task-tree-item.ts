import * as vscode from 'vscode';
import { TaskItem } from '../core/task-item';
import { VisibleNode } from './visible-tree';
import { Config } from '../core/config';
import { describeDate } from '../shared/date-utils';

export const OPEN_COMMAND = 'todomd.task.open';
export const TOGGLE_COMMAND = 'todomd.task.toggle';

/** ホバーのMarkdownで許可されるstyleは color と background-color のみ(この順・この書式)なので、その形で組み立てる */
function pill(text: string, color: string, background: string): string {
    return `<span style="color:${color};background-color:${background};">&nbsp;${text}&nbsp;</span>`;
}

/**
 * Represents a node in the Todo List TreeView.
 */
export class TaskTreeItem extends vscode.TreeItem {
    public readonly task: TaskItem;

    constructor(
        public readonly node: VisibleNode,
        private readonly todoPath: string,
        private readonly config: Config,
        filterActive = false,
    ) {
        const task = node.task;
        const collapsibleState = node.children.length > 0
            ? (filterActive ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed)
            : vscode.TreeItemCollapsibleState.None;
        super(task.label, collapsibleState);
        this.task = task;
        this.tooltip = this.getTooltip();
        this.description = this.getDescription();
        this.command = {
            command: 'vscode.open',
            title: 'Open File',
            arguments: [vscode.Uri.file(this.todoPath), { selection: new vscode.Range(task.lineIndex, 0, task.lineIndex, 0) }]
        };
        this.checkboxState = task.isCompleted
            ? vscode.TreeItemCheckboxState.Checked
            : vscode.TreeItemCheckboxState.Unchecked;
    }

    private getTooltip(): vscode.MarkdownString {
        const { task } = this;
        const md = new vscode.MarkdownString(undefined, true);
        md.supportHtml = true;
        // 本文由来のcommand:リンクが他のコマンドを呼べないよう、許可するコマンドを絞る
        md.isTrusted = { enabledCommands: [OPEN_COMMAND, TOGGLE_COMMAND] };

        md.appendMarkdown('**').appendText(task.label).appendMarkdown('**');
        if (task.priority) {
            const colored = 'ABC'.includes(task.priority);
            md.appendMarkdown(` &nbsp;${pill(task.priority, colored ? 'var(--vscode-editor-background)' : 'var(--vscode-badge-foreground)',
                colored ? `var(--vscode-todomd-priority${task.priority})` : 'var(--vscode-badge-background)')}`);
        }

        const pills = [...task.projects.map(p => `+${p}`), ...task.contexts.map(c => `@${c}`), ...task.tags.map(t => `#${t}`)]
            .map(text => pill(text, 'var(--vscode-badge-foreground)', 'var(--vscode-badge-background)'));
        if (pills.length > 0) { md.appendMarkdown(`\n\n${pills.join(' ')}`); }

        const lines: [string, string][] = [];
        if (task.due) { lines.push(['calendar', task.due]); }
        if (task.completedAt) { lines.push(['check', task.completedAt]); }
        for (const [k, v] of Object.entries(task.metadata)) { lines.push(['symbol-key', `${k}: ${v}`]); }
        if (lines.length > 0) {
            md.appendMarkdown('\n\n');
            lines.forEach(([icon, text]) => md.appendMarkdown(`$(${icon}) `).appendText(text).appendMarkdown('  \n'));
        }
        if (task.notes.length > 0) {
            md.appendMarkdown('\n\n---\n\n');
            task.notes.forEach(n => md.appendMarkdown(`${n}  \n`));
        }

        const link = (command: string, args: unknown[]) => `command:${command}?${encodeURIComponent(JSON.stringify(args))}`;
        md.appendMarkdown('\n\n---\n\n');
        md.appendMarkdown(`[$(go-to-file) Open](${link(OPEN_COMMAND, [task.lineIndex])})`);
        md.appendMarkdown(' &nbsp;|&nbsp; ');
        md.appendMarkdown(task.isCompleted
            ? `[$(circle-large-outline) Reopen](${link(TOGGLE_COMMAND, [task.lineIndex, false])})`
            : `[$(check) Complete](${link(TOGGLE_COMMAND, [task.lineIndex, true])})`);
        return md;
    }

    private getDescription(): string {
        const date = this.task.isCompleted ? this.task.completedAt : this.task.due;
        const dateText = date ? describeDate(date, this.task.isCompleted, this.config.dateDisplayFormat === 'iso') : '';
        return [this.task.priority, dateText].filter(Boolean).join(' · ');
    }
}
