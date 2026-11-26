import React from 'react';
import ReactSelect, {
    type ClassNamesConfig, type GroupBase, type Props as ReactSelectProps,
} from 'react-select';
import { twMerge } from 'tailwind-merge';

type Option = {
    label: string;
    value: string | number | boolean;
};

interface SelectProps extends Omit<ReactSelectProps<Option, false, GroupBase<Option>>, 'value' | 'onChange'> {
    value: string | number | boolean;
    options: Option[];
    placeholder?: string;
    onChange?: (value: string | number | boolean) => void;
}

const Select: React.FC<SelectProps> = ({ value, id, placeholder, className, options, onChange, classNames: extraClassNames, ...rest }) => {

    const baseClassNames: ClassNamesConfig<Option, false, GroupBase<Option>> = {
        control: () =>
            twMerge(
                'rounded-lg bg-white px-1 py-2 h-full cursor-pointer! transition-all border border-cream-dark hover:border-purple-light outline-none focus:border-purple-light',
                className
            ),
        valueContainer: () => 'px-2 text-ink',
        singleValue: () => 'text-ink text-sm',
        placeholder: () => 'text-grey-light text-sm',
        input: () => 'text-ink',
        menu: () => 'rounded-lg border border-cream-dark bg-white shadow-xl overflow-hidden',
        menuList: () => 'p-1.5 flex flex-col gap-1',
        option: ({ isSelected, isFocused }) =>
            twMerge(
                'rounded-md text-md! px-3 py-1 cursor-pointer transition-colors text-center',
                isSelected
                    ? 'bg-purple text-white font-medium'
                    : isFocused
                        ? 'bg-lilac text-purple'
                        : 'text-ink'
            ),
        dropdownIndicator: ({ isFocused, selectProps }) =>
            twMerge(
                'px-2 transition-all duration-200',
                isFocused ? 'text-purple' : 'text-grey-light hover:text-purple',
                selectProps.menuIsOpen ? 'rotate-180' : 'rotate-0'
            ),
        clearIndicator: () => 'px-1 text-grey-light hover:text-error transition-colors',
        indicatorSeparator: () => 'hidden',
        noOptionsMessage: () => 'text-grey-light text-sm py-2',
    };

    return (
        <ReactSelect
            inputId={id}
            unstyled
            value={options.find((opt) => opt.value === value) ?? null}
            options={options}
            placeholder={placeholder}
            classNames={{
                ...baseClassNames,
                control: (state) => twMerge(baseClassNames.control?.(state), extraClassNames?.control?.(state)),
            }}
            menuPortalTarget={document.body}
            menuPosition='fixed'
            styles={{ menuPortal: base => ({ ...base, zIndex: 9999 }) }}
            onChange={(opt) => onChange?.(opt?.value ?? '')}
            {...rest}
        />
    )
};

export default Select;
