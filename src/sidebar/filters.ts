import { TaskItem } from '../core/task-item';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';

export interface Filter {
    kind: MetadataKind;
    values: string[];
}

export function matchesFilter(task: TaskItem, filter: Filter): boolean {
    const { field } = METADATA_TYPES[filter.kind];
    return filter.values.some(v => task[field].includes(v));
}

export function describeFilter(filter: Filter): string {
    const { symbol } = METADATA_TYPES[filter.kind];
    return filter.values.map(v => `${symbol}${v}`).join(', ');
}
