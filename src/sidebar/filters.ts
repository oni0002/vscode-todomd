import { TaskItem } from '../core/task-item';
import { MetadataKind, MetadataField, METADATA_TYPES } from '../core/metadata-types';

export interface Filter {
    shouldInclude(task: TaskItem): boolean;
    describe(): string;
}

class MetadataFilter implements Filter {
    constructor(
        private readonly values: string[],
        private readonly field: MetadataField,
        private readonly prefix: string,
    ) {}

    shouldInclude(task: TaskItem): boolean {
        return this.values.some(v => task[this.field].includes(v));
    }

    describe(): string { return this.values.map(v => `${this.prefix}${v}`).join(', '); }
}

export function createFilter(kind: MetadataKind, values: string[]): Filter {
    const { field, symbol } = METADATA_TYPES[kind];
    return new MetadataFilter(values, field, symbol);
}
