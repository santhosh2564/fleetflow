import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type SpinnerSize = 'sm' | 'md' | 'lg';
export type SpinnerTone = 'brand' | 'navy' | 'white' | 'muted';

export interface SpinnerProps {
  size?: SpinnerSize;
  tone?: SpinnerTone;
  label?: string;
  className?: string;
}

const spinnerSizes: Record<SpinnerSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

const spinnerTones: Record<SpinnerTone, string> = {
  brand: 'text-brand-600',
  navy: 'text-navy-900',
  white: 'text-white',
  muted: 'text-slate-400',
};

export function Spinner({
  size = 'md',
  tone = 'brand',
  label = 'Loading',
  className,
}: SpinnerProps) {
  return (
    <span role="status" aria-live="polite" className="inline-flex items-center">
      <Loader2
        className={cn('animate-spin', spinnerSizes[size], spinnerTones[tone], className)}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

export interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div aria-hidden="true" className={cn('animate-pulse rounded-md bg-slate-200/80', className)} />
  );
}

export interface InlineLoaderProps {
  label?: string;
  className?: string;
}

export function InlineLoader({ label = 'Loading...', className }: InlineLoaderProps) {
  return (
    <div className={cn('inline-flex items-center gap-2 text-sm text-slate-600', className)}>
      <Spinner size="sm" label={label} />
      <span>{label}</span>
    </div>
  );
}

export interface PageLoaderProps {
  label?: string;
}

export function PageLoader({ label = 'Loading FleetFlow...' }: PageLoaderProps) {
  return (
    <div className="flex min-h-[320px] w-full flex-col items-center justify-center gap-3 p-8">
      <Spinner size="lg" label={label} />
      <p className="text-sm font-medium text-slate-600">{label}</p>
    </div>
  );
}
