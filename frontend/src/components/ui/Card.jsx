import { memo } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../utils/formatters';

function Card({ children, className = '', interactive = false }) {
  const Component = interactive ? motion.div : 'div';
  const motionProps = interactive
    ? { whileHover: { y: -4, scale: 1.005 }, transition: { duration: 0.18 } }
    : {};

  return (
    <Component
      className={cn(
        'rounded-2xl border border-white/70 bg-white/85 shadow-lg shadow-slate-900/5 backdrop-blur transition duration-200',
        className
      )}
      {...motionProps}
    >
      {children}
    </Component>
  );
}

export default memo(Card);
