import { useQuery } from '@tanstack/react-query';
import {
  getExperiments,
  getExperimentDetail,
  getBestExperiments,
  getExperimentMeta,
  compareExperiments,
  getHealth,
} from '../services/api';

export const useHealth = () => {
  return useQuery({
    queryKey: ['health'],
    queryFn: getHealth,
    refetchInterval: 30000, // Refetch every 30 seconds
  });
};

export const useExperiments = (params?: {
  category?: string;
  architecture?: string;
  data_variant?: string;
  search?: string;
  page?: number;
  limit?: number;
}) => {
  return useQuery({
    queryKey: ['experiments', params],
    queryFn: () => getExperiments(params),
  });
};

export const useExperimentDetail = (experimentId: string) => {
  return useQuery({
    queryKey: ['experiment', experimentId],
    queryFn: () => getExperimentDetail(experimentId),
    enabled: !!experimentId,
  });
};

export const useBestExperiments = () => {
  return useQuery({
    queryKey: ['experiments', 'best'],
    queryFn: getBestExperiments,
  });
};

export const useExperimentMeta = () => {
  return useQuery({
    queryKey: ['experiments', 'meta'],
    queryFn: getExperimentMeta,
  });
};

export const useCompareExperiments = (experimentIds: string[]) => {
  return useQuery({
    queryKey: ['compare', experimentIds],
    queryFn: () => compareExperiments(experimentIds),
    enabled: experimentIds.length >= 2,
  });
};
