import type {
  Channel, Circle, GardenSummary, Person, Species, TouchEvent, WindowsillState,
} from '../../shared/types.ts';

export interface PersonDetail {
  person: WindowsillState['circles'][number]['people'][number];
  events: TouchEvent[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, {
    headers: { 'content-type': 'application/json' },
    ...init,
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error((detail as { error?: string }).error ?? `Request failed (${response.status})`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

const post = <T>(path: string, body?: unknown) =>
  request<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

const patch = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

export const api = {
  state: () => request<WindowsillState>('/state'),

  watering: () => request<WindowsillState['circles'][number]['people']>('/watering'),

  personDetail: (id: string) => request<PersonDetail>(`/people/${id}`),

  createPerson: (input: {
    circleId: string; name: string; species?: Species;
    windowDaysOverride?: number | null; targetPointsOverride?: number | null; pottedAt?: string;
  }) => post<Person>('/people', input),

  updatePerson: (
    id: string,
    input: Partial<{
      circleId: string; name: string; species: Species;
      windowDaysOverride: number | null; targetPointsOverride: number | null;
    }>,
  ) => patch<Person>(`/people/${id}`, input),

  archivePerson: (id: string) => request<Person>(`/people/${id}`, { method: 'DELETE' }),

  setDormant: (id: string, until: string, reason?: string | null) =>
    post<Person>(`/people/${id}/dormant`, { until, reason }),

  clearDormant: (id: string) => request<Person>(`/people/${id}/dormant`, { method: 'DELETE' }),

  createCircle: (input: {
    name: string; blurb?: string | null; windowDays: number; targetPoints: number; halfWidth?: boolean;
  }) => post<Circle>('/circles', input),

  updateCircle: (
    id: string,
    input: Partial<{ name: string; blurb: string | null; windowDays: number; targetPoints: number; halfWidth: boolean }>,
  ) => patch<Circle>(`/circles/${id}`, input),

  reorderCircles: (orderedIds: string[]) => post<Circle[]>('/circles/reorder', { orderedIds }),

  createChannel: (input: { label: string; glyph?: string; points: number }) =>
    post<Channel>('/channels', input),

  updateChannel: (
    id: string,
    input: Partial<{ label: string; glyph: string; points: number; active: boolean }>,
  ) => patch<Channel>(`/channels/${id}`, input),

  logTouch: (input: { personId: string; channelId: string; occurredAt?: string }) =>
    post<TouchEvent>('/touches', input),

  reverseTouch: (seq: number) => post<TouchEvent>(`/touches/${seq}/reverse`),

  settings: () => request<Record<string, string>>('/settings'),
  updateSettings: (values: Record<string, string>) =>
    patch<Record<string, string>>('/settings', values),

  health: () => request<{ ok: boolean }>('/health'),

  gardenSummary: () => request<GardenSummary>('/garden/summary'),

};
