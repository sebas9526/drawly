import type {
  CreateRaffleRequest,
  ListRafflesQuery,
  RegisterLotteryResultRequest,
  RegisterWinnerRequest,
  UpdateRaffleRequest,
} from '@drawly/api-client';
import { fetchAllPages } from '@drawly/api-client';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { QUERY_KEYS } from '@drawly/constants';

import { api } from '@/lib/api';

export function useRaffles(query?: Pick<ListRafflesQuery, 'search'>) {
  return useQuery({
    queryKey: [...QUERY_KEYS.raffles, { search: query?.search ?? null }] as const,
    queryFn: () =>
      fetchAllPages((page, pageSize) =>
        api.raffles.list({ page, page_size: pageSize, search: query?.search }),
      ),
  });
}

export function useRaffle(raffleId: string) {
  return useQuery({
    queryKey: QUERY_KEYS.raffle(raffleId),
    queryFn: () => api.raffles.get(raffleId),
    enabled: raffleId.length > 0,
  });
}

export function useCreateRaffle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateRaffleRequest) => api.raffles.create(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles }),
  });
}

export function useGenerateTickets() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (raffleId: string) => api.raffles.generateTickets(raffleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.ticketsAll });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles });
    },
  });
}

export function usePublishRaffle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (raffleId: string) => api.raffles.publish(raffleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles }),
  });
}

/** A winner attempt can close the raffle and change a ticket's status. */
function invalidateAfterDraw(queryClient: QueryClient, raffleId: string): void {
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles });
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffle(raffleId) });
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tickets(raffleId) });
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffleTicketCounts(raffleId) });
}

export function useRegisterWinner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; payload: RegisterWinnerRequest }) =>
      api.raffles.registerWinner(input.id, input.payload),
    onSuccess: (_data, variables) => invalidateAfterDraw(queryClient, variables.id),
  });
}

/** Lottery raffles: the winner comes from the official result's last digits. */
export function useRegisterLotteryResult() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; payload: RegisterLotteryResultRequest }) =>
      api.raffles.registerLotteryResult(input.id, input.payload),
    onSuccess: (_data, variables) => invalidateAfterDraw(queryClient, variables.id),
  });
}

export function useUpdateRaffle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; payload: UpdateRaffleRequest }) =>
      api.raffles.update(input.id, input.payload),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffle(variables.id) });
    },
  });
}

export function useDeleteRaffle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (raffleId: string) => api.raffles.remove(raffleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles }),
  });
}

/** Prize photo: upload (already resized) or remove. Any raffle status. */
export function useRaffleCover() {
  const queryClient = useQueryClient();
  const refresh = (id: string): void => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffles });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.raffle(id) });
  };
  const upload = useMutation({
    mutationFn: (input: { id: string; image: Blob }) =>
      api.raffles.uploadCover(input.id, input.image),
    onSuccess: (_data, variables) => refresh(variables.id),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.raffles.removeCover(id),
    onSuccess: (_data, id) => refresh(id),
  });
  return { upload, remove };
}
