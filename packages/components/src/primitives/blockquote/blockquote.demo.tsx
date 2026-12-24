import { Blockquote } from "@hex-core/components";

/**
 * A quote with a linked source, and a pull quote.
 * @returns The demo
 */
export function BlockquoteDemo() {
	return (
		<div className="grid w-full max-w-lg gap-10">
			<Blockquote
				attribution="Tim Berners-Lee"
				source="Press release for the Web Accessibility Initiative"
				cite="https://www.w3.org/Press/IPO-announce"
			>
				<p>The power of the Web is in its universality.</p>
			</Blockquote>
			<Blockquote variant="pull" attribution="Support team, internal review">
				<p>Most tickets were about one missing sentence.</p>
			</Blockquote>
		</div>
	);
}
