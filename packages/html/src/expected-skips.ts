/**
 * Every web example the generator is expected to leave out, as
 * `<slug>/<example title>`.
 *
 * A skipped example and a broken one look the same to the renderer: both
 * throw a ReferenceError, whether the name is data the reader supplies or an
 * export that was renamed. So the list is pinned, and the build fails when
 * an example is skipped that is not here, or one here starts to render.
 */
export const EXPECTED_SKIPS: ReadonlySet<string> = new Set([
	// The example uses names the reader supplies.
	"citation/Footnote-style citations",
	"cluster/Tag chips",
	"grid/Three-column card grid",
	"grid/Responsive auto-fit",
	"loading-indicator/Inline typing dots",
	"message/Composed assistant turn",
	"message-diff/Pick the better answer",
	"message-diff/Rendered Markdown",
	"spacer/Vertical breathing room",
	"spacer/Horizontal flex spacer",
	// Renders only its trigger; the dialog needs React to open.
	"commerce-quickview/Quickview inside a Dialog",
	// Composed from a Radix switch, slider, checkbox, radio group or menu, which do
	// nothing without React. Each needs a hand port.
	"app-settings/Profile + notifications settings",
	"commerce-category-filters/Sidebar with price + color filters",
	"commerce-product-detail/Product detail with options and add-to-cart",
	"button-group/Split button",
]);
