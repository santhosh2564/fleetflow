const CURRENCY_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatCurrency(amount: number): string {
  return CURRENCY_FORMATTER.format(amount);
}

export function formatDistance(distanceKm: number): string {
  return `${distanceKm.toFixed(2)} km`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return DATE_TIME_FORMATTER.format(date);
}

export function formatShortRideId(id: string): string {
  const clean = id.replaceAll('-', '').toUpperCase();
  if (clean.length <= 8) {
    return `#${clean}`;
  }
  return `#${clean.slice(0, 4)}…${clean.slice(-4)}`;
}

export function getDefaultPickupDateTime(offsetMinutes = 60): { date: string; time: string } {
  const target = new Date(Date.now() + offsetMinutes * 60_000);
  // Round up to the next 5-minute mark for cleaner default picker values.
  const remainder = target.getMinutes() % 5;
  if (remainder !== 0) {
    target.setMinutes(target.getMinutes() + (5 - remainder));
  }
  target.setSeconds(0, 0);

  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  const hours = String(target.getHours()).padStart(2, '0');
  const minutes = String(target.getMinutes()).padStart(2, '0');

  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}
