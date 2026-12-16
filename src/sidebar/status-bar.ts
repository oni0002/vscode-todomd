import * as vscode from 'vscode';
import { TodoStore } from '../core/todo-store';
import { Config } from '../core/config';
import { TaskItem, walkTasks } from '../core/task-item';
import { isOverdue } from '../shared/date-utils';

export function setupStatusBar(context: vscode.ExtensionContext, store: TodoStore, config: Config): void {
    const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    item.command = 'todomd.showOverdue';
    context.subscriptions.push(item);

    const update = () => {
        if (!config.showStatusBar) {
            item.hide();
            return;
        }
        const { incomplete, overdue } = countTasks(store.tasks);
        if (incomplete === 0) {
            item.text = '$(check-all) Todo';
            item.tooltip = 'All tasks complete';
            item.backgroundColor = undefined;
        } else if (overdue > 0) {
            item.text = `$(tasklist) ${incomplete} $(warning) ${overdue}`;
            item.tooltip = `${incomplete} incomplete task${incomplete !== 1 ? 's' : ''}, ${overdue} overdue (click to show overdue)`;
            item.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
        } else {
            item.text = `$(tasklist) ${incomplete}`;
            item.tooltip = `${incomplete} incomplete task${incomplete !== 1 ? 's' : ''}`;
            item.backgroundColor = undefined;
        }
        item.show();
    };

    context.subscriptions.push(store.onDidChangeTasks(update));
    context.subscriptions.push(config.onDidChangeConfig(update));
    update();
}

function countTasks(tasks: TaskItem[]): { incomplete: number; overdue: number } {
    let incomplete = 0;
    let overdue = 0;
    walkTasks(tasks, t => {
        if (!t.isCompleted) {
            incomplete++;
            if (t.due && isOverdue(t.due)) { overdue++; }
        }
    });
    return { incomplete, overdue };
}
