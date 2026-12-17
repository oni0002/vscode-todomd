import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { Config } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { TaskItem, walkTasks } from '../core/task-item';
import { describeDate, isOverdue } from '../shared/date-utils';
import { isFilterActive, Filter } from './filters';
import { ViewState } from './view-state';
import { VisibleEntry, countIncomplete, groupByHeading, hasMultipleHeadings, isGroup, visibleTree } from './visible-tree';
import { addTaskToHeading, setTaskCompleted } from '../editor/todo-editor';

/** 検索・絞り込み・タスク一覧をすべてWebviewで描画するサイドバー */
export function setupWebTasksView(context: vscode.ExtensionContext, config: Config, store: TodoStore, state: ViewState): void {
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('todomd.webView', new WebTasksProvider(context.extensionUri, config, store, state)),
    );
}

interface TaskNode {
    /** 行の識別子。タスクは行番号、見出しグループは見出しの文字列 */
    key: string;
    group?: boolean;
    line: number;
    label: string;
    done: boolean;
    priority?: string;
    projects: string[];
    contexts: string[];
    tags: string[];
    desc: string;
    due?: string;
    overdue: boolean;
    completedAt?: string;
    meta: string[];
    notes: string[];
    children: TaskNode[];
}

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');

function parseFilter(v: unknown): Filter | undefined {
    const f = v as Partial<Filter> | null;
    if (!f || typeof f.query !== 'string' || typeof f.overdue !== 'boolean'
        || !isStringArray(f.projects) || !isStringArray(f.contexts) || !isStringArray(f.tags)) {
        return undefined;
    }
    return { query: f.query, projects: f.projects, contexts: f.contexts, tags: f.tags, overdue: f.overdue };
}

class WebTasksProvider implements vscode.WebviewViewProvider {
    constructor(
        private readonly extensionUri: vscode.Uri,
        private readonly config: Config,
        private readonly store: TodoStore,
        private readonly state: ViewState,
    ) { }

    resolveWebviewView(view: vscode.WebviewView): void {
        const { webview } = view;
        const mediaRoot = vscode.Uri.joinPath(this.extensionUri, 'media');
        webview.options = { enableScripts: true, localResourceRoots: [mediaRoot] };

        const nonce = randomBytes(16).toString('base64');
        const asset = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, name));
        webview.html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; img-src data:; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${asset('tasks.css')}">
</head>
<body>
<div id="box">
<input id="query" type="text" placeholder="Search tasks" aria-label="Search tasks">
<button id="clear" title="Clear search" aria-label="Clear search" hidden><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M8 8.707l3.646 3.647.708-.707L8.707 8l3.647-3.646-.707-.708L8 7.293 4.354 3.646l-.707.708L7.293 8l-3.646 3.646.707.708L8 8.707z"/></svg></button>
<button id="filter" title="Filter" aria-label="Filter"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M6 12v-1h4v1H6zM4 7h8v1H4V7zm10-4v1H2V3h12z"/></svg></button>
</div>
<div id="chips"></div>
<div id="message"></div>
<div id="tree" role="tree" aria-label="Tasks"></div>
<script nonce="${nonce}" src="${asset('tasks.js')}"></script>
</body>
</html>`;

        const post = () => {
            const tree = visibleTree(this.store.tasks, {
                filter: this.state.filter,
                hideCompleted: this.state.hideCompleted,
                flat: this.state.flat,
                sorter: this.state.sorter,
            });
            const nodes = this.config.groupByHeading && !this.state.flat && hasMultipleHeadings(this.store.tasks) ? groupByHeading(tree) : tree;
            let incomplete = 0;
            walkTasks(this.store.tasks, t => { if (!t.isCompleted) { incomplete++; } });
            view.badge = incomplete > 0
                ? { value: incomplete, tooltip: `${incomplete} incomplete task${incomplete === 1 ? '' : 's'}` }
                : undefined;
            view.description = this.state.describe();

            let message = '';
            if (!this.store.fileExists) { message = 'missing'; }
            else if (nodes.length === 0) { message = isFilterActive(this.state.filter) ? 'No tasks match the current filter.' : 'No tasks.'; }
            webview.postMessage({
                type: 'state',
                nodes: nodes.map(n => this.toNode(n)),
                filter: this.state.filter,
                options: this.store.getUniqueMetadata(),
                message,
            });
        };

        const subscriptions = [
            this.state.onDidChange(post),
            this.store.onDidChangeTasks(post),
            this.config.onDidChangeConfig(post),
            webview.onDidReceiveMessage((msg: Record<string, unknown>) => this.handle(msg, post)),
        ];
        view.onDidDispose(() => subscriptions.forEach(d => d.dispose()));
    }

    /** Webviewからのメッセージは入口で一度だけ検証する */
    private async handle(msg: Record<string, unknown>, post: () => void): Promise<void> {
        const line = msg.line;
        const isLine = typeof line === 'number' && Number.isInteger(line) && line >= 0;
        switch (msg.type) {
            case 'ready': post(); break;
            case 'openMenu': await vscode.commands.executeCommand('todomd.view.filter'); break;
            case 'filter': {
                const filter = parseFilter(msg.filter);
                if (filter) { this.state.setFilter(filter); }
                break;
            }
            case 'open':
                if (isLine) {
                    await vscode.commands.executeCommand('vscode.open',
                        vscode.Uri.joinPath(vscode.workspace.workspaceFolders![0].uri, this.config.todoFile),
                        { selection: new vscode.Range(line, 0, line, 0) });
                }
                break;
            case 'toggle':
                if (isLine && typeof msg.done === 'boolean') { await setTaskCompleted(this.config, line, msg.done); }
                break;
            case 'addToGroup':
                if (typeof msg.heading === 'string' && msg.heading) { await addTaskToHeading(this.config, msg.heading); }
                break;
            case 'openUrl':
                if (typeof msg.url === 'string' && /^https?:\/\//i.test(msg.url)) {
                    await vscode.env.openExternal(vscode.Uri.parse(msg.url));
                }
                break;
            case 'createTodoFile':
                await vscode.commands.executeCommand('todomd.createTodoFile');
                break;
        }
    }

    private toNode(n: VisibleEntry): TaskNode {
        if (isGroup(n)) {
            return {
                key: `#${n.heading}`, group: true, line: -1, label: n.heading, done: false,
                projects: [], contexts: [], tags: [], desc: countIncomplete(n.children) > 0 ? String(countIncomplete(n.children)) : '', overdue: false,
                meta: [], notes: [], children: n.children.map(c => this.toNode(c)),
            };
        }
        const t: TaskItem = n.task;
        const date = t.isCompleted ? t.completedAt : t.due;
        return {
            key: String(t.lineIndex),
            line: t.lineIndex,
            label: t.label,
            done: t.isCompleted,
            priority: t.priority,
            projects: t.projects,
            contexts: t.contexts,
            tags: t.tags,
            desc: date ? describeDate(date, t.isCompleted, this.config.dateDisplayFormat === 'iso') : '',
            due: t.due,
            overdue: !t.isCompleted && !!t.due && isOverdue(t.due),
            completedAt: t.completedAt,
            meta: Object.entries(t.metadata).map(([k, v]) => `${k}:${v}`),
            notes: t.notes,
            children: n.children.map(c => this.toNode(c)),
        };
    }
}
