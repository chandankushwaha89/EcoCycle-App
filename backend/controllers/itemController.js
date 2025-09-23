import Item from '../models/Item.js';

export const createItem = async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length !== 2) {
      return res.status(400).json({ message: 'Exactly 2 images are required' });
    }
    const images = files.map(f => `/uploads/${f.filename}`);
  const { itemName, itemType, category, gender, priority, location } = req.body;

    if (!itemType || !['donation', 'request'].includes(itemType)) {
        return res.status(400).json({ message: 'Item type must be either "donation" or "request".' });
    }

    const parsedLocation = JSON.parse(location);
    const lat = parseFloat(parsedLocation.lat);
    const lon = parseFloat(parsedLocation.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ message: 'Invalid location coordinates' });
    }
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ message: 'Location coordinates out of bounds' });
    }
    const loc = { type: 'Point', coordinates: [lon, lat] };

    const item = new Item({
      ownerId: req.userId,
      itemType, // Set from request body
  itemName, category, gender,
      priority: priority === 'true',
      location: loc,
      images
    });
    await item.save();
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const getItems = async (req, res) => {
  const { page = 1, limit = 20, claimedBy } = req.query;
  let filter = {};

  if (claimedBy) {
    // If claimedBy is provided, fetch items claimed by this user
    filter = { 
      claimedBy,
      isClaimed: true 
    };
  } else {
    // Otherwise fetch items owned by the user
    filter = { ownerId: req.userId };
  }

  const skip = (page - 1) * limit;

  try {
    const items = await Item.find(filter)
      .sort({ createdAt: -1 })
      .skip(Number(skip))
      .limit(Number(limit))
      .populate('ownerId', 'name email phone') // Include owner details with phone
      .populate('claimedBy', 'name email phone'); // Include claimer details with phone

    const total = await Item.countDocuments(filter);
    
    // Transform items to include proper image URLs and user info
    const transformedItems = items.map(item => ({
      ...item.toObject(),
      ownerName: item.ownerId?.name || 'Anonymous',
      ownerEmail: item.ownerId?.email || 'Not provided',
      ownerPhone: item.ownerId?.phone || 'Not provided',
      claimerName: item.claimedBy?.name || null,
      claimerEmail: item.claimedBy?.email || null,
      claimerPhone: item.claimedBy?.phone || null,
      images: item.images.map(img => img.startsWith('/') ? img : `/${img}`)
    }));

    res.json({ 
      page: Number(page), 
      limit: Number(limit), 
      total, 
      items: transformedItems 
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

export const deleteItem = async (req, res) => {
  try {
    const { id } = req.params;
  const item = await Item.findOne({ _id: id, ownerId: req.userId });
    
    if (!item) {
      return res.status(404).json({ message: 'Item not found or you do not have permission to delete it' });
    }
    
    // Prevent deletion if the item has already been claimed via a match
    if (item.isClaimed) {
      return res.status(400).json({ message: 'Cannot delete this item because it has already been claimed.' });
    }
    
    await Item.findByIdAndDelete(id);
    res.json({ message: 'Item deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};