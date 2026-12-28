import React, { useCallback, useState } from 'react';
import { lightPhoto } from '@/utils/lightPhoto';
import { usePageOpen } from '@/hooks/usePageLoading';

interface PageHeroPhotoProps {
    src: string;
    alt?: string;
}

/** The photo at the top of an inner page. It fades in once it is there; if it cannot be loaded, the plain green stays. */
export default function PageHeroPhoto({ src, alt = '' }: PageHeroPhotoProps) {
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
    const isPageOpen = usePageOpen();
    // An image from the browser's cache can be complete before React listens for its load event.
    const settle = useCallback((image: HTMLImageElement | null) => {
        if (image?.complete) setState(image.naturalWidth > 0 ? 'ready' : 'failed');
    }, []);

    if (state === 'failed') return null;
    return (
        <div className="page-hero-photo" data-ready={state === 'ready' && isPageOpen}>
            <img
                ref={settle}
                src={lightPhoto(src)}
                alt={alt}
                fetchPriority="high"
                onLoad={() => setState('ready')}
                onError={() => setState('failed')}
            />
        </div>
    );
}
