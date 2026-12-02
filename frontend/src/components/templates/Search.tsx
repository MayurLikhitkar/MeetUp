import { type InputHTMLAttributes } from 'react';
import { MdSearch, MdClose } from 'react-icons/md';
import { twMerge } from 'tailwind-merge';
import Input from './Input';
import Button from './Button';

interface SearchProps extends InputHTMLAttributes<HTMLInputElement> {
    handleClear?: () => void;
    containerClassName?: string;
};

const Search = ({ value, handleClear, className, containerClassName, ...props }: SearchProps) => {
    return (
        <div className={twMerge('relative flex items-center', containerClassName)}>
            <MdSearch className="absolute left-3 text-grey-light text-xl pointer-events-none" />
            <Input
                value={value}
                placeholder="Search"
                className={twMerge(
                    'px-10 py-2 rounded-lg!',
                    className
                )}
                {...props}
            />
            {value && handleClear && (
                <Button
                    type="button"
                    onClick={handleClear}
                    variant="text"
                    aria-label="Clear search"
                    className="absolute right-2 p-0.5 text-purple-light"
                >
                    <MdClose className="text-lg" />
                </Button>
            )}
        </div>
    );
};

export default Search;
