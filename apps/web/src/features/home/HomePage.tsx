import { localDateOf, weekdayOf } from '@barbershop/core';
import { useState } from 'react';
import { Link } from 'react-router';
import { UI_MESSAGES } from '../../app/messages';
import { SiteHeader } from '../../components/layout/SiteHeader';
import { BTN_PRIMARY, BTN_SECONDARY, LINK_ACTION, PANEL, WRAP } from '../../components/ui/styles';
import { ApiError } from '../../lib/api';
import { errorMessage } from '../../lib/errors';
import { flowSearch } from '../../lib/flow';
import { formatPrice } from '../../lib/format';
import { useBusiness, useGallery, useProfessionals, useServices } from '../../lib/queries';
import { openStatus, todayIn, weekdayLong, type OpenStatus } from '../../lib/time';
import { useNow } from '../../lib/useNow';
import { LocationBand } from './LocationBand';
import { NextSlotsCard } from './NextSlotsCard';
import { GALLERY_ID, GallerySection } from './GallerySection';
import { TeamCard } from './TeamCard';

/** Texto do status aberto/fechado. */
function statusLabel(status: OpenStatus, todayWeekday: number): string {
  if (status.open) return `${UI_MESSAGES.HOME.OPEN_UNTIL} ${status.closesAt}`;
  if (!status.next) return UI_MESSAGES.HOME.CLOSED;
  const day =
    status.next.weekday === todayWeekday
      ? UI_MESSAGES.HOME.TODAY
      : weekdayLong(status.next.weekday).toLowerCase();
  return `${UI_MESSAGES.HOME.CLOSED_UNTIL} ${day} ${UI_MESSAGES.HOME.CLOSED_AT} ${status.next.open}`;
}

