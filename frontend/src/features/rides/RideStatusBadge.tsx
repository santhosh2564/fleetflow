import { Badge, type BadgeSize } from '@/components/ui';
import type { RideStatus } from '@/types/domain';
import { RIDE_STATUS_BADGE_VARIANT, RIDE_STATUS_LABEL } from './rideStatus';

export interface RideStatusBadgeProps {
  status: RideStatus;
  size?: BadgeSize;
  className?: string;
}

export function RideStatusBadge({ status, size = 'md', className }: RideStatusBadgeProps) {
  return (
    <Badge variant={RIDE_STATUS_BADGE_VARIANT[status]} size={size} dot className={className}>
      {RIDE_STATUS_LABEL[status]}
    </Badge>
  );
}
