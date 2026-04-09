const express = require('express');
const { body, validationResult } = require('express-validator');
const Discussion = require('../models/Discussion');
const { protect, authorize } = require('../middleware/auth');
const router = express.Router();

// @route   POST /api/discussion/:id/messages
// @desc    Add message to discussion
// @access  Private
router.post('/:id/messages', protect, [
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message must be between 1 and 2000 characters'),
  body('type')
    .optional()
    .isIn(['text', 'image', 'file', 'link'])
    .withMessage('Invalid message type'),
  body('replyTo')
    .optional()
    .isMongoId()
    .withMessage('Invalid reply to ID')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { content, type = 'text', replyTo, attachments } = req.body;
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Check if user can participate
    if (discussion.visibility === 'farmers' && req.user.role !== 'farmer' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (discussion.visibility === 'experts' && req.user.role !== 'expert' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if discussion is locked
    if (discussion.isLocked) {
      return res.status(403).json({
        success: false,
        message: 'Discussion is locked'
      });
    }

    // Add user as participant
    await discussion.addParticipant(req.user._id);

    // Create message
    const messageData = {
      sender: req.user._id,
      content,
      type,
      attachments: attachments || []
    };

    if (replyTo) {
      messageData.replyTo = replyTo;
    }

    const message = await discussion.addMessage(messageData);

    // Get populated message
    const populatedDiscussion = await Discussion.findById(discussionId)
      .populate('messages.sender', 'name username profile.avatar')
      .populate('messages.replyTo', 'content sender');

    const newMessage = populatedDiscussion.messages[populatedDiscussion.messages.length - 1];

    // Emit real-time message via Socket.IO
    const io = req.app.get('io');
    io.to(discussionId).emit('message-received', {
      discussionId,
      message: newMessage
    });

    res.status(201).json({
      success: true,
      message: 'Message added successfully',
      data: { message: newMessage }
    });
  } catch (error) {
    console.error('Add message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding message'
    });
  }
});

// @route   PUT /api/discussion/:id/messages/:messageId
// @desc    Edit message
// @access  Private
router.put('/:id/messages/:messageId', protect, [
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message must be between 1 and 2000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { content } = req.body;
    const { id: discussionId, messageId } = req.params;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Find the message
    const message = discussion.messages.id(messageId);
    
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Check if user owns the message or is admin
    if (message.sender.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if message is deleted
    if (message.isDeleted) {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit deleted message'
      });
    }

    // Update message
    message.content = content;
    message.isEdited = true;
    message.editedAt = new Date();

    await discussion.save();

    // Get populated message
    const populatedDiscussion = await Discussion.findById(discussionId)
      .populate('messages.sender', 'name username profile.avatar');

    const updatedMessage = populatedDiscussion.messages.id(messageId);

    // Emit real-time update via Socket.IO
    const io = req.app.get('io');
    io.to(discussionId).emit('message-updated', {
      discussionId,
      message: updatedMessage
    });

    res.json({
      success: true,
      message: 'Message updated successfully',
      data: { message: updatedMessage }
    });
  } catch (error) {
    console.error('Edit message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error editing message'
    });
  }
});

// @route   DELETE /api/discussion/:id/messages/:messageId
// @desc    Delete message
// @access  Private
router.delete('/:id/messages/:messageId', protect, async (req, res) => {
  try {
    const { id: discussionId, messageId } = req.params;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Find the message
    const message = discussion.messages.id(messageId);
    
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Check if user owns the message or is admin
    if (message.sender.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Soft delete message
    message.isDeleted = true;
    message.deletedAt = new Date();
    message.content = '[Message deleted]';

    await discussion.save();

    // Emit real-time update via Socket.IO
    const io = req.app.get('io');
    io.to(discussionId).emit('message-deleted', {
      discussionId,
      messageId
    });

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error deleting message'
    });
  }
});

// @route   POST /api/discussion/:id/reactions
// @desc    Add reaction to message
// @access  Private
router.post('/:id/reactions', protect, [
  body('messageId')
    .isMongoId()
    .withMessage('Invalid message ID'),
  body('emoji')
    .trim()
    .isLength({ min: 1, max: 10 })
    .withMessage('Emoji is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { messageId, emoji } = req.body;
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Find the message
    const message = discussion.messages.id(messageId);
    
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Check if message is deleted
    if (message.isDeleted) {
      return res.status(400).json({
        success: false,
        message: 'Cannot react to deleted message'
      });
    }

    // Remove existing reaction from this user for this message
    message.reactions = message.reactions.filter(
      reaction => reaction.user.toString() !== req.user._id.toString()
    );

    // Add new reaction
    message.reactions.push({
      user: req.user._id,
      emoji,
      addedAt: new Date()
    });

    await discussion.save();

    // Get populated message
    const populatedDiscussion = await Discussion.findById(discussionId)
      .populate('messages.reactions.user', 'name username');

    const updatedMessage = populatedDiscussion.messages.id(messageId);

    // Emit real-time update via Socket.IO
    const io = req.app.get('io');
    io.to(discussionId).emit('reaction-added', {
      discussionId,
      messageId,
      reactions: updatedMessage.reactions
    });

    res.json({
      success: true,
      message: 'Reaction added successfully',
      data: { reactions: updatedMessage.reactions }
    });
  } catch (error) {
    console.error('Add reaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error adding reaction'
    });
  }
});