/** Junta nomes em português: "a", "a e b", "a, b e c". */
function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} e ${names.at(-1) ?? ''}`;
}

/** Página inicial: próximos horários em destaque, serviços, equipe e endereço. */
export function HomePage() {
  const now = useNow();
  const business = useBusiness();
  const services = useServices();
  const professionals = useProfessionals();
  const gallery = useGallery();
  const [worksOf, setWorksOf] = useState<string | null>(null);
  const error = [business.error, services.error, professionals.error].find(Boolean);
  const timeZone = business.data?.timeZone;
  const todayWeekday = timeZone ? weekdayOf(todayIn(timeZone, now)) : -1;
  const status = business.data ? openStatus(business.data.openingHours, now, business.data.timeZone) : null;
  const address = business.data?.address.line;
  const currentYear = Number((timeZone ? todayIn(timeZone, now) : new Date(now).toISOString()).slice(0, 4));

  /** Filtra a galeria pelos trabalhos de um profissional e rola até ela. */
  const showWorks = (professionalId: string) => {
    setWorksOf(professionalId);
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    document
      .getElementById(GALLERY_ID)
      ?.scrollIntoView?.({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  };
  const heroImage = business.data?.images.hero;
  const servicesImage = business.data?.images.services;

  return (
    <div className="min-h-dvh bg-paper pb-24 text-ink sm:pb-0">
      <SiteHeader name={business.data?.name} />
      <main>
        {error ? (
          <p role="alert" className={`${WRAP} m-0 pt-6 text-[15px] text-red`}>
            {errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')}
          </p>
        ) : null}

        <section
          className={`${WRAP} grid grid-cols-1 gap-8 py-6 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,620px)] lg:gap-x-16 lg:gap-y-0 lg:py-16`}
        >
          <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:self-center">
            {status ? (
              <p className="m-0 inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1.5 text-sm font-medium">
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${status.open ? 'bg-open' : 'bg-muted'}`}
                />
                {statusLabel(status, todayWeekday)}
              </p>
            ) : null}
            <h1 className="m-0 mt-5 max-w-[15ch] text-[clamp(34px,5vw,54px)] leading-[1.06] font-semibold">
              {UI_MESSAGES.HOME.TITLE}
            </h1>
            <p className="m-0 mt-5 max-w-[46ch] text-[17px] leading-relaxed text-muted sm:text-lg">
              {UI_MESSAGES.HOME.LEAD}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/agendar/servicos" className={`${BTN_PRIMARY} min-h-13 px-7`}>
                {UI_MESSAGES.NAV.BOOK}
              </Link>
              <a href="#servicos" className={`${BTN_SECONDARY} min-h-13`}>
                {UI_MESSAGES.HOME.SEE_SERVICES}
              </a>
            </div>
            <dl className="m-0 mt-12 grid grid-cols-1 gap-6 text-[15px] sm:grid-cols-2">
              {address ? (
                <div>
                  <dt className="text-muted">{UI_MESSAGES.HOME.ADDRESS}</dt>
                  <dd className="m-0 font-medium">{address}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-muted">{UI_MESSAGES.HOME.PAYMENT}</dt>
                <dd className="m-0 font-medium">{UI_MESSAGES.HOME.PAYMENT_TEXT}</dd>
              </div>
            </dl>
          </div>
          {heroImage ? (
            <img
              src={heroImage}
              alt=""
              className="order-first block aspect-[16/10] w-full rounded-2xl object-cover object-[50%_30%] lg:order-none lg:col-start-2 lg:row-start-1 lg:aspect-[5/4]"
            />
          ) : null}
          <div
            className={`relative z-10 lg:col-start-2 ${heroImage ? 'lg:row-start-2 lg:-mt-28 lg:-ml-8 lg:mr-auto lg:w-[460px]' : 'lg:row-span-2 lg:row-start-1'}`}
          >
            {business.data && services.data && professionals.data ? (
              <NextSlotsCard
                business={business.data}
                services={services.data.services}
                professionals={professionals.data.professionals}
                now={now}
              />
            ) : (
              <div className={`${PANEL} min-h-[420px] bg-mist`} aria-hidden="true" />
            )}
          </div>
        </section>

        <section id="servicos" className="bg-mist">
          <div
            className={`${WRAP} grid grid-cols-1 gap-8 py-16 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-20 lg:py-24`}
          >
            <div>
              <h2 className="m-0 text-3xl font-semibold sm:text-4xl">{UI_MESSAGES.NAV.SERVICES}</h2>
              <p className="m-0 mt-4 max-w-[36ch] text-[17px] text-muted">{UI_MESSAGES.HOME.SERVICES_LEAD}</p>
              {servicesImage ? (
                <img
                  src={servicesImage}
                  alt=""
                  loading="lazy"
                  className="mt-8 hidden aspect-[4/3] w-full rounded-2xl object-cover sm:block"
                />
              ) : null}
            </div>
            <ul className={`${PANEL} m-0 list-none px-5 py-1 sm:px-8`}>
              {services.data?.services.map((service) => (
                <li
                  key={service.id}
                  className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line py-5 last:border-b-0"
                >
                  <div className="min-w-0 flex-[1_1_220px]">
                    <p className="m-0 text-[17px] font-semibold">{service.name}</p>
                    {service.description ? (
                      <p className="m-0 text-[15px] text-muted">{service.description}</p>
                    ) : null}
                  </div>
                  <span className="text-[15px] text-muted">
                    {service.durationMin} {UI_MESSAGES.FLOW.MINUTES}
                  </span>
                  <span className="w-20 text-right text-[17px] font-semibold">
                    {formatPrice(service.priceCents)}
                  </span>
                  <Link
                    to={`/agendar/profissional${flowSearch({ serviceIds: [service.id] })}`}
                    aria-label={`${UI_MESSAGES.HOME.BOOK} ${service.name}`}
                    className={LINK_ACTION}
                  >
                    {UI_MESSAGES.HOME.BOOK}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {gallery.data && gallery.data.photos.length > 0 ? (
          <GallerySection
            photos={gallery.data.photos}
            professionals={professionals.data?.professionals ?? []}
            professionalId={worksOf}
            onClearProfessional={() => setWorksOf(null)}
          />
        ) : null}
        <section id="equipe" aria-labelledby="team-title" className="bg-mist">
          <div className={`${WRAP} py-16 lg:py-24`}>
            <h2 id="team-title" className="m-0 text-3xl font-semibold sm:text-4xl">
              {UI_MESSAGES.NAV.TEAM}
            </h2>
            <p className="m-0 mt-4 max-w-[52ch] text-[17px] text-muted">{UI_MESSAGES.HOME.TEAM_LEAD}</p>
            <ul className="m-0 mt-10 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
              {professionals.data?.professionals.map((professional) => (
                <li key={professional.id}>
                  <TeamCard
                    professional={professional}
                    services={joinNames(
                      (services.data?.services ?? [])
                        .filter((service) => professional.serviceIds.includes(service.id))
                        .map((service, index) => (index === 0 ? service.name : service.name.toLowerCase())),
                    )}
                    currentYear={currentYear}
                    worksCount={
                      (gallery.data?.photos ?? []).filter((photo) => photo.professionalId === professional.id)
                        .length
                    }
                    onShowWorks={() => showWorks(professional.id)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <LocationBand business={business.data} today={timeZone ? weekdayOf(localDateOf(now, timeZone)) : -1} />
      <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-paper/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <Link to="/agendar/servicos" className={`${BTN_PRIMARY} min-h-13 w-full`}>
          {UI_MESSAGES.NAV.BOOK}
        </Link>
      </div>
    </div>
  );
}
