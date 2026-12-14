import type { BookingStatus, ManageBookingResponse } from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { Ticket } from '../../components/brand/Ticket';
import { StepShell } from '../../components/layout/StepShell';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { formatPrice, ticketNumber } from '../../lib/format';
import { useBusiness, useManagedBooking } from '../../lib/queries';
import { formatDayMonth, formatTime, todayIn, weekdayShort } from '../../lib/time';

const ACTION =
  'inline-flex min-h-12 items-center justify-center border-2 border-ink px-5 font-mono text-sm font-semibold uppercase no-underline';

const TITLE_BY_STATUS: Record<BookingStatus, string> = {
  confirmed: UI_MESSAGES.TICKET.YOURS,
  completed: UI_MESSAGES.TICKET.DONE,
  no_show: UI_MESSAGES.TICKET.NO_SHOW,
  cancelled: UI_MESSAGES.TICKET.CANCELLED,
};

/** "Ter 15/12" de um instante, no fuso dado. */
function dayLabel(iso: string, timeZone: string): string {
  const date = todayIn(timeZone, Date.parse(iso));
  return `${weekdayShort(date)} ${formatDayMonth(date)}`;
}

/** Mensagem pronta para o cliente avisar a barbearia pelo WhatsApp. */
function whatsappText(data: ManageBookingResponse): string {
  const { booking, business } = data;
  return UI_MESSAGES.TICKET.WHATSAPP_TEXT.replace(
    '{servicos}',
    booking.services.map((service) => service.name).join(' + '),
  )
    .replace('{dia}', dayLabel(booking.startsAt, business.timeZone))
    .replace('{hora}', formatTime(booking.startsAt, business.timeZone))
    .replace('{barbeiro}', booking.professional.name)
    .replace('{senha}', ticketNumber(booking.id));
}

/** Senha do agendamento: confirmação logo após marcar (`?novo=1`) e gerenciamento pelo link (remarcar, cancelar). */
export function BookingPage() {
  const token = useParams().token ?? '';
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const query = useManagedBooking(token);
  const business = useBusiness();
  const cancel = useMutation({
    mutationFn: () => api.cancel(token),
    onSuccess: (data) => {
      queryClient.setQueryData(['booking', token], data);
      setConfirming(false);
    },
  });

  if (query.error) {
    return (
      <StepShell title={UI_MESSAGES.NOT_FOUND.TITLE} backTo="/">
        <p role="alert" className="font-mono text-sm">
          {errorMessage(query.error instanceof ApiError ? query.error.code : 'INTERNAL')}
        </p>
      </StepShell>
    );
  }
  if (!query.data) {
    return (
      <StepShell title=" " backTo="/">
        <p className="font-mono text-sm">{UI_MESSAGES.FLOW.LOADING}</p>
      </StepShell>
    );
  }

  const { booking, canChange, changeDeadline, business: shop } = query.data;
  const active = booking.status === 'confirmed';
  const title =
    active && params.get('novo') === '1' ? UI_MESSAGES.TICKET.BOOKED : TITLE_BY_STATUS[booking.status];
  const whatsapp = business.data?.contacts.whatsapp?.replace(/\D/g, '');

  return (
    <StepShell title={title} backTo="/">
      <div className="flex flex-col gap-8">
        <Ticket
          number={ticketNumber(booking.id)}
          time={formatTime(booking.startsAt, shop.timeZone)}
          day={dayLabel(booking.startsAt, shop.timeZone)}
          muted={!active}
        >
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 font-mono text-sm">
            <dt className="text-muted-dark uppercase">{UI_MESSAGES.TICKET.WITH}</dt>
            <dd className="m-0">{booking.professional.name}</dd>
            <dt className="text-muted-dark uppercase">{UI_MESSAGES.TICKET.SERVICES}</dt>
            <dd className="m-0">
              {booking.services.map((service) => service.name).join(' + ')} ·{' '}
              {formatTime(booking.startsAt, shop.timeZone)}–{formatTime(booking.endsAt, shop.timeZone)}
            </dd>
            <dt className="text-muted-dark uppercase">{UI_MESSAGES.TICKET.TOTAL}</dt>
            <dd className="m-0">{formatPrice(booking.totalPriceCents)}</dd>
          </dl>
          <p className="m-0 mt-5 border-t border-line pt-4 font-mono text-[13px] text-muted-dark">
            {shop.name}
          </p>
        </Ticket>

        {active ? (
          <div className="flex flex-wrap gap-3">
            <a
              href={api.icsUrl(token)}
              className={`${ACTION} bg-ink text-paper hover:bg-accent hover:text-ink`}
            >
              {UI_MESSAGES.TICKET.CALENDAR}
            </a>
            {whatsapp ? (
              <a
                href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(whatsappText(query.data))}`}
                className={`${ACTION} text-ink hover:bg-ink hover:text-paper`}
              >
                {UI_MESSAGES.TICKET.WHATSAPP}
              </a>
            ) : null}
          </div>
        ) : null}

        {active && canChange ? (
          <section className="flex flex-col gap-4 border-t-2 border-ink pt-6">
            <p className="m-0 font-mono text-sm">
              {UI_MESSAGES.TICKET.DEADLINE} {dayLabel(changeDeadline, shop.timeZone)} {UI_MESSAGES.TICKET.AT}{' '}
              {formatTime(changeDeadline, shop.timeZone)}. {UI_MESSAGES.TICKET.KEEP_LINK}
            </p>
            {confirming ? (
              <div className="flex flex-col gap-3 border-2 border-ink bg-paper-soft p-4">
                <p className="m-0 font-mono text-sm">{UI_MESSAGES.TICKET.CANCEL_CONFIRM}</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={cancel.isPending}
                    onClick={() => cancel.mutate()}
                    className={`${ACTION} bg-ink text-paper`}
                  >
                    {UI_MESSAGES.TICKET.CANCEL_YES}
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className={`${ACTION} text-ink`}>
                    {UI_MESSAGES.TICKET.CANCEL_NO}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-3">
                <Link
                  to={`/agendamento/${encodeURIComponent(token)}/remarcar`}
                  className={`${ACTION} text-ink hover:bg-ink hover:text-paper`}
                >
                  {UI_MESSAGES.TICKET.RESCHEDULE}
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className={`${ACTION} text-ink hover:bg-ink hover:text-paper`}
                >
                  {UI_MESSAGES.TICKET.CANCEL}
                </button>
              </div>
            )}
            {cancel.error ? (
              <p role="alert" className="m-0 bg-accent p-4 font-mono text-sm text-ink">
                {errorMessage(cancel.error instanceof ApiError ? cancel.error.code : 'INTERNAL')}
              </p>
            ) : null}
          </section>
        ) : null}

        {active && !canChange ? (
          <p className="m-0 border-t-2 border-ink pt-6 font-mono text-sm">{UI_MESSAGES.TICKET.LOCKED}</p>
        ) : null}
      </div>
    </StepShell>
  );
}
