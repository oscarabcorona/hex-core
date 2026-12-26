/**
 * Hooks: the AI Kit's SDK-agnostic primitives, and two for any app.
 *
 * - {@link useAIChat} — top-level chat state. Spreads onto `<Composer>`.
 * - {@link useStreamingMessage} — per-message helper for loading + abort.
 * - {@link usePersistentState} — a value kept in the browser that says when it is not.
 * - {@link useUndo} — undo where each step takes back only itself.
 *
 * Schemas live in `./schemas/` and are registered by `scripts/build-registry.ts`
 * via SCHEMA_ONLY_ROOTS (the runtime ships from `@hex-core/components`, no
 * source-copy at install time — mirrors the `@hex-core/motion` hook pattern).
 */
export { useAIChat } from "./use-ai-chat/use-ai-chat.js";
export type { UseAIChatHookOptions } from "./use-ai-chat/use-ai-chat.js";
export { useStreamingMessage } from "./use-streaming-message/use-streaming-message.js";
export type { UseStreamingMessageReturn } from "./use-streaming-message/use-streaming-message.js";
export { usePersistentState } from "./use-persistent-state/use-persistent-state.js";
export type {
	PersistentStateStatus,
	PersistentStorage,
	SetPersistentState,
	UsePersistentStateOptions,
	UsePersistentStateReturn,
} from "./use-persistent-state/use-persistent-state.js";
export { useUndo } from "./use-undo/use-undo.js";
export type {
	UndoChange,
	UndoDirection,
	UndoRefusal,
	UndoResult,
	UndoStep,
	UseUndoOptions,
	UseUndoReturn,
} from "./use-undo/use-undo.js";
export type {
	ChatComposerSlice,
	ChatStatus,
	HexUIMessage,
	UseAIChatOptions,
	UseAIChatReturn,
} from "./types.js";
