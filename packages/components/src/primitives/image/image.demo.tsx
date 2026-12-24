import { Image } from "@hex-core/components";

const LANDSCAPE = `data:image/svg+xml,${encodeURIComponent(
	'<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 160 90"><rect width="160" height="90" fill="lightsteelblue"/><circle cx="124" cy="24" r="10" fill="ivory"/><path d="M0 90 50 40l40 35 25-20 45 35z" fill="slategray"/></svg>',
)}`;

/**
 * A loaded image, two fit modes, and the default and custom fallbacks.
 * @returns The demo
 */
export function ImageDemo() {
	return (
		<div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
			<Image className="sm:col-span-2" ratio={16 / 9} alt="Two hills under a clear sky" src={LANDSCAPE} />
			<Image className="border" ratio={1} fit="cover" alt="Hills, cropped to a square" src={LANDSCAPE} />
			<Image className="border" ratio={1} fit="contain" alt="Hills, shown whole" src={LANDSCAPE} />
			<Image ratio={16 / 9} alt="Cover that is missing" />
			<Image ratio={16 / 9} alt="Product photo" fallback={<span>No photo yet</span>} />
		</div>
	);
}
