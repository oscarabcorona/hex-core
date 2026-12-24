import { appendFileSync } from "node:fs";

/** What one finished proof covered. */
export interface ProofRecord {
	/** Catalog name of the component. */
	component: string;
	/** How it was proved. */
	kind: "options" | "examples" | "states" | "settings" | "solver" | "inputs" | "off";
	/** The option that switched it off, for an `off` proof. */
	option?: string;
	/** Combinations, state and action pairs, laws, or inputs checked. */
	cases: number;
	/** What a hand-written proof covered, or why some examples were left out. */
	what?: string;
	/** Distinct states reached, for a state proof. */
	states?: number;
	/** Set when some states were left: every sequence of up to this many actions was covered. */
	depth?: number;
	/** Set when nothing could be proved, with the reason. */
	unproved?: string;
	/** Laws it is allowed to break, and why. */
	accepted?: { law: string; why: string }[];
	/** Most controls tried in one state. */
	tried?: number;
	/** Most controls there were in one state, or how many examples there are. */
	total?: number;
	/** Options that never change the page. */
	silent?: string[];
}

/**
 * Add a finished proof to the report named by `PROOF_REPORT`, one JSON line
 * each. Does nothing in a normal test run.
 * @param proof - What was covered
 */
export function record(proof: ProofRecord): void {
	const file = process.env.PROOF_REPORT;
	if (file) appendFileSync(file, `${JSON.stringify(proof)}\n`);
}
