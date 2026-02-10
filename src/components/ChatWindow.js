import React, { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '../store/authStore';
import { useChatStore } from '../store/chatStore';
import { useSocketStore } from '../store/socketStore';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import toast from 'react-hot-toast';
import axios from 'axios';
import { FiPhone, FiVideo, FiMoreVertical, FiArrowLeft, FiX } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import '../styles/ChatWindow.css';

function ChatWindow({ chat }) {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { messages, addMessage, fetchMessages, removeMessage } = useChatStore();
  const { socket } = useSocketStore();
  const [isTyping, setIsTyping] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showBgMenu, setShowBgMenu] = useState(false);
  const [chatBg, setChatBg] = useState(() => {
    const saved = localStorage.getItem(`chatBg_${chat._id}`);
    return saved || '#f5f7fa';
  });
  const [otherUser, setOtherUser] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isCalling, setIsCalling] = useState(false);
  const typingTimeoutRef = useRef(null);
  const fileInputRef = useRef(null);
  const menuRef = useRef(null);

  const colors = ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b'];

  useEffect(() => {
    if (chat && !chat.isGroupChat) {
      const other = chat.participants.find(p => p._id !== user.id);
      setOtherUser(other);
    }
  }, [chat, user.id]);

  useEffect(() => {
    // Load background from localStorage
    const saved = localStorage.getItem(`chatBg_${chat._id}`);
    if (saved) {
      setChatBg(saved);
    }
  }, [chat._id]);

  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (data) => {
      if (data.chatId === chat._id) {
        addMessage(data);
      }
    };

    const handleIncomingCall = ({ callerId, callerName, callType }) => {
      const message = `Incoming ${callType} call from ${callerName}`;
      if (callType === 'audio') {
        toast.loading(`${callerName} is calling you...`, { duration: 30000 });
      } else {
        toast.loading(`${callerName} is calling you (video)...`, { duration: 30000 });
      }
      addCallMessage(callerName, 'incoming', callType);
    };

    const handleCallRejected = ({ rejectedBy }) => {
      toast.error(`${rejectedBy} rejected your call`);
      addCallMessage(rejectedBy, 'missed', 'audio');
    };

    const handleCallEnded = ({ endedBy }) => {
      toast.info(`Call ended by ${endedBy}`);
    };

    const handleUserTyping = ({ userId }) => {
      if (userId !== user.id) {
        setIsTyping(true);
        if (typingTimeoutRef.current) {
          clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
          setIsTyping(false);
        }, 3000);
      }
    };

    const handleStopTyping = ({ userId }) => {
      if (userId !== user.id) {
        setIsTyping(false);
      }
    };

    const handleMessageDeleted = ({ messageId }) => {
      removeMessage(messageId);
      console.log('Message deleted:', messageId);
    };

    const handleUnreadNotification = ({ senderId, senderName, message }) => {
      // This is handled in ChatList, just log it here
      console.log('Unread notification:', message);
    };

    socket.on('receive-message', handleReceiveMessage);
    socket.on('incoming-call', handleIncomingCall);
    socket.on('call-rejected', handleCallRejected);
    socket.on('call-ended', handleCallEnded);
    socket.on('user-typing', handleUserTyping);
    socket.on('stop-typing', handleStopTyping);
    socket.on('message-deleted', handleMessageDeleted);
    socket.on('unread-notification', handleUnreadNotification);

    return () => {
      socket.off('receive-message', handleReceiveMessage);
      socket.off('incoming-call', handleIncomingCall);
      socket.off('call-rejected', handleCallRejected);
      socket.off('call-ended', handleCallEnded);
      socket.off('user-typing', handleUserTyping);
      socket.off('stop-typing', handleStopTyping);
      socket.off('message-deleted', handleMessageDeleted);
      socket.off('unread-notification', handleUnreadNotification);
    };
  }, [socket, chat._id, user.id, addMessage, removeMessage]);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
        setShowBgMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const addCallMessage = (userName, type, callType) => {
    let content = '';
    
    if (type === 'incoming') {
      content = `📞 Incoming ${callType} call`;
    } else if (type === 'outgoing') {
      content = `📞 Outgoing ${callType} call`;
    } else if (type === 'missed') {
      content = `📞 Missed ${callType} call`;
    }

    const message = {
      _id: Date.now().toString(),
      chatId: chat._id,
      senderId: { _id: otherUser?._id, username: userName, profilePicture: otherUser?.profilePicture },
      content: content,
      messageType: 'call',
      callType: callType,
      createdAt: new Date()
    };
    addMessage(message);
  };

  const handleAudioCall = () => {
    if (!otherUser) {
      toast.error('User not found');
      return;
    }

    setIsCalling(true);
    const loadingToast = toast.loading('Calling...', { duration: 60000 });
    
    if (socket) {
      socket.emit('initiate-call', {
        receiverId: otherUser._id,
        callType: 'audio',
        callerName: user.username
      });
    }

    addCallMessage(user.username, 'outgoing', 'audio');
    
    setTimeout(() => {
      setIsCalling(false);
      toast.dismiss(loadingToast);
      toast.error('Call timeout - No response from recipient');
      addCallMessage(user.username, 'missed', 'audio');
    }, 30000);
  };

  const handleVideoCall = () => {
    if (!otherUser) {
      toast.error('User not found');
      return;
    }

    setIsCalling(true);
    const loadingToast = toast.loading('Video calling...', { duration: 60000 });
    
    if (socket) {
      socket.emit('initiate-call', {
        receiverId: otherUser._id,
        callType: 'video',
        callerName: user.username
      });
    }

    addCallMessage(user.username, 'outgoing', 'video');
    
    setTimeout(() => {
      setIsCalling(false);
      toast.dismiss(loadingToast);
      toast.error('Video call timeout - No response from recipient');
      addCallMessage(user.username, 'missed', 'video');
    }, 30000);
  };

  const handleClearChat = async () => {
    if (window.confirm('Are you sure you want to clear all messages in this chat? This cannot be undone.')) {
      try {
        await axios.delete(`/api/chats/${chat._id}/messages`);
        // Reload messages
        await fetchMessages(chat._id);
        toast.success('Chat cleared successfully');
      } catch (error) {
        toast.error('Failed to clear chat');
        console.error('Error:', error);
      }
    }
    setShowMenu(false);
    setShowBgMenu(false);
  };

  const handleViewProfile = () => {
    if (otherUser) {
      navigate(`/profile/${otherUser._id}`);
      setShowMenu(false);
      setShowBgMenu(false);
    }
  };

  const handleColorChange = (color) => {
    setChatBg(color);
    localStorage.setItem(`chatBg_${chat._id}`, color);
    setShowBgMenu(false);
    setShowMenu(false);
    toast.success('Background color changed');
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const bgUrl = `url(${event.target.result})`;
        setChatBg(bgUrl);
        localStorage.setItem(`chatBg_${chat._id}`, bgUrl);
        setShowBgMenu(false);
        setShowMenu(false);
        toast.success('Background image changed');
      };
      reader.readAsDataURL(file);
    }
  };

  const getBackgroundStyle = () => {
    if (chatBg.startsWith('url')) {
      return {
        background: chatBg,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      };
    }
    return {
      background: chatBg,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    };
  };

  return (
    <div className="chat-window" style={getBackgroundStyle()}>
      {/* Header */}
      <div className="chat-header">
        <button className="back-btn" onClick={() => navigate('/chats')}>
          <FiArrowLeft size={24} />
        </button>
        
        <div className="header-info">
          {otherUser && (
            <>
              <div className="header-avatar-wrapper">
                <img 
                  src={otherUser.profilePicture || '/default-avatar.png'} 
                  alt={otherUser.username}
                  className="header-user-avatar"
                />
                <span className={`status-indicator ${otherUser.status}`}></span>
              </div>
              <div className="header-user-info">
                <h3>{otherUser.username}</h3>
                <p className="user-status">
                  {otherUser.status === 'online' ? '🟢 Online' : '🔴 Offline'}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="header-actions">
          <button 
            className="call-btn audio-call"
            onClick={handleAudioCall}
            disabled={isCalling}
            title="Audio Call"
          >
            <FiPhone size={20} />
          </button>
          
          <button 
            className="call-btn video-call"
            onClick={handleVideoCall}
            disabled={isCalling}
            title="Video Call"
          >
            <FiVideo size={20} />
          </button>
          
          <div className="menu-container" ref={menuRef}>
            <button 
              className="menu-btn"
              onClick={() => {
                setShowMenu(!showMenu);
                setShowBgMenu(false);
              }}
              title="More Options"
            >
              <FiMoreVertical size={20} />
            </button>

            {showMenu && (
              <div className="dropdown-menu">
                <button onClick={handleViewProfile} className="menu-option">
                  <span>👤</span>
                  <span>View Profile</span>
                </button>

                <button onClick={handleClearChat} className="menu-option danger">
                  <span>🗑️</span>
                  <span>Clear Chat</span>
                </button>
                
                <div className="menu-divider"></div>

                <div className="menu-submenu">
                  <button 
                    onClick={() => setShowBgMenu(!showBgMenu)}
                    className="menu-option"
                  >
                    <span>🎨</span>
                    <span>Change Background</span>
                    <span className="menu-arrow">›</span>
                  </button>

                  {showBgMenu && (
                    <div className="bg-submenu">
                      <div className="submenu-section">
                        <p className="submenu-title">Colors</p>
                        <div className="color-options">
                          {colors.map((color, idx) => (
                            <button
                              key={idx}
                              className="color-option"
                              style={{ backgroundColor: color }}
                              onClick={() => handleColorChange(color)}
                              title={color}
                            >
                              {chatBg === color && <span className="checkmark">✓</span>}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="submenu-divider"></div>

                      <div className="submenu-section">
                        <input
                          type="file"
                          ref={fileInputRef}
                          onChange={handleImageUpload}
                          accept="image/*"
                          hidden
                        />
                        <button
                          className="menu-option photo-option"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <span>📸</span>
                          <span>Add Photo</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <MessageList 
        messages={messages} 
        currentUserId={user.id}
        otherUser={otherUser}
      />

      {/* Typing Indicator */}
      {isTyping && (
        <div className="typing-indicator">
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
          <div className="typing-dot"></div>
          <span>Typing...</span>
        </div>
      )}

      {/* Input Area */}
      <MessageInput 
        onSendMessage={null} 
        onTyping={null} 
        chat={chat}
      />
    </div>
  );
}

export default ChatWindow;