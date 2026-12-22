import { ArrowRight, CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui';
import { ROLE_BADGE_VARIANT, ROLE_LABEL } from '@/features/auth';
import { formatDateTime } from '@/lib/format';
import type { RideStatusHistoryItem } from '@/types/domain';
import { RIDE_STATUS_LABEL } from './rideStatus';

export interface RideStatusTimelineProps {
  items: RideStatusHistoryItem[];
}

export function RideStatusTimeline({ items }: RideStatusTimelineProps) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-slate-500">No status history has been recorded for this ride.</p>
    );
  }

  return (
    <ol className="relative space-y-5 border-l-2 border-slate-200 pl-5" aria-label="Ride timeline">
      {items.map((item, index) => {
        const isLatest = index === items.length - 1;
        const isCancelled = item.newStatus === 'CANCELLED';
        const isCompleted = item.newStatus === 'COMPLETED';

        const iconColor = isCancelled
          ? 'bg-rose-100 text-rose-600 ring-rose-200'
          : isCompleted
            ? 'bg-emerald-100 text-emerald-600 ring-emerald-200'
            : isLatest
              ? 'bg-brand-100 text-brand-700 ring-brand-200'
              : 'bg-slate-100 text-slate-500 ring-slate-200';

        return (
          <li key={item.id} className="relative">
            <span
              className={`absolute -left-[31px] flex h-6 w-6 items-center justify-center rounded-full ring-2 ring-white ${iconColor}`}
              aria-hidden="true"
            >
              {isCancelled ? (
                <XCircle className="h-3.5 w-3.5" />
              ) : isCompleted ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Clock3 className="h-3.5 w-3.5" />
              )}
            </span>

            <div className="rounded-lg border border-border bg-surface-muted/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-navy-900">
                  {item.previousStatus ? (
                    <>
                      <span className="text-slate-500">
                        {RIDE_STATUS_LABEL[item.previousStatus]}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    </>
                  ) : (
                    <span className="text-slate-500">Created →</span>
                  )}
                  <span>{RIDE_STATUS_LABEL[item.newStatus]}</span>
                </div>

                <time dateTime={item.timestamp} className="text-xs text-slate-500 tabular-nums">
                  {formatDateTime(item.timestamp)}
                </time>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>Updated by</span>
                <span className="font-medium text-slate-800">{item.changedBy.name}</span>
                <Badge variant={ROLE_BADGE_VARIANT[item.changedBy.role]} size="sm">
                  {ROLE_LABEL[item.changedBy.role]}
                </Badge>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
