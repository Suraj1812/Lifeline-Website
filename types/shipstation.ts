/**
 * ShipStation integration types (frontend)
 */

export interface OrderShipment {
  shipStationShipmentId: number;
  trackingNumber: string;
  trackingUrl: string;
  carrierCode: string;
  carrierName: string;
  serviceCode?: string;
  shipDate: string;
  shipmentCost?: number;
  itemKeys?: string[];
}

export interface ShipStationSyncData {
  shipStationOrderId?: number;
  shipStationOrderKey?: string;
  shipStationStatus?: string;
  shipStationPushedAt?: string;
  shipments?: OrderShipment[];
}

export interface EnrollmentShipStationData extends ShipStationSyncData {
  partnerShipStationOrderId?: number;
  partnerShipStationOrderKey?: string;
  partnerShipments?: OrderShipment[];
}

export const CARRIER_DISPLAY_NAMES: Record<string, string> = {
  stamps_com: "USPS",
  usps: "USPS",
  fedex: "FedEx",
  ups_walleted: "UPS",
  ups: "UPS",
  dhl_express: "DHL Express",
  dhl_express_worldwide: "DHL Express",
};

export function buildTrackingUrl(carrierCode: string, trackingNumber: string): string {
  const carrier = carrierCode?.toLowerCase() || '';
  if (carrier.includes('usps') || carrier === 'stamps_com') {
    return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${trackingNumber}`;
  }
  if (carrier.includes('fedex')) {
    return `https://www.fedex.com/fedextrack/?trknbr=${trackingNumber}`;
  }
  if (carrier.includes('ups')) {
    return `https://www.ups.com/track?tracknum=${trackingNumber}`;
  }
  if (carrier.includes('dhl')) {
    return `https://www.dhl.com/us-en/home/tracking.html?tracking-id=${trackingNumber}`;
  }
  return `https://parcelsapp.com/en/tracking/${trackingNumber}`;
}
