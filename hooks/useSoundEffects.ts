import { useCallback, useEffect, useRef, useState } from 'react';

export const useSoundEffects = () => {
    const audioContextRef = useRef<AudioContext | null>(null);
    const [isMuted, setIsMuted] = useState<boolean>(true); // Default to muted for politeness/safety

    useEffect(() => {
        // Initialize AudioContext only on client side interaction if possible, 
        // but for now we prepare the ref.
        const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
        if (AudioContextClass) {
            audioContextRef.current = new AudioContextClass();
        }

        // Load mute state
        const storedMute = localStorage.getItem('nova_sound_muted');
        if (storedMute !== null) {
            setIsMuted(storedMute === 'true');
        } else {
            setIsMuted(false); // Default On if not set
        }
    }, []);

    const toggleMute = useCallback(() => {
        setIsMuted((prev) => {
            const newState = !prev;
            localStorage.setItem('nova_sound_muted', String(newState));
            return newState;
        });
    }, []);

    // Helper to create an oscillator node
    const playTone = useCallback((freq: number, type: OscillatorType, duration: number, vol = 0.1) => {
        if (isMuted || !audioContextRef.current) return;

        // Resume context if suspended (browser auto-play policy)
        if (audioContextRef.current.state === 'suspended') {
            audioContextRef.current.resume();
        }

        const ctx = audioContextRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);

        gain.gain.setValueAtTime(vol, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + duration);
    }, [isMuted]);

    // --- Sound Presets ---

    const playClick = useCallback(() => {
        // High tech 'blip'
        playTone(1200, 'sine', 0.05, 0.05);
    }, [playTone]);

    const playHover = useCallback(() => {
        // Subtle low 'thump' or 'tick'
        playTone(400, 'triangle', 0.03, 0.02);
    }, [playTone]);

    const playSend = useCallback(() => {
        // Rising chirp
        if (isMuted || !audioContextRef.current) return;
        const ctx = audioContextRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(2000, ctx.currentTime + 0.1);

        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    }, [isMuted]);

    const playReceive = useCallback(() => {
        // Dual tone chime for incoming message
        if (isMuted || !audioContextRef.current) return;
        playTone(800, 'sine', 0.15, 0.05);
        setTimeout(() => {
            playTone(1200, 'sine', 0.2, 0.05);
        }, 100);
    }, [playTone, isMuted]);

    return {
        isMuted,
        toggleMute,
        playClick,
        playHover,
        playSend,
        playReceive
    };
};
