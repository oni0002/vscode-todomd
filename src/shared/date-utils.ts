function parseDateLocal(dateStr: string): Date | null {
    const parts = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!parts) {return null;}
    const d = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
    return isNaN(d.getTime()) ? null : d;
}

export function isOverdue(dateStr: string): boolean {
    const target = parseDateLocal(dateStr);
    if (!target) {return false;}
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return target < today;
}

export function getRelativeDate(dateStr: string): string {
    const target = parseDateLocal(dateStr);
    if (!target) {return dateStr;}

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
        return 'Today';
    }
    const sign = diffDays > 0 ? '+' : '';
    const unit = Math.abs(diffDays) === 1 ? 'day' : 'days';
    return `${sign}${diffDays} ${unit}`;
}

/**
 * Formats a date as a string in YYYY-MM-DD format.
 * 
 * @param d The date to format.
 * @returns The formatted date string.
 */
export function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Returns the next day of the week based on the given day index.
 * 
 * @param d The date to calculate the next day for.
 * @param dayIndex The index of the day (0 for Sunday, 1 for Monday, etc.).
 * @returns The next day of the week.
 */
export function getNextDay(d: Date, dayIndex: number): Date {
    const ret = new Date(d);
    const diff = (dayIndex - ret.getDay() + 7) % 7 || 7;
    ret.setDate(ret.getDate() + diff);
    return ret;
}

/**
 * Returns the date of tomorrow based on the given date.
 * 
 * @param now The date to calculate tomorrow for.
 * @returns The date of tomorrow.
 */
export function getTomorrow(now: Date): Date {
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    return tomorrow;
}

/**
 * Returns the date of next week based on the given date.
 * 
 * @param now The date to calculate next week for.
 * @returns The date of next week.
 */
export function getNextWeek(now: Date): Date {
    const nextWeek = new Date(now);
    nextWeek.setDate(now.getDate() + 7);
    return nextWeek;
}

/**
 * Returns the date of this Friday based on the given date.
 * 
 * @param now The date to calculate this Friday for.
 * @returns The date of this Friday.
 */
export function getThisFriday(now: Date): Date {
    const thisFriday = new Date(now);
    const daysUntilFriday = (5 - thisFriday.getDay() + 7) % 7;
    thisFriday.setDate(thisFriday.getDate() + daysUntilFriday);
    return thisFriday;
}

/**
 * Returns the date of next Friday based on the given date.
 * 
 * @param now The date to calculate next Friday for.
 * @returns The date of next Friday.
 */
export function getNextFriday(now: Date): Date {
    return getNextDay(now, 5);
}

/**
 * Returns the date of the end of the month based on the given date.
 * 
 * @param now The date to calculate the end of the month for.
 * @returns The date of the end of the month.
 */
export function getEndOfMonth(now: Date): Date {
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    // Adjust if weekend (Friday if Sat/Sun)
    const day = endOfMonth.getDay();
    if (day === 0) { // Sunday
        endOfMonth.setDate(endOfMonth.getDate() - 2);
    } else if (day === 6) { // Saturday
        endOfMonth.setDate(endOfMonth.getDate() - 1);
    }
    return endOfMonth;
}

/**
 * Returns the date of the second Saturday of the next month based on the given date.
 * 
 * @param now The date to calculate the second Saturday of the next month for.
 * @returns The date of the second Saturday of the next month.
 */
export function getSecondSaturdayOfNextMonth(now: Date): Date {
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const nextMonthFirstDay = new Date(year, month, 1);
    const firstDayOfWeek = nextMonthFirstDay.getDay();
    const daysUntilFirstSat = (6 - firstDayOfWeek + 7) % 7;
    const firstSatDate = 1 + daysUntilFirstSat;
    return new Date(year, month, firstSatDate + 7);
}

export interface DatePreset {
    label: string;
    detail: string;
    date: Date;
}

export interface FormattedDatePreset extends DatePreset {
    dateStr: string;
}

export function getDuePresets(now: Date = new Date()): DatePreset[] {
    return [
        { label: 'Today', detail: 'Due today', date: new Date(now) },
        { label: 'Tomorrow', detail: 'Due tomorrow', date: getTomorrow(now) },
        { label: 'This Friday', detail: 'Weekend', date: getThisFriday(now) },
        { label: 'Next Week', detail: '+7 days', date: getNextWeek(now) },
        { label: 'Next Weekend', detail: 'Next Friday', date: getNextFriday(now) },
        { label: 'End of Month', detail: 'Last day of month', date: getEndOfMonth(now) },
        { label: '2nd Sat of Next Month', detail: 'Community day', date: getSecondSaturdayOfNextMonth(now) },
    ];
}

export function getFormattedDuePresets(now: Date = new Date()): FormattedDatePreset[] {
    return getDuePresets(now).map(p => ({ ...p, dateStr: formatDate(p.date) }));
}
