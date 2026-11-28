import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronDown, LoaderCircle, MessageSquare, Plus, Send, Sparkles, Trash2, X } from 'lucide-react';
import './EcoBot.css';

const API = import.meta.env.DEV ? (import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? '') : '';

type ChatMessage = { role: 'user' | 'assistant'; content: string; created_at?: string };
type Conversation = {
  id: string;
  title: string;
  summary: string;
  messages?: ChatMessage[];
  updated_at: string;
};
type SessionPayload = { conversations: Conversation[]; relevant_memories: { title: string; summary: string }[] };

const SUGGESTIONS = [
  'Which faculty vehicle company has the highest annual emissions?',
  'Compare the generator emissions and fuel use.',
  'Show the faculty vehicle age and fuel type distributions.',
  'How much CO₂ would the generators produce in 250 hours?',
];
let sessionRequest: Promise<SessionPayload> | null = null;
const getSession = () => {
  if (!sessionRequest) {
    const request = api<SessionPayload>('/session');
    sessionRequest = request;
    void request.finally(() => { if (sessionRequest === request) sessionRequest = null; }).catch(() => undefined);
  }
  return sessionRequest;
};

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}/api/ecobot${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || `Request failed (${response.status})`);
  }
  return response.json();
}

function renderMarkdown(text: string) {
  return text.split('\n').map((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) return <div className="ecobot-md-spacer" key={index} />;
    const bullet = /^[-*]\s+/.test(trimmed);
    const content = bullet ? trimmed.replace(/^[-*]\s+/, '') : trimmed.replace(/^\d+\.\s+/, '');
    const parts = content.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, partIndex) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={partIndex}>{part.slice(2, -2)}</strong>;
      if (part.startsWith('`') && part.endsWith('`')) return <code key={partIndex}>{part.slice(1, -1)}</code>;
      return part;
    });
    return bullet
      ? <div className="ecobot-md-bullet" key={index}><span>•</span><div>{parts}</div></div>
      : <p key={index}>{parts}</p>;
  });
}

