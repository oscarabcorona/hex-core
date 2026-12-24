"use client";

import { AreaChart, BarChart, LineChart, PieChart } from "@hex-core/components";

const VISITORS = [
	{ month: "Jan", desktop: 1860, mobile: 800 },
	{ month: "Feb", desktop: 3050, mobile: 2000 },
	{ month: "Mar", desktop: 2370, mobile: 1200 },
	{ month: "Apr", desktop: 730, mobile: 1900 },
	{ month: "May", desktop: 2090, mobile: 1300 },
	{ month: "Jun", desktop: 2140, mobile: 1400 },
];

const CASH = [
	{ quarter: "Q1", income: 42_000, costs: -31_000 },
	{ quarter: "Q2", income: 38_000, costs: -35_500 },
	{ quarter: "Q3", income: 51_000, costs: -33_000 },
	{ quarter: "Q4", income: 60_500, costs: -40_000 },
];

const LATENCY = [
	{ day: "Mon", p50: 120, p95: 212, p99: 340 },
	{ day: "Tue", p50: 118, p95: 198, p99: 322 },
	{ day: "Wed", p50: 131, p95: 240, p99: 410 },
	{ day: "Thu", p50: 125, p95: 221, p99: 365 },
	{ day: "Fri", p50: 119, p95: 204, p99: 330 },
];

const PLANS = [
	{ plan: "Free", seats: 620 },
	{ plan: "Team", seats: 280 },
	{ plan: "Business", seats: 140 },
	{ plan: "Enterprise", seats: 60 },
];

const REGIONS = [
	{ region: "Northern Europe", tickets: 128 },
	{ region: "Latin America", tickets: 96 },
	{ region: "Southeast Asia", tickets: 74 },
];

const DEVICES = [
	{ key: "desktop", label: "Desktop" },
	{ key: "mobile", label: "Mobile" },
] as const;

/**
 * Every chart type with fixed data, negative values included.
 * @returns The demo
 */
export function ChartDemo() {
	return (
		<div className="grid w-full max-w-4xl gap-10 md:grid-cols-2">
			<BarChart
				label="Visitors by month"
				description="Visitors by month and device"
				data={VISITORS}
				categoryKey="month"
				series={DEVICES}
			/>
			<BarChart
				label="Cash flow by quarter"
				description="Income and costs by quarter"
				layout="stacked"
				data={CASH}
				categoryKey="quarter"
				valueFormat={{ style: "currency", currency: "USD", maximumFractionDigits: 0 }}
				series={[
					{ key: "income", label: "Income" },
					{ key: "costs", label: "Costs" },
				]}
			/>
			<LineChart
				label="Response time by day, in milliseconds"
				description="Response time by day, in milliseconds"
				data={LATENCY}
				categoryKey="day"
				series={[
					{ key: "p50", label: "Median" },
					{ key: "p95", label: "95th percentile" },
					{ key: "p99", label: "99th percentile" },
				]}
			/>
			<AreaChart
				label="Total visitors by month"
				description="Total visitors by month, stacked by device"
				stacked
				data={VISITORS}
				categoryKey="month"
				series={DEVICES}
			/>
			<BarChart
				label="Open tickets by region"
				description="Open tickets by region"
				orientation="horizontal"
				height={180}
				showValues
				data={REGIONS}
				categoryKey="region"
				series={[{ key: "tickets", label: "Open tickets" }]}
			/>
			<PieChart
				label="Seats by plan"
				description="Seats by plan"
				height={180}
				donut
				centerLabel={
					<>
						<span className="text-xl font-semibold">1,100</span>
						<span className="text-xs text-muted-foreground">seats</span>
					</>
				}
				data={PLANS}
				categoryKey="plan"
				valueKey="seats"
			/>
		</div>
	);
}
