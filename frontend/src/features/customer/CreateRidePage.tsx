import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  MapPin,
  Navigation,
  Route,
} from 'lucide-react';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link } from 'react-router';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
} from '@/components/ui';
import { createRideRequest, rideKeys, RideStatusBadge } from '@/features/rides';
import { isApiError } from '@/lib/apiError';
import {
  formatCurrency,
  formatDateTime,
  formatDistance,
  formatShortRideId,
  getDefaultPickupDateTime,
} from '@/lib/format';
import type { CreateRideResponseData } from '@/types/domain';
import {
  type CreateRideFormValues,
  createRideFormSchema,
  toCreateRidePayload,
} from './createRideSchema';

function generateIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `ride-${globalThis.crypto.randomUUID()}`;
  }
  return `ride-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CreateRidePage() {
  const queryClient = useQueryClient();
  const notesId = useId();
  const notesErrorId = `${notesId}-error`;
  const notesHelperId = `${notesId}-helper`;

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<CreateRideResponseData | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => generateIdempotencyKey());
  const [initialDefaults] = useState(() => getDefaultPickupDateTime(60));

  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateRideFormValues>({
    resolver: zodResolver(createRideFormSchema),
    defaultValues: {
      pickup: '',
      destination: '',
      estimatedDistance: '',
      requestedDate: initialDefaults.date,
      requestedTime: initialDefaults.time,
      notes: '',
    },
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const notesValue = useWatch({ control, name: 'notes' }) ?? '';

  const createMutation = useMutation({
    mutationFn: ({
      payload,
      key,
    }: {
      payload: ReturnType<typeof toCreateRidePayload>;
      key: string;
    }) => createRideRequest(payload, key),
    onSuccess: (data) => {
      // Rotate idempotency key only after confirmed server success.
      setIdempotencyKey(generateIdempotencyKey());
      setSubmitError(null);
      setConfirmation(data);
      void queryClient.invalidateQueries({ queryKey: rideKeys.all });
    },
    onError: (error) => {
      if (isApiError(error)) {
        if (error.status === 400 && error.details.length > 0) {
          for (const detail of error.details) {
            switch (detail.path) {
              case 'body.pickup':
                setError('pickup', { type: 'server', message: detail.message });
                break;
              case 'body.destination':
                setError('destination', { type: 'server', message: detail.message });
                break;
              case 'body.estimatedDistance':
                setError('estimatedDistance', { type: 'server', message: detail.message });
                break;
              case 'body.requestedAt':
                setError('requestedTime', { type: 'server', message: detail.message });
                break;
              case 'body.notes':
                setError('notes', { type: 'server', message: detail.message });
                break;
              default:
                break;
            }
          }
        }
        // Reset key if backend reported payload mismatch so the next corrected submit succeeds.
        if (
          error.code === 'CONFLICT_IDEMPOTENCY_KEY_REUSED' ||
          error.code === 'IDEMPOTENCY_KEY_REUSED'
        ) {
          setIdempotencyKey(generateIdempotencyKey());
        }
        setSubmitError(error.message);
      } else {
        setSubmitError('Unable to submit your ride request. Please try again.');
      }
    },
  });

  const isBusy = isSubmitting || createMutation.isPending;

  async function onSubmit(values: CreateRideFormValues): Promise<void> {
    if (createMutation.isPending) {
      return;
    }

    setSubmitError(null);
    const payload = toCreateRidePayload(values);
    try {
      await createMutation.mutateAsync({ payload, key: idempotencyKey });
    } catch {
      // Handled via mutation onError so form fields and idempotency key remain preserved for retry.
    }
  }

  function handleBookAnother(): void {
    const nextDefaults = getDefaultPickupDateTime(60);
    setIdempotencyKey(generateIdempotencyKey());
    setSubmitError(null);
    setConfirmation(null);
    reset({
      pickup: '',
      destination: '',
      estimatedDistance: '',
      requestedDate: nextDefaults.date,
      requestedTime: nextDefaults.time,
      notes: '',
    });
  }

  if (confirmation) {
    const { ride, idempotentReplay } = confirmation;
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Card className="overflow-hidden border-emerald-200">
          <div className="flex items-start gap-3 border-b border-emerald-100 bg-emerald-50/70 px-5 py-4 sm:px-6">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2 className="text-lg font-semibold text-navy-900">
                {idempotentReplay ? 'Existing ride booking returned' : 'Ride request submitted'}
              </h2>
              <p className="text-sm text-slate-600">
                {idempotentReplay
                  ? 'Duplicate submission detected — showing your existing booking instead of creating another ride.'
                  : 'Your booking is now waiting for an available driver. Fare was calculated on the server.'}
              </p>
            </div>
          </div>

          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-200 bg-brand-50/60 p-4">
              <div>
                <p className="text-xs font-semibold tracking-wider text-brand-700 uppercase">
                  Server-Calculated Estimated Fare
                </p>
                <p className="mt-1 text-2xl font-semibold text-navy-900 tabular-nums">
                  {formatCurrency(ride.estimatedFare)}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Based on {formatDistance(ride.estimatedDistance)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <RideStatusBadge status={ride.status} />
                <span className="font-mono text-xs text-slate-500" title={ride.id}>
                  Booking {formatShortRideId(ride.id)}
                </span>
              </div>
            </div>

            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Pickup</dt>
                <dd className="mt-1 font-medium text-navy-900">{ride.pickup}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Destination</dt>
                <dd className="mt-1 font-medium text-navy-900">{ride.destination}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">Requested Pickup</dt>
                <dd className="mt-1 text-slate-700 tabular-nums">
                  {formatDateTime(ride.requestedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-slate-500 uppercase">
                  Booking Reference
                </dt>
                <dd className="mt-1 font-mono text-xs break-all text-slate-700">{ride.id}</dd>
              </div>
              {ride.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-slate-500 uppercase">Notes</dt>
                  <dd className="mt-1 text-slate-700">{ride.notes}</dd>
                </div>
              )}
            </dl>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-3">
            <Button
              variant="outline"
              onClick={handleBookAnother}
              leftIcon={<CalendarPlus className="h-4 w-4" />}
            >
              Book another ride
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to="/customer/bookings"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong bg-white px-4 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
              >
                My Rides
              </Link>
              <Link
                to={`/customer/bookings/${ride.id}`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-brand-700"
              >
                <span>View Ride Details</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Create Ride Request</CardTitle>
          <CardDescription>
            Enter your trip details below. Your booking reference and estimated fare are generated
            authoritatively by the server once submitted.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {submitError && (
            <div
              role="alert"
              aria-live="assertive"
              className="mb-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input
              label="Pickup location"
              placeholder="e.g., Central Station Gate 2"
              required
              disabled={isBusy}
              leftIcon={<MapPin className="h-4 w-4" />}
              error={errors.pickup?.message}
              {...register('pickup')}
            />

            <Input
              label="Destination"
              placeholder="e.g., Tech Park Tower B"
              required
              disabled={isBusy}
              leftIcon={<Navigation className="h-4 w-4" />}
              error={errors.destination?.message}
              {...register('destination')}
            />

            <Input
              label="Estimated distance (km)"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              max="1000"
              placeholder="e.g., 12.5"
              required
              disabled={isBusy}
              leftIcon={<Route className="h-4 w-4" />}
              helperText="Required by the backend to calculate your authoritative fare estimate."
              error={errors.estimatedDistance?.message}
              {...register('estimatedDistance')}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Requested date"
                type="date"
                required
                disabled={isBusy}
                leftIcon={<Calendar className="h-4 w-4" />}
                error={errors.requestedDate?.message}
                {...register('requestedDate')}
              />

              <Input
                label="Requested time"
                type="time"
                required
                disabled={isBusy}
                leftIcon={<Clock3 className="h-4 w-4" />}
                error={errors.requestedTime?.message}
                {...register('requestedTime')}
              />
            </div>

            <div className="w-full space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={notesId} className="block text-sm font-medium text-slate-700">
                  Optional notes
                </label>
                <span className="text-xs text-slate-400 tabular-nums">{notesValue.length}/500</span>
              </div>
              <textarea
                id={notesId}
                rows={3}
                maxLength={500}
                disabled={isBusy}
                placeholder="Pickup instructions, luggage details, or gate number..."
                aria-invalid={errors.notes ? true : undefined}
                aria-describedby={errors.notes ? notesErrorId : notesHelperId}
                className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500 ${
                  errors.notes
                    ? 'border-rose-400 focus-visible:outline-rose-500'
                    : 'border-border-strong hover:border-slate-400 focus-visible:border-brand-500'
                }`}
                {...register('notes')}
              />
              {errors.notes ? (
                <p id={notesErrorId} role="alert" className="text-xs font-medium text-rose-600">
                  {errors.notes.message}
                </p>
              ) : (
                <p id={notesHelperId} className="text-xs text-slate-500">
                  Optional instructions shared with your assigned driver (max 500 characters).
                </p>
              )}
            </div>

            <div className="rounded-lg border border-border bg-surface-muted px-4 py-3 text-xs text-slate-600">
              Your fare estimate will be calculated on the server and displayed immediately after
              submission. Retrying after a network error uses the same idempotency key to prevent
              duplicate bookings.
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <Link
                to="/customer/bookings"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border-strong bg-white px-4 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
              >
                Cancel
              </Link>
              <Button
                type="submit"
                size="md"
                isLoading={isBusy}
                disabled={isBusy}
                leftIcon={<CalendarPlus className="h-4 w-4" />}
              >
                {isBusy ? 'Submitting request...' : 'Request Ride'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
