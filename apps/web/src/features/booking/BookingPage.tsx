import type { ManageBookingResponse } from '@barbershop/contracts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { StepShell } from '../../components/layout/StepShell';
import { BTN, BTN_PRIMARY, BTN_SECONDARY, LINK_ACTION, PANEL } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { formatPrice, ticketNumber } from '../../lib/format';
import { useBusiness, useManagedBooking } from '../../lib/queries';
import { formatDayMonth, formatTime, longDateOf, todayIn } from '../../lib/time';

/** "terça, 15/12, às 11:15" para o prazo de mudança. */
function deadlineLabel(iso: string, timeZone: string): string {
  const [weekday] = longDateOf(iso, timeZone).split(',');
  const date = todayIn(timeZone, Date.parse(iso));
  return `${(weekday ?? '').toLowerCase()}, ${formatDayMonth(date)}, às ${formatTime(iso, timeZone)}`;
}

/** Texto para o cliente mandar a si mesmo no WhatsApp, com o link de gerenciamento. */
function shareText(data: ManageBookingResponse): string {
  const { booking, business } = data;
  return UI_MESSAGES.BOOKING.SHARE_TEXT.replace('{loja}', business.name)
    .replace(
      '{quando}',
      `${longDateOf(booking.startsAt, business.timeZone)}, ${formatTime(booking.startsAt, business.timeZone)}`,
    )
    .replace('{link}', window.location.href.split('?')[0] ?? '');
}

