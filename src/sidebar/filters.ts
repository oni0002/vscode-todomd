import { TaskItem } from '../core/task-item';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';

export interface Filter {
    shouldInclude(task: TaskItem): boolean;
    describe(): string;
}

const TASK_FIELDS: Record<MetadataKind, 'tags' | 'projects' | 'contexts'> = {
    tag: 'tags', project: 'projects', context: 'contexts',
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
    return new MetadataFilter(values, TASK_FIELDS[kind], METADATA_TYPES[kind].symbol);
}
