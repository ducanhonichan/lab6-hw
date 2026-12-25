import * as Sentry from '@sentry/react'
import {
  onCLS,
  onINP,
  onLCP,
  type Metric,
} from 'web-vitals'

const dsn = import.meta.env.VITE_SENTRY_DSN

if (dsn) {
  Sentry.init({
    dsn,

    environment: import.meta.env.MODE,

    integrations: [
      Sentry.browserTracingIntegration(),
    ],

    tracesSampleRate: 1.0,


    tracePropagationTargets: [],

    beforeSend(event) {
      delete event.user
      delete event.request
      delete event.extra

      return event
    },

    beforeBreadcrumb(breadcrumb) {
      if (
        breadcrumb.category === 'console' ||
        breadcrumb.category?.startsWith('ui.')
      ) {
        return null
      }

      return breadcrumb
    },
  })
}

function reportMetric(metric: Metric) {
  const unit = metric.name === 'CLS' ? '' : ' ms'

  console.info(
    `[Web Vital] ${metric.name}: ${metric.value.toFixed(3)}${unit} (${metric.rating})`
  )
}

if (import.meta.env.DEV) {
  const options = {
    reportAllChanges: true,
  }

  onLCP(reportMetric, options)
  onINP(reportMetric, options)
  onCLS(reportMetric, options)
}

export function sendMonitoringTest() {
  if (!import.meta.env.DEV || !dsn) {
    throw new Error('Monitoring test is unavailable.')
  }

  return Sentry.captureException(
    new Error('Lab 6 Sentry monitoring test')
  )
}
