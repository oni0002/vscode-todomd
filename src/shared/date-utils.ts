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

function addDays(d: Date, days: number): Date {
    const ret = new Date(d);
    ret.setDate(ret.getDate() + days);
    return ret;
}

/**
 * Next occurrence of the given weekday (0 = Sunday, 5 = Friday).
 * sameDay='today': returns today if it matches (e.g. "This Friday").
 * sameDay='nextWeek': always skips today (e.g. "Next Friday").
 */
function nextWeekday(d: Date, weekday: number, sameDay: 'today' | 'nextWeek'): Date {
    const diff = (weekday - d.getDay() + 7) % 7;
    return addDays(d, diff === 0 && sameDay === 'nextWeek' ? 7 : diff);
}

function endOfMonth(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth() + 1, 0);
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
        { label: 'Today',        detail: 'Due today',         date: new Date(now) },
        { label: 'Tomorrow',     detail: 'Due tomorrow',      date: addDays(now, 1) },
        { label: 'This Friday',  detail: 'Weekend',           date: nextWeekday(now, 5, 'today') },
        { label: 'Next Week',    detail: '+7 days',           date: addDays(now, 7) },
        { label: 'Next Weekend', detail: 'Next Friday',       date: nextWeekday(now, 5, 'nextWeek') },
        { label: 'End of Month', detail: 'Last day of month', date: endOfMonth(now) },
    ];
}

export function getFormattedDuePresets(now: Date = new Date()): FormattedDatePreset[] {
    return getDuePresets(now).map(p => ({ ...p, dateStr: formatDate(p.date) }));
}
