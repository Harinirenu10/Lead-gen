import { memo, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Bars3Icon,
  BellIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import UrlResearchForm from './dashboard/UrlResearchForm';

const labels = {
  '/': 'Dashboard',
  '/url-research': 'URL Research',
  '/sector-research': 'Sector Research',
  '/companies': 'Companies',
  '/data-sources': 'Data Sources',
  '/research-history': 'Research History',
  '/source-registry': 'Source Registry',
  '/settings': 'Settings',
};

function Navbar({ collapsed, isResearching, onAnalyzeUrl, onOpenMobile, onToggleSidebar }) {
  const location = useLocation();
  const date = useMemo(() => {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
    }).format(new Date());
  }, []);
  const pageLabel = labels[location.pathname] || 'Dashboard';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 px-4 py-2 shadow-sm backdrop-blur-xl sm:px-5 lg:px-6 xl:px-8">
      <div className="flex w-full flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 lg:hidden"
            onClick={onOpenMobile}
            aria-label="Open sidebar"
          >
            <Bars3Icon className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="hidden h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 lg:grid"
            onClick={onToggleSidebar}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRightIcon className="h-4 w-4" /> : <ChevronLeftIcon className="h-4 w-4" />}
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-950 sm:text-xl">{pageLabel}</h1>
          </div>
        </div>

        <div className="flex flex-row items-center gap-4 w-full md:w-auto justify-between md:justify-end">
          <UrlResearchForm disabled={isResearching} onSubmit={onAnalyzeUrl} />
          <div className="flex items-center gap-4">
            <span className="flex h-9 items-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-600 shadow-sm whitespace-nowrap">
              {date}
            </span>
            <button
              type="button"
              className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
              aria-label="Notifications"
            >
              <BellIcon className="h-4 w-4" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-500" />
            </button>
            <button
              type="button"
              className="flex h-9 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 shadow-sm transition hover:border-blue-200 hover:bg-blue-50"
              aria-label="Profile"
            >
              <span className="grid h-6 w-6 place-items-center rounded-lg bg-slate-950 text-[10px] font-bold text-white">SB</span>
              <span className="hidden text-xs font-semibold text-slate-700 sm:inline">SBI RM</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default memo(Navbar);