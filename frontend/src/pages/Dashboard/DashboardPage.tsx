import { useNavigate } from 'react-router-dom';
import { useBestExperiments, useExperimentMeta } from '../../hooks/useExperiments';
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

const pct = (value: number | null | undefined, digits = 2): string =>
  value === null || value === undefined ? 'N/A' : `${(value * 100).toFixed(digits)}%`;

export default function DashboardPage() {
  const navigate = useNavigate();
  const { data: bestData, isLoading, error } = useBestExperiments();
  const { data: metaData } = useExperimentMeta();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-text-secondary">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error || !bestData?.data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 font-medium">Error loading dashboard</p>
          <p className="text-text-secondary mt-2">Please check backend connection</p>
        </div>
      </div>
    );
  }

  const models = bestData.data;
  const dataset = metaData?.data?.dataset;
  const augmentation = metaData?.data?.augmentation ?? {};

  const chartData = models.map((m) => ({
    name: m.model_category,
    accuracy: m.test_accuracy !== null ? m.test_accuracy * 100 : 0,
    f1: m.macro_avg?.f1 !== null && m.macro_avg?.f1 !== undefined ? m.macro_avg.f1 * 100 : 0,
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">Best Model per Approach</h1>
        <p className="text-text-secondary mt-1">
          One best-performing model for each of the four approaches
        </p>
      </div>

      {/* Dataset & Augmentation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-surface rounded-lg border border-border p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">Dataset</h3>
          {dataset ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-text-secondary">Name</span>
                <span className="text-text-primary font-medium text-right">{dataset.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Classes</span>
                <span className="text-text-primary font-medium">
                  {dataset.classes.join(', ')} ({dataset.class_labels?.['0'] ?? 'Real'} /{' '}
                  {dataset.class_labels?.['1'] ?? 'Generated'})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Train / Val</span>
                <span className="text-text-primary font-medium">
                  {dataset.n_train ?? 'N/A'} / {dataset.n_val ?? 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Test samples</span>
                <span className="text-text-primary font-medium">{dataset.n_test ?? 'N/A'}</span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-text-secondary">Dataset info unavailable.</p>
          )}
        </div>

        <div className="bg-surface rounded-lg border border-border p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">Augmentation Variants</h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(augmentation).map(([variant, description]) => (
              <span
                key={variant}
                title={description}
                className="px-3 py-1.5 rounded-full text-sm font-medium bg-primary-50 text-primary-700 border border-primary-100"
              >
                {variant}
              </span>
            ))}
            {Object.keys(augmentation).length === 0 && (
              <p className="text-sm text-text-secondary">Augmentation info unavailable.</p>
            )}
          </div>
        </div>
      </div>

      {/* Model Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {models.map((model) => (
          <div
            key={model.experiment_id}
            className="bg-surface rounded-lg border border-border p-6 flex flex-col"
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-primary-600">
              {model.model_category}
            </span>
            <h3 className="text-lg font-bold text-text-primary mt-2">{model.model_name}</h3>
            <p className="text-sm text-text-muted mt-1">{model.experiment_id}</p>

            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-text-secondary">Accuracy</span>
                <span className="font-semibold text-text-primary">{pct(model.test_accuracy)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">F1 (macro)</span>
                <span className="font-semibold text-text-primary">{pct(model.macro_avg?.f1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Variant</span>
                <span className="font-medium text-text-primary">{model.data_variant}</span>
              </div>
            </div>

            <button
              onClick={() => navigate(`/experiments/${model.experiment_id}`)}
              className="mt-5 w-full px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-medium hover:bg-primary-700 transition-colors"
            >
              Detail
            </button>
          </div>
        ))}
      </div>

      {/* Overview Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface rounded-lg border border-border p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">Accuracy Comparison</h3>
          <ResponsiveContainer width="100%" height={300}>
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
          <ResponsiveContainer width="100%" height={300}>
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

      {/* Classification Report */}
      <div className="bg-surface rounded-lg border border-border overflow-hidden">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="text-lg font-semibold text-text-primary">Classification Report</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-background border-b border-border">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Model
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Precision (macro)
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Recall (macro)
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  F1 (macro)
                </th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-text-secondary uppercase tracking-wider">
                  Accuracy
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {models.map((model) => (
                <tr key={model.experiment_id} className="hover:bg-background transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-medium text-text-primary">{model.model_name}</div>
                    <div className="text-sm text-text-muted">{model.experiment_id}</div>
                  </td>
                  <td className="px-6 py-4 text-text-primary">{pct(model.macro_avg?.precision)}</td>
                  <td className="px-6 py-4 text-text-primary">{pct(model.macro_avg?.recall)}</td>
                  <td className="px-6 py-4 text-text-primary">{pct(model.macro_avg?.f1)}</td>
                  <td className="px-6 py-4 font-medium text-text-primary">{pct(model.test_accuracy)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
