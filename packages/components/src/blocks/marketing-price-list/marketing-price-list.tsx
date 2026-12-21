import * as React from "react";
import { cn } from "../../lib/utils.js";

/** One line in a {@link MarketingPriceListCategory}. */
export interface MarketingPriceListItem {
	/** What is sold, e.g. "Sourdough loaf" or "Teeth cleaning". */
	name: React.ReactNode;
	/** The price as it should read, e.g. "$6" or "from $40". */
	price: React.ReactNode;
	/** Ingredients, duration or what is included. */
	description?: React.ReactNode;
	/** Small tag beside the name, e.g. a `<Badge>` with "Vegan" or "New". */
	badge?: React.ReactNode;
}

/** A named group of items, e.g. "Breads" or "Haircuts". */
export interface MarketingPriceListCategory {
	/** Group name. */
	title: React.ReactNode;
	/** One line about the group. */
	description?: React.ReactNode;
	/** The items in this group. */
	items: ReadonlyArray<MarketingPriceListItem>;
}

/** Props for {@link MarketingPriceList}. */
export interface MarketingPriceListProps {
	/** Groups of items, in display order. */
	categories: ReadonlyArray<MarketingPriceListCategory>;
	/** Section eyebrow above the title. */
	eyebrow?: React.ReactNode;
	/** Section heading. */
	title?: React.ReactNode;
	/** Section subcopy below the heading. */
	description?: React.ReactNode;
	/** Groups side by side on ≥lg: `two` (default) or `one`. */
	columns?: "one" | "two";
	/** Small print below the list, e.g. taxes or allergens. */
	footnote?: React.ReactNode;
	/** Link or button below the list, e.g. "Order by phone". */
	actions?: React.ReactNode;
	/** Additional classes applied to the root `<section>`. */
	className?: string;
}

/**
 * Menu or price list grouped by category: a name, a leader line and a price
 * on each line. For things and services with one price each, unlike
 * `MarketingPricing`, which compares subscription plans. Presentational and
 * theme-driven.
 */
export function MarketingPriceList({
	categories,
	eyebrow,
	title,
	description,
	columns = "two",
	footnote,
	actions,
	className,
}: MarketingPriceListProps) {
	const hasHeading = Boolean(eyebrow || title || description);
	const CategoryHeading = title ? "h3" : "h2";
	return (
		<section className={cn("bg-background py-16 sm:py-24", className)}>
			<div
				className={cn("mx-auto px-6 lg:px-8", columns === "one" ? "max-w-3xl" : "max-w-7xl")}
			>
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
				<div
					className={cn(
						"grid grid-cols-1 gap-x-16 gap-y-12",
						columns === "two" && "lg:grid-cols-2",
						hasHeading && "mt-10",
					)}
				>
					{categories.map((category, categoryIndex) => (
						<div key={categoryIndex} className="flex min-w-0 flex-col gap-5">
							<div className="flex flex-col gap-1 border-b border-border pb-3">
								<CategoryHeading className="text-xl font-semibold tracking-tight text-foreground">
									{category.title}
								</CategoryHeading>
								{category.description ? (
									<p className="text-sm text-muted-foreground">{category.description}</p>
								) : null}
							</div>
							<ul className="flex flex-col gap-4">
								{category.items.map((item, itemIndex) => (
									<li key={itemIndex} className="flex flex-col gap-1">
										<div className="flex items-baseline gap-3">
											<span className="flex min-w-0 flex-wrap items-center gap-2 font-medium text-foreground">
												{item.name}
												{item.badge}
											</span>
											<span
												aria-hidden="true"
												className="h-px min-w-4 flex-1 bg-foreground/15"
											/>
											<span className="flex-none font-medium tabular-nums text-foreground">
												{item.price}
											</span>
										</div>
										{item.description ? (
											<p className="max-w-prose text-pretty text-sm text-muted-foreground">
												{item.description}
											</p>
										) : null}
									</li>
								))}
							</ul>
						</div>
					))}
				</div>
				{footnote ? <p className="mt-10 text-sm text-muted-foreground">{footnote}</p> : null}
				{actions ? <div className="mt-8 flex flex-wrap items-center gap-4">{actions}</div> : null}
			</div>
		</section>
	);
}