// @route   DELETE /api/discussion/:id/reactions/:messageId
// @desc    Remove reaction from message
// @access  Private
router.delete('/:id/reactions/:messageId', protect, async (req, res) => {
  try {
    const { id: discussionId, messageId } = req.params;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Find the message
    const message = discussion.messages.id(messageId);
    
    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Remove reaction from this user
    const initialCount = message.reactions.length;
    message.reactions = message.reactions.filter(
      reaction => reaction.user.toString() !== req.user._id.toString()
    );

    if (message.reactions.length === initialCount) {
      return res.status(404).json({
        success: false,
        message: 'No reaction found from this user'
      });
    }

    await discussion.save();

    // Emit real-time update via Socket.IO
    const io = req.app.get('io');
    io.to(discussionId).emit('reaction-removed', {
      discussionId,
      messageId,
      userId: req.user._id
    });

    res.json({
      success: true,
      message: 'Reaction removed successfully'
    });
  } catch (error) {
    console.error('Remove reaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error removing reaction'
    });
  }
});

// @route   POST /api/discussion/:id/join
// @desc    Join discussion
// @access  Private
router.post('/:id/join', protect, async (req, res) => {
  try {
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Check if user can join
    if (discussion.visibility === 'farmers' && req.user.role !== 'farmer' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    if (discussion.visibility === 'experts' && req.user.role !== 'expert' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Add user as participant
    await discussion.addParticipant(req.user._id);

    // Join Socket.IO room
    const io = req.app.get('io');
    const socket = io.sockets.sockets.get(req.socketId);
    if (socket) {
      socket.join(discussionId);
    }

    res.json({
      success: true,
      message: 'Joined discussion successfully'
    });
  } catch (error) {
    console.error('Join discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error joining discussion'
    });
  }
});

// @route   POST /api/discussion/:id/leave
// @desc    Leave discussion
// @access  Private
router.post('/:id/leave', protect, async (req, res) => {
  try {
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Remove user from participants
    await discussion.removeParticipant(req.user._id);

    // Leave Socket.IO room
    const io = req.app.get('io');
    const socket = io.sockets.sockets.get(req.socketId);
    if (socket) {
      socket.leave(discussionId);
    }

    res.json({
      success: true,
      message: 'Left discussion successfully'
    });
  } catch (error) {
    console.error('Leave discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error leaving discussion'
    });
  }
});

// @route   POST /api/discussion/:id/upvote
// @desc    Upvote discussion
// @access  Private
router.post('/:id/upvote', protect, async (req, res) => {
  try {
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Add upvote
    await discussion.upvote(req.user._id);

    const updatedDiscussion = await Discussion.findById(discussionId)
      .populate('upvotes.user', 'name username');

    res.json({
      success: true,
      message: 'Upvoted successfully',
      data: {
        upvotes: updatedDiscussion.upvotes,
        upvoteCount: updatedDiscussion.upvoteCount,
        voteScore: updatedDiscussion.voteScore
      }
    });
  } catch (error) {
    console.error('Upvote discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error upvoting discussion'
    });
  }
});

// @route   POST /api/discussion/:id/downvote
// @desc    Downvote discussion
// @access  Private
router.post('/:id/downvote', protect, async (req, res) => {
  try {
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Add downvote
    await discussion.downvote(req.user._id);

    const updatedDiscussion = await Discussion.findById(discussionId)
      .populate('downvotes.user', 'name username');

    res.json({
      success: true,
      message: 'Downvoted successfully',
      data: {
        downvotes: updatedDiscussion.downvotes,
        downvoteCount: updatedDiscussion.downvoteCount,
        voteScore: updatedDiscussion.voteScore
      }
    });
  } catch (error) {
    console.error('Downvote discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error downvoting discussion'
    });
  }
});

// @route   POST /api/discussion/:id/mark-read
// @desc    Mark messages as read
// @access  Private
router.post('/:id/mark-read', protect, [
  body('messageIds')
    .optional()
    .isArray()
    .withMessage('Message IDs must be an array')
], async (req, res) => {
  try {
    const { messageIds } = req.body;
    const discussionId = req.params.id;

    const discussion = await Discussion.findById(discussionId);
    
    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Mark specific messages as read or all messages
    if (messageIds && messageIds.length > 0) {
      messageIds.forEach(msgId => {
        const message = discussion.messages.id(msgId);
        if (message && !message.isDeleted) {
          // Check if user has already read this message
          const alreadyRead = message.readBy.some(
            read => read.user.toString() === req.user._id.toString()
          );
          
          if (!alreadyRead) {
            message.readBy.push({
              user: req.user._id,
              readAt: new Date()
            });
          }
        }
      });
    } else {
      // Mark all messages as read
      discussion.messages.forEach(message => {
        if (!message.isDeleted) {
          const alreadyRead = message.readBy.some(
            read => read.user.toString() === req.user._id.toString()
          );
          
          if (!alreadyRead) {
            message.readBy.push({
              user: req.user._id,
              readAt: new Date()
            });
          }
        }
      });
    }

    await discussion.save();

    res.json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    console.error('Mark messages read error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error marking messages as read'
    });
  }
});

module.exports = router;
