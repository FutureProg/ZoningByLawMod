import { BalloonDirection, Tooltip } from 'cs2/ui';
import styles from './CounterTile.module.scss';
import { CSSProperties, ReactNode } from 'react';
import classNames from 'classnames';

export const CounterTile = ({thresholds = {danger: 2, warning: 20}, ...props}: {
    value: number,
    iconSrc?: string,
    tooltip?: {
        text?: ReactNode,
        direction?: BalloonDirection,
        forceVisible?: boolean // keep the tooltip open without hovering
    },
    className?: string;
    thresholds?: { // if less than x, then change the colour
        danger: number,
        warning: number
    },
    onClick?: () => void,
    active?: boolean
}) => {
    const classes = classNames(styles.view,{
        [props.className ?? 'null']: props.className != undefined,
        [styles.clickable]: props.onClick != undefined,
        [styles.active]: props.active
    });
    const isDanger = props.value <= thresholds.danger;
    const isWarning = !isDanger && props.value <= thresholds.warning;
    const status = isDanger ? 'danger' : ( isWarning ? 'warning': 'good');
    return (
        <Tooltip tooltip={props.tooltip?.text} disabled={!props.tooltip || !props.tooltip.text} direction={props.tooltip?.direction} forceVisible={props.tooltip?.forceVisible}>
            <div className={classes} data-status={status} onClick={props.onClick}>
                {props.iconSrc? <img src={props.iconSrc} /> : null }
                <div>{props.value}</div>
            </div>
        </Tooltip>        
    )

}