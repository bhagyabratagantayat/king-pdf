'use client';

import React from 'react';

export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent('kingpdf:open-consent'))}
      className="underline decoration-slate-600 underline-offset-2 hover:text-white"
    >
      Cookie Preferences
    </button>
  );
}
