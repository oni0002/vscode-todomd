import { TaskItem } from '../core/task-item';
import { MetadataKind } from '../core/metadata-types';

export interface Filter {
    shouldInclude(task: TaskItem): boolean;
    describe(): string;
}

export class TagFilter implements Filter {
    constructor(public readonly tags: string[]) {}

    shouldInclude(task: TaskItem): boolean {
        return this.tags.some(t => task.tags.includes(t));
    }

    describe(): string { return this.tags.map(t => `#${t}`).join(', '); }
}

export class ProjectFilter implements Filter {
    constructor(public readonly projects: string[]) {}

    shouldInclude(task: TaskItem): boolean {
        return this.projects.some(p => task.projects.includes(p));
    }

    describe(): string { return this.projects.map(p => `+${p}`).join(', '); }
}

export class ContextFilter implements Filter {
    constructor(public readonly contexts: string[]) {}

    shouldInclude(task: TaskItem): boolean {
        return this.contexts.some(c => task.contexts.includes(c));
    }

    describe(): string { return this.contexts.map(c => `@${c}`).join(', '); }
}

export function createFilter(kind: MetadataKind, values: string[]): Filter {
    switch (kind) {
        case 'tag':     return new TagFilter(values);
        case 'project': return new ProjectFilter(values);
        case 'context': return new ContextFilter(values);
    }
}
