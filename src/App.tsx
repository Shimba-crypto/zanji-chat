/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Terminal as TerminalIcon, Send, User, Shield, Info, Database } from 'lucide-react';
import { supabase } from './lib/supabase';
import { Message } from './types';

export default function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [username, setUsername] = useState<string | null>(localStorage.getItem('terminal_user'));
  const [isTyping, setIsTyping] = useState(false);
  const [onlineUsers] = useState<string[]>(['Ne0', 'Cyph3r', 'Tr1n1ty', 'Morpheus']);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'mock'>('disconnected');
  
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Initial messages and status
  useEffect(() => {
    const welcome = {
      id: 'welcome',
      created_at: new Date().toISOString(),
      username: 'SYSTEM',
      content: 'Welcome to ZANJI_CHAT_CORE v1.2. Local node synchronized. Type /help for assistance.'
    };
    
    if (!supabase) {
      setConnectionStatus('mock');
      setMessages([welcome, {
        id: 'warn',
        created_at: new Date().toISOString(),
        username: 'SYSTEM',
        content: '[WARNING] Supabase credentials not found. Operating in MOCK MODE.'
      }]);
    } else {
      setConnectionStatus('connected');
      fetchMessages();
      
      // Subscribe to real-time events
      const channel = supabase
        .channel('messages_channel')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages' },
          (payload) => {
            const newMessage = payload.new as Message;
            setMessages((prev) => {
              // Avoid duplicates
              if (prev.some(m => m.id === newMessage.id)) return prev;
              return [...prev, newMessage];
            });
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, []);

  const fetchMessages = async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(50);
      
      if (error) {
        addSystemMessage(`Error fetching messages: ${error.message}`);
        setConnectionStatus('disconnected');
      } else if (data) {
        setConnectionStatus('connected');
        setMessages((prev) => {
          const welcome = prev.find(m => m.id === 'welcome');
          return welcome ? [welcome, ...data] : data;
        });
      }
    } catch (err) {
      addSystemMessage(`Connection failure: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setConnectionStatus('disconnected');
    }
  };

  const addSystemMessage = (content: string) => {
    setMessages((prev) => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      created_at: new Date().toISOString(),
      username: 'SYSTEM',
      content
    }]);
  };

  const handleCommand = (cmd: string) => {
    const parts = cmd.split(' ');
    const base = parts[0].toLowerCase();
    
    switch (base) {
      case '/clear':
        setMessages([]);
        addSystemMessage('Screen cleared.');
        break;
      case '/who':
        addSystemMessage(`Online users: ${[...onlineUsers, username || 'Anonymous'].join(', ')}`);
        break;
      case '/debug':
        addSystemMessage(`Connection State: ${connectionStatus}`);
        addSystemMessage(`Supabase: ${supabase ? 'Initialized' : 'NULL'}`);
        addSystemMessage(`URL Source: ${import.meta.env.VITE_SUPABASE_URL ? 'ENV' : 'FALLBACK'}`);
        break;
      case '/help':
        addSystemMessage('Available commands: /clear, /who, /help, /login <name>, /schema, /debug, /auth');
        break;
      case '/login':
        if (parts[1]) {
          localStorage.setItem('terminal_user', parts[1]);
          setUsername(parts[1]);
          addSystemMessage(`Authenticated as ${parts[1]}.`);
        } else {
          addSystemMessage('Usage: /login <username>');
        }
        break;
      case '/schema':
        addSystemMessage('--- SQL SCHEMA (RUN IN SUPABASE SQL EDITOR) ---');
        addSystemMessage('CREATE TABLE IF NOT EXISTS messages (');
        addSystemMessage('  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,');
        addSystemMessage('  created_at TIMESTAMPTZ DEFAULT NOW(),');
        addSystemMessage('  username TEXT NOT NULL,');
        addSystemMessage('  content TEXT NOT NULL');
        addSystemMessage(');');
        addSystemMessage('-- Enable Realtime:');
        addSystemMessage('ALTER PUBLICATION supabase_realtime ADD TABLE messages;');
        break;
      case '/auth':
        addSystemMessage('--- SUPABASE AUTH INTEGRATION ---');
        addSystemMessage('1. Use supabase.auth.signInWithPassword() for email/pass.');
        addSystemMessage('2. For "Simple Username", use an "Anonymous Sign-In" or');
        addSystemMessage('   store a custom "display_name" in a users table linked to auth.uid().');
        addSystemMessage('3. Enable Row Level Security (RLS) to restrict writes to authenticated users.');
        break;
      default:
        addSystemMessage(`Unknown command: ${base}`);
    }
  };

  const sendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim()) return;

    if (inputValue.startsWith('/')) {
      handleCommand(inputValue);
      setInputValue('');
      return;
    }

    const userToUse = username || 'Guest';
    const messageContent = inputValue.trim();
    setInputValue('');

    if (connectionStatus === 'mock') {
      // Mock echo
      const mockMsg: Message = {
        id: Math.random().toString(36).substr(2, 9),
        created_at: new Date().toISOString(),
        username: userToUse,
        content: messageContent
      };
      setMessages(prev => [...prev, mockMsg]);
      
      // Simulate AI response for fun
      setTimeout(() => {
        addSystemMessage(`Message received on local buffer: "${messageContent}"`);
      }, 500);
    } else if (supabase) {
      const { error } = await supabase
        .from('messages')
        .insert([{ username: userToUse, content: messageContent }]);
      
      if (error) {
        addSystemMessage(`Send failed: ${error.message}`);
      }
    }
  };

  if (!username && messages.length === 0) {
    return (
      <div className="flex h-screen items-center justify-center bg-terminal-bg p-4 flex-col text-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full border border-terminal-green/30 p-8 terminal-border-glow"
        >
          <TerminalIcon className="w-12 h-12 mx-auto mb-4" />
          <h1 className="text-2xl font-bold uppercase tracking-widest mb-2 terminal-glow">Zanji Access Required</h1>
          <p className="text-sm opacity-60 mb-6 font-mono">Initialize user identity to enter the mainframe.</p>
          <form onSubmit={(e) => {
            e.preventDefault();
            const val = (e.currentTarget.elements.namedItem('username') as HTMLInputElement).value;
            if (val) {
              setUsername(val);
              localStorage.setItem('terminal_user', val);
            }
          }}>
            <input 
              name="username"
              autoFocus
              autoComplete="off"
              placeholder="ENTER USERNAME..."
              className="w-full bg-transparent border-b border-terminal-green p-2 mb-4 outline-none text-center uppercase tracking-tighter"
            />
            <button className="w-full border border-terminal-green p-2 hover:bg-terminal-green hover:text-terminal-bg transition-colors uppercase font-bold text-sm">
              Initialize
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-terminal-bg overflow-hidden p-4 max-w-4xl mx-auto border-x border-terminal-green/10">
      {/* Header */}
      <header className="flex justify-between items-center mb-4 border-b border-terminal-green/20 pb-2">
        <div className="flex items-center gap-2">
          <TerminalIcon className="w-4 h-4" />
          <span className="text-xs uppercase font-bold tracking-widest">Zanji_Core_v1.2</span>
        </div>
        <div className="flex gap-4 items-center">
          <div className="flex items-center gap-1 text-[10px]">
            <div className={`w-2 h-2 rounded-full ${connectionStatus === 'connected' ? 'bg-green-500' : connectionStatus === 'mock' ? 'bg-yellow-500 animate-pulse' : 'bg-red-500'}`} />
            <span className="uppercase">{connectionStatus}</span>
          </div>
          <span className="text-[10px] uppercase opacity-50">User: {username}</span>
        </div>
      </header>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-2 mb-4 scrollbar-hide pr-2"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div
              layout
              key={msg.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex flex-col border-l-2 pl-3 ${
                msg.username === 'SYSTEM' ? 'border-terminal-green/50 opacity-100' : 
                msg.username === username ? 'border-blue-500/50' : 'border-terminal-green/20'
              }`}
            >
              <div className="flex items-center gap-2 text-[10px] opacity-40 uppercase">
                <span className="font-bold">{msg.username}</span>
                <span>•</span>
                <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
              </div>
              <div className={`text-sm ${msg.username === 'SYSTEM' ? 'italic text-terminal-green/80' : ''}`}>
                <span className="opacity-30 mr-2">$</span>
                {msg.content}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Input */}
      <div className="relative group">
        <form onSubmit={sendMessage} className="relative">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-50 group-focus-within:opacity-100 transition-opacity">
            <span className="text-sm font-bold text-terminal-green">{'>'}</span>
          </div>
          <input 
            ref={inputRef}
            type="text"
            autoFocus
            autoComplete="off"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            disabled={connectionStatus === 'disconnected'}
            placeholder={connectionStatus === 'disconnected' ? "RECONNECTING..." : "ENTER COMMAND OR MESSAGE..."}
            className="w-full bg-terminal-green/5 border border-terminal-green/30 p-3 pl-8 outline-none text-sm font-mono placeholder:text-terminal-green/20 focus:border-terminal-green/60 transition-all terminal-border-glow"
          />
          <button 
            type="submit"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-terminal-green/30 hover:text-terminal-green transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
        
        {/* Help hints */}
        <div className="mt-2 flex gap-4 text-[10px] opacity-30 uppercase tracking-tighter">
          <div className="flex items-center gap-1"><Info className="w-3 h-3" /> Commands: /clear /who /help</div>
          {connectionStatus === 'mock' && (
            <div className="flex items-center gap-1 text-yellow-500"><Database className="w-3 h-3" /> Run /schema to see SQL setup</div>
          )}
        </div>
      </div>

      {/* Backdrop Scanline Effect */}
      <div className="fixed inset-0 pointer-events-none z-50 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] bg-[length:100%_2px,3px_100%]" />
    </div>
  );
}
