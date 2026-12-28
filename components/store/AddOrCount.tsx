import { useRef } from 'react';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import RollingNumber from '@/components/cart/RollingNumber';

interface Props {
  name: string;
  /** How many of this product are in the cart. */
  count: number;
  /** The most that can be bought. 0: out of stock. */
  stock: number;
  onAdd: () => void;
  onTakeOne: () => void;
}

/**
 * "Add" on a product card. Once the product is in the cart, the same button draws back to a plus on the right and leaves
 * room for the number and a minus. The minus takes the last one out of the cart, and the button is "Add" again.
 */
export default function AddOrCount({ name, count, stock, onAdd, onTakeOne }: Props) {
  const moreButton = useRef<HTMLButtonElement>(null);
  const isInCart = count > 0;

  const takeOne = () => {
    // The minus goes away with the last one, so the keyboard moves on to "Add".
    if (count === 1) moreButton.current?.focus({ preventScroll: true });
    onTakeOne();
  };

  return (
    <div className="add-count" data-on={isInCart || undefined} role="group" aria-label={`Quantity: ${name}`}>
      <button type="button" className="add-count-less" onClick={takeOne} disabled={!isInCart} aria-label={`One less: ${name}`}>
        <Minus size={17} aria-hidden="true" />
      </button>
      <output aria-hidden={!isInCart || undefined}>
        <RollingNumber value={Math.max(count, 1)} />
        <span className="sr-only"> in cart</span>
      </output>
      <button
        ref={moreButton}
        type="button"
        className="add-count-more"
        onClick={onAdd}
        disabled={count >= stock}
        aria-label={isInCart ? `Add one more: ${name}` : `Add: ${name}`}
      >
        <span aria-hidden={isInCart || undefined}><ShoppingCart size={17} aria-hidden="true" /> Add</span>
        <Plus size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
