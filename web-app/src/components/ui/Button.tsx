import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { cx } from '../../utils/cx';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'inverse';
type Size = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: LucideIcon;
  loading?: boolean;
  fullWidth?: boolean;
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-white hover:bg-accent/90 disabled:bg-line disabled:text-ink-3',
  secondary: 'bg-surface text-ink border border-line hover:bg-subtle disabled:text-ink-3',
  ghost: 'text-ink-2 hover:bg-subtle disabled:text-ink-3',
  danger: 'bg-danger text-white hover:bg-danger/90',
  inverse: 'bg-white text-danger', // SOS screen only: always white on red
};

const sizes: Record<Size, string> = {
  sm: 'h-11 px-3 text-sm gap-1.5 rounded-xl', // 44 px minimum touch target
  md: 'h-12 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-14 px-6 text-base gap-2.5 rounded-xl',
};

const iconSizes: Record<Size, number> = { sm: 16, md: 18, lg: 20 };

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    icon: Icon,
    loading,
    fullWidth,
    className,
    children,
    disabled,
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(
        'inline-flex select-none items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {loading ? (
        <LoaderCircle size={iconSizes[size]} className="animate-spin" aria-hidden />
      ) : (
        Icon && <Icon size={iconSizes[size]} aria-hidden />
      )}
      {children}
    </button>
  );
});
