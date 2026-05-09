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

export function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getNextDay(d: Date, dayIndex: number): Date {
    const ret = new Date(d);
    const diff = (dayIndex - ret.getDay() + 7) % 7 || 7;
    ret.setDate(ret.getDate() + diff);
    return ret;
}

function getTomorrow(now: Date): Date {
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    return tomorrow;
}

function getNextWeek(now: Date): Date {
    const nextWeek = new Date(now);
    nextWeek.setDate(now.getDate() + 7);
    return nextWeek;
}

function getThisFriday(now: Date): Date {
    const thisFriday = new Date(now);
    const daysUntilFriday = (5 - thisFriday.getDay() + 7) % 7;
    thisFriday.setDate(thisFriday.getDate() + daysUntilFriday);
    return thisFriday;
}

function getNextFriday(now: Date): Date {
    return getNextDay(now, 5);
}

function getEndOfMonth(now: Date): Date {
    return new Date(now.getFullYear(), now.getMonth() + 1, 0);
}

export interface DatePreset {
    label: string;
    detail: string;
    date: Date;
}

export interface FormattedDatePreset extends DatePreset {
    dateStr: string;
}

function getDuePresets(now: Date = new Date()): DatePreset[] {
    return [
        { label: 'Today', detail: 'Due today', date: new Date(now) },
        { label: 'Tomorrow', detail: 'Due tomorrow', date: getTomorrow(now) },
        { label: 'This Friday', detail: 'Weekend', date: getThisFriday(now) },
        { label: 'Next Week', detail: '+7 days', date: getNextWeek(now) },
        { label: 'Next Weekend', detail: 'Next Friday', date: getNextFriday(now) },
        { label: 'End of Month', detail: 'Last day of month', date: getEndOfMonth(now) },
    ];
}

export function getFormattedDuePresets(now: Date = new Date()): FormattedDatePreset[] {
    return getDuePresets(now).map(p => ({ ...p, dateStr: formatDate(p.date) }));
}
