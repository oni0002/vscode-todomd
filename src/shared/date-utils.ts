function startOfDay(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function parseDateLocal(dateStr: string): Date | null {
    const parts = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!parts) {return null;}
    const d = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
    return isNaN(d.getTime()) ? null : d;
}

export function isOverdue(dateStr: string): boolean {
    const target = parseDateLocal(dateStr);
    if (!target) {return false;}
    return target < startOfDay(new Date());
}

export function getRelativeDate(dateStr: string): string {
    const target = parseDateLocal(dateStr);
    if (!target) {return dateStr;}

    const today = startOfDay(new Date());

    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
        return 'Today';
    }
    const sign = diffDays > 0 ? '+' : '';
    const unit = Math.abs(diffDays) === 1 ? 'day' : 'days';
    return `${sign}${diffDays} ${unit}`;
}

/** 右側に出す日付表示。完了日は過去の日付なので「N days ago」の形にする */
export function describeDate(dateStr: string, completed: boolean, iso: boolean): string {
    if (iso) { return dateStr; }
    const relative = getRelativeDate(dateStr);
    if (!completed || !relative.startsWith('-')) { return relative; }
    const days = Number(relative.split(' ')[0].slice(1));
    return days === 1 ? 'Yesterday' : `${days} days ago`;
}

export function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function addDays(d: Date, days: number): Date {
    const ret = new Date(d);
    ret.setDate(ret.getDate() + days);
    return ret;
}

export interface DatePreset {
    label: string;
    date: Date;
}

export interface FormattedDatePreset extends DatePreset {
    dateStr: string;
}

function getDuePresets(now: Date = new Date()): DatePreset[] {
    return [
        { label: 'Today', date: new Date(now) },
        { label: 'Tomorrow', date: addDays(now, 1) },
        { label: 'Next Week', date: addDays(now, 7) },
    ];
}

export function getFormattedDuePresets(now: Date = new Date()): FormattedDatePreset[] {
    return getDuePresets(now).map(p => ({ ...p, dateStr: formatDate(p.date) }));
}
