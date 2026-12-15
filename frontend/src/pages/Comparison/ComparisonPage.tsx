import { useRef, useState } from 'react';
import { useBestExperiments } from '../../hooks/useExperiments';
import { usePredictSingle, usePredictCompare } from '../../hooks/usePredictions';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { PredictionResponse } from '../../types/api';
import { formatClassLabel } from '../../utils/classLabels';

const pct = (value: number | null | undefined, digits = 2): string =>
  value === null || value === undefined ? 'N/A' : `${(value * 100).toFixed(digits)}%`;

export default function ComparisonPage() {
  const { data: bestData, isLoading } = useBestExperiments();
  const models = bestData?.data ?? [];

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<PredictionResponse[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const predictSingle = usePredictSingle();
  const predictCompare = usePredictCompare();

  // All best models are selected by default: track the ones explicitly removed.
  const selectedIds = models
    .filter((m) => !deselected.has(m.experiment_id))
    .map((m) => m.experiment_id);

  const chartData = models.map((m) => ({
    name: m.model_category,
    accuracy: m.test_accuracy !== null ? m.test_accuracy * 100 : 0,
    f1: m.macro_avg?.f1 !== null && m.macro_avg?.f1 !== undefined ? m.macro_avg.f1 * 100 : 0,
  }));

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }
    setSelectedFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  const clearFile = () => {
    setSelectedFile(null);
    setPreview(null);
    setResults([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const toggleModel = (id: string) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    setDeselected(
      selectedIds.length === models.length
        ? new Set(models.map((m) => m.experiment_id))
        : new Set()
    );
  };

  const handlePredict = async () => {
    if (!selectedFile || selectedIds.length === 0) return;
    setResults([]);
    try {
      if (selectedIds.length > 1) {
        const response = await predictCompare.mutateAsync({
          experimentIds: selectedIds,
          image: selectedFile,
        });
        setResults(response.data);
      } else {
        const response = await predictSingle.mutateAsync({
          experimentId: selectedIds[0],
          image: selectedFile,
        });
        setResults([response.data]);
      }
    } catch (error) {
      console.error('Prediction failed:', error);
    }
  };

  const isPredicting = predictSingle.isPending || predictCompare.isPending;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Comparison</h1>
        <p className="text-text-secondary mt-1">
          Compare the best model from each approach and run live predictions
        </p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
        </div>
      ) : (
        <>
          {/* Comparison Table */}
          <div className="bg-surface rounded-lg border border-border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-background border-b border-border">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Model
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Approach
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Architecture
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Variant
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Accuracy
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Precision
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      Recall
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                      F1
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {models.map((m) => (
                    <tr key={m.experiment_id} className="hover:bg-background transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-medium text-text-primary">{m.model_name}</div>
                        <div className="text-sm text-text-muted">{m.experiment_id}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary-100 text-primary-700">
                          {m.model_category}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-text-primary">{m.architecture}</td>
                      <td className="px-6 py-4 text-text-primary">{m.data_variant}</td>
                      <td className="px-6 py-4 font-medium text-text-primary">{pct(m.test_accuracy)}</td>
                      <td className="px-6 py-4 text-text-primary">{pct(m.macro_avg?.precision)}</td>
                      <td className="px-6 py-4 text-text-primary">{pct(m.macro_avg?.recall)}</td>
                      <td className="px-6 py-4 text-text-primary">{pct(m.macro_avg?.f1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface rounded-lg border border-border p-6">
              <h3 className="text-lg font-semibold text-text-primary mb-4">Accuracy Comparison</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" stroke="#6b7280" tick={{ fontSize: 12 }} />
                  <YAxis stroke="#6b7280" domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="accuracy" fill="#2563eb" name="Accuracy (%)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="bg-surface rounded-lg border border-border p-6">
              <h3 className="text-lg font-semibold text-text-primary mb-4">F1-Score Comparison</h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis dataKey="name" stroke="#6b7280" tick={{ fontSize: 12 }} />
                  <YAxis stroke="#6b7280" domain={[0, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                    }}
                  />
                  <Legend />
                  <Bar dataKey="f1" fill="#60a5fa" name="F1-Score (%)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Live Prediction */}
          <div className="bg-surface rounded-lg border border-border p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">Live Prediction</h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Upload + model selection */}
              <div className="space-y-4">
                {!preview ? (
                  <div
                    onDrop={handleDrop}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragActive(true);
                    }}
                    onDragLeave={() => setIsDragActive(false)}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-all ${
                      isDragActive
                        ? 'border-primary-400 bg-primary-50'
                        : 'border-border hover:border-primary-300 hover:bg-primary-50'
                    }`}
                  >
                    <p className="text-text-primary font-medium mb-2">
                      Drop your image here or click to browse
                    </p>
                    <p className="text-text-muted text-sm">Supports JPG, PNG (max 10MB)</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/jpg"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileSelect(file);
                      }}
                      className="hidden"
                    />
                  </div>
                ) : (
                  <div className="relative">
                    <img
                      src={preview}
                      alt="Preview"
                      className="w-full h-56 object-contain rounded-lg bg-background"
                    />
                    <button
                      onClick={clearFile}
                      className="absolute top-2 right-2 px-2 py-1 rounded-md bg-surface shadow-md text-sm text-text-primary hover:bg-background transition-colors"
                    >
                      Remove
                    </button>
                    <div className="mt-2 text-sm text-text-secondary">
                      <p className="font-medium">{selectedFile?.name}</p>
                      <p>{((selectedFile?.size || 0) / 1024).toFixed(2)} KB</p>
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-text-primary">Models</span>
                    <button
                      onClick={toggleAll}
                      className="text-sm text-primary-600 hover:text-primary-700 transition-colors"
                    >
                      {selectedIds.length === models.length ? 'Clear all' : 'Select all'}
                    </button>
                  </div>
                  <div className="space-y-2">
                    {models.map((m) => {
                      const isSelected = selectedIds.includes(m.experiment_id);
                      return (
                        <label
                          key={m.experiment_id}
                          className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? 'border-primary-400 bg-primary-50'
                              : 'border-border bg-surface hover:border-primary-300 hover:bg-primary-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleModel(m.experiment_id)}
                            className="h-4 w-4 accent-primary-600"
                          />
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm font-medium text-text-primary truncate">
                              {m.model_name}
                            </span>
                            <span className="block text-xs text-text-muted">
                              {m.model_category} • {m.data_variant}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button
                  onClick={handlePredict}
                  disabled={!selectedFile || selectedIds.length === 0 || isPredicting}
                  className={`w-full px-6 py-3 rounded-lg font-medium transition-all ${
                    !selectedFile || selectedIds.length === 0 || isPredicting
                      ? 'bg-border text-text-muted cursor-not-allowed'
                      : 'bg-primary-600 text-white hover:bg-primary-700 shadow-md hover:shadow-lg'
                  }`}
                >
                  {isPredicting ? 'Running Prediction...' : 'Run Prediction'}
                </button>
              </div>

              {/* Results */}
              <div>
                <h4 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-3">
                  Prediction Results
                </h4>
                {results.length === 0 ? (
                  <div className="flex items-center justify-center h-56 border border-dashed border-border rounded-lg">
                    <p className="text-text-secondary text-sm text-center px-4">
                      Upload an image and run prediction to see results
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {results.map((result, index) => (
                      <div
                        key={`${result.experiment_id}-${index}`}
                        className={`rounded-lg border p-4 ${
                          result.status === 'success'
                            ? 'border-primary-200 bg-primary-50'
                            : 'border-red-200 bg-red-50'
                        }`}
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div className="min-w-0">
                            <p className="font-semibold text-text-primary truncate">
                              {result.experiment_id}
                            </p>
                            <p className="text-sm text-text-secondary truncate">{result.model_name}</p>
                          </div>
                          <span
                            className={`text-xs font-medium px-2 py-1 rounded-full ${
                              result.status === 'success'
                                ? 'bg-primary-100 text-primary-700'
                                : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {result.status}
                          </span>
                        </div>

                        {result.status === 'success' ? (
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-text-secondary">Label</span>
                              <span className="font-bold text-text-primary">
                                {formatClassLabel(result.predicted_label)}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-text-secondary">Confidence</span>
                              <span className="font-medium text-text-primary">
                                {result.confidence !== null
                                  ? `${(result.confidence * 100).toFixed(2)}%`
                                  : 'N/A'}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-text-secondary">Inference time</span>
                              <span className="font-medium text-text-primary">
                                {result.inference_time_ms.toFixed(2)} ms
                              </span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-red-700">{result.error_message}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
