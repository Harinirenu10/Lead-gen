import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import { CardSkeleton } from './components/ui/Skeleton';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const UrlResearch = lazy(() => import('./pages/UrlResearch'));
const SectorResearch = lazy(() => import('./pages/SectorResearch'));
const Companies = lazy(() => import('./pages/Companies'));
const DataSources = lazy(() => import('./pages/DataSources'));
const ResearchHistory = lazy(() => import('./pages/ResearchHistory'));
const SourceRegistry = lazy(() => import('./pages/SourceRegistry'));

export default function RouterApp() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route index element={<Suspense fallback={<CardSkeleton />}><Dashboard /></Suspense>} />
          <Route path="url-research" element={<Suspense fallback={<CardSkeleton />}><UrlResearch /></Suspense>} />
          <Route path="sector-research" element={<Suspense fallback={<CardSkeleton />}><SectorResearch /></Suspense>} />
          <Route path="companies" element={<Suspense fallback={<CardSkeleton />}><Companies /></Suspense>} />
          <Route path="data-sources" element={<Suspense fallback={<CardSkeleton />}><DataSources /></Suspense>} />
          <Route path="research-history" element={<Suspense fallback={<CardSkeleton />}><ResearchHistory /></Suspense>} />
          <Route path="source-registry" element={<Suspense fallback={<CardSkeleton />}><SourceRegistry /></Suspense>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}