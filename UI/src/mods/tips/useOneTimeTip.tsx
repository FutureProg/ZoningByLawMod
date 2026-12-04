import { bindValue, trigger, useValue } from 'cs2/api';
import { ReactNode } from 'react';
import mod from '../../../mod.json';
import { OneTimeTipContent } from './OneTimeTipContent';
import { TipId } from './tipIds';

// null until the saved value arrives, so a seen tip never flashes
const seenTips$ = bindValue<string[] | null>(mod.fullname, 'SeenTips', null);

/**
 * Shows a tooltip that stays open until the player dismisses it, once across all cities.
 * Spread `tooltip` and `forceVisible` onto a Tooltip, and call `markSeen` when the player uses
 * the feature the tip points at.
 */
export const useOneTimeTip = (tip: {
    id: TipId,
    title: ReactNode,
    body: ReactNode,
    fallback?: ReactNode // regular tooltip once the tip has been seen
}) => {
    const seenTips = useValue(seenTips$);
    const isPending = seenTips != null && !seenTips.includes(tip.id);
    const markSeen = () => {
        if (isPending) {
            trigger(mod.fullname, 'MarkTipSeen', tip.id);
        }
    };

    return {
        tooltip: isPending
            ? <OneTimeTipContent title={tip.title} onDismiss={markSeen}>{tip.body}</OneTimeTipContent>
            : tip.fallback,
        forceVisible: isPending,
        markSeen
    };
};
