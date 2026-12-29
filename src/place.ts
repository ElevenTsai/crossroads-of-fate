type Address = {
  city?: string | null;
  district?: string | null;
  region?: string | null;
  subregion?: string | null;
};

// Some providers put the district in the city field for municipalities.
export function placeName(address?: Address) {
  if (!address) return '';
  const { city, district, region, subregion } = address;
  const parts = [city, subregion, region].map((part) => part?.trim() || '');
  const area = [district?.trim(), ...parts.slice(0, 2)].find(
    (part) => part && /[区县旗]$/.test(part) && !/(社区|小区)$/.test(part),
  );
  const locality =
    parts.find((part) => part.endsWith('市')) ||
    parts.slice(0, 2).find((part) => part && part !== area) ||
    '';
  const short = locality.length > 2 ? locality.replace(/市$/, '') : locality;
  const detail =
    area || (/街道|社区|小区|大道|路$|镇$|村$/.test(district || '') ? '' : district?.trim());
  if (!detail || detail === locality || detail === short || detail === region) return short;
  return short ? short + ' / ' + detail : detail;
}
