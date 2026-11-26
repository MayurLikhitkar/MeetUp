import React, { type TextareaHTMLAttributes } from 'react'
import { twMerge } from 'tailwind-merge'

const TextArea: React.FC<TextareaHTMLAttributes<HTMLTextAreaElement>> = ({ className, ...props }) => {
    return (
        <textarea
            className={twMerge(
                'p-2.5 w-full text-xs outline-none rounded-lg border border-cream-dark bg-white hover:border-purple-light focus:border-purple-light focus:ring-3 focus:ring-lilac text-ink placeholder:text-grey-light transition-colors',
                className
            )}
            {...props}
        />
    )
}

export default TextArea
