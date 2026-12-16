import mongoose from 'mongoose';
import Item from '../models/Item.js';

export const createItem = async (req, res) => {
  try {
    const files = req.files;
    if (!files || files.length !== 2) {
      return res.status(400).json({ message: 'Exactly 2 images are required' });
    }
    const images = files.map(f => `/uploads/${f.filename}`);
    const { itemName, itemType, category, gender = 'other', priority, location } = req.body;

    if (!itemName || !String(itemName).trim()) {
      return res.status(400).json({ message: 'Item name is required.' });
    }
    if (!category || !String(category).trim()) {
      return res.status(400).json({ message: 'Category is required.' });
    }
    if (!itemType || !['donation', 'request'].includes(itemType)) {
      return res.status(400).json({ message: 'Item type must be either "donation" or "request".' });
    }
    if (!['male', 'female', 'other'].includes(gender)) {
      return res.status(400).json({ message: 'Gender must be "male", "female", or "other".' });
    }

    let parsedLocation;
    try {
      parsedLocation = typeof location === 'string' ? JSON.parse(location) : location;
    } catch {
      return res.status(400).json({ message: 'Invalid location JSON format' });
    }
    if (!parsedLocation || typeof parsedLocation !== 'object') {
      return res.status(400).json({ message: 'Location coordinates are required' });
    }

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
      itemType,
      itemName: String(itemName).trim(),
      category: String(category).trim(),
      gender,
      priority: priority === 'true' || priority === true,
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
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const { claimedBy } = req.query;
  let filter = {};

  if (claimedBy) {
    if (!mongoose.isValidObjectId(claimedBy)) {
      return res.status(400).json({ message: 'Invalid claimedBy user ID' });
    }
    if (String(claimedBy) !== String(req.userId)) {
      return res.status(403).json({ message: 'Forbidden: cannot view another user\'s claimed items' });
    }
    filter = {
      claimedBy: req.userId,
      isClaimed: true
    };
  } else {
    filter = { ownerId: req.userId };
  }

  const skip = (page - 1) * limit;

  try {
    const items = await Item.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('ownerId', 'name email phone')
      .populate('claimedBy', 'name email phone');

    const total = await Item.countDocuments(filter);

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
      page,
      limit,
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
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid item ID' });
    }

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