import express from 'express';
import Message from '../models/Message.js';
import Chat from '../models/Chat.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

// Get messages for a chat
router.get('/:chatId', auth, async (req, res) => {
  try {
    const messages = await Message.find({ 
      chatId: req.params.chatId,
      isDeleted: false 
    })
      .populate('senderId', 'username profilePicture')
      .sort({ createdAt: 1 });

    // Mark messages as read
    await Message.updateMany(
      { 
        chatId: req.params.chatId,
        recipientId: req.user.id,
        isRead: false
      },
      { 
        isRead: true,
        $addToSet: { readBy: req.user.id }
      }
    );

    // Reset unread count for this chat
    await Chat.findByIdAndUpdate(
      req.params.chatId,
      { $set: { [`unreadCount.${req.user.id}`]: 0 } }
    );

    res.status(200).json(messages);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Send message
router.post('/', auth, async (req, res) => {
  try {
    const { chatId, recipientId, content, messageType, mediaUrl, duration } = req.body;

    const message = new Message({
      chatId,
      senderId: req.user.id,
      recipientId,
      content,
      messageType,
      mediaUrl,
      duration,
      isRead: false
    });

    await message.save();
    await message.populate('senderId', 'username profilePicture');

    // Update chat last message
    const chat = await Chat.findByIdAndUpdate(
      chatId,
      {
        lastMessage: message._id,
        lastMessageTime: new Date(),
        $inc: { [`unreadCount.${recipientId}`]: 1 }
      },
      { new: true }
    );

    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark as read
router.put('/:messageId/read', auth, async (req, res) => {
  try {
    const message = await Message.findByIdAndUpdate(
      req.params.messageId,
      {
        isRead: true,
        $addToSet: { readBy: req.user.id }
      },
      { new: true }
    );

    res.status(200).json(message);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete message (soft delete)
router.delete('/:messageId', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.messageId);

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Check if user is the sender
    if (message.senderId.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized to delete this message' });
    }

    // Soft delete - just mark as deleted
    const deletedMessage = await Message.findByIdAndUpdate(
      req.params.messageId,
      { 
        isDeleted: true,
        deletedAt: new Date(),
        content: 'This message was deleted'
      },
      { new: true }
    );

    res.status(200).json({ message: 'Message deleted successfully', data: deletedMessage });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete all messages in a chat
router.delete('/chat/:chatId/all', auth, async (req, res) => {
  try {
    await Message.deleteMany({ chatId: req.params.chatId });
    
    await Chat.findByIdAndUpdate(
      req.params.chatId,
      {
        lastMessage: null,
        lastMessageTime: new Date(),
        $set: { 'unreadCount.$[]': 0 }
      }
    );

    res.status(200).json({ message: 'All messages deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;