import { useServiceStatus, formatAge } from '../hooks/useServiceStatus';
import MetricCard from '../components/dashboard/MetricCard';
import AdminGate from '../components/AdminGate';
import Button from '../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { Calendar, Trophy, Rss, Clock, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import { clsx } from 'clsx';

interface DashboardProps {
  hasAdminSession?: boolean;
}

export default function Dashboard({ hasAdminSession = false }: DashboardProps) {
  const { data: status, isLoading, error, refetch } = useServiceStatus(hasAdminSession);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12" role="status" aria-live="polite">
        <Loader2 className="h-8 w-8 animate-spin text-primary-700" />
        <span className="ml-3 text-slate-600">Loading dashboard...</span>
      </div>
    );
  }

  if (error || !status) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-3" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-slate-900 mb-1">Failed to load dashboard data</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            We couldn't reach the service status. Check your connection and try again.
          </p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const sourceStatuses = status.sourceStatuses ?? [];
  const failedCount = sourceStatuses.filter(f => !f.ok).length;

  return (
    <div className="space-y-8">
      <div className="dashboard-intro">
        <h2>Calendar overview</h2>
        <p>See what is published and how your calendar feeds are doing.</p>
      </div>
      {/* Hero Metrics */}
      <div className="dashboard-metrics grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={<Calendar className="h-6 w-6" />}
          label="Total Events"
          value={status.mergedEventCount}
          status="success"
        />

        <MetricCard
          icon={<Trophy className="h-6 w-6" />}
          label="Games Only"
          value={status.gamesOnlyMergedEventCount}
          status="neutral"
        />

        <MetricCard
          icon={<Rss className="h-6 w-6" />}
          label="Active Feeds"
          value={status.sourceFeedCount}
          sublabel={
            !status.adminInsightsAvailable
              ? 'Admin details unavailable'
              : failedCount > 0
                ? `${failedCount} failed`
                : 'All healthy'
          }
          status={!status.adminInsightsAvailable ? 'neutral' : failedCount > 0 ? 'error' : 'success'}
        />

        <MetricCard
          icon={<Clock className="h-6 w-6" />}
          label="Calendar Age"
          value={formatAge(status.checkAgeHours?.fullCalendar)}
          status={
            status.checkAgeHours?.fullCalendar === undefined ? 'neutral' :
            status.checkAgeHours.fullCalendar > 2 ? 'warning' : 'success'
          }
        />
      </div>

      {/* Calendar Freshness */}
      <Card>
        <CardHeader>
          <CardTitle>Calendar Freshness</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Full Calendar */}
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3">Full Calendar</h4>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Status</span>
                  <span className={clsx(
                    'font-medium',
                    status.calendarPublished ? 'text-green-600' : 'text-red-600'
                  )}>
                    {status.calendarPublished ? 'Published' : 'Failed'}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Age</span>
                  <span className="font-medium text-slate-900">
                    {formatAge(status.checkAgeHours?.fullCalendar)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Last Updated</span>
                  <span className="font-medium text-slate-900">
                    {status.lastSuccessfulCheck?.fullCalendar
                      ? new Date(status.lastSuccessfulCheck.fullCalendar).toLocaleString()
                      : 'Never'}
                  </span>
                </div>
                {/* Progress bar */}
                <div className="mt-3">
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={clsx(
                        'h-full transition-all',
                        status.checkAgeHours?.fullCalendar === undefined ? 'w-0 bg-slate-400' :
                        status.checkAgeHours.fullCalendar < 1 ? 'w-full bg-green-500' :
                        status.checkAgeHours.fullCalendar < 2 ? 'w-3/4 bg-yellow-500' :
                        'w-1/2 bg-red-500'
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Games Calendar */}
            <div>
              <h4 className="text-sm font-semibold text-slate-700 mb-3">Games Calendar</h4>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Status</span>
                  <span className={clsx(
                    'font-medium',
                    status.gamesOnlyCalendarPublished ? 'text-green-600' : 'text-red-600'
                  )}>
                    {status.gamesOnlyCalendarPublished ? 'Published' : 'Failed'}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Age</span>
                  <span className="font-medium text-slate-900">
                    {formatAge(status.checkAgeHours?.gamesCalendar)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600">Last Updated</span>
                  <span className="font-medium text-slate-900">
                    {status.lastSuccessfulCheck?.gamesCalendar
                      ? new Date(status.lastSuccessfulCheck.gamesCalendar).toLocaleString()
                      : 'Never'}
                  </span>
                </div>
                {/* Progress bar */}
                <div className="mt-3">
                  <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className={clsx(
                        'h-full transition-all',
                        status.checkAgeHours?.gamesCalendar === undefined ? 'w-0 bg-slate-400' :
                        status.checkAgeHours.gamesCalendar < 1 ? 'w-full bg-green-500' :
                        status.checkAgeHours.gamesCalendar < 2 ? 'w-3/4 bg-yellow-500' :
                        'w-1/2 bg-red-500'
                      )}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feed Health Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Feed Health</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {sourceStatuses.length === 0 ? (
              <div className="md:col-span-2 lg:col-span-3">
                <AdminGate
                  variant="inline"
                  icon={Rss}
                  title="Admin diagnostics unavailable"
                  description="Sign in with an admin access code to view per-feed health and operational details."
                  error={status.adminInsightsError}
                />
              </div>
            ) : sourceStatuses.map((feed) => {
              const isSuspect = status.suspectFeeds?.includes(feed.id);
              const getHealthStatus = () => {
                if (!feed.ok) return 'failed';
                if (isSuspect) return 'suspect';
                return 'healthy';
              };

              const healthStatus = getHealthStatus();
              const healthLabel =
                healthStatus === 'healthy' ? 'Healthy' : healthStatus === 'suspect' ? 'Suspect' : 'Failed';

              return (
                <div
                  key={feed.id}
                  className={clsx(
                    'p-4 rounded-lg border-2 transition-colors',
                    healthStatus === 'healthy' && 'bg-green-50 border-green-200',
                    healthStatus === 'suspect' && 'bg-yellow-50 border-yellow-200',
                    healthStatus === 'failed' && 'bg-red-50 border-red-200'
                  )}
                >
                  <div className="flex items-start justify-between mb-2">
                    <h4 className="font-semibold text-slate-900 text-sm">{feed.name}</h4>
                    <span
                      className={clsx(
                        'inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide',
                        healthStatus === 'healthy' && 'text-green-700',
                        healthStatus === 'suspect' && 'text-yellow-700',
                        healthStatus === 'failed' && 'text-red-700'
                      )}
                    >
                      <span className={clsx(
                        'h-2 w-2 rounded-full',
                        healthStatus === 'healthy' && 'bg-green-500',
                        healthStatus === 'suspect' && 'bg-yellow-500',
                        healthStatus === 'failed' && 'bg-red-500'
                      )} />
                      {healthLabel}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <p className="text-sm text-slate-600">
                      {feed.ok ? (
                        <>
                          <span className="font-medium text-slate-900">{feed.eventCount}</span> events
                          {feed.previousEventCount !== undefined &&
                            feed.previousEventCount !== feed.eventCount && (
                              <span className={clsx(
                                'ml-2 text-xs',
                                feed.eventCount > feed.previousEventCount ? 'text-green-600' : 'text-red-600'
                              )}>
                                {feed.eventCount > feed.previousEventCount ? '↑' : '↓'}
                                {Math.abs(feed.eventCount - feed.previousEventCount)}
                              </span>
                            )}
                        </>
                      ) : (
                        <span className="text-red-600">Failed</span>
                      )}
                    </p>

                    {!feed.ok && feed.error && (
                      <p className="text-xs text-red-600">{feed.error}</p>
                    )}

                    {isSuspect && (
                      <p className="text-xs text-yellow-600">
                        ⚠ 0 events (was {feed.previousEventCount})
                      </p>
                    )}

                    {feed.consecutiveFailures && feed.consecutiveFailures > 0 && (
                      <p className="text-xs text-red-600">
                        Failed {feed.consecutiveFailures}x in a row
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Additional stats if cancelled events filtered */}
      {status.cancelledEventsFiltered !== undefined && status.cancelledEventsFiltered > 0 && (
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-slate-100">
                <Calendar className="h-5 w-5 text-slate-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {status.cancelledEventsFiltered} cancelled event{status.cancelledEventsFiltered !== 1 ? 's' : ''} filtered
                </p>
                <p className="text-xs text-slate-600">
                  Cancelled events are automatically removed from your calendar
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
