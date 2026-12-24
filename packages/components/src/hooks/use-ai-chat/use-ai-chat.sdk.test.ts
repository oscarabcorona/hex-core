import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HexUIMessage } from "../types.js";
import { useAIChat } from "./use-ai-chat.js";

/*
 * Runs the real AI SDK against a stubbed fetch. The other test file mocks
 * useChat, so it can't tell whether the SDK understands what we pass.
 */

const fetchSpy = vi.fn<typeof fetch>();

/** An answer in the AI SDK's stream format. */
function answer(text: string): Response {
	const chunks = [
		{ type: "start", messageId: "reply" },
		{ type: "text-start", id: "t" },
		{ type: "text-delta", id: "t", delta: text },
		{ type: "text-end", id: "t" },
		{ type: "finish" },
	];
	const body = chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`).join("");
	return new Response(`${body}data: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
}

/** The last request the SDK made. */
function lastRequest() {
	const [url, init] = fetchSpy.mock.lastCall ?? [];
	return { url, headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) };
}

beforeEach(() => {
	fetchSpy.mockReset();
	fetchSpy.mockImplementation(async () => answer("hello"));
	vi.stubGlobal("fetch", fetchSpy);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("useAIChat with the real SDK", () => {
	it("posts to /api/chat by default and streams the answer", async () => {
		const { result } = renderHook(() => useAIChat());
		act(() => result.current.composer.onSubmit("hi"));
		await waitFor(() => expect(result.current.messages.at(-1)?.content).toBe("hello"));
		expect(lastRequest().url).toBe("/api/chat");
		await waitFor(() => expect(result.current.status).toBe("ready"));
	});

	it("sends api, headers and body, and picks up new values", async () => {
		const { result, rerender } = renderHook(
			({ model }) =>
				useAIChat({ api: "/api/custom", sdkOptions: { headers: { "x-test": "1" }, body: { model } } }),
			{ initialProps: { model: "small" } },
		);
		act(() => result.current.composer.onSubmit("hi"));
		await waitFor(() => expect(result.current.status).toBe("ready"));
		await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
		expect(lastRequest().url).toBe("/api/custom");
		expect(lastRequest().headers.get("x-test")).toBe("1");
		expect(lastRequest().body.model).toBe("small");

		await waitFor(() => expect(result.current.messages.at(-1)?.content).toBe("hello"));
		await waitFor(() => expect(result.current.status).toBe("ready"));
		rerender({ model: "large" });
		act(() => result.current.composer.onSubmit("again"));
		await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
		expect(lastRequest().body.model).toBe("large");
	});

	it("leaves a transport from sdkOptions in charge", async () => {
		const sendMessages = vi.fn(() => Promise.reject(new Error("offline")));
		const { result } = renderHook(() =>
			useAIChat({ api: "/api/custom", sdkOptions: { transport: { sendMessages, reconnectToStream: vi.fn() } } }),
		);
		act(() => result.current.composer.onSubmit("hi"));
		await waitFor(() => expect(result.current.error?.message).toBe("offline"));
		expect(sendMessages).toHaveBeenCalledTimes(1);
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it("restores messages that only have content, and posts them with parts", async () => {
		const initialMessages: HexUIMessage[] = [
			{ id: "u0", role: "user", content: "restored q" },
			{ id: "a0", role: "assistant", content: "shown", parts: [{ type: "text", text: "from parts" }] },
		];
		const { result } = renderHook(() => useAIChat({ initialMessages }));
		expect(result.current.messages.map((m) => m.content)).toEqual(["restored q", "from parts"]);

		act(() => result.current.composer.onSubmit("hi"));
		await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
		expect(lastRequest().body.messages.slice(0, 2)).toEqual([
			{ id: "u0", role: "user", parts: [{ type: "text", text: "restored q" }] },
			{ id: "a0", role: "assistant", parts: [{ type: "text", text: "from parts" }] },
		]);
	});
});
