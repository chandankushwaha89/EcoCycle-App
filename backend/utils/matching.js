import Fuse from 'fuse.js';
export { Fuse };

export function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = v => v * Math.PI / 180;
  const R = 6371;
  if (![lat1, lon1, lat2, lon2].every(Number.isFinite)) return Number.POSITIVE_INFINITY;
  if (lat1 < -90 || lat1 > 90 || lat2 < -90 || lat2 > 90) return Number.POSITIVE_INFINITY;
  if (lon1 < -180 || lon1 > 180 || lon2 < -180 || lon2 > 180) return Number.POSITIVE_INFINITY;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function buildVector(item, maps = {}) {
  const { categoryMap = new Map(), genderMap = new Map() } = maps;
  const mapIndex = (map, key) => {
    if (!key) return 0;
    if (!map.has(key)) map.set(key, map.size + 1);
    return map.get(key);
  };
  return [
    mapIndex(categoryMap, (item.category || '').toLowerCase()),
    mapIndex(genderMap, (item.gender || 'other').toLowerCase()),
    item.location?.coordinates?.[1] ?? 0,
    item.location?.coordinates?.[0] ?? 0
  ];
}

export function euclidean(a, b) {
  let sumOfSquares = 0;
  for (let i = 0; i < a.length; i++) {
    const av = Number.isFinite(a[i]) ? a[i] : 0;
    const bv = Number.isFinite(b[i]) ? b[i] : 0;
    sumOfSquares += (av - bv) ** 2;
  }
  return Math.sqrt(sumOfSquares);
}

export function computeScores(receiver, candidate, fuseNameScore, knnDistance, options = {}) {
  const { wRule = 0.55, wName = 0.25, wKnn = 0.2 } = options;
  let rulePoints = 0;
  const ruleMax = 5;

  // More flexible category matching
  if (receiver.category && candidate.category) {
    const receiverCat = receiver.category.toLowerCase().trim();
    const candidateCat = candidate.category.toLowerCase().trim();
    // Exact match or partial match for clothing categories
    if (receiverCat === candidateCat || 
        (receiverCat.includes('cloth') && candidateCat.includes('cloth')) ||
        (receiverCat === 'clothes' && candidateCat === 'clothing') ||
        (receiverCat === 'clothing' && candidateCat === 'clothes')) {
      rulePoints += 2;
    }
  }
  
  // Gender matching (unchanged)
  if (receiver.gender === 'other' || candidate.gender === 'other' || candidate.gender === receiver.gender) rulePoints++;
  const distKm = haversineDistance(
    receiver.location.coordinates[1], receiver.location.coordinates[0],
    candidate.location.coordinates[1], candidate.location.coordinates[0]
  );
  if (Number.isFinite(distKm)) {
    if (distKm <= 5) rulePoints += 1;
    else if (distKm <= 25) rulePoints += 0.7;
    else if (distKm <= 100) rulePoints += 0.3;
  }

  let ruleScore = Math.min(1, rulePoints / ruleMax);
  // Fuse returns 0 for an exact match and 1 for no match; avoid `|| 1` which discards 0.
  const normalizedFuse = Number.isFinite(fuseNameScore) ? fuseNameScore : 1;
  let nameScore = 1 - normalizedFuse;
  let knnScore = 1 / (1 + (Number.isFinite(knnDistance) ? knnDistance : 0));
  let combinedScore = wRule * ruleScore + wName * nameScore + wKnn * knnScore;
  if (candidate.priority) combinedScore += 0.05;

  return { combinedScore: Math.min(1, combinedScore), breakdown: { ruleScore, nameScore, knnScore, distKm } };
}