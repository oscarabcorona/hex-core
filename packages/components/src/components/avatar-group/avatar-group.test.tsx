import { render, screen } from "@testing-library/react";
import * as React from "react";
import { describe, expect, it } from "vitest";
import { Avatar, AvatarFallback } from "../../primitives/avatar/avatar.js";
import { AvatarGroup } from "./avatar-group.js";

const people = ["AL", "GH", "KJ", "MR"].map((initials) => (
	<Avatar key={initials}>
		<AvatarFallback>{initials}</AvatarFallback>
	</Avatar>
));

describe("AvatarGroup", () => {
	it("shows everyone by default and names the group with the total", () => {
		render(<AvatarGroup label="Reviewers">{people}</AvatarGroup>);
		expect(screen.getByRole("group", { name: "Reviewers (4)" }).children).toHaveLength(4);
		expect(screen.queryByText(/more/)).not.toBeInTheDocument();
	});

	it("counts the avatars past the limit", () => {
		render(<AvatarGroup label="Reviewers" max={2}>{people}</AvatarGroup>);
		expect(screen.getByText("GH")).toBeInTheDocument();
		expect(screen.queryByText("KJ")).not.toBeInTheDocument();
		expect(screen.getByText("+2")).toHaveAttribute("aria-hidden", "true");
		expect(screen.getByText("2 more")).toBeInTheDocument();
		expect(screen.getByRole("group", { name: "Reviewers (4)" })).toBeInTheDocument();
	});

	it("adds people who were not loaded", () => {
		render(<AvatarGroup label="Members" total={48} max={3} overflowLabel="und 45 weitere">{people}</AvatarGroup>);
		expect(screen.getByText("+45")).toBeInTheDocument();
		expect(screen.getByText("und 45 weitere")).toBeInTheDocument();
		expect(screen.getByRole("group", { name: "Members (48)" })).toBeInTheDocument();
	});

	it("ignores a total lower than the avatars passed in", () => {
		render(<AvatarGroup label="Members" total={1}>{people}</AvatarGroup>);
		expect(screen.getByRole("group", { name: "Members (4)" }).children).toHaveLength(4);
	});

	it("passes the ref and class name", () => {
		const ref = React.createRef<HTMLDivElement>();
		render(<AvatarGroup ref={ref} label="Members" className="mt-2">{people}</AvatarGroup>);
		expect(ref.current).toHaveClass("mt-2");
	});
});
