import { MarketingGallery } from "@hex-core/components";

const PHOTOS = [
	{ caption: "Morning", tone: "bg-chart-1" },
	{ caption: "Counter", tone: "bg-chart-2" },
	{ caption: "Kitchen", tone: "bg-chart-3" },
	{ caption: "Terrace", tone: "bg-chart-4" },
	{ caption: "Evening", tone: "bg-chart-5" },
	{ caption: "Street", tone: "bg-muted" },
];

/** MarketingGallery demo: a mosaic whose first photo is large. Color tiles stand in for photos. */
export function MarketingGalleryDemo() {
	return (
		<MarketingGallery
			className="w-full"
			layout="mosaic"
			title="A look inside"
			photos={PHOTOS.map(({ caption, tone }) => ({
				caption,
				image: <div className={`size-full ${tone}`} />,
			}))}
		/>
	);
}