/** Agendamento pelo link: confirmação logo após marcar (`?novo=1`) e gerenciamento (remarcar, cancelar). */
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
      <StepShell title={UI_MESSAGES.NOT_FOUND.TITLE} backTo="/" businessName={business.data?.name}>
        <p role="alert" className="m-0 text-[17px] text-muted">
          {errorMessage(query.error instanceof ApiError ? query.error.code : 'INTERNAL')}
        </p>
      </StepShell>
    );
  }
  if (!query.data) {
    return (
      <StepShell title={UI_MESSAGES.FLOW.LOADING} businessName={business.data?.name}>
        <span />
      </StepShell>
    );
  }

  const { booking, canChange, changeDeadline, business: shop } = query.data;
  const active = booking.status === 'confirmed';
  const fresh = active && params.get('novo') === '1';
  const title = fresh ? UI_MESSAGES.BOOKING.CONFIRMED : UI_MESSAGES.BOOKING.TITLE_BY_STATUS[booking.status];
  const firstName = booking.customer.name.split(' ')[0] ?? '';
  const address = business.data?.address.line;
  const shopWhatsapp = business.data?.contacts.whatsapp?.replace(/\D/g, '');
  const [weekday, day] = longDateOf(booking.startsAt, shop.timeZone).split(', ');

  return (
    <div className="min-h-dvh bg-mist px-4 py-10 text-ink sm:py-16">
      <div className="mx-auto flex max-w-[560px] flex-col gap-5">
        <div className="text-center">
          {fresh ? (
            <span
              aria-hidden="true"
              className="seal mx-auto flex size-14 items-center justify-center rounded-full bg-forest"
            >
              <svg
                className="draw"
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#fff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          ) : null}
          <h1 className="m-0 mt-5 text-[clamp(26px,5vw,32px)] font-semibold">{title}</h1>
          <p className="m-0 mt-2 text-[17px] text-muted">
            {fresh ? UI_MESSAGES.BOOKING.CONFIRMED_LEAD.replace('{nome}', firstName) : shop.name}
          </p>
        </div>

        <section className={`${PANEL} p-5 sm:p-7 ${fresh ? 'rise' : ''}`} style={{ animationDelay: '180ms' }}>
          <p className="m-0 text-[15px] text-muted">{weekday}</p>
          <p
            className={`m-0 text-[26px] leading-tight font-semibold ${active ? '' : 'text-muted line-through'}`}
          >
            {day}, {formatTime(booking.startsAt, shop.timeZone)}
          </p>
          <dl className="m-0 mt-5 border-t border-line">
            {[
              [UI_MESSAGES.BOOKING.SERVICES, booking.services.map((service) => service.name).join(' + ')],
              [UI_MESSAGES.BOOKING.PROFESSIONAL, booking.professional.name],
              ...(address ? [[UI_MESSAGES.BOOKING.PLACE, address]] : []),
              [UI_MESSAGES.BOOKING.TOTAL, formatPrice(booking.totalPriceCents)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex justify-between gap-4 border-b border-line py-3 last:border-b-0"
              >
                <dt className="text-muted">{label}</dt>
                <dd className="m-0 text-right font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="m-0 mt-3 text-[13px] text-muted">
            {UI_MESSAGES.BOOKING.CODE}: {ticketNumber(booking.id)}
          </p>
        </section>

        {active ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <a href={api.icsUrl(token)} className={`${BTN_PRIMARY} min-h-13`}>
              {UI_MESSAGES.BOOKING.CALENDAR}
            </a>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(shareText(query.data))}`}
              className={`${BTN_SECONDARY} min-h-13`}
            >
              {UI_MESSAGES.BOOKING.SHARE}
            </a>
          </div>
        ) : (
          <Link to="/agendar/servicos" className={`${BTN_PRIMARY} min-h-13`}>
            {UI_MESSAGES.BOOKING.BOOK_AGAIN}
          </Link>
        )}

        {active && canChange ? (
          <section className={`${PANEL} p-5`}>
            <h2 className="m-0 text-[17px] font-semibold">{UI_MESSAGES.BOOKING.CHANGE_TITLE}</h2>
            <p className="m-0 mt-1 text-[15px] text-muted">
              {UI_MESSAGES.BOOKING.CHANGE_TEXT.replace(
                '{prazo}',
                deadlineLabel(changeDeadline, shop.timeZone),
              )}
            </p>
            {confirming ? (
              <div className="mt-4 rounded-xl bg-mist p-4">
                <p className="m-0 text-[15px]">{UI_MESSAGES.BOOKING.CANCEL_CONFIRM}</p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={cancel.isPending}
                    onClick={() => cancel.mutate()}
                    className={`${BTN} bg-red text-white`}
                  >
                    {UI_MESSAGES.BOOKING.CANCEL_YES}
                  </button>
                  <button type="button" onClick={() => setConfirming(false)} className={BTN_SECONDARY}>
                    {UI_MESSAGES.BOOKING.CANCEL_NO}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex gap-6 text-[15px]">
                <Link
                  to={`/agendamento/${encodeURIComponent(token)}/remarcar`}
                  className={`${LINK_ACTION} inline-flex min-h-11 items-center`}
                >
                  {UI_MESSAGES.BOOKING.RESCHEDULE}
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className={`${LINK_ACTION} min-h-11 cursor-pointer border-0 bg-transparent p-0 text-[15px]`}
                >
                  {UI_MESSAGES.BOOKING.CANCEL}
                </button>
              </div>
            )}
            {cancel.error ? (
              <p role="alert" className="m-0 mt-3 text-[15px] text-red">
                {errorMessage(cancel.error instanceof ApiError ? cancel.error.code : 'INTERNAL')}
              </p>
            ) : null}
          </section>
        ) : null}

        {active && !canChange ? (
          <section className={`${PANEL} p-5`}>
            <p className="m-0 text-[15px]">{UI_MESSAGES.BOOKING.LOCKED}</p>
            {shopWhatsapp ? (
              <a
                href={`https://wa.me/${shopWhatsapp}`}
                className={`${LINK_ACTION} mt-2 inline-flex min-h-11 items-center`}
              >
                {UI_MESSAGES.BOOKING.CONTACT}
              </a>
            ) : null}
          </section>
        ) : null}

        <Link
          to="/"
          className="mx-auto inline-flex min-h-11 items-center text-[15px] font-medium text-muted no-underline hover:text-ink"
        >
          {shop.name}
        </Link>
      </div>
    </div>
  );
}
