import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  predictSingle,
  predictCompare,
  getPredictionHistory,
  deletePrediction,
} from '../services/api';

export const usePredictSingle = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ experimentId, image }: { experimentId: string; image: File }) =>
      predictSingle(experimentId, image),
    onSuccess: () => {
      // Invalidate history to refresh the list
      queryClient.invalidateQueries({ queryKey: ['predictionHistory'] });
    },
  });
};

export const usePredictCompare = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ experimentIds, image }: { experimentIds: string[]; image: File }) =>
      predictCompare(experimentIds, image),
    onSuccess: () => {
      // Invalidate history to refresh the list
      queryClient.invalidateQueries({ queryKey: ['predictionHistory'] });
    },
  });
};

export const usePredictionHistory = (params?: {
  experiment_id?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: ['predictionHistory', params],
    queryFn: () => getPredictionHistory(params),
  });
};

export const useDeletePrediction = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (predictionId: string) => deletePrediction(predictionId),
    onSuccess: () => {
      // Invalidate history to refresh the list
      queryClient.invalidateQueries({ queryKey: ['predictionHistory'] });
    },
  });
};
