'use client';

import { useEffect } from 'react';

/**
 * Closes the surrounding dialog when Escape is pressed.
 *
 * Modals here deliberately ignore backdrop clicks: a stray click outside a half-filled form used
 * to throw away everything the user had typed. Escape stays wired up because — unlike a mis-click
 * — it is an unambiguous "I want out", and it keeps dialogs dismissible without a mouse.
 *
 * This is a component rather than a hook so it can be dropped into modals that early-return
 * `null`, where adding a hook to the parent would change hook order between renders.
 */
export default function EscapeToClose({ onClose }) {
  useEffect(() => {
    if (!onClose) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return null;
}
