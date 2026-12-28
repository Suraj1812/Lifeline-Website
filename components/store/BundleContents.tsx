import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package } from 'lucide-react';
import { BundleItem } from '@/services/firestoreProducts';
import { lightPhoto } from '@/utils/lightPhoto';

interface Props {
  bundleItems: BundleItem[];
  bundlePrice: number;
}

function BundlePhoto({ item }: { item: BundleItem }) {
  // Some bundles still name a photo that has been deleted since.
  const [isMissing, setIsMissing] = useState(!item.image);
  return (
    <span className="bundle-photo">
      {isMissing ? <Package aria-hidden="true" /> : <img src={lightPhoto(item.image)} alt="" onError={() => setIsMissing(true)} />}
    </span>
  );
}

/** What is in a bundle, what it would cost one by one and what the bundle saves. */
export default function BundleContents({ bundleItems, bundlePrice }: Props) {
  const totalValue = bundleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const savings = totalValue - bundlePrice;
  const savingsPercent = totalValue > 0 ? Math.round((savings / totalValue) * 100) : 0;

  return (
    <section className="bundle">
      <h2>What's Included</h2>
      <ul>
        {bundleItems.map((item) => (
          <li key={item.productId}>
            <Link to={`/store/product/${item.productId}`}>
              <BundlePhoto item={item} />
              <span>{item.name}{item.quantity > 1 && <small> x{item.quantity}</small>}</span>
              <small>${item.price.toFixed(2)}{item.quantity > 1 ? ' each' : ''}</small>
            </Link>
          </li>
        ))}
      </ul>
      {savings > 0 && (
        <p className="bundle-total">
          <s>${totalValue.toFixed(2)}</s>
          <strong>${bundlePrice.toFixed(2)}</strong>
          <span className="product-tag">Save {savingsPercent}%</span>
        </p>
      )}
    </section>
  );
}
