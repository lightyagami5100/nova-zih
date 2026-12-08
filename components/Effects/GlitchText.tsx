import { FC, ReactNode } from 'react';

interface Props {
    text: string;
    className?: string;
}

export const GlitchText: FC<Props> = ({ text, className = '' }) => {
    return (
        <div className={`relative inline-block group ${className}`}>
            <span className="relative z-10">{text}</span>
            <span className="absolute top-0 left-0 -z-10 w-full text-red-500 opacity-0 group-hover:opacity-70 group-hover:animate-glitch-1 transition-opacity duration-100" aria-hidden="true">
                {text}
            </span>
            <span className="absolute top-0 left-0 -z-10 w-full text-blue-500 opacity-0 group-hover:opacity-70 group-hover:animate-glitch-2 transition-opacity duration-100" aria-hidden="true">
                {text}
            </span>
        </div>
    );
};
