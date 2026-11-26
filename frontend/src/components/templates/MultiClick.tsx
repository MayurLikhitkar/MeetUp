import React from 'react';
import { twMerge } from 'tailwind-merge';
import Button from './Button';

export interface MultiClickProps<T extends string | number> extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
    options: { label: string; value: T }[] | string[];
    value: T[];
    onChange: (value: T[]) => void;
    hasError?: boolean;
}

const MultiClick = <T extends string | number>({
    options,
    value,
    onChange,
    hasError,
    className,
    ...props
}: MultiClickProps<T>) => {
    const handleToggle = (optValue: T) => {
        if (value.includes(optValue)) {
            onChange(value.filter(v => v !== optValue));
        } else {
            onChange([...value, optValue]);
        }
    };

    return (
        <div className={twMerge('flex flex-wrap gap-2', className)} {...props}>
            {options.map((option) => {
                const optValue = (typeof option === 'string' ? option : option.value) as T;
                const optLabel = typeof option === 'string' ? option.toUpperCase() : option.label;
                const isSelected = value.includes(optValue);

                return (
                    <Button
                        key={String(optValue)}
                        type="button"
                        variant={isSelected ? 'purple' : 'transparent'}
                        size="sm"
                        onClick={() => handleToggle(optValue)}
                        className={twMerge(
                            'px-3 py-2 text-sm font-semibold rounded-lg border border-cream-dark hover:border-purple-light focus:border-purple-light',
                            hasError && !isSelected ? 'border-error bg-error-light/10 text-error-dark' : ''
                        )}
                    >
                        {optLabel}
                    </Button>
                );
            })}
        </div>
    );
};

export default MultiClick;
