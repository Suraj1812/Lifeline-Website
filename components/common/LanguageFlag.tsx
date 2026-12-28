import React from 'react';

interface Props {
    /** A language code from contexts/GoogleTranslateContext.tsx. */
    code: string;
}

/** Five-pointed star around (0, 0) with radius 1. */
const STAR = 'M0-1 .225-.309.951-.309.363.118.588.809 0 .382-.588.809-.363.118-.951-.309-.225-.309Z';

const stripes = (colors: string[]) =>
    colors.map((color, index) => <rect key={color} y={(16 / colors.length) * index} width="24" height={16 / colors.length} fill={color} />);
const bands = (colors: string[]) =>
    colors.map((color, index) => <rect key={color} x={(24 / colors.length) * index} width={24 / colors.length} height="16" fill={color} />);

// Drawn for about 22 pixels wide. Emoji flags are not used: Windows shows them as two letters.
const FLAGS: Record<string, React.ReactNode> = {
    en: (
        <>
            <rect width="24" height="16" fill="#fff" />
            {[0, 2, 4, 6, 8, 10, 12].map((row) => <rect key={row} y={(row * 16) / 13} width="24" height={16 / 13} fill="#B22234" />)}
            <rect width="10.4" height={(16 / 13) * 7} fill="#3C3B6E" />
            {[1.5, 3.55, 5.6, 7.1].map((y, row) =>
                (row % 2 ? [2.6, 5.2, 7.8] : [1.4, 3.9, 6.5, 9]).map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".52" fill="#fff" />)
            )}
        </>
    ),
    es: (
        <>
            <rect width="24" height="16" fill="#AA151B" />
            <rect y="4" width="24" height="8" fill="#F1BF00" />
            <path d="M5.4 6.9h3.6v2.3a1.8 1.8 0 0 1-3.6 0Z" fill="#AA151B" />
            <path d="M5.6 5.4h3.2v1H5.6z" fill="#AA151B" />
            <path d="M4 6.6h.8v4H4zM9.6 6.6h.8v4h-.8z" fill="#8D8D8D" />
        </>
    ),
    ro: bands(['#002B7F', '#FCD116', '#CE1126']),
    am: (
        <>
            {stripes(['#078930', '#FCDD09', '#DA121A'])}
            <circle cx="12" cy="8" r="4.7" fill="#0F47AF" />
            <path d={STAR} transform="translate(12 8.2) scale(3.1)" fill="none" stroke="#FCDD09" strokeWidth=".27" />
        </>
    ),
    de: stripes(['#111', '#DD0000', '#FFCE00']),
    pt: (
        <>
            <rect width="24" height="16" fill="#DA291C" />
            <rect width="9.6" height="16" fill="#046A38" />
            <circle cx="9.6" cy="8" r="3.5" fill="#FFE900" />
            <path d="M7.9 6h3.4v2.5a1.7 1.7 0 0 1-3.4 0Z" fill="#DA291C" />
            <path d="M8.7 6.7h1.8v1.7a.9.9 0 0 1-1.8 0Z" fill="#fff" />
        </>
    ),
    hi: (
        <>
            {stripes(['#FF9933', '#fff', '#138808'])}
            <circle cx="12" cy="8" r="2" fill="none" stroke="#000080" strokeWidth=".5" />
            <path d="M12 6v4M10 8h4M10.6 6.6l2.8 2.8M13.4 6.6l-2.8 2.8" stroke="#000080" strokeWidth=".3" />
        </>
    ),
    it: bands(['#008C45', '#fff', '#CD212A']),
};

/** The small flag beside a language. The language is always written next to it, so screen readers skip the flag. */
export default function LanguageFlag({ code }: Props) {
    const flag = FLAGS[code];
    if (!flag) return null;
    return (
        <svg className="lang-flag" viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" focusable="false">
            {flag}
        </svg>
    );
}
