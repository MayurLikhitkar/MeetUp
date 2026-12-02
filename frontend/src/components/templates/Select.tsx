import { forwardRef, type Ref } from 'react';
import ReactSelect, {
    type ClassNamesConfig,
    type GroupBase,
    type Props as ReactSelectProps,
    type SelectInstance,
} from 'react-select';
import { twMerge } from 'tailwind-merge';

export interface SelectOption<T = string> {
    label: string;
    value: T;
}

export interface SelectProps<T = string>
    extends Omit<ReactSelectProps<SelectOption<T>, false, GroupBase<SelectOption<T>>>, 'value' | 'onChange' | 'options'> {
    value?: T | null;
    options: SelectOption<T>[];
    onChange?: (value: T | null) => void;
    hasError?: boolean;
}

function SelectInner<T>(
    {
        value,
        options,
        onChange,
        hasError = false,
        className,
        classNames: extraClassNames,
        id,
        ...rest
    }: SelectProps<T>,
    ref: Ref<SelectInstance<SelectOption<T>, false, GroupBase<SelectOption<T>>>>
) {
    const baseClassNames: ClassNamesConfig<SelectOption<T>, false, GroupBase<SelectOption<T>>> = {
        control: ({ isFocused }) =>
            twMerge(
                'min-h-10 rounded-lg border bg-white px-2 text-xs text-ink transition-colors cursor-pointer',
                hasError
                    ? 'border-error focus-within:ring-3 focus-within:ring-error-light/30'
                    : isFocused
                        ? 'border-purple-light ring-3 ring-lilac'
                        : 'border-cream-dark hover:border-purple-light',
                className
            ),
        valueContainer: () => 'gap-1 px-1',
        placeholder: () => 'text-grey-light',
        singleValue: () => 'text-ink',
        input: () => 'text-ink',
        menu: () => 'mt-1.5 rounded-lg border border-cream-dark bg-white shadow-xl overflow-hidden',
        menuList: () => 'p-1.5 flex flex-col gap-0.5',
        option: ({ isSelected, isFocused }) =>
            twMerge(
                'rounded-md px-3 py-2 text-xs cursor-pointer transition-colors',
                isSelected
                    ? 'bg-purple text-white font-semibold'
                    : isFocused
                        ? 'bg-lilac text-purple'
                        : 'text-ink'
            ),
        dropdownIndicator: ({ selectProps }) =>
            twMerge(
                'px-1.5 text-grey-light hover:text-purple transition-transform duration-200',
                selectProps.menuIsOpen && 'rotate-180'
            ),
        clearIndicator: () => 'px-1 text-grey-light hover:text-error cursor-pointer',
        indicatorSeparator: () => 'hidden',
        noOptionsMessage: () => 'py-2 text-xs text-grey-light',
    };

    return (
        <ReactSelect<SelectOption<T>, false, GroupBase<SelectOption<T>>>
            ref={ref}
            inputId={id}
            unstyled
            value={options.find((opt) => opt.value === value) ?? null}
            options={options}
            onChange={(opt) => onChange?.(opt ? opt.value : null)}
            classNames={{ ...baseClassNames, ...extraClassNames }}
            menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
            menuPosition="fixed"
            styles={{ menuPortal: (base) => ({ ...base, zIndex: 9999 }) }}
            {...rest}
        />
    );
}

const Select = forwardRef(SelectInner) as <T = string>(
    props: SelectProps<T> & {
        ref?: Ref<SelectInstance<SelectOption<T>, false, GroupBase<SelectOption<T>>>>;
    }
) => ReturnType<typeof SelectInner>;

export default Select;