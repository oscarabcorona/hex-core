"use client";

import * as React from "react";
import { type UIMessage, useChat as useSDKChat } from "@ai-sdk/react";
import { DefaultChatTransport, type HttpChatTransportInitOptions } from "ai";
import type { Role } from "../../ai/types.js";
import type { ChatComposerSlice, HexUIMessage, UseAIChatOptions, UseAIChatReturn } from "../types.js";

/** Options of the AI SDK's HTTP transport, which `useChat` itself does not accept. */
type TransportOptions = Pick<
	HttpChatTransportInitOptions<UIMessage>,
	"headers" | "body" | "credentials" | "fetch"
>;

/**
 * Options accepted by {@link useAIChat}. Extends the shared {@link UseAIChatOptions}
 * with the only AI-SDK-specific knob we expose at V1: the chat endpoint URL.
 * Pass any other SDK option through `sdkOptions` until we promote it.
 */
export interface UseAIChatHookOptions extends UseAIChatOptions {
	/** Chat endpoint URL. Defaults to `/api/chat` per AI SDK convention. */
	api?: string;
	/**
	 * Escape hatch for AI SDK options not yet promoted to the public surface:
	 * `onError`, `onFinish`, and `headers`, `body`, `credentials` or `fetch` for
	 * the request. A `transport` or `chat` given here replaces `api` and those four.
	 */
	sdkOptions?: Record<string, unknown> & TransportOptions;
}

type SDKPart = UIMessage["parts"][number];

/** Whether an unknown value has the one thing every SDK part has: a type. */
function isSDKPart(part: unknown): part is SDKPart {
	return typeof part === "object" && part !== null && "type" in part && typeof part.type === "string";
}

/** Turn a restored message into the SDK's shape, which has `parts` and no `content`. */
function toSDKMessage({ id, role, content, parts }: HexUIMessage): UIMessage {
	return {
		id,
		// The SDK has no tool role: tool calls are parts of an assistant message.
		role: role === "tool" ? "assistant" : role,
		parts: parts ? parts.filter(isSDKPart) : [{ type: "text", text: content }],
	};
}

/** Narrow an SDK role to Hex's {@link Role} enum, falling back to `assistant`. */
function narrowRole(role: string): Role {
	return role === "user" || role === "system" || role === "tool" ? role : "assistant";
}

/** Extract concatenated text from AI SDK v5 `UIMessage.parts`. */
function extractText(parts: readonly SDKPart[] | undefined): string {
	return (parts ?? []).map((part) => (part.type === "text" ? part.text : "")).join("");
}

/**
 * SDK-agnostic chat adapter. Thin wrapper around AI SDK v5's `useChat` that:
 *
 *   - Normalizes message role to Hex's {@link Role} enum.
 *   - Concatenates text parts into a `content` string for the default
 *     `<Message>` render path while preserving `parts` for advanced rendering.
 *   - Manages local input state (AI SDK v5 no longer owns this) and exposes
 *     it as a `composer` slice that spreads directly onto `<Composer>`.
 *   - Maps `regenerate()` → `reload()` so the public surface matches Phase 1's
 *     `MessageActions` convention.
 *
 * Future LangChain / Mastra adapters will ship as sibling files and return
 * the same {@link UseAIChatReturn} contract — `chat.composer` always works.
 */
export function useAIChat(options: UseAIChatHookOptions = {}): UseAIChatReturn {
	const { api, initialMessages, sdkOptions = {} } = options;
	const [value, setValue] = React.useState("");

	// The SDK reads the endpoint and request options from the transport only.
	const { headers, body, credentials, fetch } = sdkOptions;
	const transport = React.useMemo(
		() => new DefaultChatTransport<UIMessage>({ api, headers, body, credentials, fetch }),
		[api, headers, body, credentials, fetch],
	);
	const sdk = useSDKChat({
		transport,
		...sdkOptions,
		...(initialMessages ? { messages: initialMessages.map(toSDKMessage) } : {}),
	});

	const { messages: sdkMessages, status, error, sendMessage, stop, regenerate } = sdk;

	const messages: ReadonlyArray<HexUIMessage> = React.useMemo(
		() =>
			sdkMessages.map(({ id, role, parts }) => ({
				id,
				role: narrowRole(role),
				content: extractText(parts),
				parts,
			})),
		[sdkMessages],
	);

	const composer: ChatComposerSlice = React.useMemo(
		() => ({
			value,
			onValueChange: setValue,
			onSubmit: (next: string) => {
				const trimmed = next.trim();
				if (!trimmed) return;
				void sendMessage({ text: trimmed });
				setValue("");
			},
			disabled: status === "submitted" || status === "streaming",
		}),
		[value, sendMessage, status],
	);

	return {
		messages,
		status,
		composer,
		stop: () => void stop(),
		reload: () => void regenerate(),
		error,
	};
}
