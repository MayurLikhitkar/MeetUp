import { useEffect, useRef } from 'react';
import { MdClose } from 'react-icons/md';
import { twMerge } from 'tailwind-merge';
import Button from '../templates/Button';
import type { IconType } from 'react-icons/lib';

export interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    className?: string;
    maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full';
    icon?: IconType;
}

const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    full: 'max-w-full m-4',
};

const Modal = ({
    isOpen,
    onClose,
    title,
    icon: Icon,
    children,
    className,
    maxWidth = 'md',
}: ModalProps) => {
    const dialogRef = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isOpen) {
            if (!dialog.open) dialog.showModal();
            document.body.style.overflow = 'hidden';
        } else if (dialog.open) {
            dialog.close();
            document.body.style.overflow = 'unset';
        }

        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [isOpen]);

    const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
        if (e.target === dialogRef.current) onClose();
    };

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            onClick={handleBackdropClick}
            aria-labelledby="modal-title"
            aria-modal="true"
            className={twMerge(
                'm-auto w-full rounded-2xl bg-white p-0 shadow-xl backdrop:bg-ink/50 backdrop:backdrop-blur-sm open:flex open:flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200',
                maxWidthClasses[maxWidth],
                className
            )}
        >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-cream-dark">
                <h2 id="modal-title" className="text-xl font-semibold text-ink flex items-center gap-3">{Icon && <Icon className='inline-block' />}{title}</h2>
                <Button
                    type="button"
                    onClick={onClose}
                    variant="text"
                    className="text-ink hover:shadow-sm p-1.5 border border-cream-dark"
                    aria-label="Close modal"
                >
                    <MdClose className="text-xl" />
                </Button>
            </div>

            {/* Content */}
            <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                {children}
            </div>
        </dialog>
    );
};

export default Modal;
