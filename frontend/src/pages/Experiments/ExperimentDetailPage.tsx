import { useParams, useNavigate } from 'react-router-dom';
import { useExperimentDetail } from '../../hooks/useExperiments';
import { formatClassLabel } from '../../utils/classLabels';

export default function ExperimentDetailPage() {
  const { experimentId } = useParams<{ experimentId: string }>();
  const navigate = useNavigate();
  const { data, isLoading, error } = useExperimentDetail(experimentId || '');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500 mx-auto"></div>
          <p className="mt-4 text-text-secondary">Loading experiment details...</p>
        </div>
      </div>
    );
  }

  if (error || !data?.data) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-600 font-medium">Error loading experiment</p>
          <p className="text-text-secondary mt-2">Experiment not found or backend error</p>
          <button
            onClick={() => navigate('/dashboard')}
            className="mt-4 px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const exp = data.data;

  return (
    <div className="space-y-6">
      {/* Back Button */}
      <button
        onClick={() => navigate('/dashboard')}
        className="text-primary-600 hover:text-primary-700 transition-colors text-sm font-medium"
      >
        &larr; Back to Dashboard
      </button>

      {/* Header */}
      <div className="bg-surface rounded-lg border border-border p-6">
        <h1 className="text-3xl font-bold text-text-primary">{exp.experiment_id}</h1>
        <p className="text-text-secondary mt-2">{exp.model_name}</p>
        <div className="flex flex-wrap items-center gap-3 mt-4">
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-primary-100 text-primary-700">
            {exp.model_category}
          </span>
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-primary-50 text-primary-700">
            {exp.architecture}
          </span>
          <span className="px-3 py-1 rounded-full text-sm font-medium bg-background text-text-secondary border border-border">
            {exp.data_variant}
          </span>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface rounded-lg border border-border p-6">
          <p className="text-sm text-text-secondary font-medium">Test Accuracy</p>
          <p className="text-3xl font-bold text-text-primary mt-2">
            {exp.test_accuracy !== null ? `${(exp.test_accuracy * 100).toFixed(2)}%` : 'N/A'}
          </p>
        </div>

        <div className="bg-surface rounded-lg border border-border p-6">
          <p className="text-sm text-text-secondary font-medium">Val Accuracy</p>
          <p className="text-3xl font-bold text-text-primary mt-2">
            {exp.val_accuracy !== null ? `${(exp.val_accuracy * 100).toFixed(2)}%` : 'N/A'}
          </p>
        </div>

        <div className="bg-surface rounded-lg border border-border p-6">
          <p className="text-sm text-text-secondary font-medium">Macro F1-Score</p>
          <p className="text-3xl font-bold text-text-primary mt-2">
            {exp.macro_avg?.f1 !== null && exp.macro_avg?.f1 !== undefined
              ? `${(exp.macro_avg.f1 * 100).toFixed(2)}%`
              : 'N/A'}
          </p>
        </div>
      </div>

      {/* Classification Report */}
      {exp.classes && Object.keys(exp.classes).length > 0 && (
        <div className="bg-surface rounded-lg border border-border p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">Classification Report</h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-background border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-secondary">Class</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-secondary">Precision</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-secondary">Recall</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-secondary">F1-Score</th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-text-secondary">Support</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {Object.entries(exp.classes).map(([className, metrics]) => (
                  <tr key={className} className="hover:bg-background transition-colors">
                    <td className="px-4 py-3 font-medium text-text-primary">{formatClassLabel(className)}</td>
                    <td className="px-4 py-3 text-text-primary">
                      {metrics.precision !== null ? `${(metrics.precision * 100).toFixed(2)}%` : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-text-primary">
                      {metrics.recall !== null ? `${(metrics.recall * 100).toFixed(2)}%` : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-text-primary">
                      {metrics.f1 !== null ? `${(metrics.f1 * 100).toFixed(2)}%` : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-text-primary">{metrics.support || 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confusion Matrix */}
      {exp.confusion_matrix && exp.confusion_matrix.length === 2 && (
        <div className="bg-surface rounded-lg border border-border p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">Confusion Matrix</h3>
          <div className="flex justify-center">
            <div className="grid grid-cols-2 gap-2 max-w-md w-full">
              {/* Header */}
              <div className="text-center text-sm font-medium text-text-secondary">
                Predicted {formatClassLabel('0')}
              </div>
              <div className="text-center text-sm font-medium text-text-secondary">
                Predicted {formatClassLabel('1')}
              </div>

              {/* Row 0 */}
              <div className="bg-primary-100 rounded-lg p-6 text-center">
                <div className="text-2xl font-bold text-primary-700">{exp.confusion_matrix[0][0]}</div>
                <div className="text-xs text-primary-600 mt-1">True {formatClassLabel('0')} (TN)</div>
              </div>
              <div className="bg-red-50 rounded-lg p-6 text-center">
                <div className="text-2xl font-bold text-red-700">{exp.confusion_matrix[0][1]}</div>
                <div className="text-xs text-red-600 mt-1">True {formatClassLabel('0')} (FP)</div>
              </div>

              {/* Row 1 */}
              <div className="bg-red-50 rounded-lg p-6 text-center">
                <div className="text-2xl font-bold text-red-700">{exp.confusion_matrix[1][0]}</div>
                <div className="text-xs text-red-600 mt-1">True {formatClassLabel('1')} (FN)</div>
              </div>
              <div className="bg-primary-100 rounded-lg p-6 text-center">
                <div className="text-2xl font-bold text-primary-700">{exp.confusion_matrix[1][1]}</div>
                <div className="text-xs text-primary-600 mt-1">True {formatClassLabel('1')} (TP)</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Additional Info */}
      <div className="bg-surface rounded-lg border border-border p-6">
        <h3 className="text-lg font-semibold text-text-primary mb-4">Additional Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-text-secondary">Model Format</p>
            <p className="text-text-primary font-medium">{exp.model_format || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-text-secondary">Input Size</p>
            <p className="text-text-primary font-medium">
              {exp.input_size ? `${exp.input_size}x${exp.input_size}` : 'N/A'}
            </p>
          </div>
          <div>
            <p className="text-sm text-text-secondary">Best Epoch</p>
            <p className="text-text-primary font-medium">{exp.best_epoch || 'N/A'}</p>
          </div>
          <div>
            <p className="text-sm text-text-secondary">Metrics Source</p>
            <p className="text-text-primary font-medium">{exp.metrics_source || 'N/A'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
