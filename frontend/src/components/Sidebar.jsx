import { memo } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiSearch, FiX } from 'react-icons/fi';
import { RiDashboardFill, RiHistoryLine } from 'react-icons/ri';
import { HiOutlineOfficeBuilding, HiOutlineDatabase } from 'react-icons/hi';
import { FaBuilding } from 'react-icons/fa';
import { MdOutlineStorage } from 'react-icons/md';
import { cn } from '../utils/formatters';

const items = [
  { to: '/', label: 'Dashboard', icon: RiDashboardFill, end: true },
  { to: '/url-research', label: 'URL Research', icon: FiSearch },
  { to: '/sector-research', label: 'Sector Research', icon: HiOutlineOfficeBuilding },
  { to: '/companies', label: 'Companies', icon: FaBuilding },
  { to: '/data-sources', label: 'Data Sources', icon: MdOutlineStorage },
  { to: '/research-history', label: 'Research History', icon: RiHistoryLine },
  { to: '/source-registry', label: 'Source Registry', icon: HiOutlineDatabase },
];

function Sidebar({ collapsed, desktop = false, mobileOpen, onCloseMobile }) {
  if (desktop) {
    return (
      <aside
        className={cn('fixed left-0 top-0 z-50 hidden h-screen w-[var(--sidebar-width)] overflow-hidden border-r border-slate-200 bg-white shadow-xl shadow-slate-900/5 transition-[width] duration-300 ease-in-out lg:block')}
      >
        <SidebarContent collapsed={collapsed} />
      </aside>
    );
  }

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm transition-opacity lg:hidden',
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={onCloseMobile}
      />
      <motion.aside
        initial={false}
        animate={{ x: mobileOpen ? 0 : -300 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className="fixed left-0 top-0 z-[60] h-screen w-72 max-w-[calc(100vw-2rem)] overflow-hidden border-r border-slate-200 bg-white shadow-2xl shadow-slate-900/20 lg:hidden"
      >
        <button
          type="button"
          className="absolute right-4 top-4 rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
        >
          <FiX className="h-5 w-5" />
        </button>
        <SidebarContent collapsed={false} onNavigate={onCloseMobile} />
      </motion.aside>
    </>
  );
}

function SidebarContent({ collapsed, onNavigate }) {
  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-20 items-center border-b border-slate-100 px-4', collapsed ? 'justify-center' : 'gap-4')}>
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-700 text-sm font-black text-white shadow-lg shadow-blue-900/20">
          SBI
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-slate-950">SBI LeadGen</p>
            <p className="truncate text-xs font-semibold text-slate-500">Corporate Banking</p>
          </div>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-4 py-6">
        <div className="grid gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  cn(
                    'group relative flex h-12 items-center rounded-2xl text-sm font-semibold no-underline transition-all duration-200 hover:no-underline',
                    collapsed ? 'justify-center px-0' : 'gap-4 px-4',
                    isActive
                      ? 'bg-blue-700 text-white shadow-lg shadow-blue-900/15'
                      : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && !collapsed && <span className="absolute left-0 top-2 h-8 w-1 rounded-r-full bg-white" />}
                    <Icon className={cn('h-5 w-5 shrink-0 transition-colors', isActive ? 'text-white' : 'text-slate-500 group-hover:text-blue-700')} />
                    {!collapsed && (
                      <span
                        className={cn('truncate', isActive ? 'text-white' : 'text-slate-600 group-hover:text-blue-700')}
                        style={isActive ? { color: '#ffffff' } : undefined}
                      >
                        {item.label}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      <div className={cn('border-t border-slate-100 p-4', collapsed && 'px-4')}>
        <div className={cn('rounded-2xl bg-slate-50 p-4', collapsed && 'grid place-items-center')}>
          <div className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.14)]" />
          {!collapsed && (
            <div className="mt-4">
              <p className="text-xs font-bold text-slate-900">Systems Online</p>
              <p className="text-xs text-slate-500">APIs connected</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(Sidebar);
