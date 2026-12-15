import type {
  AdminSettingsBody,
  AdminSettingsResponse,
  Amenity,
  PaymentMethod,
  StaffUserView,
} from '@barbershop/contracts';
import { AMENITIES, PAYMENT_METHODS, SLOT_STEP_OPTIONS } from '@barbershop/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { UI_MESSAGES } from '../../app/messages';
import { BTN_PRIMARY, FIELD, PANEL } from '../../components/ui/styles';
import { api, ApiError } from '../../lib/api';
import { maskPhone } from '../../lib/customer';
import { errorMessage } from '../../lib/errors';
import { SETTINGS_KEY } from './adminKeys';
import { ImagePicker } from './ImagePicker';
import { useBusiness } from '../../lib/queries';
import { CheckGroup, CheckOption, Field } from './FormParts';
import { ManagePage } from './ManageHub';

const TEXT = UI_MESSAGES.ADMIN.SETTINGS_PAGE;
const LABELS = UI_MESSAGES.HOME;
const INSTAGRAM_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

type TextKey =
  | 'name'
  | 'whatsapp'
  | 'instagram'
  | 'addressLine'
  | 'city'
  | 'addressReference'
  | 'parking'
  | 'googleReviewsUrl';
const NUMBER_FIELDS = {
  latitude: { min: -90, max: 90, integer: false },
  longitude: { min: -180, max: 180, integer: false },
  googleRating: { min: 1, max: 5, integer: false },
  googleReviewCount: { min: 0, max: 1_000_000, integer: true },
  lateToleranceMin: { min: 0, max: 60, integer: true },
  leadTimeMin: { min: 0, max: 1440, integer: true },
  horizonDays: { min: 1, max: 180, integer: true },
  bufferMin: { min: 0, max: 60, integer: true },
  maxActiveBookingsPerPhone: { min: 1, max: 10, integer: true },
  changeCutoffMin: { min: 0, max: 2880, integer: true },
} as const;
const REQUIRED_NUMBERS = [
  'leadTimeMin',
  'horizonDays',
  'bufferMin',
  'maxActiveBookingsPerPhone',
  'changeCutoffMin',
] as const;

type NumberKey = keyof typeof NUMBER_FIELDS;
type Draft = Record<TextKey | NumberKey, string> & {
  slotStepMin: number;
  paymentMethods: PaymentMethod[];
  amenities: Amenity[];
};

/** Rascunho do formulário (tudo como texto) a partir das configurações salvas. */
function toDraft(settings: AdminSettingsResponse): Draft {
  const text = (value: string | number | null) => (value === null ? '' : String(value).replace('.', ','));
  const phoneDigits = (settings.whatsapp ?? '').replace(/\D/g, '').replace(/^55(?=\d{11}$)/, '');
  return {
    name: settings.name,
    whatsapp: maskPhone(phoneDigits),
    instagram: settings.instagram ?? '',
    addressLine: settings.addressLine ?? '',
    city: settings.city ?? '',
    addressReference: settings.addressReference ?? '',
    parking: settings.parking ?? '',
    googleReviewsUrl: settings.googleReviewsUrl ?? '',
    latitude: text(settings.latitude),
    longitude: text(settings.longitude),
    googleRating: text(settings.googleRating),
    googleReviewCount: text(settings.googleReviewCount),
    lateToleranceMin: text(settings.lateToleranceMin),
    leadTimeMin: text(settings.leadTimeMin),
    horizonDays: text(settings.horizonDays),
    bufferMin: text(settings.bufferMin),
    maxActiveBookingsPerPhone: text(settings.maxActiveBookingsPerPhone),
    changeCutoffMin: text(settings.changeCutoffMin),
    slotStepMin: settings.slotStepMin,
    paymentMethods: settings.paymentMethods,
    amenities: settings.amenities,
  };
}