export default function EcoBot({ sector }: { sector: string }) {
  const [open, setOpen] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversationId, setConversationId] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const refreshConversations = async (selectLatest = false) => {
    const data = await getSession();
    setConversations(data.conversations);
    if (selectLatest && data.conversations.length) {
      const latest = data.conversations[0];
      setConversationId(latest.id);
      const latestFull = await api<Conversation>(`/conversations/${latest.id}`);
      setMessages(latestFull.messages || []);
    }
    return data.conversations;
  };

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    getSession()
      .then(async (data) => {
        if (cancelled) return;
        setConversations(data.conversations);
        const latest = data.conversations[0];
        if (latest) {
          setConversationId(latest.id);
          const full = await api<Conversation>(`/conversations/${latest.id}`);
          if (!cancelled) setMessages(full.messages || []);
        } else {
          const created = await api<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ title: 'New conversation' }) });
          if (!cancelled) {
            setConversations([created]);
            setConversationId(created.id);
            setMessages([]);
          }
        }
      })
      .catch((reason: Error) => { if (!cancelled) setError(reason.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [open]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, busy, open]);

  const createConversation = async () => {
    setBusy(true);
    setError('');
    try {
      const created = await api<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ title: 'New conversation' }) });
      setConversationId(created.id);
      setMessages([]);
      await refreshConversations();
      setShowHistory(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start a conversation.');
    } finally { setBusy(false); }
  };

  const selectConversation = async (id: string) => {
    setBusy(true);
    setError('');
    try {
      const conversation = await api<Conversation>(`/conversations/${id}`);
      setConversationId(conversation.id);
      setMessages(conversation.messages || []);
      setShowHistory(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open conversation.');
    } finally { setBusy(false); }
  };

  const deleteConversation = async () => {
    if (!conversationId || busy) return;
    setBusy(true);
    setError('');
    try {
      await api(`/conversations/${conversationId}`, { method: 'DELETE' });
      const remaining = await refreshConversations();
      if (remaining.length) {
        setConversationId(remaining[0].id);
        const full = await api<Conversation>(`/conversations/${remaining[0].id}`);
        setMessages(full.messages || []);
      } else {
        const created = await api<Conversation>('/conversations', { method: 'POST', body: JSON.stringify({ title: 'New conversation' }) });
        setConversationId(created.id);
        setMessages([]);
        await refreshConversations();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete conversation.');
    } finally { setBusy(false); }
  };

  const send = async (event?: FormEvent, suggested?: string) => {
    event?.preventDefault();
    const content = (suggested ?? input).trim();
    if (!content || busy || !conversationId) return;
    setInput('');
    setError('');
    setMessages((current) => [...current, { role: 'user', content }]);
    setBusy(true);
    try {
      const result = await api<{ message: ChatMessage; conversation: Conversation }>(`/conversations/${conversationId}/messages`, {
        method: 'POST', body: JSON.stringify({ content, sector }),
      });
      setMessages(result.conversation.messages || []);
      setConversations((current) => [result.conversation, ...current.filter((item) => item.id !== result.conversation.id)].sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
    } catch (reason) {
      setMessages((current) => current.filter((message, index) => !(index === current.length - 1 && message.role === 'user' && message.content === content)));
      setError(reason instanceof Error ? reason.message : 'EcoBot could not answer.');
    } finally { setBusy(false); }
  };

  return <>
    <button className={`ecobot-launcher ${open ? 'is-open' : ''}`} onClick={() => setOpen((value) => !value)} aria-label={open ? 'Close EcoBot' : 'Open EcoBot'}>
      {open ? <X size={21} /> : <><Sparkles size={18} /><span>EcoBot</span></>}
    </button>
    {open && <section className="ecobot-panel" aria-label="EcoBot assistant">
      <header className="ecobot-header">
        <div className="ecobot-brand-icon"><Sparkles size={17} /></div>
        <div className="ecobot-title"><strong>EcoBot</strong><span>Campus sustainability assistant</span></div>
        <button className="ecobot-head-icon" onClick={createConversation} disabled={busy || loading} title="New conversation" aria-label="New conversation"><Plus size={18} /></button>
        <button className="ecobot-head-icon" onClick={() => setShowHistory((value) => !value)} title="Conversation history" aria-label="Conversation history"><ChevronDown size={18} /></button>
        <button className="ecobot-head-icon" onClick={() => setOpen(false)} title="Close EcoBot" aria-label="Close EcoBot"><X size={17} /></button>
      </header>
      {showHistory && <div className="ecobot-history">
        <div className="ecobot-history-heading">YOUR CONVERSATIONS</div>
        {conversations.length === 0 && <p className="ecobot-empty-history">No conversations yet</p>}
        {conversations.map((item) => <button key={item.id} className={`ecobot-history-row ${item.id === conversationId ? 'selected' : ''}`} onClick={() => void selectConversation(item.id)}>
          <MessageSquare size={14} /><span>{item.title || 'New conversation'}</span><small>{item.messages?.filter((m) => m.role === 'user').length ?? 0}</small>
        </button>)}
      </div>}
      <div className="ecobot-context-line"><span className="ecobot-live-dot" />Context: {sector}</div>
      <div className="ecobot-messages" ref={scrollRef}>
        {loading ? <div className="ecobot-loading"><LoaderCircle size={18} className="ecobot-spin" /> Restoring your conversations…</div> : <>
          {messages.length === 0 && <div className="ecobot-welcome">
            <div className="ecobot-welcome-mark"><Sparkles size={23} /></div>
            <h3>Hi, I’m EcoBot</h3>
            <p>Ask me to analyze the university’s bus, faculty vehicle, or generator data.</p>
            <div className="ecobot-suggestions">{SUGGESTIONS.map((question) => <button key={question} disabled={busy} onClick={() => void send(undefined, question)}>{question}</button>)}</div>
          </div>}
          {messages.map((message, index) => <div className={`ecobot-message ${message.role}`} key={`${message.created_at || 'msg'}-${index}`}>
            {message.role === 'assistant' && <div className="ecobot-avatar"><Sparkles size={13} /></div>}
            <div className="ecobot-bubble">{message.role === 'assistant' ? renderMarkdown(message.content) : message.content}</div>
          </div>)}
          {busy && <div className="ecobot-message assistant"><div className="ecobot-avatar"><Sparkles size={13} /></div><div className="ecobot-bubble ecobot-typing"><i /><i /><i /></div></div>}
        </>}
      </div>
      {error && <div className="ecobot-error" role="alert">{error}</div>}
      <form className="ecobot-composer" onSubmit={(event) => void send(event)}>
        <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder="Ask about campus emissions…" rows={1} maxLength={3000} disabled={busy || loading} />
        {messages.length > 0 && <button type="button" className="ecobot-delete" onClick={() => void deleteConversation()} disabled={busy} aria-label="Delete conversation" title="Delete this conversation"><Trash2 size={16} /></button>}
        <button className="ecobot-send" type="submit" disabled={!input.trim() || busy || loading} aria-label="Send message"><Send size={16} /></button>
      </form>
      <div className="ecobot-footnote">Answers are based on available campus records. Estimates are labelled.</div>
    </section>}
  </>;
}
