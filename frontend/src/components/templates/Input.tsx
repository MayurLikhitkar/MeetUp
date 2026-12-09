import { forwardRef, type InputHTMLAttributes } from 'react'
import { twMerge } from 'tailwind-merge'

const baseStyles =
    'outline-none border border-cream-dark hover:border-purple-light focus:border-purple-light focus:ring-3 focus:ring-lilac text-ink placeholder:text-grey-light transition-colors'

const stylesByType: Record<string, string> = {
    default: 'p-2.5 w-full rounded-lg bg-white text-xs',
    checkbox: 'w-5 h-5 rounded accent-purple cursor-pointer',
    radio: 'w-5 h-5 accent-purple cursor-pointer',
    range: 'w-full h-2 rounded-lg accent-purple cursor-pointer appearance-none bg-grey-light/20',
    color: 'w-10 h-10 rounded-lg cursor-pointer border-none p-0 overflow-hidden',
    file: 'w-full p-2 rounded-lg border-cream-dark file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-lilac file:text-purple hover:file:bg-purple-light/20 file:cursor-pointer cursor-pointer',
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    errorId?: string
    hasError?: boolean
}

const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ className, type = 'text', errorId, hasError, ...props }, ref) => {
        const isSpecialType = type === 'checkbox' || type === 'radio' || type === 'range' || type === 'color' || type === 'file'
        const typeStyles = stylesByType[type] ?? stylesByType.default

        return (
            <input
                ref={ref}
                type={type}
                aria-describedby={errorId}
                aria-invalid={hasError ? 'true' : undefined}
                className={twMerge(isSpecialType ? typeStyles : twMerge(baseStyles, typeStyles), hasError && 'border-error', className)}
                {...props}
            />
        )
    }
)

Input.displayName = 'Input'

export default Input
