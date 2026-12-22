import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Activity, CheckCircle2, Mail, Plus, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  InlineLoader,
  Input,
  LoadingState,
  Modal,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '@/components/ui';
import { apiClient } from '@/lib/apiClient';
import type { HealthCheckResponse } from '@/types/domain';

const sampleValidationSchema = z.object({
  contactEmail: z.string().trim().email('Enter a valid email address.'),
  workspaceTag: z
    .string()
    .trim()
    .min(3, 'Must be at least 3 characters.')
    .max(30, 'Must be 30 characters or fewer.'),
});

type SampleValidationValues = z.infer<typeof sampleValidationSchema>;

const tokenReferenceRows = [
  {
    token: '--color-navy-900',
    role: 'Sidebar & primary headings',
    hex: '#0B1F3A',
    sample: 'blue' as const,
  },
  {
    token: '--color-brand-600',
    role: 'Primary buttons & active nav',
    hex: '#2563EB',
    sample: 'indigo' as const,
  },
  {
    token: '--color-canvas',
    role: 'Application background',
    hex: '#F4F6F9',
    sample: 'neutral' as const,
  },
  {
    token: '--color-surface',
    role: 'Cards, header & modals',
    hex: '#FFFFFF',
    sample: 'emerald' as const,
  },
];

export function ComponentsShowcasePage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [isSimulatingLoad, setIsSimulatingLoad] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [sampleMessage, setSampleMessage] = useState<string | null>(null);
  const loadTimerRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (loadTimerRef.current !== null) {
        globalThis.clearTimeout(loadTimerRef.current);
      }
    };
  }, []);

  function simulateLoading(): void {
    setIsSimulatingLoad(true);
    if (loadTimerRef.current !== null) {
      globalThis.clearTimeout(loadTimerRef.current);
    }
    loadTimerRef.current = globalThis.setTimeout(() => {
      setIsSimulatingLoad(false);
      loadTimerRef.current = null;
    }, 2000);
  }

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SampleValidationValues>({
    resolver: zodResolver(sampleValidationSchema),
    defaultValues: {
      contactEmail: '',
      workspaceTag: '',
    },
  });

  const healthQuery = useQuery({
    queryKey: ['system', 'health'],
    queryFn: ({ signal }) => apiClient.get<HealthCheckResponse>('/health', { signal }),
    enabled: false,
    retry: false,
    refetchOnWindowFocus: false,
  });

  function onSampleSubmit(values: SampleValidationValues): void {
    setSampleMessage(
      `Validation passed locally for "${values.workspaceTag}" (${values.contactEmail}).`,
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-navy-900">
          UI Foundation &amp; Component Kit
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Interactive reference for FleetFlow reusable primitives, states, form validation, and the
          API client.
        </p>
      </div>

      {/* Buttons */}
      <Card>
        <CardHeader>
          <CardTitle>Buttons</CardTitle>
          <CardDescription>
            Consistent variants, sizes, icon slots, and loading states.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
              Primary
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
            <Button variant="primary" isLoading={isSimulatingLoad} onClick={simulateLoading}>
              {isSimulatingLoad ? 'Saving...' : 'Simulate Loading'}
            </Button>
            <Button variant="outline" disabled>
              Disabled
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
            <Button size="sm" variant="primary">
              Small
            </Button>
            <Button size="md" variant="primary">
              Medium
            </Button>
            <Button size="lg" variant="primary">
              Large
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Badges & Modal */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Status Badges</CardTitle>
            <CardDescription>
              Semantic color tokens mapped for the upcoming ride lifecycle.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Badge variant="blue" dot>
              REQUESTED
            </Badge>
            <Badge variant="indigo" dot>
              ACCEPTED
            </Badge>
            <Badge variant="amber" dot>
              DRIVER_ARRIVING
            </Badge>
            <Badge variant="sky" dot>
              STARTED
            </Badge>
            <Badge variant="emerald" dot>
              COMPLETED
            </Badge>
            <Badge variant="rose" dot>
              CANCELLED
            </Badge>
            <Badge variant="neutral" size="sm">
              NEUTRAL
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Modal Dialog</CardTitle>
            <CardDescription>
              Keyboard-accessible modal with backdrop close, Escape support, and focus restore.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600">
              Preview confirmation dialogs and detail overlays.
            </p>
            <Button variant="secondary" onClick={() => setModalOpen(true)}>
              Open Modal
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Inputs + RHF + Zod validation */}
      <Card>
        <CardHeader>
          <CardTitle>Inputs &amp; Form Validation</CardTitle>
          <CardDescription>
            Generic React Hook Form + Zod validation check (no auth or booking API connected).
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit(onSampleSubmit)} noValidate>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Input
                label="Contact Email"
                type="email"
                placeholder="ops@fleetflow.example"
                required
                leftIcon={<Mail className="h-4 w-4" />}
                error={errors.contactEmail?.message}
                helperText="Validated client-side via Zod schema."
                {...register('contactEmail')}
              />
              <Input
                label="Workspace Label"
                placeholder="e.g. Regional Dispatch"
                required
                leftIcon={<Search className="h-4 w-4" />}
                error={errors.workspaceTag?.message}
                helperText="Between 3 and 30 characters."
                {...register('workspaceTag')}
              />
            </div>
            {sampleMessage && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{sampleMessage}</span>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Button
              variant="outline"
              onClick={() => {
                reset();
                setSampleMessage(null);
              }}
            >
              Reset
            </Button>
            <Button type="submit" variant="primary">
              Validate Inputs
            </Button>
          </CardFooter>
        </form>
      </Card>

      {/* API Client & TanStack Query test */}
      <Card>
        <CardHeader>
          <CardTitle>API Client &amp; Error Handling Check</CardTitle>
          <CardDescription>
            Calls{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">GET /api/health</code> via
            the centralized API client and TanStack Query when triggered.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              leftIcon={<Activity className="h-4 w-4" />}
              isLoading={healthQuery.isFetching}
              onClick={() => void healthQuery.refetch()}
            >
              Ping /api/health
            </Button>
            {healthQuery.isSuccess && healthQuery.data && (
              <Badge variant="emerald" dot>
                Connected ({healthQuery.data.message})
              </Badge>
            )}
          </div>

          {healthQuery.isFetching && <InlineLoader label="Contacting backend health endpoint..." />}

          {healthQuery.isError && (
            <ErrorState
              title="Backend health check failed"
              error={healthQuery.error}
              onRetry={() => void healthQuery.refetch()}
            />
          )}

          {healthQuery.isSuccess && healthQuery.data && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
              <pre className="overflow-x-auto font-mono">
                {JSON.stringify(healthQuery.data, null, 2)}
              </pre>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Table */}
      <div className="space-y-2">
        <h3 className="text-base font-semibold tracking-tight text-navy-900">
          Design Token Reference Table
        </h3>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>CSS Token</TableHeaderCell>
                <TableHeaderCell>Purpose</TableHeaderCell>
                <TableHeaderCell>Value</TableHeaderCell>
                <TableHeaderCell numeric>Index</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {tokenReferenceRows.map((row, index) => (
                <TableRow key={row.token}>
                  <TableCell className="font-mono text-xs font-medium text-navy-900">
                    {row.token}
                  </TableCell>
                  <TableCell>{row.role}</TableCell>
                  <TableCell>
                    <div className="inline-flex items-center gap-2">
                      <span
                        className="h-3.5 w-3.5 rounded border border-border-strong"
                        style={{ backgroundColor: row.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-mono text-xs">{row.hex}</span>
                    </div>
                  </TableCell>
                  <TableCell numeric>{index + 1}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </div>

      {/* Loading, Empty & Error States */}
      <div className="grid gap-6 lg:grid-cols-2">
        <LoadingState variant="skeleton" title="Skeleton Loading State" rows={3} />
        <LoadingState
          variant="spinner"
          title="Spinner Loading State"
          description="Used during page transitions or initial workspace hydration."
        />
        <EmptyState
          title="No records to display"
          description="Reusable empty state shown when a table, booking list, or search filter returns zero results."
          action={
            <Button variant="outline" size="sm" onClick={() => setModalOpen(true)}>
              Open Sample Action
            </Button>
          }
        />
        <ErrorState
          title="Sample Error State"
          message={`Displayed when an API request fails or times out. Retry clicks: ${retryCount}.`}
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-6 py-5">
          <Spinner size="sm" />
          <Spinner size="md" />
          <Spinner size="lg" />
          <InlineLoader label="Inline loader example" />
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Reusable Modal Preview"
        description="Accessible dialog with keyboard Escape handling and responsive padding."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => setModalOpen(false)}>
              Confirm
            </Button>
          </>
        }
      >
        <p className="leading-relaxed text-slate-600">
          This modal component will support confirmation flows such as cancelling a booking,
          reviewing ride details, or displaying operational alerts in upcoming phases.
        </p>
      </Modal>
    </div>
  );
}
