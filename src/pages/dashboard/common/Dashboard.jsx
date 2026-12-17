import { useEffect, useMemo, useState } from 'react';
import { FiTrendingDown, FiTrendingUp } from 'react-icons/fi';
import { Navigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../../features/auth/useAuth';
import { useAdmin } from '../../../features/dashboard/admin/useAdmin';
import { getKpiTone } from '../../../utils/statCardTones';
import AuthorDashboard from '../author/AuthorDashboard';
import EmployeeDashboard from '../employee/EmployeeDashboard';
import ModeratorDashboard from '../moderator/ModeratorDashboard';

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const CURRENT_MONTH_IDX = new Date().getMonth();

const CURRENT_YEAR = new Date().getFullYear();
const YEAR_OPTIONS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2].map(String);

const formatTaka = value => `৳${Number(value || 0).toLocaleString('en-IN')}`;
const formatK = value => {
  const abs = Math.abs(Number(value || 0));
  if (abs >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${Math.round(value / 1000)}k`;
  return String(value);
};

function normalizeBestSellers(list = []) {
  if (!Array.isArray(list)) return [];
  return list
    .map(item => ({
      name: item?.title || item?.bookTitle || item?.name || 'Untitled',
      value: Number(item?.sold ?? item?.units ?? item?.quantity ?? item?.count ?? item?.value ?? 0),
    }))
    .filter(item => item.value >= 0);
}

/* ---------- Clean Minimalist Palette ---------- */

const INK = '#111827';
const MUTED = '#CBD5E1';
const SLATE = '#64748B';
const GRID = '#F1F5F9';
const UP = '#16A34A';
const DOWN = '#DC2626';

/* ---------- Dashboard Router ---------- */

function Dashboard() {
  const { currentUser } = useAuth();

  if (currentUser?.role === 'user') {
    return <Navigate to="/dashboard/my-orders" replace />;
  }
  if (currentUser?.role === 'employee') {
    return <EmployeeDashboard />;
  }
  if (currentUser?.role === 'author') {
    return <AuthorDashboard />;
  }
  if (currentUser?.role === 'moderator') {
    return <ModeratorDashboard />;
  }

  return <DashboardContent />;
}

/* ---------- Admin Dashboard Content ---------- */

function DashboardContent() {
  const { overview, overviewStatus, overviewError, loadOverview } = useAdmin();
  const [ledgerYear, setLedgerYear] = useState(String(CURRENT_YEAR));

  useEffect(() => {
    loadOverview(ledgerYear).catch(() => {});
  }, [ledgerYear, loadOverview]);

  const totals = overview?.totals || {};
  const isLoading = overviewStatus === 'loading' && !overview;

  const monthlySeries = useMemo(() => {
    const months = overview?.monthlyTrends?.months;
    if (!Array.isArray(months) || months.length === 0) {
      return MONTH_SHORT_NAMES.map(name => ({
        month: name,
        revenue: 0,
        expense: 0,
        profit: 0,
        currentSales: 0,
        previousSales: 0,
        growthPct: 0,
      }));
    }

    return months.map((item, idx) => {
      const revenue = Number(item.revenue || 0);
      const expense = Number(item.expense || 0);
      const previousSales = Number(item.previousYearRevenue || 0);
      const growthPct = Number(item.revenueChangePercent || 0);
      return {
        month: MONTH_SHORT_NAMES[(Number(item.month) || idx + 1) - 1] || `M${idx + 1}`,
        revenue,
        expense,
        profit: revenue - expense,
        currentSales: revenue,
        previousSales,
        growthPct,
      };
    });
  }, [overview]);

  const latestMonth =
    monthlySeries[CURRENT_MONTH_IDX] || monthlySeries[monthlySeries.length - 1];
  const latestGrowth = latestMonth?.growthPct ?? 0;

  const dailyBest = useMemo(
    () => normalizeBestSellers(overview?.bestSellingToday),
    [overview?.bestSellingToday],
  );
  const monthlyBest = useMemo(
    () => normalizeBestSellers(overview?.bestSellingMonth),
    [overview?.bestSellingMonth],
  );

  const profitOverview = overview?.profitOverview || {};
  const profitData = useMemo(() => {
    const weekly = Array.isArray(profitOverview.weekly) ? profitOverview.weekly : [];
    if (weekly.length === 0) {
      return [1, 2, 3, 4].map(week => ({ name: `Week ${week}`, value: 0 }));
    }
    return weekly.map(item => ({
      name: `Week ${item.week}`,
      value: Number(item.profit || 0),
    }));
  }, [profitOverview.weekly]);

  const profitTotal = Number(profitOverview.monthProfit || 0);
  const profitChange = Number(profitOverview.changePercentVsPreviousMonth || 0);
  const bestWeek = {
    name: `Week ${profitOverview.bestWeek?.week || 1}`,
    value: Number(profitOverview.bestWeek?.profit || 0),
  };
  const weeklyAverage = Number(profitOverview.weeklyAverage || 0);
  const lowestWeek = {
    name: `Week ${profitOverview.lowestWeek?.week || 1}`,
    value: Number(profitOverview.lowestWeek?.profit || 0),
  };

  const stats = [
    { title: 'Total Books', value: Number(totals.books ?? 0).toLocaleString('en-US') },
    { title: 'Total Users', value: Number(totals.users ?? 0).toLocaleString('en-US') },
    { title: 'Total Sales', value: Number(totals.sales ?? 0).toLocaleString('en-US') },
    { title: 'Total Revenue', value: formatTaka(totals.revenue ?? 0) },
    { title: "This Month's Expense", value: formatTaka(totals.thisMonthExpense ?? 0) },
    { title: 'Total Authors', value: Number(totals.authors ?? 0).toLocaleString('en-US') },
  ];

  return (
    <div className="space-y-4">
      {overviewError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          <span>{overviewError}</span>
          <button
            type="button"
            onClick={() => loadOverview(ledgerYear).catch(() => {})}
            className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {stats.map((stat, idx) => {
          const tone = getKpiTone(idx);
          return (
            <div
              key={stat.title}
              className={`rounded-xl border p-3.5 sm:p-4 ${tone.card}`}
            >
              <p className={`truncate text-xs font-medium ${tone.label}`}>
                {stat.title}
              </p>
              <p className={`mt-1 truncate font-heading text-lg font-bold sm:text-xl ${tone.value}`}>
                {isLoading && !overview ? (
                  <span
                    aria-hidden="true"
                    className="inline-block h-6 w-20 animate-pulse rounded bg-slate-200/80 align-middle"
                  />
                ) : (
                  stat.value
                )}
              </p>
            </div>
          );
        })}
      </div>

      {/* 1. Monthly Revenue & Expense */}
      <ChartCard
        title="Monthly Revenue & Expense"
        subtitle={`Revenue vs. expense by month (${overview?.monthlyTrends?.year || ledgerYear})`}
        filter={
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-3 text-xs text-slate-500 sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-gray-900" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-300" />
                Expense
              </span>
            </div>
            <select
              value={ledgerYear}
              onChange={e => setLedgerYear(e.target.value)}
              aria-label="Select year"
              className={filterClass}
            >
              {YEAR_OPTIONS.map(y => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        }
      >
        <div className="h-64 w-full">
          {isLoading && !overview ? (
            <div aria-hidden="true" className="flex h-full items-end gap-3 rounded-lg bg-slate-50/70 p-4">
              {Array.from({ length: 12 }, (_, idx) => (
                <span
                  key={idx}
                  style={{ height: `${35 + ((idx * 19) % 55)}%` }}
                  className="flex-1 animate-pulse rounded-t bg-slate-200/80"
                />
              ))}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlySeries}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                barGap={4}
              >
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: SLATE }}
                  tickMargin={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tick={{ fontSize: 11, fill: SLATE }}
                  tickFormatter={v => `৳${formatK(v)}`}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  content={<RevenueExpenseTooltip />}
                />
                <Bar
                  dataKey="revenue"
                  fill={INK}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="expense"
                  fill={MUTED}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </ChartCard>

      {/* 2. Two Comparison Charts: Up & Down */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Revenue vs. Previous Year"
          subtitle="Current year vs. prior year monthly comparison"
          filter={
            latestMonth && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                  latestGrowth >= 0
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {latestGrowth >= 0 ? <FiTrendingUp /> : <FiTrendingDown />}
                {latestGrowth >= 0 ? '+' : ''}
                {latestGrowth}%
              </span>
            )
          }
        >
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={monthlySeries}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: SLATE }}
                  tickMargin={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tick={{ fontSize: 11, fill: SLATE }}
                  tickFormatter={v => `৳${formatK(v)}`}
                />
                <Tooltip content={<ComparisonTooltip />} />
                <Line
                  type="monotone"
                  dataKey="previousSales"
                  stroke={MUTED}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="currentSales"
                  stroke={INK}
                  strokeWidth={2.2}
                  dot={{ r: 3, fill: '#fff', stroke: INK, strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: INK }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard
          title="Monthly Revenue Change (%)"
          subtitle="Percentage change from previous year"
        >
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlySeries}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 12, fill: SLATE }}
                  tickMargin={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  width={46}
                  tick={{ fontSize: 11, fill: SLATE }}
                  tickFormatter={v => `${v > 0 ? '+' : ''}${v}%`}
                />
                <ReferenceLine y={0} stroke="#CBD5E1" />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  content={<GrowthTooltip />}
                />
                <Bar dataKey="growthPct" maxBarSize={24} radius={[4, 4, 4, 4]}>
                  {monthlySeries.map(entry => (
                    <Cell
                      key={entry.month}
                      fill={entry.growthPct >= 0 ? UP : DOWN}
                      fillOpacity={0.82}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      {/* 3. Best Selling Books */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Today's Best Selling Books" subtitle="Copies sold">
          <RankedBarChart data={dailyBest} emptyLabel="No sales recorded today." />
        </ChartCard>

        <ChartCard title="This Month's Best Selling Books" subtitle="Copies sold">
          <RankedBarChart data={monthlyBest} emptyLabel="No sales recorded this month." />
        </ChartCard>
      </div>

      {/* 4. Profit Overview */}
      <ProfitCard
        data={profitData}
        total={profitTotal}
        change={profitChange}
        best={bestWeek}
        average={weeklyAverage}
        lowest={lowestWeek}
      />
    </div>
  );
}

const filterClass =
  'rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-dark outline-none focus:border-slate-400';

function ChartCard({ title, subtitle, filter, children }) {
  return (
    <section className="min-w-0 rounded-lg border border-slate-200/80 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-sm font-bold text-dark sm:text-base">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {filter}
      </div>
      {children}
    </section>
  );
}

function ProfitCard({ data, total, change, best, average, lowest }) {
  const isUp = change >= 0;

  const summary = [
    { label: 'Best week', value: formatTaka(best.value), note: best.name },
    { label: 'Weekly average', value: formatTaka(average), note: 'per week' },
    {
      label: 'Lowest week',
      value: formatTaka(lowest.value),
      note: lowest.name,
    },
  ];

  return (
    <section className="min-w-0 rounded-lg border border-slate-200/80 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">Profit overview · This month</p>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <p className="font-heading text-2xl font-bold text-dark sm:text-3xl">
              {formatTaka(total)}
            </p>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                isUp ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
              }`}
            >
              {isUp ? <FiTrendingUp /> : <FiTrendingDown />}
              {Math.abs(change).toFixed(1)}%
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">vs previous month</p>
        </div>
      </div>

      <div className="mt-4">
        <ProfitAreaChart data={data} />
      </div>

      <dl className="mt-3 grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3">
        {summary.map(item => (
          <div key={item.label} className="px-2 first:pl-0 last:pr-0 sm:px-4">
            <dt className="truncate text-xs text-slate-500">{item.label}</dt>
            <dd className="mt-0.5 truncate text-sm font-bold text-dark sm:text-base">
              {item.value}
            </dd>
            <p className="truncate text-xs text-slate-500">{item.note}</p>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ---------- Clean Minimal Tooltips ---------- */

function RevenueExpenseTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-dark">{label}</p>
      <p className="mt-1 text-slate-600">
        Revenue: <span className="font-semibold text-dark">{formatTaka(row.revenue)}</span>
      </p>
      <p className="text-slate-600">
        Expense: <span className="font-semibold text-dark">{formatTaka(row.expense)}</span>
      </p>
      <p className="mt-1 border-t border-slate-100 pt-1 text-slate-600">
        Profit: <span className="font-semibold text-dark">{formatTaka(row.profit)}</span>
      </p>
    </div>
  );
}

function ComparisonTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  const isUp = row.growthPct >= 0;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-dark">{label}</p>
      <p className="mt-1 text-slate-600">
        Current Year: <span className="font-semibold text-dark">{formatTaka(row.currentSales)}</span>
      </p>
      <p className="text-slate-600">
        Previous Year: <span className="font-medium text-dark">{formatTaka(row.previousSales)}</span>
      </p>
      <p className={`mt-1 font-semibold ${isUp ? 'text-emerald-700' : 'text-red-600'}`}>
        {isUp ? '+' : ''}
        {row.growthPct}%
      </p>
    </div>
  );
}

function GrowthTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const row = payload[0]?.payload;
  const isUp = row.growthPct >= 0;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-dark">{label}</p>
      <p className={`mt-0.5 font-semibold ${isUp ? 'text-emerald-700' : 'text-red-600'}`}>
        {isUp ? '+' : ''}
        {row.growthPct}% ({isUp ? 'Growth' : 'Loss'})
      </p>
      <p className="mt-0.5 text-slate-500">
        {formatTaka(row.previousSales)} → {formatTaka(row.currentSales)}
      </p>
    </div>
  );
}

function ChartTooltip({ active, payload, label, money }) {
  if (!active || !payload?.length) return null;
  const value = payload[0].value;
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
      <p className="font-semibold text-dark">{label}</p>
      <p className="mt-0.5 text-slate-600">
        {money ? formatTaka(value) : `${value} copies`}
      </p>
    </div>
  );
}

/* ---------- Ranked Horizontal Bar Chart ---------- */

function RankedBarChart({ data, emptyLabel = 'No sales recorded yet.' }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 text-xs text-slate-500">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 32, left: 4, bottom: 4 }}
          barCategoryGap="24%"
        >
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: SLATE }}
          />
          <YAxis
            type="category"
            dataKey="name"
            axisLine={false}
            tickLine={false}
            width={130}
            tick={{ fontSize: 12, fill: '#334155' }}
          />
          <Tooltip
            cursor={{ fill: '#F8FAFC' }}
            content={<ChartTooltip />}
          />
          <Bar
            dataKey="value"
            fill={INK}
            radius={[0, 4, 4, 0]}
            maxBarSize={20}
            background={{ fill: '#F8FAFC', radius: 4 }}
          >
            <LabelList
              dataKey="value"
              position="right"
              style={{ fontSize: 11, fontWeight: 600, fill: '#334155' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ---------- Profit Area Chart ---------- */

function ProfitAreaChart({ data }) {
  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="profitFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={INK} stopOpacity={0.14} />
              <stop offset="100%" stopColor={INK} stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 12, fill: SLATE }}
            tickMargin={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={48}
            tick={{ fontSize: 11, fill: SLATE }}
            tickFormatter={value => `৳${formatK(value)}`}
          />
          <Tooltip
            cursor={{ stroke: '#CBD5E1', strokeDasharray: '4 4' }}
            content={<ChartTooltip money />}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={INK}
            strokeWidth={2}
            fill="url(#profitFill)"
            dot={{ r: 3.5, fill: '#fff', stroke: INK, strokeWidth: 2 }}
            activeDot={{ r: 5, fill: INK }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default Dashboard;
