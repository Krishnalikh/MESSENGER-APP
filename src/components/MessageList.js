import React, { useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { formatTime } from '../utils/dateUtils';
import { FiTrash2, FiX } from 'react-icons/fi';
import axios from 'axios';
import toast from 'react-hot-toast';
import '../styles/MessageList.css';

function MessageList({ messages, currentUserId, otherUser, onMessageDeleted }) {
  const endOfMessagesRef = useRef(null);
  const { user } = useAuthStore();
  const { messages: storeMessages, addMessage } = useChatStore();
  const [hoveredMessageId, setHoveredMessageId] = React.useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [displayMessages, setDisplayMessages] = useState(messages);

  useEffect(() => {
    // Filter out deleted messages
    const activeMessages = messages.filter(msg => !msg.isDeleted);
    setDisplayMessages(activeMessages);
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleDeleteMessage = async (messageId) => {
    try {
      const response = await axios.delete(`/api/messages/${messageId}`);
      
      if (response.status === 200) {
        // Remove message from local state
        setDisplayMessages(prevMessages => 
          prevMessages.filter(msg => msg._id !== messageId)
        );
        toast.success('Message deleted successfully');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(error.response?.data?.message || 'Failed to delete message');
    }
  };

  const handleImageClick = (imageUrl) => {
    setSelectedImage(imageUrl);
  };

  return (
    <>
      <div className="messages-container">
        {displayMessages.length === 0 ? (
          <div className="no-messages">
            <div className="no-messages-content">
              <span className="no-messages-icon">💬</span>
              <p>No messages yet. Start a conversation!</p>
            </div>
          </div>
        ) : (
          displayMessages.map((message) => (
            <div
              key={message._id}
              className={`message ${message.senderId._id === currentUserId ? 'sent' : 'received'}`}
              onMouseEnter={() => setHoveredMessageId(message._id)}
              onMouseLeave={() => setHoveredMessageId(null)}
            >
              {message.senderId._id !== currentUserId && (
                <img 
                  src={message.senderId.profilePicture || '/default-avatar.png'} 
                  alt={message.senderId.username}
                  className="message-avatar"
                />
              )}

              <div className="message-content-wrapper">
                {message.messageType === 'call' ? (
                  <div className="call-message">
                    <span className="call-icon">📞</span>
                    <p>{message.content}</p>
                  </div>
                ) : message.messageType === 'text' ? (
                  <div className="message-content text-message">
                    <p>{message.content}</p>
                    <span className="message-time">{formatTime(message.createdAt)}</span>
                  </div>
                ) : message.messageType === 'image' ? (
                  <div className="message-content image-message">
                    <img 
                      src={message.mediaUrl} 
                      alt="Message" 
                      onClick={() => handleImageClick(message.mediaUrl)}
                    />
                    <span className="message-time">{formatTime(message.createdAt)}</span>
                  </div>
                ) : message.messageType === 'voice' ? (
                  <div className="message-content voice-message">
                    <audio controls>
                      <source src={message.mediaUrl} type="audio/mpeg" />
                      Your browser does not support the audio element.
                    </audio>
                    <span className="duration">{message.duration}s</span>
                    <span className="message-time">{formatTime(message.createdAt)}</span>
                  </div>
                ) : null}
              </div>

              {message.senderId._id === currentUserId && hoveredMessageId === message._id && (
                <button
                  className="delete-message-btn"
                  onClick={() => {
                    if (window.confirm('Delete this message?')) {
                      handleDeleteMessage(message._id);
                    }
                  }}
                  title="Delete message"
                >
                  <FiTrash2 size={16} />
                </button>
              )}
            </div>
          ))
        )}
        <div ref={endOfMessagesRef} />
      </div>

      {selectedImage && (
        <div className="image-modal-overlay" onClick={() => setSelectedImage(null)}>
          <div className="image-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setSelectedImage(null)}>
              <FiX size={28} />
            </button>
            <img src={selectedImage} alt="Full view" className="modal-image" />
          </div>
        </div>
      )}
    </>
  );
}

export default MessageList;