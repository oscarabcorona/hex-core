import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { Link } from "./link.js";

/**
 * Stands in for a router's link, which renders its own anchor.
 * @returns An anchor with a data attribute to recognize it
 */
function RouterLink({
	href,
	to,
	...props
}: Omit<React.ComponentProps<"a">, "href"> & { href?: string | { pathname: string }; to?: string }) {
	const path = to ?? (typeof href === "string" ? href : href?.pathname);
	if (path === undefined) throw new Error("RouterLink needs a destination");
	return <a {...props} data-router="" href={path} />;
}

describe("Link", () => {
	it("renders a link with its destination", () => {
		render(<Link href="/docs">Docs</Link>);
		const link = screen.getByRole("link", { name: "Docs" });
		expect(link).toHaveAttribute("href", "/docs");
		expect(link).not.toHaveAttribute("target");
	});

	it("tells everyone when an external link opens a new tab", () => {
		render(<Link href="https://example.com" external>Guide</Link>);
		const link = screen.getByRole("link", { name: "Guide (opens in new tab)" });
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
		expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
	});

	it("treats target=_blank as external and keeps the caller's rel", () => {
		render(<Link href="https://example.com" target="_blank" rel="nofollow noopener" newTabLabel="(neuer Tab)">Guide</Link>);
		expect(screen.getByRole("link", { name: "Guide (neuer Tab)" })).toHaveAttribute(
			"rel",
			"noopener noreferrer nofollow",
		);
	});

	it.each(["javascript:alert(1)", " JavaScript:alert(1)", "data:text/html,x"])(
		"drops the unsafe destination %s",
		(href) => {
			render(<Link href={href}>Bad</Link>);
			expect(screen.getByText("Bad")).not.toHaveAttribute("href");
		},
	);

	it("styles a router link and keeps its own props", () => {
		render(
			<Link asChild external className="mt-2">
				<RouterLink href="/settings" className="custom" data-testid="router">Settings</RouterLink>
			</Link>,
		);
		const link = screen.getByRole("link", { name: "Settings (opens in new tab)" });
		expect(link).toHaveAttribute("data-router");
		expect(link).toHaveAttribute("href", "/settings");
		expect(link).toHaveClass("custom", "mt-2", "underline");
		expect(screen.getAllByRole("link")).toHaveLength(1);
	});

	it("leaves location objects and other destination props to the router", () => {
		render(
			<>
				<Link asChild><RouterLink href={{ pathname: "/a" }}>A</RouterLink></Link>
				<Link asChild><RouterLink to="/b">B</RouterLink></Link>
			</>,
		);
		expect(screen.getByRole("link", { name: "A" })).toHaveAttribute("href", "/a");
		expect(screen.getByRole("link", { name: "B" })).toHaveAttribute("href", "/b");
	});

	it("does not hand an unsafe destination to a router link", () => {
		render(
			<Link asChild>
				<RouterLink href="javascript:alert(1)">Bad</RouterLink>
			</Link>,
		);
		const text = screen.getByText("Bad");
		expect(text).not.toHaveAttribute("href");
		expect(text).not.toHaveAttribute("data-router");
	});

	it("passes refs and handlers in both modes", () => {
		const plain = React.createRef<HTMLAnchorElement>();
		const routed = React.createRef<HTMLAnchorElement>();
		const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
		render(
			<>
				<Link ref={plain} href="#a" onClick={onClick}>A</Link>
				<Link ref={routed} onClick={onClick} asChild><RouterLink href="#b">B</RouterLink></Link>
			</>,
		);
		plain.current?.click();
		routed.current?.click();
		expect(onClick).toHaveBeenCalledTimes(2);
	});

	it("keeps a focus outline for forced colors", () => {
		render(<Link href="/a">A</Link>);
		expect(screen.getByRole("link")).toHaveClass("focus-visible:outline-hidden");
	});
});
