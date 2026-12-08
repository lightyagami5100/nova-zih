import { useState, useEffect, useCallback, useRef } from 'react';

export const useTextToSpeech = () => {
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [isSupported, setIsSupported] = useState(false);
    const synthRef = useRef<SpeechSynthesis | null>(null);

    useEffect(() => {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            setIsSupported(true);
            synthRef.current = window.speechSynthesis;
        }
    }, []);

    const speak = useCallback((text: string) => {
        if (!synthRef.current) return;

        // Cancel any current speaking
        synthRef.current.cancel();

        // Sanitize text: remove markdown symbols (*, #, `, _) that shouldn't be spoken
        const cleanText = text
            .replace(/[*#`_]/g, '') // Remove basic markdown symbols
            .replace(/\[.*?\]/g, '') // Remove bracketed text like reference links [1]
            .replace(/\(.*?\)/g, '') // Remove parenthesized text (often URLs in markdown) - Optional, might want to keep depending on context, but usually good for cleaner audio
            .replace(/\s+/g, ' ') // Collapse multiple spaces
            .trim();

        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.onstart = () => setIsSpeaking(true);
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);

        // Optional: Select a specific voice if needed, otherwise uses default
        // const voices = synthRef.current.getVoices();
        // utterance.voice = voices[0]; 

        synthRef.current.speak(utterance);
    }, []);

    const cancel = useCallback(() => {
        if (synthRef.current) {
            synthRef.current.cancel();
            setIsSpeaking(false);
        }
    }, []);

    return {
        isSpeaking,
        speak,
        cancel,
        isSupported
    };
};
