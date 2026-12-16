import Item from '../models/Item.js';
import User from '../models/User.js';
import { Fuse, buildVector, euclidean, computeScores, haversineDistance } from '../utils/matching.js';

export const findMatches = async (req, res) => {
  const receiverRequest = req.body || {};
  try {
    const lat = Number(receiverRequest.location?.lat);
    const lon = Number(receiverRequest.location?.lon);
    if (!receiverRequest.location || !Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ message: 'Valid location coordinates (lat, lon) are required for matching' });
    }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ message: 'Location coordinates out of bounds' });
    }

    const normalizedReceiver = {
      ...receiverRequest,
      location: {
        coordinates: [lon, lat]
      }
    };

    // Exclude items that are already claimed or owned by requester or that the requester has passed on
    const requester = req.userId;
    const user = requester ? await User.findById(requester).select('ignoredItems') : null;
    const ignored = user && user.ignoredItems ? user.ignoredItems : [];

    const allDonors = await Item.find({
      itemType: 'donation',
      isClaimed: false,
      ownerId: { $ne: requester },
      _id: { $nin: ignored }
    });

    const donors = [];
    for (const item of allDonors) {
      try {
        if (!item.itemName || !item.category) continue;
        if (!item.location || !Array.isArray(item.location.coordinates) || item.location.coordinates.length !== 2) continue;

        const [itemLon, itemLat] = item.location.coordinates;
        if (!Number.isFinite(itemLat) || !Number.isFinite(itemLon)) continue;

        const dist = haversineDistance(lat, lon, itemLat, itemLon);
        if (!Number.isFinite(dist)) continue;

        const itemCategory = item.category.toLowerCase().trim();
        const searchCategory = (receiverRequest.category || '').toLowerCase().trim();

        const categoryMatches =
          !searchCategory ||
          itemCategory === searchCategory ||
          (itemCategory.includes('cloth') && searchCategory.includes('cloth')) ||
          (itemCategory === 'clothes' && searchCategory === 'clothing') ||
          (itemCategory === 'clothing' && searchCategory === 'clothes');

        if (!categoryMatches) continue;

        donors.push(item);
      } catch (err) {
        console.error(`Error processing item ${item._id}:`, err);
      }
    }

    if (donors.length === 0) {
      return res.json({
        query: receiverRequest,
        totalCandidates: 0,
        results: []
      });
    }

    const fuse = new Fuse(donors, {
      keys: ['itemName', 'category'],
      threshold: 0.6,
      includeScore: true
    });
    const searchTerm = `${receiverRequest.itemName || ''} ${receiverRequest.category || ''}`.trim();
    const fuseResults = searchTerm ? fuse.search(searchTerm) : [];

    const fuseScoreMap = new Map();
    donors.forEach(d => fuseScoreMap.set(d._id.toString(), 0.5));
    fuseResults.forEach(r => fuseScoreMap.set(r.item._id.toString(), r.score));

    const maps = { categoryMap: new Map(), genderMap: new Map() };
    const donorVectors = donors.map(d => ({ id: d._id.toString(), vec: buildVector(d, maps), item: d }));
    const receiverVec = buildVector(normalizedReceiver, maps);

    const knnDistances = {};
    donorVectors.forEach(dv => {
      knnDistances[dv.id] = euclidean(receiverVec, dv.vec);
    });

    const scoredResults = donorVectors.map(dv => {
      const donor = dv.item;
      const id = dv.id;
      const scores = computeScores(normalizedReceiver, donor, fuseScoreMap.get(id), knnDistances[id]);
      return { donor, ...scores };
    });

    scoredResults.sort((a, b) => b.combinedScore - a.combinedScore);

    res.json({
      query: receiverRequest,
      totalCandidates: scoredResults.length,
      results: scoredResults.slice(0, 50)
    });
  } catch (err) {
    console.error("Error in /api/match:", err);
    res.status(500).json({ message: "An internal server error occurred.", error: err.message });
  }
};