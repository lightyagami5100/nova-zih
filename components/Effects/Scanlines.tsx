import { FC } from 'react';

export const Scanlines: FC = () => {
    return (
        <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden opacity-[0.25]">
            {/* Static Scanlines */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%] bg-repeat" />

            {/* Moving Scanline Bar */}
            <div className="absolute inset-0 animate-scanline bg-[linear-gradient(transparent_0%,rgba(32,128,255,0.05)_50%,transparent_100%)] h-[10vh] w-full" />

            {/* Vignette */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,rgba(0,0,0,0.5)_100%)]" />
        </div>
    );
};
