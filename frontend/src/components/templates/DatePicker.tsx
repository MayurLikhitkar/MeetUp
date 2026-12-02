import { useEffect, useRef, useState } from 'react';
import { DayPicker, type Matcher } from 'react-day-picker';
import { format } from 'date-fns';
import { FiCalendar } from 'react-icons/fi';
import { twMerge } from 'tailwind-merge';
import 'react-day-picker/style.css';

export interface DatePickerProps {
    id?: string;
    value?: Date | null;
    onChange?: (date: Date | undefined) => void;
    placeholder?: string;
    disabledDays?: Matcher | Matcher[];
    hasError?: boolean;
    className?: string;
}

const DatePicker = ({
    id,
    value,
    onChange,
    placeholder = 'Select a date',
    disabledDays,
    hasError = false,
    className,
}: DatePickerProps) => {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        const handleClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [open]);

    return (
        <div ref={containerRef} className={twMerge('relative w-full', className)}>
            <button
                id={id}
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((prev) => !prev)}
                className={twMerge(
                    'flex h-10 w-full items-center justify-between rounded-lg border bg-white px-3 text-xs transition-colors outline-none cursor-pointer',
                    hasError
                        ? 'border-error focus:ring-3 focus:ring-error-light/30'
                        : open
                            ? 'border-purple-light ring-3 ring-lilac'
                            : 'border-cream-dark hover:border-purple-light',
                    value ? 'text-ink' : 'text-grey-light'
                )}
            >
                <span>{value ? format(value, 'PPP') : placeholder}</span>
                <FiCalendar className="text-sm text-grey-light" />
            </button>

            {open && (
                <div className="absolute left-0 z-50 mt-1.5 rounded-xl border border-cream-dark bg-white p-3 shadow-xl">
                    <DayPicker
                        mode="single"
                        selected={value ?? undefined}
                        onSelect={(date) => {
                            onChange?.(date);
                            setOpen(false);
                        }}
                        disabled={disabledDays}
                        classNames={{
                            today: 'font-bold text-purple bg-lilac rounded-md',
                            selected: 'bg-purple text-white rounded-md font-semibold',
                            day_button: 'size-8 text-xs rounded-md hover:bg-lilac hover:text-purple transition-colors cursor-pointer',
                            disabled: 'text-grey-light opacity-40 cursor-not-allowed',
                            caption_label: 'text-xs font-bold text-ink',
                        }}
                    />
                </div>
            )}
        </div>
    );
}

export default DatePicker;