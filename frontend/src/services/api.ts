import axios from 'axios';
import type {
  ApiResponse,
  PaginatedResponse,
  ExperimentBrief,
  ExperimentDetail,
  ExperimentMeta,
  CompareMetricItem,
  PredictionResponse,
  PredictionHistory,
  HealthStatus,
} from '../types/api';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

// Health
export const getHealth = async (): Promise<ApiResponse<HealthStatus>> => {
  const response = await api.get('/health');
  return response.data;
};

// Experiments
export const getExperiments = async (params?: {
  category?: string;
  architecture?: string;
  data_variant?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResponse<ExperimentBrief>>> => {
  const response = await api.get('/experiments', { params });
  return response.data;
};

export const getExperimentDetail = async (
  experimentId: string
): Promise<ApiResponse<ExperimentDetail>> => {
  const response = await api.get(`/experiments/${experimentId}`);
  return response.data;
};

export const getBestExperiments = async (): Promise<ApiResponse<ExperimentDetail[]>> => {
  const response = await api.get('/experiments/best');
  return response.data;
};

export const getExperimentMeta = async (): Promise<ApiResponse<ExperimentMeta>> => {
  const response = await api.get('/experiments/meta');
  return response.data;
};

export const compareExperiments = async (
  experimentIds: string[]
): Promise<ApiResponse<CompareMetricItem[]>> => {
  const response = await api.post('/experiments/compare', {
    experiment_ids: experimentIds,
  });
  return response.data;
};

// Predictions
export const predictSingle = async (
  experimentId: string,
  image: File
): Promise<ApiResponse<PredictionResponse>> => {
  const formData = new FormData();
  formData.append('image', image);

  const response = await api.post(`/predict/${experimentId}`, formData);
  return response.data;
};

export const predictCompare = async (
  experimentIds: string[],
  image: File
): Promise<ApiResponse<PredictionResponse[]>> => {
  const formData = new FormData();
  formData.append('image', image);
  formData.append('experiment_ids', experimentIds.join(','));

  const response = await api.post('/predict/compare', formData);
  return response.data;
};

// History
export const getPredictionHistory = async (params?: {
  experiment_id?: string;
  start_date?: string;
  end_date?: string;
  page?: number;
  limit?: number;
}): Promise<ApiResponse<PaginatedResponse<PredictionHistory>>> => {
  const response = await api.get('/predictions/', { params });
  return response.data;
};

export const deletePrediction = async (
  predictionId: string
): Promise<ApiResponse<null>> => {
  const response = await api.delete(`/predictions/${predictionId}`);
  return response.data;
};
