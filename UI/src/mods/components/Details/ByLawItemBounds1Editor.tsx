import { Bounds1Field, Bounds1FieldProps } from '../Bounds1Field'
import styles from './ByLawItemBounds1Editor.module.scss'

export interface ByLawItemBounds1EditorProps extends Bounds1FieldProps { 
}

export const ByLawItemBounds1Editor = (props: ByLawItemBounds1EditorProps) => {

    return (
        <div className={styles.view} >
            <Bounds1Field name={props.name} bounds={props.bounds} step={props.step} nextValue={props.nextValue} onChange={props.onChange} />
        </div>        
    )

}