import type {
  AdminGalleryBody,
  AdminGalleryListResponse,
  AdminGalleryPhotoResponse,
  AdminGalleryUpdateBody,
  AdminSiteImagesBody,
  AdminSiteImagesResponse,
  AdminImageUploadResponse,
  AdminFaqBody,
  AdminFaqListResponse,
  AdminFaqResponse,
  AdminSettingsBody,
  AdminSettingsResponse,
  AdminPasswordResetResponse,
  AdminStaffBody,
  AdminStaffCreatedResponse,
  AdminStaffListResponse,
  AdminStaffResponse,
  AdminProfessionalBody,
  AdminProfessionalResponse,
  AdminProfessionalSavedResponse,
  AdminProfessionalsResponse,
  AdminServiceBody,
  AdminServiceResponse,
  AdminServicesResponse,
  AdminServiceUpdateBody,
  BusinessResponse,
  CreateBookingBody,
  CreateBookingResponse,
  AdminDayResponse,
  AdminBookingResponse,
  AdminCreateBookingBody,
  AdminRescheduleBody,
  FaqResponse,
  LoginBody,
  SessionResponse,
  GalleryResponse,
  ListSlotsResponse,
  ManageBookingResponse,
  ProfessionalsResponse,
  RescheduleBody,
  ServicesResponse,
  AdminTimeOffBody,
  AdminTimeOffCreatedResponse,
  AdminTimeOffListResponse,
  AdminTimeOffPreviewResponse,
  AdminConflictsResponse,
  AdminWeeklyHoursBody,
  AdminWeeklyHoursResponse,
  AdminWeeklyHoursSavedResponse,
  AdminCustomerLookupResponse,
} from '@barbershop/contracts';

import { serverWatch } from './serverWatch';

export const API_URL: string = import.meta.env.VITE_API_URL ?? '/api';

/** Erro vindo da API (ou da falta dela), com o código do contrato para escolher a mensagem. */
export class ApiError extends Error {
  /** Cria o erro com o código e o status HTTP (0 quando não houve resposta). */
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

/**
 * Faz uma chamada à API e devolve o JSON; resposta de erro vira `ApiError` com o código do envelope.
 *
 * @throws ApiError com o código da API, `NETWORK` sem conexão ou `INTERNAL` para resposta inesperada
 */
async function request<T>(
  path: string,
  init: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await serverWatch.track(
      fetch(`${API_URL}${path}`, {
        method: init.method ?? 'GET',
        ...(init.body === undefined
          ? {}
          : { body: JSON.stringify(init.body), headers: { 'content-type': 'application/json' } }),
      }),
    );
  } catch {
    throw new ApiError('NETWORK', 0);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new ApiError(errorCodeOf(body), response.status);
  }
  if (response.status === 204) return null as T;
  return (await response.json()) as T;
}

/** Código de erro do envelope da API, ou INTERNAL. */
function errorCodeOf(body: unknown): string {
  return body &&
    typeof body === 'object' &&
    'error' in body &&
    body.error &&
    typeof body.error === 'object' &&
    'code' in body.error
    ? String(body.error.code)
    : 'INTERNAL';
}

/**
 * Envia a foto pelo painel com o progresso do envio (de 0 a 1).
 *
 * @throws ApiError com o código da API ou `NETWORK` sem conexão
 */
export function uploadImage(
  file: Blob,
  onProgress: (fraction: number) => void = () => {},
): Promise<AdminImageUploadResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    form.append('file', file, 'foto.jpg');
    xhr.open('POST', `${API_URL}/admin/images`);
    xhr.responseType = 'json';
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve(xhr.response as AdminImageUploadResponse);
      else reject(new ApiError(errorCodeOf(xhr.response), xhr.status));
    };
    xhr.onerror = () => reject(new ApiError('NETWORK', 0));
    xhr.send(form);
  });
}

