import { Button, DirectionProvider, Input } from "@hex-core/components";

/**
 * DirectionProvider demo: the same row laid out left-to-right and right-to-left.
 * @returns The demo.
 */
export function DirectionProviderDemo() {
	return (
		<div className="flex w-full max-w-md flex-col gap-6">
			<DirectionProvider direction="ltr">
				<div className="flex items-center gap-2">
					<Input aria-label="Email" placeholder="Email address" />
					<Button>Subscribe</Button>
				</div>
			</DirectionProvider>
			<DirectionProvider direction="rtl">
				<div lang="ar" className="flex items-center gap-2">
					<Input aria-label="البريد الإلكتروني" placeholder="البريد الإلكتروني" />
					<Button>اشترك</Button>
				</div>
			</DirectionProvider>
		</div>
	);
}
