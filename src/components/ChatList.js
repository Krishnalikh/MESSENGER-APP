import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiSearch, FiPlus } from 'react-icons/fi';
import { formatDistanceToNow } from 'date-fns';
import '../styles/ChatList.css';

function ChatList({ chats, selectedChat, onSelectChat }) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = React.useState('');

  const filteredChats = chats.filter(chat => {
    const participant = chat.participants.find(p => p._id !== localStorage.getItem('userId'));
    const name = participant?.username || chat.groupName || 'Unknown';
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const handleNewChat = () => {
    navigate('/contacts');
  };

  return (
    <div className="chat-list">
      <div className="chat-list-header">
        <h2>Messages</h2>
        <button className="new-chat-btn" onClick={handleNewChat} title="New Chat">
          <FiPlus size={24} />
        </button>
      </div>

      <div className="chat-search">
        <FiSearch className="search-icon" size={20} />
        <input
          type="text"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      <div className="chat-items">
        {filteredChats.length > 0 ? (
          filteredChats.map(chat => {
            const participant = chat.participants.find(p => p._id !== localStorage.getItem('userId'));
            const chatName = participant?.username || chat.groupName || 'Unknown User';
            const chatImage = participant?.profilePicture || '/default-avatar.png';
            const lastMessage = chat.lastMessage?.content || 'No messages yet';
            const unreadCount = chat.unreadCount || 0;

            return (
              <div
                key={chat._id}
                className={`chat-item ${selectedChat?._id === chat._id ? 'active' : ''}`}
                onClick={() => onSelectChat(chat)}
              >
                <img src={chatImage} alt={chatName} className="chat-avatar" />
                <div className="chat-info">
                  <h3>{chatName}</h3>
                  <p className="chat-preview">{lastMessage}</p>
                </div>
                <div className="chat-right">
                  {chat.lastMessageTime && (
                    <span className="chat-time">
                      {formatDistanceToNow(new Date(chat.lastMessageTime), { addSuffix: false })}
                    </span>
                  )}
                  {unreadCount > 0 && (
                    <div className="unread-badge">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="no-chats">
            <p>No conversations yet</p>
            <button onClick={handleNewChat}>Start a new chat</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default ChatList;