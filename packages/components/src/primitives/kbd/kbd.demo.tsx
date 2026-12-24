import { Kbd, KbdGroup } from "@hex-core/components";

/**
 * Combinations, a sequence, sizes, and a key inside a sentence.
 * @returns The demo
 */
export function KbdDemo() {
	return (
		<div className="grid w-full max-w-md gap-6 text-sm">
			<div className="flex items-center justify-between gap-4 border-b pb-3">
				<span>Open the command menu</span>
				<KbdGroup>
					<Kbd>⌘</Kbd>
					<Kbd>K</Kbd>
				</KbdGroup>
			</div>
			<div className="flex items-center justify-between gap-4 border-b pb-3">
				<span>Go to home</span>
				<KbdGroup separator="then" separatorLabel="then">
					<Kbd>G</Kbd>
					<Kbd>H</Kbd>
				</KbdGroup>
			</div>
			<p>
				Press <Kbd size="sm">Esc</Kbd> to close the panel.
			</p>
			<div className="flex items-center gap-3">
				<Kbd size="sm">⇧</Kbd>
				<Kbd size="md">⇧</Kbd>
				<Kbd size="lg">⇧</Kbd>
			</div>
		</div>
	);
}
