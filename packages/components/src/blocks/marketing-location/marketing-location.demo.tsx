import { Button, MarketingLocation } from "@hex-core/components";

/** MarketingLocation demo: address, opening hours and a tile where the map goes. */
export function MarketingLocationDemo() {
	return (
		<MarketingLocation
			className="w-full"
			title="Visit us"
			address={
				<>
					12 Mill Street
					<br />
					Springfield
				</>
			}
			contact={<a href="tel:+15550100">555 0100</a>}
			hours={[
				{ days: "Monday to Friday", hours: "9:00 – 18:00" },
				{ days: "Saturday", hours: "9:00 – 14:00" },
				{ days: "Sunday", hours: "Closed" },
			]}
			map={<div className="size-full bg-chart-2" />}
			actions={<Button>Get directions</Button>}
		/>
	);
}
