// API Response Types

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: string[];
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
}

// Experiment Types

export interface ExperimentBrief {
  experiment_id: string;
  model_name: string;
  model_category: string;
  architecture: string;
  data_variant: string;
  accuracy: number | null;
  f1_score: number | null;
  available: boolean;
}

export interface ClassMetrics {
  precision: number | null;
  recall: number | null;
  f1: number | null;
  support: number | null;
}

export interface AvgMetrics {
  precision: number | null;
  recall: number | null;
  f1: number | null;
}

export interface ExperimentDetail {
  experiment_id: string;
  model_name: string;
  model_category: string;
  architecture: string;
  data_variant: string;
  model_format: string | null;
  input_size: number | null;
  class_names: string[];
  metrics_source: string | null;
  metrics_mismatch: boolean | null;
  test_accuracy: number | null;
  val_accuracy: number | null;
  best_epoch: number | null;
  classes: Record<string, ClassMetrics>;
  macro_avg: AvgMetrics | null;
  weighted_avg: AvgMetrics | null;
  confusion_matrix: number[][] | null;
  training_time_seconds: number | null;
  training_loss: number | null;
  validation_loss: number | null;
  checkpoint_test_accuracy: number | null;
  report_reference: Record<string, number> | null;
  lora_config: Record<string, any> | null;
  available: boolean;
}

export interface CompareMetricItem {
  experiment_id: string;
  model_name: string;
  category: string;
  architecture: string;
  data_variant: string;
  test_accuracy: number | null;
  val_accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1_score: number | null;
  confusion_matrix: number[][] | null;
}

export interface DatasetInfo {
  name: string;
  n_train: number | null;
  n_val: number | null;
  n_test: number | null;
  classes: string[];
  class_labels: Record<string, string>;
}

export interface ExperimentMeta {
  dataset: DatasetInfo;
  augmentation: Record<string, string>;
}

// Prediction Types

export interface PredictionResponse {
  prediction_id: string;
  experiment_id: string;
  model_name: string;
  predicted_label: string;
  confidence: number | null;
  inference_time_ms: number;
  image_hash: string | null;
  status: 'success' | 'error';
  error_message: string | null;
}

export interface PredictionHistory {
  prediction_id: string;
  experiment_id: string;
  model_name: string;
  predicted_label: string;
  confidence: number | null;
  inference_time_ms: number;
  status: string;
  created_at: string;
}

// Health Types

export interface HealthStatus {
  status: string;
  database: string;
  model_registry: string;
  total_models: number;
}
