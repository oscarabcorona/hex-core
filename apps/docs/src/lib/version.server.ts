// Server only: a client import would put the whole manifest in the browser bundle.
import "server-only";
import componentsPackage from "../../../../packages/components/package.json";

/** Version of the component catalog this site documents, e.g. "v2.2.0". */
export const VERSION_LABEL = `v${componentsPackage.version}`;