/** Lê um número do rascunho (aceita vírgula); `undefined` quando fora da faixa ou inválido, `null` quando vazio. */
function readNumber(draft: Draft, key: NumberKey): number | null | undefined {
  const raw = draft[key].trim().replace(',', '.');
  if (raw === '') return null;
  const value = Number(raw);
  const rule = NUMBER_FIELDS[key];
  if (!Number.isFinite(value) || value < rule.min || value > rule.max) return undefined;
  if (rule.integer && !Number.isInteger(value)) return undefined;
  return value;
}

/** Rótulo de cada campo numérico, para a mensagem de erro. */
const NUMBER_LABELS: Record<NumberKey, string> = {
  latitude: TEXT.LATITUDE,
  longitude: TEXT.LONGITUDE,
  googleRating: TEXT.RATING,
  googleReviewCount: TEXT.REVIEW_COUNT,
  lateToleranceMin: TEXT.LATE,
  leadTimeMin: TEXT.LEAD_TIME,
  horizonDays: TEXT.HORIZON,
  bufferMin: TEXT.BUFFER,
  maxActiveBookingsPerPhone: TEXT.MAX_ACTIVE,
  changeCutoffMin: TEXT.CUTOFF,
};

/** Monta o corpo da API a partir do rascunho, ou devolve a mensagem do primeiro problema. */
function buildBody(draft: Draft): AdminSettingsBody | string {
  const numbers: Partial<Record<NumberKey, number | null>> = {};
  for (const key of Object.keys(NUMBER_FIELDS) as NumberKey[]) {
    const value = readNumber(draft, key);
    const missing = value === null && (REQUIRED_NUMBERS as readonly string[]).includes(key);
    if (value === undefined || missing) return TEXT.ISSUES.NUMBER(NUMBER_LABELS[key]);
    numbers[key] = value;
  }
  const optional = (key: TextKey) => draft[key].trim() || null;
  const name = draft.name.trim();
  const instagram = draft.instagram.trim().replace(/^@/, '');
  if (name.length < 2 || name.length > 60) return TEXT.ISSUES.NAME;
  if (instagram && !INSTAGRAM_PATTERN.test(instagram)) return TEXT.ISSUES.INSTAGRAM;
  if ((numbers.latitude === null) !== (numbers.longitude === null)) return TEXT.ISSUES.MAP;
  const google = [numbers.googleRating, numbers.googleReviewCount, optional('googleReviewsUrl')];
  if (google.some((value) => value === null) && google.some((value) => value !== null))
    return TEXT.ISSUES.GOOGLE;
  return {
    name,
    whatsapp: optional('whatsapp'),
    instagram: instagram || null,
    addressLine: optional('addressLine'),
    city: optional('city'),
    addressReference: optional('addressReference'),
    parking: optional('parking'),
    latitude: numbers.latitude ?? null,
    longitude: numbers.longitude ?? null,
    paymentMethods: PAYMENT_METHODS.filter((method) => draft.paymentMethods.includes(method)),
    amenities: AMENITIES.filter((amenity) => draft.amenities.includes(amenity)),
    lateToleranceMin: numbers.lateToleranceMin ?? null,
    googleRating: numbers.googleRating ?? null,
    googleReviewCount: numbers.googleReviewCount ?? null,
    googleReviewsUrl: optional('googleReviewsUrl'),
    slotStepMin: draft.slotStepMin as AdminSettingsBody['slotStepMin'],
    leadTimeMin: numbers.leadTimeMin ?? 0,
    horizonDays: numbers.horizonDays ?? 1,
    bufferMin: numbers.bufferMin ?? 0,
    maxActiveBookingsPerPhone: numbers.maxActiveBookingsPerPhone ?? 1,
    changeCutoffMin: numbers.changeCutoffMin ?? 0,
  };
}

