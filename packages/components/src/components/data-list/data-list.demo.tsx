import { Badge, DataList, DataListItem, DataListLabel, DataListValue } from "@hex-core/components";

/**
 * The horizontal, vertical and grid layouts.
 * @returns The demo
 */
export function DataListDemo() {
	return (
		<div className="grid w-full max-w-lg gap-10">
			<DataList divided>
				<DataListItem>
					<DataListLabel>Order</DataListLabel>
					<DataListValue selectAll>ord_8f2k1c90</DataListValue>
				</DataListItem>
				<DataListItem>
					<DataListLabel>Status</DataListLabel>
					<DataListValue>
						<Badge variant="secondary">Paid</Badge>
					</DataListValue>
				</DataListItem>
				<DataListItem>
					<DataListLabel>Ship to</DataListLabel>
					<DataListValue>14 Rue Oberkampf, 75011 Paris</DataListValue>
				</DataListItem>
			</DataList>
			<DataList layout="vertical">
				<DataListItem>
					<DataListLabel>Public key</DataListLabel>
					<DataListValue selectAll>pk_example_51Hq2vKx9TzLmN4rWbYcJdEfGhUiOpAsDfGhJkLzXcVbNm</DataListValue>
				</DataListItem>
			</DataList>
			<DataList layout="grid">
				<DataListItem>
					<DataListLabel>Region</DataListLabel>
					<DataListValue>Frankfurt</DataListValue>
				</DataListItem>
				<DataListItem>
					<DataListLabel>Plan</DataListLabel>
					<DataListValue>Team</DataListValue>
				</DataListItem>
			</DataList>
		</div>
	);
}
