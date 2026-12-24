"use client";

import * as React from "react";
import { cn } from "../../lib/utils.js";

// Local ambient: bundlers replace `process.env.NODE_ENV` at build time. Avoids
// pulling @types/node in for one development warning.
declare const process: { env: { NODE_ENV?: string } } | undefined;

/**
 * Side-by-side comparison table. Subjects are columns; attributes are
 * rows; cells render the per-subject value for that attribute. With
 * `highlightDifferences`, cells whose value differs from the row's
 * first non-empty cell get a subtle accent — handy for vocab pairs
 * (term ↔ translation), feature matrices (Linux vs Mac vs Windows),
 * before/after comparisons. Pure HTML; no heavy peer.
 *
 * @example
 * <CompareTable
 *   subjects={[
 *     { id: "linux", label: "Linux" },
 *     { id: "mac", label: "Mac" },
 *     { id: "win", label: "Windows" },
 *   ]}
 *   attributes={[
 *     { id: "kernel", label: "Kernel", values: { linux: "Linux", mac: "Darwin", win: "NT" } },
 *     { id: "fs", label: "Default FS", values: { linux: "ext4", mac: "APFS", win: "NTFS" } },
 *   ]}
 * />
 */
export type CompareSubject = {
	id: string;
	label: React.ReactNode;
};

export type CompareAttribute = {
	id: string;
	label: React.ReactNode;
	/** Map of subjectId → cell content. Missing keys render as "—". */
	values: Record<string, React.ReactNode>;
};

export interface CompareTableProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Columns. */
	subjects: CompareSubject[];
	/** Rows. */
	attributes: CompareAttribute[];
	/** When true, cells whose value differs from the row's first non-empty cell get a subtle accent. */
	highlightDifferences?: boolean;
	/** Fired when a body cell is clicked. */
	onCellClick?: (subjectId: string, attributeId: string) => void;
}

const EMPTY_PLACEHOLDER = "—";

/** What a cell shows. React draws nothing for a boolean, so spell it out. */
function displayValue(raw: React.ReactNode): React.ReactNode {
	if (raw == null || raw === "") return EMPTY_PLACEHOLDER;
	if (typeof raw === "boolean") return raw ? "Yes" : "No";
	return raw;
}

function CompareTable({
	subjects,
	attributes,
	highlightDifferences = false,
	onCellClick,
	className,
	...rest
}: CompareTableProps) {
	const id = React.useId();
	// Surface a developer-facing console.warn when an attribute references a
	// subjectId that isn't actually in `subjects` — easy mistake when the
	// consumer rebuilds rows from a different source than columns.
	const warnedRef = React.useRef(false);
	const isDev = typeof process !== "undefined" && process.env.NODE_ENV !== "production";
	if (isDev && !warnedRef.current) {
		const subjectIds = new Set(subjects.map((s) => s.id));
		for (const attr of attributes) {
			for (const valueId of Object.keys(attr.values)) {
				if (!subjectIds.has(valueId)) {
					warnedRef.current = true;
					console.warn(
						`[hex-core/CompareTable] Attribute "${attr.id}" has a value for subjectId "${valueId}" that isn't in the subjects array. The cell will not render.`,
					);
					break;
				}
			}
			if (warnedRef.current) break;
		}
	}

	return (
		// A focusable region, so the table can be scrolled from the keyboard.
		<div
			role="region"
			aria-label="Comparison table"
			tabIndex={0}
			{...rest}
			data-hex-compare-table
			className={cn(
				"relative overflow-x-auto rounded-lg border focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
				className,
			)}
		>
			<table className="w-full border-collapse text-sm">
				<thead>
					<tr data-hex-compare-table-header>
						<th
							scope="col"
							className="sticky left-0 z-10 border-b bg-card px-3 py-2 text-left text-xs font-medium text-muted-foreground"
						>
							<span className="sr-only">Attribute</span>
						</th>
						{subjects.map((subject, col) => (
							<th
								key={subject.id}
								id={`${id}-col-${col}`}
								scope="col"
								data-hex-compare-table-subject
								data-subject-id={subject.id}
								className="border-b bg-card px-3 py-2 text-left font-semibold"
							>
								{subject.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{attributes.map((attr, row) => {
						// Find the row's reference value (first non-empty cell among the
						// subjects we're rendering, preserving display order).
						const reference = highlightDifferences
							? subjects.map((s) => attr.values[s.id]).find((v) => v != null && v !== "")
							: undefined;
						return (
							<tr key={attr.id} data-hex-compare-table-row data-attribute-id={attr.id}>
								<th
									id={`${id}-row-${row}`}
									scope="row"
									className="sticky left-0 z-10 border-b bg-card px-3 py-2 text-left font-medium"
								>
									{attr.label}
								</th>
								{subjects.map((subject, col) => {
									const raw = attr.values[subject.id];
									const isEmpty = raw == null || raw === "";
									// Skip diff for non-primitive values: ReactElements stringify
									// to "[object Object]" and would all flag as different. Only
									// run the comparison when both raw + reference are scalar.
									const isComparable =
										(typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") &&
										(typeof reference === "string" ||
											typeof reference === "number" ||
											typeof reference === "boolean");
									const differs =
										highlightDifferences &&
										!isEmpty &&
										reference !== undefined &&
										isComparable &&
										String(raw) !== String(reference);
									const interactive = Boolean(onCellClick);
									const content = (
										<>
											{displayValue(raw)}
											{differs ? <span className="sr-only"> (different)</span> : null}
										</>
									);
									const contentId = `${id}-cell-${row}-${col}`;
									return (
										<td
											key={subject.id}
											data-hex-compare-table-cell
											data-subject-id={subject.id}
											data-attribute-id={attr.id}
											data-differs={differs}
											className={cn(
												"relative border-b px-3 py-2 align-top",
												differs && "bg-accent/30 text-accent-foreground",
												isEmpty && "text-muted-foreground",
												interactive && "cursor-pointer transition-all duration-[var(--duration-normal,200ms)] ease-out active:scale-[0.98] hover:bg-muted/40",
											)}
											onClick={interactive ? () => onCellClick?.(subject.id, attr.id) : undefined}
										>
											{interactive ? (
												<>
													{/* Covers the cell behind its content, so links in the content
													    still work. Its click bubbles to the cell. */}
													<button
														type="button"
														aria-labelledby={`${id}-row-${row} ${id}-col-${col} ${contentId}`}
														className="absolute inset-0 cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
													/>
													<div id={contentId} className="relative w-fit">
														{content}
													</div>
												</>
											) : (
												content
											)}
										</td>
									);
								})}
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

export { CompareTable };