/** Bloco do formulário com título. */
function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={`${PANEL} grid min-w-0 gap-4 p-4 sm:p-5`}>
      <div className="grid gap-1">
        <h2 className="m-0 text-[19px] font-semibold">{title}</h2>
        {hint && <p className="m-0 text-[14px] text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** Formulário com os dados e as regras; grava tudo de uma vez. */
function SettingsForm({ initial }: { initial: AdminSettingsResponse }) {
  const ids = useId();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: api.saveSettings,
    onSuccess: (result) => {
      setSaved(true);
      queryClient.setQueryData(SETTINGS_KEY, result);
      void queryClient.invalidateQueries({ queryKey: ['business'] });
    },
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });

  /** Campo de texto ou número ligado ao rascunho, com dica descrita para leitores de tela. */
  const input = (
    key: TextKey | NumberKey,
    label: string,
    options: { hint?: string; numeric?: boolean; mask?: boolean } = {},
  ) => {
    const id = `${ids}-${key}`;
    return (
      <Field id={id} label={label} {...(options.hint ? { hint: options.hint } : {})}>
        <input
          id={id}
          className={FIELD}
          inputMode={options.numeric ? 'decimal' : undefined}
          aria-describedby={options.hint ? `${id}-hint` : undefined}
          value={draft[key]}
          onChange={(event) => {
            setSaved(false);
            setDraft({ ...draft, [key]: options.mask ? maskPhone(event.target.value) : event.target.value });
          }}
        />
      </Field>
    );
  };

  /** Liga ou desliga um item de lista (pagamento ou comodidade). */
  const toggle = <K extends 'paymentMethods' | 'amenities'>(key: K, value: Draft[K][number], on: boolean) => {
    setSaved(false);
    const list = draft[key] as string[];
    setDraft({ ...draft, [key]: on ? [...list, value] : list.filter((item) => item !== value) });
  };

  return (
    <form
      noValidate
      className="grid min-w-0 gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const body = buildBody(draft);
        if (typeof body === 'string') return setProblem(body);
        setProblem(null);
        save.mutate(body);
      }}
    >
      <Section title={TEXT.BUSINESS}>
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          {input('name', TEXT.NAME)}
          {input('whatsapp', TEXT.WHATSAPP, { hint: TEXT.WHATSAPP_HINT, mask: true })}
          {input('instagram', TEXT.INSTAGRAM)}
          {input('addressLine', TEXT.ADDRESS)}
          {input('city', TEXT.CITY)}
          {input('addressReference', TEXT.REFERENCE)}
          {input('parking', TEXT.PARKING)}
        </div>
      </Section>
      <Section title={TEXT.MAP} hint={TEXT.MAP_HINT}>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {input('latitude', TEXT.LATITUDE, { numeric: true })}
          {input('longitude', TEXT.LONGITUDE, { numeric: true })}
        </div>
      </Section>
      <Section title={`${TEXT.PAYMENTS} · ${TEXT.AMENITIES}`}>
        <CheckGroup legend={TEXT.PAYMENTS}>
          {PAYMENT_METHODS.map((method) => (
            <CheckOption
              key={method}
              label={LABELS.PAYMENT_LABELS[method]}
              checked={draft.paymentMethods.includes(method)}
              onChange={(on) => toggle('paymentMethods', method, on)}
            />
          ))}
        </CheckGroup>
        <CheckGroup legend={TEXT.AMENITIES}>
          {AMENITIES.map((amenity) => (
            <CheckOption
              key={amenity}
              label={LABELS.AMENITY_LABELS[amenity]}
              checked={draft.amenities.includes(amenity)}
              onChange={(on) => toggle('amenities', amenity, on)}
            />
          ))}
        </CheckGroup>
      </Section>
      <Section title={TEXT.GOOGLE} hint={TEXT.GOOGLE_HINT}>
        <div className="grid min-w-0 gap-4 md:grid-cols-3">
          {input('googleRating', TEXT.RATING, { numeric: true })}
          {input('googleReviewCount', TEXT.REVIEW_COUNT, { numeric: true })}
          {input('googleReviewsUrl', TEXT.REVIEWS_URL)}
        </div>
      </Section>
      <Section title={TEXT.RULES}>
        <div className="grid gap-1">
          <span className="text-sm font-semibold">{TEXT.TIME_ZONE}</span>
          <span className="text-[15px]">{initial.timeZone}</span>
          <span className="text-[14px] text-muted">{TEXT.TIME_ZONE_HINT}</span>
        </div>
        <div className="grid min-w-0 gap-4 md:grid-cols-2">
          <Field id={`${ids}-slot`} label={TEXT.SLOT_STEP} hint={TEXT.SLOT_STEP_HINT}>
            <select
              id={`${ids}-slot`}
              className={FIELD}
              aria-describedby={`${ids}-slot-hint`}
              value={draft.slotStepMin}
              onChange={(event) => {
                setSaved(false);
                setDraft({ ...draft, slotStepMin: Number(event.target.value) });
              }}
            >
              {SLOT_STEP_OPTIONS.map((minutes) => (
                <option key={minutes} value={minutes}>
                  {TEXT.SLOT_STEP_OPTION(minutes)}
                </option>
              ))}
            </select>
          </Field>
          {input('leadTimeMin', TEXT.LEAD_TIME, { hint: TEXT.LEAD_TIME_HINT, numeric: true })}
          {input('horizonDays', TEXT.HORIZON, { hint: TEXT.HORIZON_HINT, numeric: true })}
          {input('bufferMin', TEXT.BUFFER, { hint: TEXT.BUFFER_HINT, numeric: true })}
          {input('maxActiveBookingsPerPhone', TEXT.MAX_ACTIVE, { hint: TEXT.MAX_ACTIVE_HINT, numeric: true })}
          {input('changeCutoffMin', TEXT.CUTOFF, { hint: TEXT.CUTOFF_HINT, numeric: true })}
          {input('lateToleranceMin', TEXT.LATE, { hint: TEXT.LATE_HINT, numeric: true })}
        </div>
      </Section>
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
      {saved && (
        <p role="status" className="m-0 rounded-xl border border-open/30 bg-open/[0.08] p-3 text-[15px]">
          {TEXT.SAVED}
        </p>
      )}
      <button type="submit" className={`${BTN_PRIMARY} sm:w-fit`} disabled={save.isPending}>
        {save.isPending ? TEXT.SAVING : TEXT.SAVE}
      </button>
    </form>
  );
}

