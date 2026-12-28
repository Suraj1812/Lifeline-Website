import { useEffect, useRef } from 'react';

export interface StoreCategory {
    id: string;
    label: string;
}

interface Props {
    categories: StoreCategory[];
    /** How many products each category shows, by its id. */
    counts: ReadonlyMap<string, number>;
    selected: string;
    onSelect: (id: string) => void;
}

/** Every category of the store: a list beside the products on a computer, a row to swipe above them on phones and tablets. */
export default function StoreCategories({ categories, counts, selected, onSelect }: Props) {
    const row = useRef<HTMLUListElement>(null);
    // A category whose products are all hidden would only lead to an empty page.
    const shown = categories.filter(({ id }) => counts.size === 0 || counts.has(id) || id === selected);

    useEffect(() => {
        const list = row.current;
        const chosen = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
        if (!list || !chosen || list.scrollWidth <= list.clientWidth) return;
        list.scrollTo({ left: chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2, behavior: 'smooth' });
    }, [selected, categories]);

    return (
        <ul className="shop-kinds" ref={row}>
            {shown.map((category) => (
                <li key={category.id}>
                    <button type="button" aria-pressed={selected === category.id} onClick={() => onSelect(category.id)}>
                        {category.label}
                        {counts.has(category.id) && <span>{counts.get(category.id)}</span>}
                    </button>
                </li>
            ))}
        </ul>
    );
}
