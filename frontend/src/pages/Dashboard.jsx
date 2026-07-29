import { memo, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiSearch } from 'react-icons/fi';
import { HiOutlineOfficeBuilding } from 'react-icons/hi';
import { BuildingOffice2Icon, ClockIcon, DocumentTextIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { KPI_CONFIG } from '../constants/dashboard';
import { useDashboardData } from '../hooks/useDashboardData';
import KpiCard from '../components/dashboard/KpiCard';
import Card from '../components/ui/Card';
import Badge from '../components/ui/Badge';
import ProgressBar from '../components/ui/ProgressBar';
import EmptyState from '../components/EmptyState';
import { formatDateTime, riskTone } from '../utils/formatters';

function Dashboard() {
  const { companies, metrics, research, selectedCompany } = useDashboardData();
  const recentCompanies = companies.slice(0, 4);
  const recentProposals = useMemo(() => companies.flatMap((company) =>
    (company.proposals || []).map((proposal) => ({ ...proposal, company: company.name }))
  ).slice(0, 3), [companies]);
  const creditRecommendations = selectedCompany?.creditRecommendations || [];

  return (
    <div className="grid min-w-0 gap-6">
      <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="grid min-w-0 gap-6">
        <Card className="overflow-hidden border-slate-800/40 bg-gradient-to-br from-[#071B3B] via-slate-900 to-[#123C8D] p-8 text-white shadow-xl shadow-slate-900/20 sm:p-8 lg:p-10">
          <div className="max-w-4xl">
            <p className="text-xs font-semibold uppercase text-blue-200">Welcome</p>
            <h2 className="mt-4 text-3xl font-bold tracking-normal sm:text-4xl">SBI Relationship Manager Desk</h2>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base">Monitor lead quality, credit signals, and proposal activity from one clean command center.</p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/url-research" className="inline-flex items-center gap-2 rounded-xl bg-blue-500 px-4 py-2 text-sm font-semibold text-white no-underline shadow-lg shadow-blue-950/25 transition duration-200 hover:-translate-y-0.5 hover:bg-blue-400 hover:no-underline">
                <FiSearch className="h-4 w-4" />
                Research URL
              </Link>
              <Link to="/sector-research" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white no-underline transition duration-200 hover:-translate-y-0.5 hover:bg-white/10 hover:no-underline">
                <HiOutlineOfficeBuilding className="h-4 w-4" />
                Analyze Sector
              </Link>
            </div>
          </div>
        </Card>

        <div className="grid min-w-0 grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
          {KPI_CONFIG.map((item) => <KpiCard key={item.key} item={item} value={metrics[item.key]} />)}
        </div>
      </motion.section>

      <section className="grid min-w-0 gap-6 xl:grid-cols-3">
        <Card className="min-w-0 p-6 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase text-blue-700">Recent</p>
              <h2 className="text-lg font-bold text-slate-950">Companies</h2>
            </div>
            <Link to="/companies" className="shrink-0 text-sm font-semibold text-blue-700 no-underline transition hover:text-blue-800 hover:no-underline">View all</Link>
          </div>
          {recentCompanies.length ? (
            <div className="grid gap-4">
              {recentCompanies.map((company) => (
                <div key={company.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 transition duration-200 hover:-translate-y-1 hover:shadow-xl">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-950">{company.name}</p>
                      <p className="text-sm text-slate-500">{company.sector} - {company.primaryCreditNeed}</p>
                    </div>
                    <Badge tone={riskTone(company.risk_state?.level)}>{company.risk_state?.level || 'Low'}</Badge>
                  </div>
                  <div className="mt-4"><ProgressBar value={company.opportunity_score} /></div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              compact
              icon={BuildingOffice2Icon}
              title="No Companies Yet"
              message="Run sector research or analyze a company URL to populate your lead pipeline."
              actionLabel="Research URL"
              actionTo="/url-research"
            />
          )}
        </Card>

        <Card className="min-w-0 p-6 self-start w-full">
          <p className="text-xs font-semibold uppercase text-blue-700">Recent</p>
          <h2 className="text-lg font-bold text-slate-950">Activity</h2>
          <div className="mt-4">
            {research.history.length > 0 ? (
              <div className="flex flex-col gap-4 max-h-[320px] overflow-y-auto pr-2">
                {research.history.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3 transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
                    <p className="truncate text-sm font-bold text-slate-900">{item.source}</p>
                    <p className="text-xs text-slate-500">{item.sector} - {formatDateTime(item.timestamp)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                icon={ClockIcon}
                title="No Activity Yet"
                message="Start URL or sector research to see your latest AI research events here."
                actionLabel="Start Research"
                actionTo="/url-research"
              />
            )}
          </div>
        </Card>
      </section>

      <section className="grid min-w-0 gap-6 xl:grid-cols-3">
        <Card className="min-w-0 p-6">
          <p className="text-xs font-semibold uppercase text-blue-700">Credit Signals</p>
          <h2 className="text-lg font-bold text-slate-950">Recent Needs</h2>
          <div className="mt-4">
            {creditRecommendations.length ? (
              <div className="flex flex-wrap gap-2">
                {creditRecommendations.map((need) => <Badge key={need.product} tone={riskTone(need.risk)}>{need.product}</Badge>)}
              </div>
            ) : (
              <EmptyState
                compact
                icon={SparklesIcon}
                title="No Credit Signals"
                message="Select or research a company to surface AI-ranked banking needs."
                actionLabel="View Companies"
                actionTo="/companies"
              />
            )}
          </div>
        </Card>
        <Card className="min-w-0 p-6 xl:col-span-2">
          <p className="text-xs font-semibold uppercase text-blue-700">Proposals</p>
          <h2 className="text-lg font-bold text-slate-950">Recent Proposals</h2>
          <div className="mt-4">
            {recentProposals.length ? (
              <div className="grid gap-4">
                {recentProposals.map((proposal) => (
                  <div key={proposal.id} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 transition duration-200 hover:-translate-y-1 hover:shadow-xl">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{proposal.company}</p>
                      <p className="line-clamp-1 text-xs text-slate-500">{proposal.proposal_summary}</p>
                    </div>
                    <Badge tone={proposal.status === 'approved' ? 'success' : 'warning'}>{proposal.status === 'approved' ? 'Approved' : 'Pending'}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                compact
                icon={DocumentTextIcon}
                title="No Proposals Yet"
                message="Choose a company and generate a proposal to start tracking outreach."
                actionLabel="Open Companies"
                actionTo="/companies"
              />
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}

export default memo(Dashboard);