const SITE_PHOTOS = [
  { key: 'hero', label: TEXT.PHOTO_HERO, aspect: 16 / 9 },
  { key: 'services', label: TEXT.PHOTO_SERVICES, aspect: 4 / 3 },
  { key: 'place', label: TEXT.PHOTO_PLACE, aspect: 4 / 3 },
] as const;

/** Fotos do topo, dos serviços e do espaço; cada uma é gravada assim que enviada. */
function SitePhotos() {
  const queryClient = useQueryClient();
  const business = useBusiness();
  const [problem, setProblem] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: api.setSiteImages,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['business'] }),
    onError: (error) => setProblem(errorMessage(error instanceof ApiError ? error.code : 'INTERNAL')),
  });
  const current = business.data?.images;
  return (
    <Section title={TEXT.PHOTOS} hint={TEXT.PHOTOS_HINT}>
      <div className="grid min-w-0 items-start gap-6 md:grid-cols-3">
        {SITE_PHOTOS.map((photo) => (
          <ImagePicker
            key={photo.key}
            label={photo.label}
            aspect={photo.aspect}
            currentUrl={current?.[photo.key] ?? null}
            onUploaded={(image) =>
              save.mutate({ hero: null, services: null, place: null, [photo.key]: image.id })
            }
          />
        ))}
      </div>
      {problem && (
        <p role="alert" className="m-0 text-[15px] text-red">
          {problem}
        </p>
      )}
    </Section>
  );
}

/** Tela de configurações da barbearia (só admin). */
export function SettingsPage({ user }: { user: StaffUserView }) {
  const settings = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: api.settings,
    enabled: user.role === 'admin',
  });
  return (
    <ManagePage user={user} section="SETTINGS">
      {settings.data && <SitePhotos />}
      {settings.data && <SettingsForm initial={settings.data} />}
    </ManagePage>
  );
}