/** Codifica o token para uso seguro no caminho da URL. */
function tokenPath(token: string): string {
  return `/public/bookings/${encodeURIComponent(token)}`;
}

export const api = {
  business: () => request<BusinessResponse>('/public/business'),
  services: () => request<ServicesResponse>('/public/services'),
  professionals: () => request<ProfessionalsResponse>('/public/professionals'),
  gallery: () => request<GalleryResponse>('/public/gallery'),
  faq: () => request<FaqResponse>('/public/faq'),
  slots: (query: { date: string; serviceIds: readonly string[]; professionalId: string }) =>
    request<ListSlotsResponse>(
      `/public/slots?${new URLSearchParams({
        date: query.date,
        serviceIds: query.serviceIds.join(','),
        professionalId: query.professionalId,
      }).toString()}`,
    ),
  createBooking: (body: CreateBookingBody) =>
    request<CreateBookingResponse>('/public/bookings', { method: 'POST', body }),
  booking: (token: string) => request<ManageBookingResponse>(tokenPath(token)),
  cancel: (token: string) =>
    request<ManageBookingResponse>(`${tokenPath(token)}/cancel`, { method: 'POST', body: {} }),
  reschedule: (token: string, body: RescheduleBody) =>
    request<ManageBookingResponse>(`${tokenPath(token)}/reschedule`, { method: 'POST', body }),
  icsUrl: (token: string) => `${API_URL}${tokenPath(token)}/ics`,
  login: (body: LoginBody) => request<SessionResponse>('/admin/auth/login', { method: 'POST', body }),
  logout: () => request<null>('/admin/auth/logout', { method: 'POST', body: {} }),
  me: () => request<SessionResponse>('/admin/auth/me'),
  adminSlots: (query: {
    date: string;
    serviceIds: readonly string[];
    professionalId: string;
    excludeBookingId?: string | undefined;
  }) =>
    request<ListSlotsResponse>(
      `/admin/slots?${new URLSearchParams({
        date: query.date,
        serviceIds: query.serviceIds.join(','),
        professionalId: query.professionalId,
        ...(query.excludeBookingId ? { excludeBookingId: query.excludeBookingId } : {}),
      }).toString()}`,
    ),
  createStaffBooking: (body: AdminCreateBookingBody) =>
    request<AdminBookingResponse>('/admin/bookings', { method: 'POST', body }),
  rescheduleBooking: (id: string, body: AdminRescheduleBody) =>
    request<AdminBookingResponse>(`/admin/bookings/${encodeURIComponent(id)}/reschedule`, {
      method: 'POST',
      body,
    }),
  cancelBooking: (id: string) =>
    request<AdminBookingResponse>(`/admin/bookings/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: {},
    }),
  setBookingStatus: (id: string, status: 'completed' | 'no_show') =>
    request<AdminBookingResponse>(`/admin/bookings/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      body: { status },
    }),
  customerLookup: (phone: string) =>
    request<AdminCustomerLookupResponse>(
      `/admin/customers/lookup?${new URLSearchParams({ phone }).toString()}`,
    ),
  timeOffList: () => request<AdminTimeOffListResponse>('/admin/time-off'),
  timeOffPreview: (body: AdminTimeOffBody) =>
    request<AdminTimeOffPreviewResponse>('/admin/time-off/preview', { method: 'POST', body }),
  createTimeOff: (body: AdminTimeOffBody) =>
    request<AdminTimeOffCreatedResponse>('/admin/time-off', { method: 'POST', body }),
  deleteTimeOff: (id: string) =>
    request<null>(`/admin/time-off/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  hours: (professionalId: string) =>
    request<AdminWeeklyHoursResponse>(`/admin/professionals/${encodeURIComponent(professionalId)}/hours`),
  hoursPreview: (professionalId: string, body: AdminWeeklyHoursBody) =>
    request<AdminConflictsResponse>(
      `/admin/professionals/${encodeURIComponent(professionalId)}/hours/preview`,
      {
        method: 'POST',
        body,
      },
    ),
  saveHours: (professionalId: string, body: AdminWeeklyHoursBody) =>
    request<AdminWeeklyHoursSavedResponse>(
      `/admin/professionals/${encodeURIComponent(professionalId)}/hours`,
      {
        method: 'PUT',
        body,
      },
    ),
  adminServices: () => request<AdminServicesResponse>('/admin/services'),
  createService: (body: AdminServiceBody) =>
    request<AdminServiceResponse>('/admin/services', { method: 'POST', body }),
  updateService: (id: string, body: AdminServiceUpdateBody) =>
    request<AdminServiceResponse>(`/admin/services/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  orderServices: (ids: string[]) => request<null>('/admin/services/order', { method: 'PUT', body: { ids } }),
  staff: () => request<AdminStaffListResponse>('/admin/staff'),
  createStaff: (body: AdminStaffBody) =>
    request<AdminStaffCreatedResponse>('/admin/staff', { method: 'POST', body }),
  resetStaffPassword: (id: string) =>
    request<AdminPasswordResetResponse>(`/admin/staff/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
    }),
  setStaffActive: (id: string, active: boolean) =>
    request<AdminStaffResponse>(`/admin/staff/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: { active },
    }),
  settings: () => request<AdminSettingsResponse>('/admin/settings'),
  saveSettings: (body: AdminSettingsBody) =>
    request<AdminSettingsResponse>('/admin/settings', { method: 'PUT', body }),
  adminFaq: () => request<AdminFaqListResponse>('/admin/faq'),
  createFaq: (body: AdminFaqBody) => request<AdminFaqResponse>('/admin/faq', { method: 'POST', body }),
  updateFaq: (id: string, body: AdminFaqBody) =>
    request<AdminFaqResponse>(`/admin/faq/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteFaq: (id: string) => request<null>(`/admin/faq/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  orderFaq: (ids: string[]) => request<null>('/admin/faq/order', { method: 'PUT', body: { ids } }),
  setProfessionalPhoto: (id: string, imageId: string | null) =>
    request<unknown>(`/admin/professionals/${encodeURIComponent(id)}/photo`, {
      method: 'PUT',
      body: { imageId },
    }),
  setSiteImages: (body: AdminSiteImagesBody) =>
    request<AdminSiteImagesResponse>('/admin/settings/images', { method: 'PUT', body }),
  adminGallery: () => request<AdminGalleryListResponse>('/admin/gallery'),
  createGalleryPhoto: (body: AdminGalleryBody) =>
    request<AdminGalleryPhotoResponse>('/admin/gallery', { method: 'POST', body }),
  updateGalleryPhoto: (id: string, body: AdminGalleryUpdateBody) =>
    request<AdminGalleryPhotoResponse>(`/admin/gallery/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteGalleryPhoto: (id: string) =>
    request<null>(`/admin/gallery/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  orderGallery: (ids: string[]) => request<null>('/admin/gallery/order', { method: 'PUT', body: { ids } }),
  adminProfessionals: () => request<AdminProfessionalsResponse>('/admin/professionals'),
  createProfessional: (body: AdminProfessionalBody) =>
    request<AdminProfessionalResponse>('/admin/professionals', { method: 'POST', body }),
  updateProfessional: (id: string, body: AdminProfessionalBody & { active: boolean }) =>
    request<AdminProfessionalSavedResponse>(`/admin/professionals/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body,
    }),
  deactivationPreview: (id: string) =>
    request<AdminConflictsResponse>(`/admin/professionals/${encodeURIComponent(id)}/deactivate/preview`, {
      method: 'POST',
    }),
  orderProfessionals: (ids: string[]) =>
    request<null>('/admin/professionals/order', { method: 'PUT', body: { ids } }),
  agenda: (date: string) =>
    request<AdminDayResponse>(`/admin/agenda?${new URLSearchParams({ date }).toString()}`),
};
