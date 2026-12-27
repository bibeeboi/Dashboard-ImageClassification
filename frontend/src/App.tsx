import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/layout/Layout';
import DashboardPage from './pages/Dashboard/DashboardPage';
import ExperimentDetailPage from './pages/Experiments/ExperimentDetailPage';
import ComparisonPage from './pages/Comparison/ComparisonPage';
import ComparisonHero from './pages/ComparisonHero/ComparisonHero';
import ComparisonTest from './pages/comparisonTest/ComparisonTest';
import Comparisonv2 from './pages/CompariosnV2/Comparisonv2';
import KlaifikiPage from './pages/v3/page';
import ArsitekturPage from './pages/Arsitektur/ArsitekturPage';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="comparison" element={<ComparisonPage />} />
        <Route path="comparisonv2" element={<Comparisonv2 />} />
        <Route path="comparisonv2/hero" element={<ComparisonHero />} />
        <Route path="comparisonv2/test" element={<ComparisonTest />} />
        <Route path="experiments/:experimentId" element={<ExperimentDetailPage />} />
        <Route path="v3" element={<KlaifikiPage />} />
        <Route path="arsitektur" element={<ArsitekturPage />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}

export default App;
