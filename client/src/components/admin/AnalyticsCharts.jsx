import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

const BASE_OPTIONS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom' }
  }
};

function ChartCard({ title, subtitle, hasData, children }) {
  return (
    <section className="card card-padded">
      <div style={{ marginBottom: '0.85rem' }}>
        <h3 style={{ fontSize: '1.03rem', marginBottom: '0.2rem' }}>{title}</h3>
        {subtitle && (
          <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--color-ink-muted)' }}>{subtitle}</p>
        )}
      </div>
      {hasData ? (
        <div style={{ height: 260, position: 'relative' }}>{children}</div>
      ) : (
        <div
          style={{
            height: 220,
            display: 'grid',
            placeItems: 'center',
            background: 'var(--color-bg)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--color-ink-subtle)',
            fontSize: '0.9rem'
          }}
        >
          No recorded data for the selected filter window.
        </div>
      )}
    </section>
  );
}

export function AnalyticsCharts({ overview, funnel, trends }) {
  const varA = overview?.variants?.checkout_a || {};
  const varB = overview?.variants?.checkout_b || {};

  const hasVisitorData = (varA.assigned_visitors || 0) + (varB.assigned_visitors || 0) > 0;
  const hasCheckoutData = (overview?.checkouts_started || 0) > 0;
  const hasTrendsData = Array.isArray(trends) && trends.length > 0;

  // 1. A/B Conversion Comparison Graph
  const conversionData = {
    labels: ['Checkout A (Single-Page)', 'Checkout B (3-Step)'],
    datasets: [
      {
        label: 'Checkout Conversion Rate (%)',
        data: [varA.conversion_rate || 0, varB.conversion_rate || 0],
        backgroundColor: ['#4338ca', '#059669'],
        borderRadius: 6
      },
      {
        label: 'Visitor-to-Order Rate (%)',
        data: [varA.visitor_to_order_rate || 0, varB.visitor_to_order_rate || 0],
        backgroundColor: ['#818cf8', '#34d399'],
        borderRadius: 6
      }
    ]
  };

  // 2. Visitor Distribution Chart
  const distributionData = {
    labels: ['Checkout A Visitors', 'Checkout B Visitors'],
    datasets: [
      {
        data: [varA.assigned_visitors || 0, varB.assigned_visitors || 0],
        backgroundColor: ['#4338ca', '#0ea5e9'],
        borderWidth: 2,
        borderColor: '#ffffff'
      }
    ]
  };

  // 3. Conversion Funnel
  const fA = funnel?.checkout_a || {};
  const fB = funnel?.checkout_b || {};
  const funnelData = {
    labels: ['Checkout Started', 'Personal Details', 'Delivery Details', 'Completed'],
    datasets: [
      {
        label: 'Checkout A',
        data: [
          fA.checkout_started || 0,
          fA.personal_details_completed || 0,
          fA.delivery_details_completed || 0,
          fA.checkout_completed || 0
        ],
        backgroundColor: '#4338ca',
        borderRadius: 5
      },
      {
        label: 'Checkout B',
        data: [
          fB.checkout_started || 0,
          fB.personal_details_completed || 0,
          fB.delivery_details_completed || 0,
          fB.checkout_completed || 0
        ],
        backgroundColor: '#0ea5e9',
        borderRadius: 5
      }
    ]
  };

  // 4. Checkout Completion Chart
  const completionData = {
    labels: ['Checkout A', 'Checkout B'],
    datasets: [
      {
        label: 'Completed Checkouts',
        data: [varA.checkouts_completed || 0, varB.checkouts_completed || 0],
        backgroundColor: ['#059669', '#10b981'],
        borderRadius: 6
      }
    ]
  };

  // 5. Checkout Abandonment Chart
  const abandonmentData = {
    labels: ['Checkout A', 'Checkout B'],
    datasets: [
      {
        label: 'Abandoned Checkouts',
        data: [varA.checkouts_abandoned || 0, varB.checkouts_abandoned || 0],
        backgroundColor: ['#dc2626', '#f97316'],
        borderRadius: 6
      },
      {
        label: 'Abandonment Rate (%)',
        data: [varA.abandonment_rate || 0, varB.abandonment_rate || 0],
        backgroundColor: ['#fca5a5', '#fdba74'],
        borderRadius: 6
      }
    ]
  };

  // 6. Daily Visitor Trends
  const trendsData = {
    labels: (trends || []).map((t) => t.date),
    datasets: [
      {
        label: 'Daily Unique Visitors',
        data: (trends || []).map((t) => t.visitors),
        borderColor: '#4338ca',
        backgroundColor: 'rgba(67, 56, 202, 0.12)',
        fill: true,
        tension: 0.25
      },
      {
        label: 'Checkout A Completed',
        data: (trends || []).map((t) => t.checkout_a_completed),
        borderColor: '#059669',
        backgroundColor: '#059669',
        tension: 0.25
      },
      {
        label: 'Checkout B Completed',
        data: (trends || []).map((t) => t.checkout_b_completed),
        borderColor: '#0ea5e9',
        backgroundColor: '#0ea5e9',
        tension: 0.25
      }
    ]
  };

  return (
    <div className="charts-grid">
      <ChartCard
        title="A/B Conversion Rate Comparison"
        subtitle="Completed checkouts / started checkouts (%)"
        hasData={hasCheckoutData}
      >
        <Bar
          data={conversionData}
          options={{
            ...BASE_OPTIONS,
            scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } } }
          }}
        />
      </ChartCard>

      <ChartCard
        title="Visitor Distribution (Flagsmith Split)"
        subtitle="Assigned unique visitors across variants"
        hasData={hasVisitorData}
      >
        <Doughnut data={distributionData} options={BASE_OPTIONS} />
      </ChartCard>

      <ChartCard
        title="Checkout Conversion Funnel"
        subtitle="Step-by-step progression from start to completion"
        hasData={hasCheckoutData}
      >
        <Bar
          data={funnelData}
          options={{
            ...BASE_OPTIONS,
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
          }}
        />
      </ChartCard>

      <ChartCard
        title="Checkout Completions by Variant"
        subtitle="Confirmed demo orders completed"
        hasData={hasCheckoutData}
      >
        <Bar
          data={completionData}
          options={{
            ...BASE_OPTIONS,
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
          }}
        />
      </ChartCard>

      <ChartCard
        title="Checkout Abandonment"
        subtitle="Abandoned attempts & abandonment rate (%)"
        hasData={hasCheckoutData}
      >
        <Bar
          data={abandonmentData}
          options={{
            ...BASE_OPTIONS,
            scales: { y: { beginAtZero: true } }
          }}
        />
      </ChartCard>

      <ChartCard
        title="Daily Visitor & Completion Trends"
        subtitle="Chronological activity from database events"
        hasData={hasTrendsData}
      >
        <Line
          data={trendsData}
          options={{
            ...BASE_OPTIONS,
            scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
          }}
        />
      </ChartCard>
    </div>
  );
}
