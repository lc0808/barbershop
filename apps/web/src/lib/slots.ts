import type { SlotView } from '@barbershop/contracts';
import { formatTime } from './time';

export type Period = 'morning' | 'afternoon' | 'evening';

export interface SlotGroup {
  period: Period;
  slots: (SlotView & { time: string })[];
}

const AFTERNOON = '12:00';
const EVENING = '18:00';

/** Período do dia de uma hora local "HH:mm". */
function periodOf(time: string): Period {
  if (time < AFTERNOON) return 'morning';
  return time < EVENING ? 'afternoon' : 'evening';
}

/** Agrupa horários em manhã, tarde e noite pela hora local da barbearia, omitindo períodos vazios. */
export function groupByPeriod(slots: readonly SlotView[], timeZone: string): SlotGroup[] {
  const groups: SlotGroup[] = [
    { period: 'morning', slots: [] },
    { period: 'afternoon', slots: [] },
    { period: 'evening', slots: [] },
  ];
  for (const slot of slots) {
    const time = formatTime(slot.startsAt, timeZone);
    groups.find((group) => group.period === periodOf(time))?.slots.push({ ...slot, time });
  }
  return groups.filter((group) => group.slots.length > 0);
}
