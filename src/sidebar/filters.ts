import { TaskItem } from '../core/task-item';
import { MetadataKind } from '../core/metadata-types';

export interface Filter {
    shouldInclude(task: TaskItem): boolean;
    describe(): string;
}

const KIND_CONFIG: Record<MetadataKind, { field: 'tags' | 'projects' | 'contexts'; prefix: string }> = {
    tag:     { field: 'tags',     prefix: '#' },
    project: { field: 'projects', prefix: '+' },
    context: { field: 'contexts', prefix: '@' },
};

class MetadataFilter implements Filter {
    constructor(
        private readonly values: string[],
        private readonly field: 'tags' | 'projects' | 'contexts',
        private readonly prefix: string,
    ) {}

    shouldInclude(task: TaskItem): boolean {
        return this.values.some(v => task[this.field].includes(v));
    }

    describe(): string { return this.values.map(v => `${this.prefix}${v}`).join(', '); }
}

export function createFilter(kind: MetadataKind, values: string[]): Filter {
    const { field, prefix } = KIND_CONFIG[kind];
    return new MetadataFilter(values, field, prefix);
}
