/**
 * Represents a single task item in the todo list.
 */
export class TaskItem {
    label: string;
    isCompleted: boolean;
    lineIndex: number;
    children: TaskItem[];
    priority?: string;
    projects: string[];
    contexts: string[];
    tags: string[];
    due?: string;
    completedAt?: string;
    metadata: Record<string, string>;
    /** タスク配下にインデントされた非タスク行(URLや補足など) */
    notes: string[];
    /** タスクが属するMarkdown見出しの本文(# は除く) */
    heading?: string;

    constructor(data: Partial<TaskItem> & { label: string; lineIndex: number; isCompleted: boolean }) {
        this.label = data.label;
        this.lineIndex = data.lineIndex;
        this.isCompleted = data.isCompleted;
        this.children = data.children || [];
        this.priority = data.priority;
        this.projects = data.projects || [];
        this.contexts = data.contexts || [];
        this.tags = data.tags || [];
        this.due = data.due;
        this.completedAt = data.completedAt;
        this.metadata = data.metadata || {};
        this.notes = data.notes || [];
        this.heading = data.heading;
    }
}

/** Depth-first traversal of a task tree. */
export function walkTasks(tasks: TaskItem[], callback: (task: TaskItem) => void): void {
    for (const task of tasks) {
        callback(task);
        walkTasks(task.children, callback);
    }
}
