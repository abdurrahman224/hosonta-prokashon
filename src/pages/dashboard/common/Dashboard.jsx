import { useMemo, useState } from 'react';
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
import { useData } from '../../../features/data/useData';
import { getKpiTone } from '../../../utils/statCardTones';
import AuthorDashboard from '../author/AuthorDashboard';
import EmployeeDashboard from '../employee/EmployeeDashboard';
import ModeratorDashboard from '../moderator/ModeratorDashboard';

/* ---------- Date helpers ---------- */

const pad = n => String(n).padStart(2, '0');

const toDateString = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const toMonthString = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

const now = new Date();
const TODAY = toDateString(now);
const THIS_MONTH = toMonthString(now);
const LAST_MONTH = toMonthString(
  new Date(now.getFullYear(), now.getMonth() - 1, 1),
);

/* ---------- Demo data generators ---------- */

const BOOK_NAMES = [
  'The Alchemist',
  'Atomic Habits',
  'Deep Work',
  'Psychology of Money',
  'Sapiens',
];

const MONTHLY_LEDGER_2026 = [
  { month: 'Jan', revenue: 640000, expense: 390000 },
  { month: 'Feb', revenue: 590000, expense: 375000 },
  { month: 'Mar', revenue: 720000, expense: 410000 },
  { month: 'Apr', revenue: 815000, expense: 445000 },
  { month: 'May', revenue: 760000, expense: 430000 },
  { month: 'Jun', revenue: 890000, expense: 465000 },
  { month: 'Jul', revenue: 845000, expense: 455000 },
  { month: 'Aug', revenue: 970000, expense: 495000 },
  { month: 'Sep', revenue: 1090000, expense: 530000 },
  { month: 'Oct', revenue: 1015000, expense: 515000 },
  { month: 'Nov', revenue: 1185000, expense: 560000 },
  { month: 'Dec', revenue: 1248000, expense: 585000 },
];

const MONTHLY_LEDGER_2025 = [
  { month: 'Jan', revenue: 480000, expense: 310000 },
  { month: 'Feb', revenue: 515000, expense: 325000 },
  { month: 'Mar', revenue: 495000, expense: 320000 },
  { month: 'Apr', revenue: 565000, expense: 345000 },
  { month: 'May', revenue: 610000, expense: 365000 },
  { month: 'Jun', revenue: 585000, expense: 358000 },
  { month: 'Jul', revenue: 645000, expense: 380000 },
  { month: 'Aug', revenue: 710000, expense: 405000 },
  { month: 'Sep', revenue: 690000, expense: 395000 },
  { month: 'Oct', revenue: 755000, expense: 425000 },
  { month: 'Nov', revenue: 810000, expense: 445000 },
  { month: 'Dec', revenue: 865000, expense: 465000 },
];

function buildMonthlySeries(year) {
  const base = year === '2025' ? MONTHLY_LEDGER_2025 : MONTHLY_LEDGER_2026;
  const baselinePrev = year === '2025' ? 460000 : 865000;

  return base.map((item, idx) => {
    const prevRevenue = idx === 0 ? baselinePrev : base[idx - 1].revenue;
    const growthPct = Number(
      (((item.revenue - prevRevenue) / prevRevenue) * 100).toFixed(1),
    );
    return {
      month: item.month,
      revenue: item.revenue,
      expense: item.expense,
      profit: item.revenue - item.expense,
      currentSales: item.revenue,
      previousSales: prevRevenue,
      growthPct,
    };
  });
}

function seededNumber(seed, index, max) {
  let hash = 0;
  const text = `${seed}-${index}`;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) % 100000;
  }
  return (hash % max) + 1;
}

function getBestSellersByDate(date) {
  return BOOK_NAMES.map((name, i) => ({
    name,
    value: seededNumber(date, i, 60),
  })).sort((a, b) => b.value - a.value);
}

function getBestSellersByMonth(month) {
  return BOOK_NAMES.map((name, i) => ({
    name,
    value: seededNumber(month, i, 500),
  })).sort((a, b) => b.value - a.value);
}

function getProfitByMonth(month) {
  return ['Week 1', 'Week 2', 'Week 3', 'Week 4'].map((name, i) => ({
    name,
    value: seededNumber(month, i, 40000) + 20000,
  }));
}

const formatTaka = value => `৳${Number(value || 0).toLocaleString('en-IN')}`;
const formatK = value => {
  const abs = Math.abs(Number(value || 0));
  if (abs >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (abs >= 1000) return `${Math.round(value / 1000)}k`;
  return String(value);
};

const monthLabel = month => {
  const [year, m] = month.split('-').map(Number);
  return new Date(year, m - 1, 1).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
  });
};

