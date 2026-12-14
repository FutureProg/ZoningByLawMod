import { Button, FOCUS_DISABLED, Tooltip } from 'cs2/ui';
import styles from './ToggleIconButton.module.scss';

type Props = {
    selected: boolean;
    onToggle: () => void;
    /** Background colour when selected. */
    selectedColor?: string;
    /** Icon image URL, or provide children instead. */
    src?: string;
    title?: string;
    /** Hover tooltip from the game's own Tooltip (a plain title doesn't show in game). */
    tooltip?: string;
    /** Stretch to share the available row width (still 32rem tall). */
    fill?: boolean;
    children?: React.ReactNode;
};

export const ToggleIconButton = ({ selected, onToggle, selectedColor = 'rgba(255,255,255,0.6)', src, title, tooltip, fill, children }: Props) => {
    const button = (
    <Button
        focusKey={FOCUS_DISABLED}
        variant="icon"
        className={[styles.button, fill ? styles.fill : ''].filter(Boolean).join(' ')}
        style={{ backgroundColor: selected ? selectedColor : 'rgba(255,255,255,0.3)' }}
        aria-pressed={selected}
        title={title}
        onSelect={onToggle}
    >
        {src ? <img src={src} className={styles.icon} /> : children}
    </Button>
    );
    return tooltip ? <Tooltip tooltip={tooltip} direction="up">{button}</Tooltip> : button;
};
