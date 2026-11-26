import React from 'react';
import { twMerge } from 'tailwind-merge';
import Input from './Input';

export interface MultiChoiceProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange'> {
    options: { _id: string; text: string }[];
    value: string[];
    onChange: (selected: string[]) => void;
    isMultiSelect?: boolean;
    disabled?: boolean;
    hasError?: boolean;
}

const MultiChoice: React.FC<MultiChoiceProps> = ({
    options,
    value = [],
    onChange,
    isMultiSelect = false,
    disabled = false,
    hasError = false,
    className,
    id = 'mcq',
}) => {
    const handleChange = (optId: string) => {
        if (disabled) return;

        if (isMultiSelect) {
            const next = value.includes(optId)
                ? value.filter((i) => i !== optId)
                : [...value, optId];
            onChange(next);
        } else {
            onChange([optId]);
        }
    };

    return (
        <div
            className={twMerge(
                'w-full flex flex-col gap-3',
                hasError && 'border-error bg-error-light/10 rounded-lg p-1',
                className,
            )}
        >
            {options.map(option => {
                const isSelected = value.includes(option._id);
                const inputId = `${id}-${option._id}`;

                return (
                    <label
                        key={option._id}
                        htmlFor={inputId}
                        className={twMerge(
                            'flex items-start gap-3 w-full px-4 py-3 rounded-lg border cursor-pointer text-grey',
                            'transition-all duration-150 select-none',
                            'border-cream-dark',
                            isSelected
                                ? 'bg-purple/5 border-purple-light/80'
                                : 'hover:bg-cream-light',
                            hasError && !isSelected ? 'border-error bg-error-light/10 text-error-dark' : '',
                            disabled && 'opacity-60 cursor-not-allowed pointer-events-none',
                        )}
                    >
                        <Input
                            id={inputId}
                            name={id}
                            type={isMultiSelect ? 'checkbox' : 'radio'}
                            checked={isSelected}
                            onChange={() => handleChange(option._id)}
                            disabled={disabled}
                            className="shrink-0"
                        />
                        <span className="text-sm leading-relaxed">
                            {option.text}
                        </span>
                    </label>
                );
            })}

            {options.length === 0 && (
                <p className="text-sm text-grey-light italic py-2">No options available.</p>
            )}
        </div>
    );
};

export default MultiChoice;
