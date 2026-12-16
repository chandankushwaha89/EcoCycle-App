import mongoose from 'mongoose';
import Item from '../models/Item.js';
import User from '../models/User.js';

/**
 * Accept a match for an item. Atomically marks item as claimed and rewards the donor.
 * Request body: { itemId }
 */
export const acceptMatch = async (req, res) => {
  try {
    const { itemId } = req.body;
    if (!itemId || !mongoose.isValidObjectId(itemId)) {
      return res.status(400).json({ message: 'Valid itemId is required' });
    }

    // Atomically claim the item only if unclaimed and not owned by the requester
    const item = await Item.findOneAndUpdate(
      { _id: itemId, isClaimed: false, ownerId: { $ne: req.userId } },
      { $set: { isClaimed: true, claimedBy: req.userId, claimedAt: new Date() } },
      { new: true }
    );

    if (!item) {
      const existing = await Item.findById(itemId);
      if (!existing) {
        return res.status(404).json({ message: 'Item not found' });
      }
      if (existing.ownerId.toString() === String(req.userId)) {
        return res.status(400).json({ message: 'Cannot accept your own item' });
      }
      return res.status(400).json({ message: 'Item already claimed' });
    }

    // Reward donor (owner of the item) atomically
    const donor = await User.findByIdAndUpdate(
      item.ownerId,
      { $inc: { donationCount: 1, points: 50 } },
      { new: true }
    );
    if (!donor) {
      return res.status(404).json({ message: 'Donor user not found' });
    }

    // Update receiver stats atomically
    const receiver = await User.findByIdAndUpdate(
      req.userId,
      { $inc: { receivedCount: 1 } },
      { new: true }
    );
    if (!receiver) {
      return res.status(404).json({ message: 'Receiver user not found' });
    }

    // Provide contact details for both parties so they can coordinate
    const receiverPublic = {
      id: receiver._id,
      name: receiver.name,
      email: receiver.email,
      phone: receiver.phone,
      receivedCount: receiver.receivedCount || 0
    };
    res.json({
      message: 'Match accepted, donor rewarded',
      donor: { id: donor._id, name: donor.name, email: donor.email, phone: donor.phone, donationCount: donor.donationCount, points: donor.points },
      receiver: receiverPublic
    });
  } catch (err) {
    console.error('Error accepting match:', err);
    res.status(500).json({ message: err.message });
  }
};
