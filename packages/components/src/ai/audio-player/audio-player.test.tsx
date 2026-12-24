import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import WaveSurfer from "wavesurfer.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AudioPlayer, type AudioPlayerProps } from "./audio-player.js";

const wsHandlers: Record<string, ((arg?: unknown) => void) | undefined> = {};
const wsMock = {
	on: vi.fn((event: string, cb: (arg?: unknown) => void) => {
		wsHandlers[event] = cb;
	}),
	load: vi.fn((): Promise<void> => Promise.resolve()),
	playPause: vi.fn(() => Promise.resolve()),
	play: vi.fn(() => Promise.resolve()),
	setTime: vi.fn(),
	setOptions: vi.fn(),
	getDuration: vi.fn(() => 120),
	destroy: vi.fn(),
};

vi.mock("wavesurfer.js", () => ({
	default: {
		create: vi.fn(() => wsMock),
	},
}));

beforeEach(() => {
	for (const event of Object.keys(wsHandlers)) delete wsHandlers[event];
	vi.clearAllMocks();
});

/** Renders the player and waits until its two minutes of audio are loaded. */
async function openReady(props: Partial<AudioPlayerProps> = {}) {
	const view = render(<AudioPlayer src="/a.mp3" {...props} />);
	await waitFor(() => expect(wsHandlers.error).toBeDefined());
	act(() => wsHandlers.ready?.());
	return view;
}

describe("AudioPlayer", () => {
	it("renders the player container with the play button labeled 'Play' and disabled until ready", async () => {
		render(<AudioPlayer src="/sample.mp3" />);
		const button = await screen.findByRole("button", { name: "Play" });
		expect(button).toBeDisabled();
	});

	it("enables the button and shows duration once wavesurfer fires 'ready'", async () => {
		render(<AudioPlayer src="/sample.mp3" />);
		await waitFor(() => expect(wsHandlers.ready).toBeDefined());
		wsHandlers.ready?.();
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
		});
		expect(screen.getByText(/0:00 \/ 2:00/)).toBeInTheDocument();
	});

	it("flips the aria-label to 'Pause' when wavesurfer fires 'play'", async () => {
		render(<AudioPlayer src="/sample.mp3" />);
		await waitFor(() => expect(wsHandlers.ready).toBeDefined());
		wsHandlers.ready?.();
		wsHandlers.play?.();
		await waitFor(() => {
			expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
		});
	});

	it("calls onEnded when wavesurfer fires 'finish'", async () => {
		const onEnded = vi.fn();
		render(<AudioPlayer src="/sample.mp3" onEnded={onEnded} />);
		await waitFor(() => expect(wsHandlers.finish).toBeDefined());
		wsHandlers.finish?.();
		expect(onEnded).toHaveBeenCalledOnce();
	});

	it("calls onError with the engine's error message", async () => {
		const onError = vi.fn();
		render(<AudioPlayer src="/sample.mp3" onError={onError} />);
		await waitFor(() => expect(wsHandlers.error).toBeDefined());
		wsHandlers.error?.(new Error("404 Not Found"));
		expect(onError).toHaveBeenCalledWith("404 Not Found");
	});

	it("auto-plays after ready when autoPlay is set", async () => {
		render(<AudioPlayer src="/sample.mp3" autoPlay />);
		await waitFor(() => expect(wsHandlers.ready).toBeDefined());
		wsMock.play.mockClear();
		wsHandlers.ready?.();
		expect(wsMock.play).toHaveBeenCalled();
	});
});

describe("AudioPlayer: changing the source", () => {
	it("starts over instead of keeping the state of the old track", async () => {
		const { rerender } = await openReady();
		act(() => {
			wsHandlers.play?.();
			wsHandlers.timeupdate?.(3);
		});
		expect(screen.getByText("0:03 / 2:00")).toBeInTheDocument();
		rerender(<AudioPlayer src="/b.mp3" />);
		expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
		expect(screen.getByText("0:00 / 0:00")).toBeInTheDocument();
	});
});

