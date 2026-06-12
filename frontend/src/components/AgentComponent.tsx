import React, { useEffect, useState, useRef } from 'react';
import { Send, MessageSquare, Trash2, Plus, Sparkles, Loader, Folder } from 'lucide-react';
import { getApiBaseUrl } from '../utils/api';

interface Session {
  session_id: string;
  title: string;
  model: string;
  created_at: string;
  project_id?: string | null;
}

interface Project {
  id: string;
  title: string;
  type: string;
  stage: string;
  mode: string;
  'last-active'?: string;
}

interface Message {
  message_id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export const AgentComponent: React.FC = () => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputPrompt, setInputPrompt] = useState('');
  const [model, setModel] = useState('claude-3-5-sonnet-latest');
  const [newTitle, setNewTitle] = useState('New Agent');
  const [loading, setLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const fetchSessions = (selectLatest = false) => {
    fetch(`${getApiBaseUrl()}/api/agent/sessions`)
      .then(res => res.json())
      .then((data: Session[]) => {
        if (Array.isArray(data)) {
          setSessions(data);
          if (data.length > 0) {
            if (selectLatest || !activeSessionId) {
              setActiveSessionId(data[0].session_id);
              setModel(data[0].model);
            }
          } else {
            setActiveSessionId(null);
          }
        }
      })
      .catch(err => console.error("Error fetching agent sessions:", err));
  };

  const fetchMessages = (sessId: string) => {
    fetch(`${getApiBaseUrl()}/api/agent/sessions/${sessId}/messages`)
      .then(res => res.json())
      .then((data: Message[]) => {
        if (Array.isArray(data)) {
          setMessages(data);
        }
      })
      .catch(err => console.error("Error fetching messages:", err));
  };

  const fetchProjects = () => {
    fetch(`${getApiBaseUrl()}/api/agent/projects`)
      .then(res => res.json())
      .then((data: Project[]) => {
        if (Array.isArray(data)) {
          setProjects(data);
        }
      })
      .catch(err => console.error("Error fetching projects:", err));
  };

  const handleBindProject = (projectId: string | null) => {
    if (!activeSessionId) return;

    fetch(`${getApiBaseUrl()}/api/agent/sessions/${activeSessionId}/project`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ project_id: projectId })
    })
      .then(res => res.json())
      .then(() => {
        fetchSessions();
      })
      .catch(err => console.error("Error binding project to session:", err));
  };

  useEffect(() => {
    fetchSessions();
    fetchProjects();
  }, []);

  useEffect(() => {
    if (activeSessionId) {
      fetchMessages(activeSessionId);
    } else {
      setMessages([]);
    }
  }, [activeSessionId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleCreateSession = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title: newTitle.trim() || 'New Agent',
      model
    };

    fetch(`${getApiBaseUrl()}/api/agent/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => res.json())
      .then(() => {
        setNewTitle('New Agent');
        fetchSessions(true);
      })
      .catch(err => console.error("Error creating session:", err));
  };

  const handleDeleteSession = (sessId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Delete this agent instance and its message logs?")) {
      return;
    }

    fetch(`${getApiBaseUrl()}/api/agent/sessions/${sessId}`, {
      method: 'DELETE'
    })
      .then(() => {
        if (activeSessionId === sessId) {
          setActiveSessionId(null);
        }
        fetchSessions();
      })
      .catch(err => console.error(err));
  };

  const handleSendPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSessionId || !inputPrompt.trim() || loading) return;

    const userText = inputPrompt;
    setInputPrompt('');
    setLoading(true);

    // Optimistically add user message to chat UI
    const tempUserMsg: Message = {
      message_id: 'temp-user',
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    fetch(`${getApiBaseUrl()}/api/agent/sessions/${activeSessionId}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: userText })
    })
      .then(res => res.json())
      .then(() => {
        fetchMessages(activeSessionId);
        setLoading(false);
      })
      .catch(err => {
        console.error("Agent query failed:", err);
        setLoading(false);
      });
  };

  const renderMarkdown = (text: string) => {
    // Escape standard tags
    let html = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
      
    // Code blocks: ```lang ... ```
    html = html.replace(/```([\w]*)\n([\s\S]*?)```/gm, (_, _lang, code) => {
      return `<pre style="background:#131722; border:1px solid #2a2e39; padding:8px 10px; border-radius:4px; font-family:var(--font-mono); font-size:11px; overflow-x:auto; margin:6px 0; color:#c084fc; white-space:pre-wrap; word-break:break-all;"><code>${code.trim()}</code></pre>`;
    });

    // Inline code: `code`
    html = html.replace(/`([^`]+)`/g, '<code style="background:#131722; padding:2px 4px; border-radius:3px; font-family:var(--font-mono); font-size:10px; color:#c084fc;">$1</code>');

    // Bold: **text**
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Headers: ### text, ## text
    html = html.replace(/^### (.*)$/gm, '<h5 style="margin:6px 0 2px; color:#fff; font-size:12px; font-weight:600;">$1</h5>');
    html = html.replace(/^## (.*)$/gm, '<h4 style="margin:8px 0 4px; color:#fff; font-size:13px; font-weight:600;">$1</h4>');
    html = html.replace(/^# (.*)$/gm, '<h3 style="margin:10px 0 6px; color:#fff; font-size:14px; font-weight:700;">$1</h3>');

    // Bullet lists
    html = html.replace(/^\-\s(.*)$/gm, '<li style="margin-left:12px; margin-bottom:1px; list-style-type:square;">$1</li>');

    // Line breaks
    html = html.replace(/\n/g, '<br />');

    return <div dangerouslySetInnerHTML={{ __html: html }} />;
  };

  const activeSession = sessions.find(s => s.session_id === activeSessionId) || null;

  return (
    <div className="agent-chat-container">
      <div className="panel-header">
        <span className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={14} className="green" /> Strategy Agent
        </span>
      </div>

      {/* Session Creator row */}
      <form onSubmit={handleCreateSession} style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '8px', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.1)' }}>
        <input
          type="text"
          placeholder="New agent label..."
          className="form-input"
          value={newTitle}
          onChange={e => setNewTitle(e.target.value)}
          style={{ flex: 1.5, fontSize: '11px', height: '26px', padding: '4px 6px' }}
        />
        <select
          className="form-select"
          value={model}
          onChange={e => setModel(e.target.value)}
          style={{ flex: 1.2, fontSize: '11px', height: '26px', padding: '2px' }}
        >
          <option value="claude-3-5-sonnet-latest">Sonnet 3.5</option>
          <option value="claude-3-5-haiku-latest">Haiku 3.5</option>
          <option value="claude-3-opus-latest">Opus 3.0</option>
        </select>
        <button type="submit" className="btn btn-primary" style={{ padding: '0 8px', height: '26px' }}>
          <Plus size={12} />
        </button>
      </form>

      {/* Session History Pills Row */}
      <div className="agent-session-list">
        {sessions.map(s => (
          <div
            key={s.session_id}
            onClick={() => setActiveSessionId(s.session_id)}
            className={`agent-session-pill ${s.session_id === activeSessionId ? 'active' : ''}`}
            style={{ fontSize: '11px', padding: '3px 8px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <MessageSquare size={10} />
            <span>{s.title}</span>
            {s.project_id && (
              <span style={{ fontSize: '8px', opacity: 0.8, backgroundColor: 'rgba(192, 132, 252, 0.15)', padding: '1px 4px', borderRadius: '3px', color: '#c084fc', border: '1px solid rgba(192, 132, 252, 0.25)', fontWeight: 600 }}>
                linked
              </span>
            )}
            <button onClick={(e) => handleDeleteSession(s.session_id, e)} className="delete-btn">
              <Trash2 size={10} />
            </button>
          </div>
        ))}
      </div>

      {/* Active Project Binding Selector */}
      {activeSessionId && (
        <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'rgba(0,0,0,0.12)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: 600, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Folder size={11} style={{ color: '#c084fc' }} /> Quant Projects
            </span>
            {activeSession && activeSession.project_id && (
              <button
                onClick={() => handleBindProject(null)}
                style={{ fontSize: '10px', color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                title="Unlink project from session"
              >
                Clear Link
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '4px' }}>
            {projects.length === 0 ? (
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', padding: '2px 0' }}>No active projects.</span>
            ) : (
              projects.map(proj => {
                const isBound = activeSession?.project_id === proj.id;
                return (
                  <div
                    key={proj.id}
                    onClick={() => handleBindProject(isBound ? null : proj.id)}
                    className={`agent-session-pill ${isBound ? 'active' : ''}`}
                    style={{
                      fontSize: '10px',
                      padding: '3px 8px',
                      borderRadius: '20px',
                      border: isBound ? '1px solid #c084fc' : '1px solid var(--border-color)',
                      backgroundColor: isBound ? 'rgba(192, 132, 252, 0.15)' : 'var(--bg-active)',
                      color: isBound ? '#e9d5ff' : 'var(--text-primary)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                      whiteSpace: 'nowrap'
                    }}
                    title={`${proj.title} - ${proj.stage}`}
                  >
                    <span>{proj.title}</span>
                    <span style={{ fontSize: '8px', color: 'var(--text-secondary)', opacity: 0.8 }}>({proj.stage.split('-')[1] || proj.stage})</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Messages Window */}
      <div className="agent-messages-box">
        {messages.length === 0 && !loading && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '40px 10px', fontSize: '12px' }}>
            No conversation logs for this agent.<br />
            Ask Claude to analyze the workspace codebase, calculate indicators, or trigger simulated walk-forward backtests.
          </div>
        )}
        
        {messages.map(msg => (
          <div
            key={msg.message_id}
            className={`msg-bubble ${msg.role}`}
            style={{ fontSize: '12px' }}
          >
            {msg.role === 'assistant' ? renderMarkdown(msg.content) : msg.content}
          </div>
        ))}

        {loading && (
          <div className="msg-bubble assistant" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
            <Loader size={14} className="green" style={{ animation: 'spin 1.5s linear infinite' }} />
            <span>Claude is inspecting codebase files and executing backtest calculations...</span>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Input row */}
      {activeSessionId && (
        <form onSubmit={handleSendPrompt} className="agent-input-container">
          <div className="agent-input-row">
            <textarea
              placeholder="Ask agent..."
              className="agent-input"
              value={inputPrompt}
              onChange={e => setInputPrompt(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendPrompt(e);
                }
              }}
              style={{ fontSize: '12px' }}
            />
            <button
              type="submit"
              disabled={loading || !inputPrompt.trim()}
              className="btn btn-primary btn-icon-only"
              style={{ height: '38px', width: '38px', borderRadius: '6px' }}
            >
              <Send size={14} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
