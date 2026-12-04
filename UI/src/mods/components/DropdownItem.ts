import * as cs2ui from 'cs2/ui';
import { DropdownItemProps } from 'cs2/ui';
import { PropsWithChildren } from 'react';

// types/ui.d.ts declares both a `DropdownItem<T>` data interface and the `DropdownItem` component
// under the same exported name, and the interface hides the component from TypeScript. The component
// is still there at runtime, so re-type it here rather than editing the generated typings.
export const DropdownItem = (cs2ui as any).DropdownItem as
    <T>(props: PropsWithChildren<DropdownItemProps<T>>) => JSX.Element;
