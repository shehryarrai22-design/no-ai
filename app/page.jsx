"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp, ChevronDown, Download, Image as ImageIcon, Menu, MessageSquarePlus, MoreHorizontal,
  PanelLeftClose, Plus, Search, Settings, Sparkles, Trash2, X, Zap
} from "lucide-react";

const starterPrompts = [
  { icon: "✦", title: "Write something", text: "Help me write a clear and engaging introduction about..." },
  { icon: "⌘", title: "Learn something", text: "Explain a difficult topic in simple terms..." },
  { icon: "◈", title: "Plan a project", text: "Help me create a step-by-step plan for..." },
  { icon: "✧", title: "Get creative", text: "Give me some fresh ideas for..." }
];

export default function Home() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [imageMode, setImageMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [model, setModel] = useState("Gemini 2.5 Flash");
  const [error, setError] = useState("");
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("nova-chats") || "[]");
      setChats(saved);
      if (saved.length) setActiveId(saved[0].id);
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem("nova-chats", JSON.stringify(chats)); } catch {}
  }, [chats]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chats, loading]);

  const activeChat = chats.find((chat) => chat.id === activeId);
  const messages = activeChat?.messages || [];

  function newChat() {
    setActiveId(null);
    setPrompt("");
    setError("");
    inputRef.current?.focus();
    if (window.innerWidth < 760) setSidebarOpen(false);
  }

  function updateMessages(id, nextMessages) {
    setChats((old) => old.map((chat) => chat.id === id ? { ...chat, messages: nextMessages } : chat));
  }

  async function sendMessage(value = prompt) {
    const text = value.trim();
    if (!text || loading) return;
    setPrompt("");
    setError("");
    setLoading(true);

    const userMessage = { role: "user", content: text };
    let chatId = activeId;
    let nextMessages = [...messages, userMessage];

    if (!chatId || !activeChat) {
      chatId = crypto.randomUUID();
      setActiveId(chatId);
      setChats((old) => [{ id: chatId, title: text.slice(0, 42), messages: nextMessages, updatedAt: Date.now() }, ...old]);
    } else {
      updateMessages(chatId, nextMessages);
    }

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextMessages, model, mode: imageMode ? "combined" : "chat", prompt: text })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
      const finalMessages = [...nextMessages, { role: "assistant", content: data.reply || (data.image ? "Here is your generated image." : ""), image: data.image ? `data:${data.image.mimeType};base64,${data.image.data}` : null, imageError: data.imageError || null }];
      updateMessages(chatId, finalMessages);
    } catch (err) {
      setError(err.message || "Unable to connect. Please try again.");
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function removeChat(id, event) {
    event.stopPropagation();
    const remaining = chats.filter((chat) => chat.id !== id);
    setChats(remaining);
    if (activeId === id) setActiveId(remaining[0]?.id || null);
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} /></div>
          <span className="brand-name">nova<span>ai</span></span>
          <button className="icon-btn sidebar-toggle" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)}><PanelLeftClose size={18} /></button>
        </div>

        <button className="new-chat-btn" onClick={newChat}><MessageSquarePlus size={17} /> <span>New chat</span><span className="shortcut">⌘ K</span></button>
        <div className="side-search"><Search size={15} /><span>Search chats</span></div>

        <div className="history-area">
          <div className="section-label">RECENT</div>
          {chats.length === 0 ? (
            <p className="empty-history">Your conversations will appear here.</p>
          ) : chats.map((chat) => (
            <button key={chat.id} className={`history-item ${activeId === chat.id ? "history-active" : ""}`} onClick={() => { setActiveId(chat.id); setError(""); }}>
              <MessageSquarePlus size={15} /><span>{chat.title}</span>
              <span className="delete-chat" onClick={(event) => removeChat(chat.id, event)}><Trash2 size={14} /></span>
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <button className="profile-card" onClick={() => setSettingsOpen(true)}>
            <div className="avatar">N</div>
            <div className="profile-copy"><strong>Nova AI</strong><small>Personal assistant</small></div>
            <MoreHorizontal size={18} className="profile-more" />
          </button>
        </div>
      </aside>

      {!sidebarOpen && <button className="floating-menu icon-btn" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar"><Menu size={19} /></button>}

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            <span className="mobile-brand"><span className="brand-mark small"><Sparkles size={15} /></span>nova<span>ai</span></span>
            <button className="model-select" onClick={() => setSettingsOpen(true)}><span className="model-dot" />{model}<ChevronDown size={14} /></button>
          </div>
          <button className="top-settings" onClick={() => setSettingsOpen(true)}><Settings size={17} /><span>Settings</span></button>
        </header>

        <div className="conversation">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-orb"><div className="orb-core"><Sparkles size={29} /></div></div>
              <div className="eyebrow"><span /> YOUR PERSONAL AI SPACE</div>
              <h1>How can I help<br /><span>you today?</span></h1>
              <p>Ask anything. Explore ideas. Make something amazing.</p>
              <div className="prompt-grid">
                {starterPrompts.map((item) => (
                  <button className="prompt-card" key={item.title} onClick={() => { setPrompt(item.text); inputRef.current?.focus(); }}>
                    <span className="prompt-icon">{item.icon}</span><strong>{item.title}</strong><small>{item.text}</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="messages-wrap">
              {messages.map((message, index) => (
                <div className={`message-row ${message.role}`} key={index}>
                  {message.role === "assistant" && <div className="message-avatar"><Sparkles size={15} /></div>}
                  <div className="message-content">
                    <div className="message-author">{message.role === "user" ? "You" : "Nova AI"}</div>
                    {message.content && <div className="message-text">{message.content}</div>}
                    {message.image && (
                      <div className="generated-image-wrap">
                        <img className="generated-image" src={message.image} alt="Image generated by Nova AI" />
                        <a className="download-image-btn" href={message.image} download={`nova-ai-image-${index + 1}.jpg`}>
                          <Download size={15} /> Download image
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {loading && <div className="message-row assistant"><div className="message-avatar"><Sparkles size={15} /></div><div className="typing"><i /><i /><i /></div></div>}
              {error && <div className="error-note">{error}</div>}
              <div ref={endRef} />
            </div>
          )}
        </div>

        <div className="composer-area">
          {messages.length > 0 && error && <div className="error-inline">{error}</div>}
          <form className="composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
            <textarea ref={inputRef} value={prompt} onChange={(event) => setPrompt(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); sendMessage(); } }} placeholder="Message Nova AI..." rows={1} />
            <div className="composer-actions">
              <button type="button" className={`image-mode-btn ${imageMode ? "image-mode-active" : ""}`} onClick={() => setImageMode((value) => !value)} title="Also generate an image with your text response" aria-pressed={imageMode}><ImageIcon size={17} /><span>{imageMode ? "Image + text on" : "Also create image"}</span></button>
              <span className="composer-hint">Enter to send · Shift + Enter for new line</span>
              <button className="send-btn" type="submit" disabled={!prompt.trim() || loading} aria-label="Send message"><ArrowUp size={19} /></button>
            </div>
          </form>
          <p className="disclaimer">{imageMode ? "Text replies and image generation are both enabled for each message." : "Text chat is ready. Turn on image generation to get a text reply and an image together."}</p>
        </div>
      </section>

      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="settings-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-head"><div><span className="modal-kicker">PREFERENCES</span><h2>Settings</h2></div><button className="icon-btn" onClick={() => setSettingsOpen(false)}><X size={19} /></button></div>
            <label className="setting-label">AI model</label>
            <select value={model} onChange={(event) => setModel(event.target.value)}><option>Gemini 2.5 Flash</option></select>
            <div className="settings-info"><Zap size={17} /><span>Nova AI uses Google Gemini to generate responses. Your API key stays securely on the server.</span></div>
            <button className="modal-done" onClick={() => setSettingsOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </main>
  );
}