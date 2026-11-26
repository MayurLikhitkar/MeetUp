import React, { useEffect, useRef } from 'react';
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

const Modal: React.FC<ModalProps> = ({
    isOpen,
    onClose,
    title,
    icon: Icon,
    children,
    className,
    maxWidth = 'md',
}) => {
    const modalRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleEscape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };

        if (isOpen) {
            document.addEventListener('keydown', handleEscape);
            document.body.style.overflow = 'hidden';
        }

        return () => {
            document.removeEventListener('keydown', handleEscape);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) onClose();
    };

    return (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-ink/50 backdrop-blur-sm p-4 animate-in fade-in duration-200 m-0"
            onClick={handleBackdropClick}
        >
            <div
                ref={modalRef}
                className={twMerge(
                    'bg-white rounded-2xl shadow-xl w-full flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200',
                    maxWidthClasses[maxWidth],
                    className
                )}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-cream-dark">
                    <h2 className="text-xl font-semibold text-ink flex items-center gap-3">{Icon && <Icon className='inline-block'/>}{title}</h2>
                    <Button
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
            </div>
        </div>
    );
};

export default Modal;
