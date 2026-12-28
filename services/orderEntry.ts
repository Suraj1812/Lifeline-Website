/**
 * Who a store order is for, and who entered it (One Record B1).
 *
 * A customer's own checkout keeps every behaviour it has always had. When a staff member
 * places an order FOR a customer ("Placing this order for a customer"), nothing of the staff
 * member's own account may reach the customer's order: not their name, email or phone, not
 * their saved addresses, not their journey session, not their account id; and the customer's
 * address is not saved into the staff member's address book. The server re-checks the staff
 * role (functions/src/api/orders.ts, staffEntryGate); these values only shape the page.
 *
 * Pure: no Firebase, no browser APIs, so it is tested with `node --import tsx --test`.
 */

export interface CheckoutMode {
  /** Fill name, email and phone from the signed-in person's own profile. */
  prefillOwnDetails: boolean;
  /** Load and offer the signed-in person's saved addresses. */
  useSavedAddresses: boolean;
  /** Allow subscription items (they bill the payer's saved card every cycle). */
  allowSubscriptions: boolean;
  /** Link this browser's journey session to the email in the form, and send it on the order. */
  linkJourneySession: boolean;
  /** Save the shipping address into the signed-in person's address book after payment. */
  saveAddressToBook: boolean;
  /** Sync the signed-in person's own profile to FGFunnels with the order. */
  syncOwnCrmProfile: boolean;
  /**
   * This browser's own visit counts as the buyer's: copy its campaign tags onto the lead and send
   * the browser purchase events (GA4, Meta, Google Ads). A staff device's tags and ad cookies are
   * not the customer's (G design C5), so staff entry sends neither.
   */
  creditThisVisit: boolean;
}

export function checkoutModeFor(isStaffEntry: boolean): CheckoutMode {
  const own = !isStaffEntry;
  return {
    prefillOwnDetails: own,
    useSavedAddresses: own,
    allowSubscriptions: own,
    linkJourneySession: own,
    saveAddressToBook: own,
    syncOwnCrmProfile: own,
    creditThisVisit: own,
  };
}

export interface StoreOrderIdentity {
  customerId?: string;
  enteredForCustomer?: true;
}

/**
 * The identity part of the POST /orders body. A customer's body is exactly what it always was
 * (`customerId` = the signed-in uid, dropped by JSON when there is none). A staff member's body
 * names no account and asks for staff entry instead.
 */
export function storeOrderIdentity(isStaffEntry: boolean, signedInUid: string | undefined): StoreOrderIdentity {
  return isStaffEntry ? { enteredForCustomer: true } : { customerId: signedInUid };
}

/** POS orders record who rang them up in the same field website staff orders use. */
export function posEnteredBy(staffId: string | undefined): { enteredBy?: { uid: string } } {
  return typeof staffId === 'string' && staffId.trim() !== '' ? { enteredBy: { uid: staffId } } : {};
}