describe("AudioPlayer: failures", () => {
	const named = (name: string, message: string) => Object.assign(new Error(message), { name });

	it("reports playback that the browser blocks", async () => {
		const onError = vi.fn();
		wsMock.play.mockRejectedValueOnce(named("NotAllowedError", "blocked"));
		await openReady({ autoPlay: true, onError });
		await waitFor(() => expect(onError).toHaveBeenCalledWith("blocked"));
		wsMock.playPause.mockRejectedValueOnce(named("NotAllowedError", "blocked again"));
		await userEvent.click(screen.getByRole("button", { name: "Play" }));
		await waitFor(() => expect(onError).toHaveBeenCalledWith("blocked again"));
	});

	it("says nothing about playback that a pause cut short", async () => {
		const onError = vi.fn();
		await openReady({ onError });
		wsMock.playPause.mockRejectedValueOnce(named("AbortError", "interrupted"));
		await userEvent.click(screen.getByRole("button", { name: "Play" }));
		await act(async () => {});
		expect(onError).not.toHaveBeenCalled();
	});

	it("reports a failed load once, and handles the rejection", async () => {
		// The engine fires "error" and rejects too.
		const failed = Promise.reject(new Error("404"));
		const handled = vi.spyOn(failed, "catch");
		wsMock.load.mockImplementationOnce(() => {
			wsHandlers.error?.(new Error("404"));
			return failed;
		});
		const onError = vi.fn();
		render(<AudioPlayer src="/missing.mp3" onError={onError} />);
		await waitFor(() => expect(handled).toHaveBeenCalledOnce());
		expect(onError).toHaveBeenCalledOnce();
	});
});

describe("AudioPlayer: seeking with the keyboard", () => {
	it("is a slider that can't be reached before there is audio", async () => {
		render(<AudioPlayer src="/a.mp3" />);
		const slider = screen.getByRole("slider", { name: "Seek" });
		expect(slider).toHaveAttribute("aria-disabled", "true");
		expect(slider).toHaveAttribute("tabindex", "-1");
	});

	it("moves with the arrow keys, Home and End", async () => {
		await openReady();
		act(() => wsHandlers.timeupdate?.(60));
		const slider = screen.getByRole("slider", { name: "Seek" });
		expect(slider).toHaveAttribute("aria-valuemax", "120");
		expect(slider).toHaveAttribute("aria-valuenow", "60");
		expect(slider).toHaveAttribute("aria-valuetext", "1:00 / 2:00");
		await userEvent.tab();
		await userEvent.tab();
		expect(slider).toHaveFocus();
		await userEvent.keyboard("{ArrowRight}{ArrowLeft}{Home}{End}");
		expect(wsMock.setTime.mock.calls).toEqual([[65], [55], [0], [120]]);
	});

	it.each(["altKey", "ctrlKey", "metaKey"])("leaves browser shortcuts with %s alone", async (modifier) => {
		await openReady();
		act(() => wsHandlers.timeupdate?.(60));
		// fireEvent returns false when the default action was prevented.
		expect(fireEvent.keyDown(screen.getByRole("slider"), { key: "ArrowLeft", [modifier]: true })).toBe(true);
		expect(wsMock.setTime).not.toHaveBeenCalled();
	});

	it("stays inside the track", async () => {
		await openReady();
		act(() => wsHandlers.timeupdate?.(2));
		act(() => screen.getByRole("slider").focus());
		await userEvent.keyboard("{ArrowLeft}");
		expect(wsMock.setTime).toHaveBeenCalledWith(0);
	});
});

describe("AudioPlayer: colors", () => {
	it("draws the played part in the text color, and follows the theme", async () => {
		const { container } = await openReady({ style: { color: "rgb(1, 2, 3)" } });
		expect(WaveSurfer.create).toHaveBeenCalledWith(expect.objectContaining({ progressColor: "rgb(1, 2, 3)" }));
		const root = container.querySelector<HTMLElement>("[data-hex-audio-player]");
		if (root) root.style.color = "rgb(4, 5, 6)";
		document.documentElement.classList.add("dark");
		await waitFor(() => expect(wsMock.setOptions).toHaveBeenCalledWith({ progressColor: "rgb(4, 5, 6)" }));
		document.documentElement.classList.remove("dark");
	});
});
