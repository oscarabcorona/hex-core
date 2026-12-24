// @vitest-environment node
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { OverflowList } from "../../components/overflow-list/overflow-list.js";
import { FocusTrap } from "./focus-trap.js";

const layoutEffect = vi.hoisted(() => vi.fn());
vi.mock("react", async (importOriginal) => ({
	...(await importOriginal<typeof import("react")>()),
	useLayoutEffect: layoutEffect,
}));

// React 18 logs a warning for every layout effect it meets on the server.
it("renders FocusTrap and OverflowList on the server without a layout effect", () => {
	const html = renderToString(
		<FocusTrap>
			<OverflowList aria-label="People">
				<span>Ana</span>
			</OverflowList>
		</FocusTrap>,
	);
	expect(html).toContain("Ana");
	expect(layoutEffect).not.toHaveBeenCalled();
});
