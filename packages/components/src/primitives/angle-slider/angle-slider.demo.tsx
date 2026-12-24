"use client";

import * as React from "react";
import { AngleSlider } from "@hex-core/components";

/**
 * AngleSlider demo: a gradient preview driven by the dial, the three sizes,
 * custom center content, and disabled.
 * @returns The demo
 */
export function AngleSliderDemo() {
	const [angle, setAngle] = React.useState(135);
	return (
		<div className="grid gap-6">
			<div className="flex items-center gap-6">
				<AngleSlider aria-label="Gradient angle" size="lg" value={angle} onValueChange={setAngle} step={5} />
				<div
					role="img"
					aria-label={`Gradient at ${angle} degrees`}
					className="size-36 rounded-lg border border-foreground/[0.08]"
					style={{
						background: `linear-gradient(${angle}deg, hsl(var(--primary)), hsl(var(--background)))`,
					}}
				/>
			</div>
			<div className="flex items-center gap-6">
				<AngleSlider aria-label="Wind direction" defaultValue={45} step={45}>
					Wind
				</AngleSlider>
				<AngleSlider aria-label="Small dial" size="sm" defaultValue={270} />
				<AngleSlider aria-label="Locked dial" size="sm" defaultValue={90} disabled />
			</div>
		</div>
	);
}
