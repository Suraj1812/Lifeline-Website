import React from 'react';
import { useLocation } from 'react-router-dom';
import { Volume2, VolumeX } from 'lucide-react';
import { hasSound, markSoundButton, toggleSound, useIsSoundOn } from './sound';

/** The music button above the chat button: turns the music off for good, or on again. */
export default function SoundToggle() {
  const { pathname } = useLocation();
  const isOn = useIsSoundOn();
  if (!hasSound(pathname)) return null;

  const label = isOn ? 'Turn background music off' : 'Turn background music on';
  return (
    <button ref={markSoundButton} type="button" className="sound" aria-pressed={isOn} aria-label={label} title={label} onClick={() => void toggleSound()}>
      {isOn ? <Volume2 size={18} aria-hidden="true" /> : <VolumeX size={18} aria-hidden="true" />}
    </button>
  );
}
