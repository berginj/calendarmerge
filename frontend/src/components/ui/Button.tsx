import { forwardRef, ButtonHTMLAttributes } from 'react';
import { clsx } from 'clsx';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'link';
  size?: 'sm' | 'md' | 'lg';
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={clsx(
          'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
          'disabled:pointer-events-none disabled:opacity-50',
          {
            // Variants
            'bg-primary-700 text-white hover:bg-primary-800 focus-visible:ring-primary-700':
              variant === 'primary',
            'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 focus-visible:ring-primary-700':
              variant === 'secondary',
            'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600':
              variant === 'danger',
            'text-slate-700 hover:bg-slate-100 focus-visible:ring-primary-700':
              variant === 'ghost',
            'text-primary-700 underline-offset-4 hover:underline':
              variant === 'link',

            // Sizes
            'min-h-9 px-3 py-1.5 text-sm': size === 'sm',
            'min-h-11 px-4 py-2 text-sm': size === 'md',
            'min-h-12 px-6 py-3 text-base': size === 'lg',
          },
          className
        )}
        {...props}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
