"use client";

import { AudioPlayer } from "@hex-core/components";

export function AudioPlayerDemo() {
	return (
		<div className="w-full max-w-md">
			<AudioPlayer src="/audio-sample.wav" />
			<p className="mt-2 text-xs text-muted-foreground">
				Headless playback control. Pass a URL or Blob, optionally `autoPlay` and `onEnded`.
			</p>
		</div>
	);
}
