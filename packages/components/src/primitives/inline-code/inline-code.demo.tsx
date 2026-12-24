import { InlineCode } from "@hex-core/components";

/**
 * Inline code in body copy, in a heading, and wrapping when long.
 * @returns The demo
 */
export function InlineCodeDemo() {
	return (
		<div className="grid w-full max-w-sm gap-4 text-sm leading-7">
			<h3 className="text-xl font-semibold">
				The <InlineCode>timeout</InlineCode> option
			</h3>
			<p>
				Run <InlineCode>pnpm build</InlineCode> after editing <InlineCode>tokens.json</InlineCode>.
			</p>
			<p>
				The output goes to{" "}
				<InlineCode>packages/components/dist/primitives/inline-code/inline-code.js</InlineCode>.
			</p>
		</div>
	);
}
