import Item from '../models/Item.js';
import { Fuse, buildVector, euclidean, computeScores, haversineDistance } from '../utils/matching.js';

export const findMatches = async (req, res) => {
  console.log('=== Starting Match Search ===');
  const receiverRequest = req.body;
  try {
    // 1. First, let's check what items exist at all
    const totalItems = await Item.countDocuments();
    console.log('Total items in database:', totalItems);
    
    // 2. Check authentication
    console.log('Authenticated user ID:', req.userId);
    
    if (!receiverRequest.location || !receiverRequest.location.lat) {
      return res.status(400).json({ message: 'Location is required for matching' });
    }

    const normalizedReceiver = {
      ...receiverRequest,
      location: {
        coordinates: [receiverRequest.location.lon, receiverRequest.location.lat]
      }
    };

    // Exclude items that are already claimed or owned by requester or that the requester has passed on
    const requester = req.userId;
    const user = requester ? await (await import('../models/User.js')).default.findById(requester) : null;
    const ignored = user && user.ignoredItems ? user.ignoredItems : [];

    // First find all unclaimed donations step by step
    console.log('=== Querying Available Items ===');
    
    // Step 1: All donations
    const allDonations = await Item.find({ itemType: 'donation' });
    console.log('Total donations:', allDonations.length);
    
    // Step 2: Unclaimed donations
    const unclaimedDonations = await Item.find({ 
      itemType: 'donation',
      isClaimed: false
    });
    console.log('Unclaimed donations:', unclaimedDonations.length);
    
    // Step 3: Add owner filter
    const availableDonations = await Item.find({
      itemType: 'donation',
      isClaimed: false,
      ownerId: { $ne: requester }
    });
    console.log('Available donations (excluding own):', availableDonations.length);
    
    // Step 4: Final query with ignored items
    const allDonors = await Item.find({
      itemType: 'donation',
      isClaimed: false,
      ownerId: { $ne: requester },
      _id: { $nin: ignored }
    });
    
    // Log some sample items
    if (allDonors.length > 0) {
      console.log('Sample items:', allDonors.slice(0, 2).map(item => ({
        id: item._id,
        name: item.itemName,
        category: item.category,
        location: item.location,
        isClaimed: item.isClaimed
      })));
    }
    
    console.log('Total unclaimed donations:', allDonors.length);
    console.log('Search criteria:', {
      itemName: receiverRequest.itemName,
      category: receiverRequest.category,
      gender: receiverRequest.gender,
      location: receiverRequest.location
    });
    
    console.log('=== Filtering by Location and Category ===');
    console.log('Search request:', {
      itemName: receiverRequest.itemName,
      category: receiverRequest.category,
      gender: receiverRequest.gender,
      location: receiverRequest.location
    });

    const donors = [];
    for (const item of allDonors) {
      try {
        // 1. Check item basics
        if (!item.itemName || !item.category) {
          console.log(`Skipping item ${item._id}: Missing name or category`);
          continue;
        }

        // 2. Check location
        if (!item.location || !Array.isArray(item.location.coordinates) || item.location.coordinates.length !== 2) {
          console.log(`Skipping item ${item._id}: Invalid location format`);
          continue;
        }

        const [itemLon, itemLat] = item.location.coordinates;
        if (!Number.isFinite(itemLat) || !Number.isFinite(itemLon)) {
          console.log(`Skipping item ${item._id}: Invalid coordinates`);
          continue;
        }

        // 3. Calculate distance
        const dist = haversineDistance(
          receiverRequest.location.lat,
          receiverRequest.location.lon,
          itemLat,
          itemLon
        );

        if (!Number.isFinite(dist)) {
          console.log(`Skipping item ${item._id}: Invalid distance calculation`);
          continue;
        }

        // 4. Check category match (case insensitive)
        const itemCategory = item.category.toLowerCase().trim();
        const searchCategory = (receiverRequest.category || '').toLowerCase().trim();
        
        const categoryMatches = 
          itemCategory === searchCategory ||
          (itemCategory.includes('cloth') && searchCategory.includes('cloth')) ||
          (itemCategory === 'clothes' && searchCategory === 'clothing') ||
          (itemCategory === 'clothing' && searchCategory === 'clothes');

        if (!categoryMatches) {
          console.log(`Skipping item ${item._id}: Category mismatch - Item: ${itemCategory}, Search: ${searchCategory}`);
          continue;
        }

        // If we get here, item passed all checks
        console.log(`Including item ${item._id}: ${item.itemName} (${dist.toFixed(2)}km away)`);
        donors.push(item);
      } catch (err) {
        console.error(`Error processing item ${item._id}:`, err);
      }
    }
    
    console.log('=== Final Results ===');
    console.log(`Found ${donors.length} matching items`);
    
    if (donors.length === 0) {
      // If no results, return early with debug info
      return res.json({
        query: receiverRequest,
        totalCandidates: 0,
        results: [],
        debug: {
          totalItems: totalItems,
          totalDonations: allDonations.length,
          unclaimedDonations: unclaimedDonations.length,
          availableDonations: availableDonations.length,
          filteredDonations: allDonors.length
        }
      });
    }

    // More lenient fuzzy search
    const fuse = new Fuse(donors, { 
      keys: ['itemName', 'category'],
      threshold: 0.6, // More lenient threshold
      includeScore: true
    });
    const searchTerm = `${receiverRequest.itemName || ''} ${receiverRequest.category || ''}`.trim();
    const fuseResults = fuse.search(searchTerm);
    console.log('Fuzzy search results:', fuseResults.length);
    
    const fuseScoreMap = new Map();
    donors.forEach(d => fuseScoreMap.set(d._id.toString(), 0.5)); // Default to medium score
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