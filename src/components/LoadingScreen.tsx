import React, { useEffect, useRef, useState } from 'react';

const LOADING_IMAGE_URL = '/assets/aistudio/image_b855572d.png';
const LOAD_DURATION_MS = 30000; // Exactly 30 seconds

interface LoadingScreenProps {
  onComplete: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let doneTimeout = 0;
    const loadTimeout = window.setTimeout(() => {
      setFading(true);
      doneTimeout = window.setTimeout(() => {
        onCompleteRef.current();
      }, 350);
    }, LOAD_DURATION_MS);

    return () => {
      window.clearTimeout(loadTimeout);
      window.clearTimeout(doneTimeout);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#140a36] transition-opacity duration-300 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <img
        src={LOADING_IMAGE_URL}
        alt="Stumble JonBTC Loading"
        draggable={false}
        className="h-full w-full select-none object-cover object-center"
      />
    </div>
  );
};
