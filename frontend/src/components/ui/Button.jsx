import { memo } from 'react';
import { cn } from '../../utils/formatters';

const variants = {
  primary: 'bg-blue-700 text-white shadow-lg shadow-blue-900/15 hover:bg-blue-800',
  secondary: 'border border-slate-200 bg-white text-slate-700 hover:border-blue-200 hover:text-blue-700',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
};

function Button({ children, className = '', variant = 'primary', ...props }) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition duration-200 hover:-translate-y-0.5 disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export default memo(Button);
