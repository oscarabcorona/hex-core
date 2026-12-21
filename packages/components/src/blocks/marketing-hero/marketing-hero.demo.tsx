import { Button, MarketingHero } from "@hex-core/components";

/** MarketingHero demo: the photo layout. A color tile stands in for the photo. */
export function MarketingHeroDemo() {
	return (
		<MarketingHero
			className="w-full"
			layout="photo"
			title="Open every morning"
			description="The text stays readable on top of any photo."
			actions={
				<Button size="lg" variant="secondary">
					Book a visit
				</Button>
			}
			media={<div className="size-full bg-chart-2" />}
		/>
	);
}
