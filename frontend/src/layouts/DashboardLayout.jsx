import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchRecommendations, approveProposal as approveProposalRequest } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { useResearchWorkflow } from '../hooks/useResearchWorkflow';
import { useDashboardContext } from '../hooks/useDashboardContext';
import { enrichCompany } from '../utils/creditEngine';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import StatusStrip from '../components/dashboard/StatusStrip';
import Toast from '../components/ui/Toast';
import { CardSkeleton } from '../components/ui/Skeleton';

export default function DashboardLayout() {
  const [sector, setSector] = useState('All');
  const [minScore, setMinScore] = useState(50);
  const [alert, setAlert] = useState(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const debouncedSector = useDebounce(sector, 250);
  const debouncedMinScore = useDebounce(minScore, 250);
  const { selectedCompanyId, setSelectedCompanyId } = useDashboardContext();
  const research = useResearchWorkflow();

  const recommendationsQuery = useQuery({
    queryKey: ['recommendations', debouncedSector, debouncedMinScore],
    queryFn: ({ signal }) => fetchRecommendations({ sector: debouncedSector, minOpportunityScore: debouncedMinScore, signal }),
    select: (data) => data.map(enrichCompany),
    staleTime: 20_000,
  });

  const companies = useMemo(() => recommendationsQuery.data || [], [recommendationsQuery.data]);

  useEffect(() => {
    if (!companies.length) {
      setSelectedCompanyId(null);
      return;
    }
    if (!selectedCompanyId || !companies.some((company) => company.id === selectedCompanyId)) {
      setSelectedCompanyId(companies[0].id);
    }
  }, [companies, selectedCompanyId, setSelectedCompanyId]);

  useEffect(() => {
    const syncLayout = () => {
      const width = window.innerWidth;
      setSidebarCollapsed(width >= 1024 && width < 1280);
      if (width >= 1024) setMobileSidebarOpen(false);
    };

    syncLayout();
    window.addEventListener('resize', syncLayout);
    return () => window.removeEventListener('resize', syncLayout);
  }, []);

  const selectedCompany = useMemo(
    () => companies.find((company) => company.id === selectedCompanyId),
    [companies, selectedCompanyId]
  );

  const metrics = useMemo(() => {
    const approved = companies.reduce((total, company) => total + (company.proposals || []).filter((proposal) => proposal.status === 'approved').length, 0);
    const averageScore = companies.length
      ? Math.round(companies.reduce((total, company) => total + company.opportunity_score, 0) / companies.length)
      : 0;
    const creditNeeds = companies.reduce((total, company) => total + (company.creditRecommendations?.length || 0), 0);
    const pending = companies.filter((company) => company.execution_status === 'pending').length;
    return { total: companies.length, approved, averageScore, creditNeeds, pending };
  }, [companies]);

  const approvalMutation = useMutation({
    mutationFn: approveProposalRequest,
    onSuccess: (result) => {
      setAlert({
        type: 'success',
        title: 'Proposal Approved',
        message: result.message,
        details: result.email_hook,
      });
      recommendationsQuery.refetch();
    },
    onError: (error) => {
      setAlert({
        type: 'error',
        title: 'Approval Failed',
        message: error.message,
      });
    },
  });

  const resetFilters = useCallback(() => {
    setSector('All');
    setMinScore(50);
  }, []);

  const context = useMemo(() => ({
    approvalMutation,
    companies,
    metrics,
    minScore,
    recommendationsQuery,
    research,
    resetFilters,
    sector,
    selectedCompany,
    selectedCompanyId,
    setMinScore,
    setSector,
    setSelectedCompanyId,
  }), [
    approvalMutation,
    companies,
    metrics,
    minScore,
    recommendationsQuery,
    research,
    resetFilters,
    sector,
    selectedCompany,
    selectedCompanyId,
    setSelectedCompanyId,
  ]);

  return (
    <div className="h-screen overflow-hidden bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.12),transparent_34rem),linear-gradient(180deg,#f8fafc,#eef3f8)] text-slate-900" style={{ '--sidebar-width': sidebarCollapsed ? '5rem' : '18rem' }}>
      <Sidebar
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="h-screen min-w-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          desktop
        />

        <div className="flex h-screen min-w-0 flex-col overflow-hidden transition-[padding] duration-300 ease-in-out lg:pl-[var(--sidebar-width)]">
          <Navbar
            collapsed={sidebarCollapsed}
            isResearching={research.isResearching}
            onAnalyzeUrl={research.analyzeUrl}
            onOpenMobile={() => setMobileSidebarOpen(true)}
            onToggleSidebar={() => setSidebarCollapsed((value) => !value)}
          />

          <StatusStrip status={research.status || (recommendationsQuery.isFetching ? 'Refreshing data' : '')} />

          <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            <div className="grid w-full min-w-0 flex-1 gap-6 px-6 pt-3 pb-6 lg:px-8 xl:px-10">
              <Suspense fallback={<CardSkeleton />}>
                <Outlet context={context} />
              </Suspense>
            </div>
          </main>
        </div>
      </div>

      <Toast alert={alert} onClose={() => setAlert(null)} />
    </div>
  );
}
