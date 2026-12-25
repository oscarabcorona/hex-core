import { DndProvider, Message, useAIChat, type UseAIChatReturn, useStreamingMessage } from "@hex-core/components";
import { Motion, type Transition } from "@hex-core/motion";
import { loadMotionAdapter } from "@hex-core/motion/adapters/motion";
import { Clip, Timeline, Track } from "@hex-core/motion/timeline";
import { type ComponentType, type ElementType, useEffect, useState } from "react";

/*
 * Stand-ins for the few catalog items that have no demo and whose examples
 * are only a fragment.
 */

/**
 * Pass a transition on to an animated element.
 * @param props - The transition's fields
 * @returns A box that fades in with it
 */
export function TransitionSubject(props: Transition) {
	return (
		<Motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 200, ...props }}>
			Box
		</Motion.div>
	);
}

/**
 * Show two messages of a chat, and one that does not exist.
 * @returns The messages
 */
function StreamingMessages() {
	const chat = useAIChat({
		api: "/api/chat",
		initialMessages: [
			{ id: "a", role: "user", content: "Write a haiku" },
			{ id: "b", role: "assistant", content: "Winter light" },
		],
	});
	return ["a", "b", "missing"].map((id) => <Streaming key={id} chat={chat} id={id} />);
}

/**
 * Show one message.
 * @param props - The chat, and which message
 * @returns The message, or nothing when it does not exist
 */
function Streaming({ chat, id }: { chat: UseAIChatReturn; id: string }) {
	const { message } = useStreamingMessage(chat, id);
	return message ? <Message role="assistant">{message.content}</Message> : null;
}

/**
 * Load the optional motion package, then animate with it.
 * @returns A box, or nothing until it has loaded
 */
function MotionPro() {
	const [Box, setBox] = useState<ElementType | null>(null);
	useEffect(() => {
		void loadMotionAdapter().then(({ motion }) => {
			const div: unknown = typeof motion === "function" ? Reflect.get(motion, "div") : null;
			if (isElementType(div)) setBox(() => div);
		});
	}, []);
	return Box ? <Box animate={{ opacity: 1 }}>Loaded</Box> : null;
}

/**
 * Whether React can render a value as an element's type.
 * @param value - The value
 * @returns True for a component
 */
function isElementType(value: unknown): value is ElementType {
	return typeof value === "function" || (typeof value === "object" && value !== null && "$$typeof" in value);
}

/**
 * A drag area with nothing in it yet.
 * @returns The provider around plain text
 */
function EmptyDragArea() {
	return (
		<DndProvider touchActivation="hold">
			<p>Nothing to sort</p>
		</DndProvider>
	);
}

/** Stand-ins by catalog name. */
export const EXTRA: Readonly<Record<string, ComponentType>> = {
	dnd: EmptyDragArea,
	transition: () => <TransitionSubject />,
	track: () => (
		<Timeline duration={400}>
			<Track name="opacity">
				<Clip target="#a" to={{ opacity: 1 }} />
				<Clip target="#b" to={{ opacity: 1 }} start={200} />
			</Track>
		</Timeline>
	),
	"use-streaming-message": StreamingMessages,
	"motion-pro": MotionPro,
};
