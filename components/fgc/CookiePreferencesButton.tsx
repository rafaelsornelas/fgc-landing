'use client';
import React from 'react';
import { openCookiePreferences } from '@/lib/cookie-consent';

/** Reabre o aviso de cookies, para quem quer mudar a escolha. */
export default function CookiePreferencesButton({ className, children }: { className?: string; children: React.ReactNode }) {
    return (
        <button type="button" onClick={openCookiePreferences} className={className}>
            {children}
        </button>
    );
}
