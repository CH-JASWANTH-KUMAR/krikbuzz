"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import type {
  AskMatchRequest,
  SendChatRequest,
  SubmitPredictionRequest,
} from "@/lib/api/contracts";
import { IS_DEMO_MODE } from "@/lib/config";

export function useMatches() {
  return useQuery({
    queryKey: ["matches"],
    queryFn: () => apiClient.getMatches(),
    enabled: !IS_DEMO_MODE,
    staleTime: 10_000,
  });
}

export function useMatchBalls(matchId: string, since = 0) {
  return useQuery({
    queryKey: ["match-balls", matchId, since],
    queryFn: () => apiClient.getMatchBalls(matchId, since),
    enabled: !IS_DEMO_MODE && Boolean(matchId),
    staleTime: 5_000,
  });
}

export function useLeaderboard(matchId: string) {
  return useQuery({
    queryKey: ["leaderboard", matchId],
    queryFn: () => apiClient.getLeaderboard(matchId),
    enabled: !IS_DEMO_MODE && Boolean(matchId),
    staleTime: 10_000,
  });
}

export function useChatHistory(matchId: string) {
  return useQuery({
    queryKey: ["chat", matchId],
    queryFn: () => apiClient.getChatHistory(matchId),
    enabled: !IS_DEMO_MODE && Boolean(matchId),
    staleTime: 5_000,
  });
}

export function useMyPredictions(matchId: string, token: string | null) {
  return useQuery({
    queryKey: ["my-predictions", matchId],
    queryFn: () => {
      if (!token) throw new Error("Authentication required.");
      return apiClient.getMyPredictions(matchId, token);
    },
    enabled: !IS_DEMO_MODE && Boolean(matchId) && Boolean(token),
    staleTime: 5_000,
  });
}

export function useSubmitPrediction(matchId: string, token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitPredictionRequest) => {
      if (!token) throw new Error("Please sign in to submit a prediction.");
      return apiClient.submitPrediction(matchId, body, token);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["my-predictions", matchId] });
      void queryClient.invalidateQueries({ queryKey: ["leaderboard", matchId] });
    },
  });
}

export function useSendChat(matchId: string, token: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SendChatRequest) => {
      if (!token) throw new Error("Please sign in to post in Fan Zone.");
      return apiClient.sendChat(matchId, body, token);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["chat", matchId] });
    },
  });
}

export function useAskMatch(matchId: string) {
  return useMutation({
    mutationFn: (body: AskMatchRequest) => apiClient.askMatch(matchId, body),
  });
}
