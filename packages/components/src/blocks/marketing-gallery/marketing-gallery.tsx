import * as React from "react";
import { cn } from "../../lib/utils.js";

/** One photo in {@link MarketingGallery}. */
export interface MarketingGalleryPhoto {
	/** The picture — an `<img>` or your framework's image component, with real alt text. */
	image: React.ReactNode;
	/** Short caption under the photo. */
	caption?: React.ReactNode;
	/** Makes the photo a link, e.g. to a larger version. */
	href?: string;
}

/** Props for {@link MarketingGallery}. */
export interface MarketingGalleryProps {
	/** The photos, in display order. */
	photos: ReadonlyArray<MarketingGalleryPhoto>;
	/** Section eyebrow above the title. */
	eyebrow?: React.ReactNode;
	/** Section heading. */
	title?: React.ReactNode;
	/** Section subcopy below the heading. */
	description?: React.ReactNode;
	/** `grid` (default) for equal photos, `mosaic` to make the first photo four times as big. */
	layout?: "grid" | "mosaic";
	/** Photos per row on ≥lg: `three` (default) or `four`. Phones always show two. */
	columns?: "three" | "four";
	/** Link or button below the photos, e.g. "See all photos". */
	actions?: React.ReactNode;
	/** Additional classes applied to the root `<section>`. */
	className?: string;
}

/**
 * Photo gallery section for a place or a portfolio: a responsive grid of
 * photos with optional captions. Photos are cropped to one shape, so a mixed
 * set still lines up. Presentational and theme-driven.
 */
export function MarketingGallery({
	photos,
	eyebrow,
	title,
	description,
	layout = "grid",
	columns = "three",
	actions,
	className,
}: MarketingGalleryProps) {
	const hasHeading = Boolean(eyebrow || title || description);
	return (
		<section className={cn("bg-background py-16 sm:py-24", className)}>
			<div className="mx-auto max-w-7xl px-6 lg:px-8">
				{hasHeading ? (
					<div className="flex max-w-2xl flex-col gap-4">
						{eyebrow ? (
							<p className="text-sm font-semibold uppercase tracking-wide text-primary">{eyebrow}</p>
						) : null}
						{title ? (
							<h2 className="text-balance text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
								{title}
							</h2>
						) : null}
						{description ? (
							<p className="text-pretty text-lg text-muted-foreground">{description}</p>
						) : null}
					</div>
				) : null}
				<ul
					className={cn(
						"grid grid-cols-2 gap-3 sm:gap-4",
						columns === "four" ? "lg:grid-cols-4" : "lg:grid-cols-3",
						hasHeading && "mt-10",
					)}
				>
					{photos.map((photo, index) => {
						const featured = layout === "mosaic" && index === 0;
						// The large frame takes its height from the photos beside it. `size`
						// containment keeps a tall photo from stretching the whole mosaic.
						const frame = cn(
							"relative block overflow-hidden rounded-xl bg-muted [&_img]:size-full [&_img]:object-cover",
							featured ? "aspect-[4/3] lg:aspect-auto lg:min-h-72 lg:flex-1 lg:[contain:size]" : "aspect-[4/3]",
						);
						return (
							<li key={index} className={cn(featured && "col-span-2 row-span-2")}>
								<figure className="flex h-full flex-col gap-2">
									{photo.href ? (
										<a
											href={photo.href}
											className={cn(
												frame,
												"transition-all duration-[var(--duration-normal,200ms)] ease-out hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
											)}
										>
											{photo.image}
										</a>
									) : (
										<div className={frame}>{photo.image}</div>
									)}
									{photo.caption ? (
										<figcaption className="text-sm text-muted-foreground">{photo.caption}</figcaption>
									) : null}
								</figure>
							</li>
						);
					})}
				</ul>
				{actions ? <div className="mt-8 flex flex-wrap items-center gap-4">{actions}</div> : null}
			</div>
		</section>
	);
}
