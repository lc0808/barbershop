export type { Instant } from './time.js';
export { computeAvailableSlots } from './slots/computeAvailableSlots.js';
export type { BusyInterval, SlotQuery, WorkingInterval } from './slots/computeAvailableSlots.js';
export { localDateOf, localDayBounds, weekdayOf } from './calendar.js';
export { normalizeBrazilianMobile } from './phone.js';
export { mergeOpeningHours } from './openingHours.js';
export type { OpeningHours, WeeklyShift } from './openingHours.js';
export {
  bookingsInsideTimeOff,
  bookingsOutsideHours,
  timeOffBounds,
  weeklyHoursIssue,
} from './staffSchedule.js';
export type { DayShift, InstantRange, TimeOffPeriod, WeeklyDay, WeeklyHoursIssue } from './staffSchedule.js';
