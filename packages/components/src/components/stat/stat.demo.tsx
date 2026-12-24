import { Stat, StatGroup, StatHelp, StatLabel, StatTrend, StatValue } from "@hex-core/components";

/**
 * Three figures, including one where a fall is good news.
 * @returns The demo
 */
export function StatDemo() {
	return (
		<StatGroup aria-label="This month" className="max-w-3xl">
			<Stat variant="card">
				<StatLabel>Revenue</StatLabel>
				<StatValue>$48,200</StatValue>
				<StatTrend direction="up">12%</StatTrend>
				<StatHelp>Compared with February</StatHelp>
			</Stat>
			<Stat variant="card">
				<StatLabel>Error rate</StatLabel>
				<StatValue>0.4%</StatValue>
				<StatTrend direction="down" sentiment="positive">
					0.2 points
				</StatTrend>
				<StatHelp>Lower is better</StatHelp>
			</Stat>
			<Stat variant="card">
				<StatLabel>New accounts</StatLabel>
				<StatValue>1,204</StatValue>
				<StatTrend direction="down">3%</StatTrend>
				<StatHelp>Compared with February</StatHelp>
			</Stat>
			<Stat variant="card">
				<StatLabel>Seats</StatLabel>
				<StatValue>320</StatValue>
				<StatTrend direction="flat" />
				<StatHelp>Since the last renewal</StatHelp>
			</Stat>
		</StatGroup>
	);
}
