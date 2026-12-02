import { type LabelHTMLAttributes } from 'react'
import { twMerge } from 'tailwind-merge'

interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
    label: string;
    required?: boolean;
}

const Label = ({ className, label, required = false, ...props }: LabelProps) => {
    return (
        <label
            className={twMerge('w-full mb-2 block text-xs font-extrabold text-ink', className)}
            {...props}
        >
            {label}
            {required && <span className="text-error ml-1">*</span>}
        </label>
    )
}

export default Label
