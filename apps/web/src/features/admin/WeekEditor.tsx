import { UI_MESSAGES } from '../../app/messages';
import { BTN_SECONDARY, FIELD } from '../../components/ui/styles';
import { weekdayLong } from '../../lib/time';
import {
  copyToWorkingDays,
  DEFAULT_SHIFT,
  MAX_SHIFTS,
  setShifts,
  WEEK_ORDER,
  type WeekDays,
} from '../../lib/weekHours';

const TEXT = UI_MESSAGES.ADMIN.HOURS_PAGE;
const SMALL_BTN = 'min-h-10 px-3 text-[14px]';

/** Grade da semana (segunda a domingo): folga, turnos com início e fim, adicionar, remover e copiar. */
export function WeekEditor({ days, onChange }: { days: WeekDays; onChange: (days: WeekDays) => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      {WEEK_ORDER.map((weekday) => {
        const shifts = days.find((day) => day.weekday === weekday)?.shifts ?? [];
        const off = shifts.length === 0;
        const name = weekdayLong(weekday);
        const update = (next: typeof shifts) => onChange(setShifts(days, weekday, next));
        return (
          <div
            key={weekday}
            role="group"
            aria-label={name}
            className="grid grid-cols-[minmax(0,1fr)] gap-3 rounded-xl border border-line bg-paper p-4 lg:grid-cols-[160px_minmax(0,1fr)_auto] lg:items-start"
          >
            <div className="flex items-center justify-between gap-3 lg:min-h-12 lg:flex-col lg:items-start lg:justify-center lg:gap-1">
              <p className="m-0 text-[16px] font-semibold">{name}</p>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] lg:min-h-0">
                <input
                  type="checkbox"
                  checked={off}
                  onChange={() => update(off ? [{ ...DEFAULT_SHIFT }] : [])}
                  className="size-5 accent-[var(--color-brand)]"
                />
                {TEXT.DAY_OFF}
              </label>
            </div>
            {!off && (
              <div className="grid gap-2">
                {shifts.map((shift, index) => {
                  const number = index + 1;
                  const change = (field: 'start' | 'end', value: string) =>
                    update(shifts.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
                  return (
                    <div key={index} className="grid grid-cols-2 gap-2 lg:flex lg:items-center">
                      <input
                        type="time"
                        step={300}
                        aria-label={TEXT.START(number)}
                        value={shift.start}
                        onChange={(event) => change('start', event.target.value)}
                        className={`${FIELD} min-w-0 px-3 lg:w-[168px] lg:flex-none`}
                      />
                      <span aria-hidden="true" className="hidden text-[14px] text-muted lg:inline">
                        {TEXT.UNTIL}
                      </span>
                      <input
                        type="time"
                        step={300}
                        aria-label={TEXT.END(number)}
                        value={shift.end}
                        onChange={(event) => change('end', event.target.value)}
                        className={`${FIELD} min-w-0 px-3 lg:w-[168px] lg:flex-none`}
                      />
                      {shifts.length > 1 && (
                        <button
                          type="button"
                          aria-label={TEXT.REMOVE(number)}
                          onClick={() => update(shifts.filter((_, i) => i !== index))}
                          className="press col-span-2 inline-flex min-h-10 items-center justify-self-end gap-1.5 rounded-[10px] px-2 text-[14px] font-semibold text-muted hover:text-ink lg:size-11 lg:shrink-0 lg:justify-center lg:border lg:border-line lg:px-0"
                        >
                          <svg
                            aria-hidden="true"
                            viewBox="0 0 20 20"
                            className="size-4"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
                          </svg>
                          <span aria-hidden="true" className="lg:hidden">
                            {TEXT.REMOVE_SHORT}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {!off && (
              <div className="flex flex-wrap gap-2 lg:flex-col">
                {shifts.length < MAX_SHIFTS && (
                  <button
                    type="button"
                    onClick={() => update([...shifts, { ...DEFAULT_SHIFT }])}
                    className={`${BTN_SECONDARY} ${SMALL_BTN}`}
                  >
                    {TEXT.ADD}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onChange(copyToWorkingDays(days, weekday))}
                  className={`${BTN_SECONDARY} ${SMALL_BTN}`}
                >
                  {TEXT.COPY}
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
