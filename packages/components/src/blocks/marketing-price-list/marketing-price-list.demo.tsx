import { Badge, MarketingPriceList } from "@hex-core/components";

/** MarketingPriceList demo: two groups, one item with a badge. */
export function MarketingPriceListDemo() {
	return (
		<MarketingPriceList
			className="w-full"
			title="Prices"
			categories={[
				{
					title: "Cuts",
					items: [
						{ name: "Short cut", price: "$25", description: "30 minutes" },
						{ name: "Long cut", price: "$40", description: "50 minutes" },
					],
				},
				{
					title: "Color",
					items: [
						{ name: "Root color", price: "$60" },
						{ name: "Full color", price: "$95", badge: <Badge variant="secondary">Popular</Badge> },
					],
				},
			]}
			footnote="Prices include tax."
		/>
	);
}
