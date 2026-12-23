/* CL-07: the reader's classification window, fetched the first time it is opened. */

import { Suspense, lazy } from "react";

import type { ClassificationWindowProps } from "./ClassificationWindow";

const ClassificationWindow = lazy(() => import("./ClassificationWindow"));

export function ClassificationWindowLazy(props: ClassificationWindowProps) {
  return (
    <Suspense fallback={null}>
      <ClassificationWindow {...props} />
    </Suspense>
  );
}
