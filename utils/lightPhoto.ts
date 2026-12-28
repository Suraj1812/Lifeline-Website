// The site's own photos that staff saved as very large files (up to 8 MB). The same picture, resized, is in
// public/photos. The number in the file name stays the same wherever the photo was uploaded.
const LIGHT_COPIES: Readonly<Record<string, string>> = {
  '3E5C027C': 'walk',
  '3975AECB': 'three-friends',
  '48467DD7': 'treatment-room',
  '69C92849': 'health-test',
  '7CFB7092': 'hug',
  '8C7EEE9E': 'morning-run',
  '8EC6EB60': 'stretching',
  '8B16A283': 'salad-kitchen',
  ACC176DA: 'friends',
  BC084545: 'yoga-sunset',
  D5C177BC: 'dining-hall',
  D920DD2C: 'juice-kitchen',
  F74C504A: 'microscope',
  F9BACAB1: 'cooking',
  FE5CE397: 'yoga-mat',
};

// Photos uploaded under their own name.
const LIGHT_COPIES_BY_NAME: ReadonlyArray<readonly [string, string]> = [
  ['marek_piwnicki_Dcp3sz56P_g_unsplash_1770836908260', 'law-trust'],
  ['catalin_pop_noydSJIWMSg_unsplash_1771308116837', 'law-rest'],
];

// Product and workshop photos that were uploaded very large: 48 MB together, 2 MB as light copies in
// public/photos/uploads, named after the upload. A new upload gets a new name and is shown as it is.
const LIGHT_UPLOADS: ReadonlySet<string> = new Set([
  '1769492381895_5b85c971-9734-4a1f-8450-709dcc22df50',
  '1770589743694_th1zem',
  '1770590189182_1oespe',
  '1770590278818_bsxjtt',
  '1770591432480_46z9u5',
  '1770592680959_6cdc02',
  '1770592994451_em3gdx',
  '1770602942508_beczf0',
  '1770603052128_6enx2g',
  '1770603094159_ox9wdx',
  '1770603253191_cae69f',
  '1770603551664_7eivq5',
  '1770603562017_gf0l0x',
  '1770603629336_wg9bhz',
  '1770611469325_s1m94n',
  '1770611776410_ueqi48',
  '1770653951186_37wya3',
  '1770654896970_jt11c2',
  '1770704868494_wnfhab',
  '1770705099813_65y3lq',
  '1770713543779_kkmnin',
  '1770770990821_oam230',
  '1770780404357_s97n5o',
  '1770780487924_5j5eyk',
  '1770780774191_m86cvk',
  '1770906380798_0o6xia',
  '1774380698091_rdwi8y',
  '1775569941234_ueckjq',
  '1775789630475_d89a4446-56ca-4164-8f31-989c50491192',
  '1776449425592_7jzupj',
  '1781721147746_qydl3n',
  '1782205059865_ve8coe',
  '1783432679495_bjisrw',
  '1785157195226_6uiy46',
  '1788786224414_6mg6pg',
  '1789544557753_q3lw3i',
  '1791370552417_mp0r38',
  '1792056462739_q3cflw',
  '1793823034465_x0qv0j',
  '1793823044138_kw8huq',
  '1793825260990_snr0ev',
  '1793826163884_iosczy',
  '1793868899254_bb7kg4',
  '1797572368506_pj98s9',
]);

/** The light copy of a known photo. Any other address comes back as it is. */
export function lightPhoto<T extends string | undefined>(url: T): T | string {
  const upload = url?.match(/(\d{13}_[0-9a-z-]+)\.(?:png|jpe?g|webp)(?:\?|$)/i)?.[1];
  if (upload && LIGHT_UPLOADS.has(upload)) return `/photos/uploads/${upload}.webp`;
  const id = url?.match(/(?:%2F|\/)([0-9A-F]{8})[-_][0-9A-F]{4}[-_][^/]*\.png/i)?.[1]?.toUpperCase();
  const copy = (id ? LIGHT_COPIES[id] : undefined) ?? LIGHT_COPIES_BY_NAME.find(([name]) => url?.includes(name))?.[1];
  return copy ? `/photos/${copy}.webp` : url;
}
