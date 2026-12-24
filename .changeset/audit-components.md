---
"@hex-core/components": minor
"@hex-core/registry": minor
---

Fixes from a full audit in Chromium, Firefox, WebKit and iOS Safari, on React 18 and 19.

**Loading the package**

- The main entry works on React 18 again. It crashed on import because one component used a React 19 function.
- The main entry now re-exports one file per component, so bundlers drop what you don't use. One `Button` used to bring the whole library with it.
- Mixing `@hex-core/components` and `@hex-core/components/<name>` imports is safe: both share the same context.
- `react-resizable-panels` must be 4 or later and `input-otp` 1.3 or later. `Resizable` never worked with older panels versions. `ai` is a new optional peer of `useAIChat`.

**Fixes you may notice**

- Dialog, AlertDialog, Sheet, Drawer and long menus scroll when they are taller than the window.
- `Drawer` stops 6rem below the edge of the window, also with `h-full`. Pass `max-h-none` to fill it. Side drawers and snap points still use the full height.
- `TabsList` scrolls sideways when its tabs don't fit. For taller tabs, give it `h-auto`.
- Schedule rendered on a server in another time zone shows the browser's times after it loads.
- Popovers of DateRangePicker, DateTimePicker, Tour, FloatingActionMenu and RichText open in the right place on React 18.
- Text fields use 16px text on phones, so iOS no longer zooms in when one gets focus.
- Selected, checked and focused states show in Windows high contrast mode.
- Tree, Kanban, sortable lists and five charts work with the keyboard. Drag and drop works by touch after a short press.
- Toasts follow the page's theme and can be clicked over an open Dialog.
- `useAIChat` uses `api`, `headers` and `body`, and shows restored conversations.
- Auth blocks let a Next.js `redirect()` from your adapter through.
- With "reduce motion" on, popups, drawers, accordions, chevrons and switches change without sliding, zooming or turning.
- Cancelling a form reset no longer changes any field.
- Sankey, Chord and LineChart no longer crash on cyclic, empty or extreme data.

On React 18, `ref` stays empty on the newer components that take it as a plain prop. Their `ref` is now marked "Needs React 19".

**Check these if you test against the markup**

- `Message` stacks its content. For an avatar beside the text, pass `className="flex gap-3 space-y-0"`.
- The button role in `Flashcard` is on an inner button, not the root.
- `Branch` and `Deck` use `aria-disabled` at the ends, so keyboard focus is kept.
- `DatePicker`'s button includes the chosen date in its accessible name.
- Auth and marketing blocks no longer use fixed ids. `AuthVerifyOtp` accepts digits only.
- `AuthSignInSplit` no longer renders a `<main>`. Put it inside your page's own.
- `DatePicker` keeps the date when its day is picked again. A Clear button empties it; pass `required` to hide the button.
- `useSortableItem` returns `onMouseDown` and `onTouchStart` listeners instead of `onPointerDown`.
- Some state classes are spelled so that Tailwind 3 knows them too. To override one, use the same spelling: `aria-[invalid=true]:` instead of `aria-invalid:`, `data-[disabled]:` instead of `data-disabled:`, and `[&>*:not(:first-child)]:` for the overlap of `AvatarGroup`.

New: `titleAs` on `Empty` (now with `h1`), `CommerceProductDetail`, `CommerceCheckout` and `AuthSignInSplit`, `DropdownMenuSubTrigger`, `DropdownMenuSubContent`, `DndProvider touchActivation`, `inputGroupInputClasses`, and `as` on `AlertTitle` for its heading level.
