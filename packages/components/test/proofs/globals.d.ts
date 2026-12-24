/** The part of Vite's `import.meta` that the proofs use. */
interface ImportMeta {
	/** Load every module that matches a pattern, when asked. */
	glob: <Module>(pattern: string) => Record<string, () => Promise<Module>>;
}
