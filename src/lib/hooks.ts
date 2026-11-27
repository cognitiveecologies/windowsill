import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from './api.ts';

/** A touch, a circle, or a person changing can move the greenhouse, the person page, and the watering list at once. */
function refreshEverything(client: QueryClient): void {
  void client.invalidateQueries({ queryKey: ['state'] });
  void client.invalidateQueries({ queryKey: ['person'] });
  void client.invalidateQueries({ queryKey: ['watering'] });
}

export function useWindowsillState() {
  return useQuery({ queryKey: ['state'], queryFn: api.state });
}

export function useWatering() {
  return useQuery({ queryKey: ['watering'], queryFn: api.watering });
}

export function usePersonDetail(id: string | undefined) {
  return useQuery({
    queryKey: ['person', id],
    queryFn: () => api.personDetail(id!),
    enabled: Boolean(id),
  });
}

export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: 60_000 });
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: api.settings });
}

export function useCreatePerson() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.createPerson, onSuccess: () => refreshEverything(client) });
}

export function useUpdatePerson() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & Parameters<typeof api.updatePerson>[1]) =>
      api.updatePerson(id, input),
    onSuccess: () => refreshEverything(client),
  });
}

export function useArchivePerson() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.archivePerson, onSuccess: () => refreshEverything(client) });
}

export function useSetDormant() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, until, reason }: { id: string; until: string; reason?: string | null }) =>
      api.setDormant(id, until, reason),
    onSuccess: () => refreshEverything(client),
  });
}

export function useClearDormant() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.clearDormant, onSuccess: () => refreshEverything(client) });
}

export function useCreateCircle() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.createCircle, onSuccess: () => refreshEverything(client) });
}

export function useUpdateCircle() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & Parameters<typeof api.updateCircle>[1]) =>
      api.updateCircle(id, input),
    onSuccess: () => refreshEverything(client),
  });
}

export function useReorderCircles() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.reorderCircles, onSuccess: () => refreshEverything(client) });
}

export function useCreateChannel() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.createChannel,
    onSuccess: () => void client.invalidateQueries({ queryKey: ['state'] }),
  });
}

export function useUpdateChannel() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string } & Parameters<typeof api.updateChannel>[1]) =>
      api.updateChannel(id, input),
    onSuccess: () => refreshEverything(client),
  });
}

export function useLogTouch() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.logTouch, onSuccess: () => refreshEverything(client) });
}

export function useReverseTouch() {
  const client = useQueryClient();
  return useMutation({ mutationFn: api.reverseTouch, onSuccess: () => refreshEverything(client) });
}

export function useUpdateSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: api.updateSettings,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['settings'] });
      refreshEverything(client);
    },
  });
}