const previousMonth = month => {
  const [year, m] = month.split('-').map(Number);
  return toMonthString(new Date(year, m - 2, 1));
};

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
  const { books, orders } = useData();

  const [ledgerYear, setLedgerYear] = useState('2026');
  const [bestDate, setBestDate] = useState(TODAY);
  const [bestMonth, setBestMonth] = useState(THIS_MONTH);
  const [profitMonth, setProfitMonth] = useState(LAST_MONTH);

  const monthlySeries = useMemo(
    () => buildMonthlySeries(ledgerYear),
    [ledgerYear],
  );
  const latestMonth = monthlySeries[monthlySeries.length - 1];
  const latestGrowth = latestMonth?.growthPct ?? 0;

  const dailyBest = useMemo(() => getBestSellersByDate(bestDate), [bestDate]);
  const monthlyBest = useMemo(
    () => getBestSellersByMonth(bestMonth),
    [bestMonth],
  );
  const profitData = useMemo(
    () => getProfitByMonth(profitMonth),
    [profitMonth],
  );
  const profitTotal = profitData.reduce((sum, item) => sum + item.value, 0);
  const prevProfitTotal = useMemo(
    () =>
      getProfitByMonth(previousMonth(profitMonth)).reduce(
        (sum, item) => sum + item.value,
        0,
      ),
    [profitMonth],
  );
  const profitChange = prevProfitTotal
    ? ((profitTotal - prevProfitTotal) / prevProfitTotal) * 100
    : 0;

  const stats = [
    { title: 'Total Books', value: books?.length ?? 0 },
    { title: 'Total Users', value: '2,845' },
    { title: 'Total Sales', value: orders?.length ?? 0 },
    { title: 'Total Revenue', value: formatTaka(1248000) },
    { title: "This Month's Expense", value: formatTaka(585000) },
    { title: 'Total Authors', value: 48 },
  ];

  return (
    <div className="space-y-4">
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
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* 1. Monthly Revenue & Expense */}
      <ChartCard
        title="Monthly Revenue & Expense"
        subtitle="Revenue vs. expense by month"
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
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
          </div>
        }
      >
        <div className="h-64 w-full">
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
        </div>
      </ChartCard>

      {/* 2. Two Comparison Charts: Up & Down */}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Sales vs. Previous Month"
          subtitle="Current month vs. prior month trend"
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
          title="Monthly Growth & Loss (%)"
          subtitle="Percentage change from previous month"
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
        <ChartCard
          title={
            bestDate === TODAY
              ? "Today's Best Selling Books"
              : 'Best Selling Books'
          }
          subtitle="Copies sold"
          filter={
            <input
              type="date"
              value={bestDate}
              max={TODAY}
              onChange={e => e.target.value && setBestDate(e.target.value)}
              className={filterClass}
              aria-label="Select date"
            />
          }
        >
          <RankedBarChart data={dailyBest} />
        </ChartCard>

        <ChartCard
          title={
            bestMonth === THIS_MONTH
              ? "This Month's Best Selling Books"
              : 'Monthly Best Selling Books'
          }
          subtitle="Copies sold"
          filter={
            <input
              type="month"
              value={bestMonth}
              max={THIS_MONTH}
              onChange={e => e.target.value && setBestMonth(e.target.value)}
              className={filterClass}
              aria-label="Select month"
            />
          }
        >
          <RankedBarChart data={monthlyBest} />
        </ChartCard>
      </div>

      {/* 4. Profit Overview */}
      <ProfitCard
        month={profitMonth}
        data={profitData}
        total={profitTotal}
        change={profitChange}
        filter={
          <input
            type="month"
            value={profitMonth}
            max={THIS_MONTH}
            onChange={e => e.target.value && setProfitMonth(e.target.value)}
            className={filterClass}
            aria-label="Select month"
          />
        }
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

function ProfitCard({ month, data, total, change, filter }) {
  const isUp = change >= 0;
  const values = data.map(item => item.value);
  const best = data.reduce((a, b) => (b.value > a.value ? b : a));
  const lowest = data.reduce((a, b) => (b.value < a.value ? b : a));
  const average = Math.round(
    values.reduce((sum, v) => sum + v, 0) / values.length,
  );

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
          <p className="text-xs text-slate-500">
            Profit overview · {monthLabel(month)}
          </p>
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
        {filter}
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
        This Month: <span className="font-semibold text-dark">{formatTaka(row.currentSales)}</span>
      </p>
      <p className="text-slate-600">
        Previous: <span className="font-medium text-dark">{formatTaka(row.previousSales)}</span>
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

function RankedBarChart({ data }) {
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
