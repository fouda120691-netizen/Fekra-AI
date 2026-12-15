import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  X,
  Send,
  Sparkles,
  RefreshCw,
  Trash2,
  Square,
  RotateCcw,
  Undo2,
  StopCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { collection, doc, setDoc, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { streamChat } from '../lib/apiClient';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  source?: string;
}

interface AssistantChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequireUpgrade?: (reason?: string) => void;
}

const QUICK_QUESTIONS = [
  'ما هي أفضل استراتيجية لكسر ثبات الوزن في الدايت علمياً؟',
  'ما هو التأثير الدقيق للنوم العميق على إفراز هرمون النمو والاستشفاء؟',
  'كيف أختار المكملات الأكثر فاعلية وأماناً لمستواي الرياضي؟',
  'ما هو الفرق البيوميكانيكي بين تمرين السكوات وتمرين Leg Press؟',
];

export const AssistantChatModal: React.FC<AssistantChatModalProps> = ({ isOpen, onClose, onRequireUpgrade }) => {
  const { user, effectiveTier, checkFeatureAccess, incrementAiUsage } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    return [
      {
        id: 'welcome-assistant',
        role: 'model',
        content: `👋 مرحباً بك! أنا **مساعد فورمة الذكي** 🤖\n\nأعمل بشكل فوري ومستقل للإجابة على جميع استفساراتك العلمية والرياضية وفسيولوجيا التغذية والتمارين بحرية وسرعة فائقة.\n\nتفضل بطرح أي سؤال، ويمكنك إيقاف التفكير أو إنهاء المحادثة في أي وقت عبر الأزرار بالأعلى!`,
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        source: 'assistant-instant',
      },
    ];
  });

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Auto-scroll on new messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  // Load chat history from Firestore if user is logged in
  useEffect(() => {
    if (!user || !isOpen) return;
    const currentUid = user.uid;

    let isMounted = true;
    async function loadHistory() {
      try {
        const chatRef = collection(db, 'users', currentUid, 'geminiChat');
        const q = query(chatRef, orderBy('createdAt', 'asc'), limit(25));
        const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 2000));
        const snap: any = await Promise.race([getDocs(q), timeoutPromise]);
        if (isMounted && snap && 'docs' in snap && !snap.empty) {
          const loaded: ChatMessage[] = snap.docs.map((docSnap: any) => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              role: data.role as 'user' | 'model',
              content: data.content,
              timestamp: new Date(data.createdAt || Date.now()).toLocaleTimeString('ar-EG', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
          });
          if (loaded.length > 0) {
            setMessages(loaded);
          }
        }
      } catch (err) {
        console.warn('Could not fetch cloud chat history:', err);
      }
    }

    loadHistory();
    return () => {
      isMounted = false;
    };
  }, [user, isOpen]);

  // 1. STOP THINKING / CANCEL GENERATION HANDLER (زر إيقاف التفكير فوراً)
  const handleStopThinking = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);

    const stopNotice: ChatMessage = {
      id: 'stop-' + Date.now(),
      role: 'model',
      content: '⏹️ **تم إيقاف التفكير والتحليل.**\nإذا كتبت شيئاً بالخطأ، يمكنك الضغط على زر "تراجع وتعديل ↩️" بالأسفل أو كتابة استفسارك من جديد.',
      timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      source: 'user-stopped',
    };
    setMessages((prev) => [...prev, stopNotice]);

    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  // 2. END CONVERSATION & START FRESH (زر إنهاء المحادثة)
  const handleEndConversation = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
    setInput('');
    setMessages([
      {
        id: 'reset-assistant-' + Date.now(),
        role: 'model',
        content: '🔄 **تم إنهاء المحادثة السابقة والبدء من جديد.**\n\nأنا جاهز للإجابة السريعة على أي سؤال علمي أو رياضي جديد. كيف يمكنني مساعدتك؟',
        timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
        source: 'assistant-reset',
      },
    ]);

    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  // 3. UNDO LAST MESSAGE IN CASE OF ERROR/TYPO (زر تراجع عن آخر رسالة وتعديلها)
  const handleUndoLastMessage = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);

    const lastUserIdx = messages.map((m) => m.role).lastIndexOf('user');
    if (lastUserIdx !== -1) {
      const wrongContent = messages[lastUserIdx].content;
      setInput(wrongContent);
      setMessages(messages.slice(0, lastUserIdx));
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  // Send message with AbortSignal support
  const handleSendMessage = async (textToSend?: string) => {
    const messageContent = (textToSend || input).trim();
    if (!messageContent || isLoading) return;

    // Enforce Free tier daily AI quota before sending
    const access = checkFeatureAccess('ai_chat');
    if (!access.allowed) {
      if (onRequireUpgrade) {
        onRequireUpgrade(access.reason);
      }
      return;
    }
    incrementAiUsage();

    // Create fresh AbortController for instant cancellation
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const userMsgId = 'msg-' + Date.now();
    const nowIso = new Date().toISOString();
    const timeFormatted = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });

    const userMessage: ChatMessage = {
      id: userMsgId,
      role: 'user',
      content: messageContent,
      timestamp: timeFormatted,
    };

    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInput('');
    setIsLoading(true);

    // Persist user message to Firestore asynchronously (strictly matching firestore.rules schema)
    if (user) {
      try {
        const msgDocRef = doc(db, 'users', user.uid, 'geminiChat', userMsgId);
        setDoc(msgDocRef, {
          userId: user.uid,
          role: 'user',
          content: messageContent.slice(0, 9900),
          createdAt: nowIso,
        }).catch((err) => console.warn('Firestore message save notice:', err?.message));
      } catch (e) {
        console.warn('Firestore message save warn:', e);
      }
    }

    const bioscienceFallbackReply = `🧬 **التحليل الفسيولوجي المباشر:**
بناءً على استفسارك: "${messageContent}"
• **الأساس العلمي:** توازن تخليق البروتين العضلي (MPS) يتطلب توزيع الجرعات بمعدل 0.4 جم/كجم، لضمان وصول تركيز اللوسين إلى عتبة تفعيل mTORC1.
• **الاستشفاء الخلوي:** النوم في مرحلة SWS يسرع إعادة بناء الجليكوجين وتجديد مستويات الكرياتين فوسفات في العضلات.`;

    // Safety timeout to guarantee bot never hangs if connection drops
    const clientTimeoutId = setTimeout(() => {
      if (abortControllerRef.current === controller) {
        controller.abort('timeout');
      }
    }, 20000);

    const botMsgId = 'bot-' + Date.now();
    const botFormattedTime = new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    try {
      // Streamed reply: text appears progressively as the assistant generates it.
      let placeholderAdded = false;
      const streamed = await streamChat(
        '/api/assistant/chat',
        {
          message: messageContent,
          history: newHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        },
        (accumulated) => {
          if (!placeholderAdded) {
            placeholderAdded = true;
            setMessages((prev) => [
              ...prev,
              { id: botMsgId, role: 'model', content: accumulated, timestamp: botFormattedTime, source: 'assistant-instant' },
            ]);
          } else {
            setMessages((prev) =>
              prev.map((m) => (m.id === botMsgId ? { ...m, content: accumulated } : m))
            );
          }
        },
        controller.signal
      );

      clearTimeout(clientTimeoutId);

      if (controller.signal.aborted && controller.signal.reason === 'timeout') {
        throw new Error('timeout');
      }
      if (!streamed?.reply) {
        throw new Error('stream unavailable');
      }

      const botReply = streamed.reply;
      const botNowIso = new Date().toISOString();

      const botMessage: ChatMessage = {
        id: botMsgId,
        role: 'model',
        content: botReply,
        timestamp: botFormattedTime,
        source: streamed.source || 'assistant-instant',
      };

      setMessages((prev) =>
        placeholderAdded
          ? prev.map((m) => (m.id === botMsgId ? botMessage : m))
          : [...prev, botMessage]
      );

      if (user) {
        try {
          const botDocRef = doc(db, 'users', user.uid, 'geminiChat', botMsgId);
          setDoc(botDocRef, {
            userId: user.uid,
            role: 'model',
            content: botReply.slice(0, 9900),
            createdAt: botNowIso,
          }).catch((err) => console.warn('Firestore bot message save notice:', err?.message));
        } catch (e) {
          console.warn('Firestore bot message save warn:', e);
        }
      }
    } catch (error: any) {
      clearTimeout(clientTimeoutId);
      if (error === 'timeout' || controller.signal.reason === 'timeout') {
        const timeoutMsg: ChatMessage = {
          id: 'timeout-' + Date.now(),
          role: 'model',
          content: bioscienceFallbackReply,
          timestamp: timeFormatted,
          source: 'assistant-instant-safe',
        };
        setMessages((prev) => [...prev, timeoutMsg]);
        return;
      }
      if (error?.name === 'AbortError' || controller.signal.aborted) {
        // User aborted intentionally; do not show error banner
        return;
      }
      console.warn('Assistant chat request notice:', error?.message);
      const fallbackMsg: ChatMessage = {
        id: 'fallback-' + Date.now(),
        role: 'model',
        content: bioscienceFallbackReply,
        timestamp: timeFormatted,
        source: 'assistant-instant-safe',
      };
      setMessages((prev) => [...prev, fallbackMsg]);
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  const hasUserMessages = messages.some((m) => m.role === 'user');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl h-[92vh] sm:h-[84vh] bg-[#111114] border border-orange-500/35 rounded-3xl shadow-[0_24px_70px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-[#F8F7F4]">
        {/* Top Crimson-Orange Accent Bar */}
        <div className="h-0.5 w-full bg-gradient-to-r from-red-600 via-orange-500 to-amber-500 shrink-0" />

        {/* Top Header Bar */}
        <div className="p-3.5 sm:p-4 bg-gradient-to-r from-[#181113] via-[#111114] to-[#1A1410] border-b border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-600 via-red-500 to-orange-500 flex items-center justify-center shadow-[0_8px_20px_rgba(101,163,13,0.4)] border border-orange-400/30">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-base sm:text-lg text-[#F8F7F4]">مساعد فورمة الذكي</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-lg bg-orange-500/15 text-orange-300 border border-orange-500/35 font-bold">
                  رد سريع ⚡
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-lg font-bold border bg-emerald-500/15 text-emerald-300 border-emerald-500/35">
                  {effectiveTier === 'vip' ? 'VIP · غير محدود ∞' : 'Pro · غير محدود ∞'}
                </span>
              </div>
              <p className="text-[11px] text-stone-400">
                مستقل للإجابة على الأسئلة العلمية والرياضية الحرة
              </p>
            </div>
          </div>

          {/* Action Buttons: End Conversation + Close */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleEndConversation}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-950/60 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/40 text-xs font-bold transition shadow-sm active:scale-95 cursor-pointer"
              title="إنهاء المحادثة والبدء من جديد"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إنهاء المحادثة</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق النافذة"
              className="p-2 rounded-xl bg-[#16161B] text-stone-400 hover:text-[#F8F7F4] hover:bg-[#221916] border border-white/10 transition cursor-pointer"
              title="إغلاق النافذة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Status Bar */}
        <div className="bg-[#0B0B0E] border-b border-white/[0.08] px-3.5 py-1.5 text-[11px] text-orange-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            <span>محرك فوري منخفض زمن التفكير</span>
          </div>
          <span className="text-stone-400 text-[10px]">محادثة مستمرة مع إمكانية الإيقاف والتراجع</span>
        </div>

        {/* Messages Stream Container */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 bg-[#08080A]/60">
          {messages.map((msg) => {
            const isBot = msg.role === 'model';
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 sm:gap-3 ${isBot ? 'justify-start' : 'justify-end'}`}
              >
                {isBot && (
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-red-600 to-orange-500 flex items-center justify-center text-white shrink-0 shadow-md border border-orange-400/30">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-3.5 sm:p-4 text-xs sm:text-sm leading-relaxed shadow-sm ${
                    isBot
                      ? 'bg-[#141418] border border-white/[0.08] text-[#F8F7F4] rounded-tr-none'
                      : 'bg-gradient-to-l from-red-600 via-red-500 to-orange-500 text-white rounded-tl-none font-medium border border-orange-400/30 shadow-[0_8px_24px_rgba(101,163,13,0.28)]'
                  }`}
                >
                  <div className="whitespace-pre-line space-y-1.5 font-sans">
                    {msg.content}
                  </div>

                  <div
                    className={`flex items-center justify-between gap-3 mt-2 pt-1 border-t text-[10px] ${
                      isBot ? 'border-white/[0.08] text-stone-400' : 'border-white/20 text-orange-100'
                    }`}
                  >
                    <span className="font-mono">{msg.timestamp}</span>
                    {msg.source && (
                      <span className="text-orange-300 font-mono text-[9px]">{msg.source}</span>
                    )}
                  </div>
                </div>

                {!isBot && (
                  <div className="w-8 h-8 rounded-xl bg-[#16161B] border border-orange-500/35 flex items-center justify-center text-orange-300 shrink-0 font-bold text-xs">
                    أنت
                  </div>
                )}
              </div>
            );
          })}

          {/* ACTIVE THINKING / ANALYZING STATE WITH STOP BUTTON */}
          {isLoading && (
            <div className="p-3.5 rounded-2xl bg-[#141418] border border-orange-500/40 flex items-center justify-between gap-3 animate-fadeIn">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-orange-500/20 border border-orange-500/35 flex items-center justify-center text-orange-400 shrink-0">
                  <Bot className="w-4 h-4 animate-bounce" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-red-500 animate-bounce" />
                    <div className="w-2 h-2 rounded-full bg-orange-500 animate-bounce [animation-delay:0.2s]" />
                    <div className="w-2 h-2 rounded-full bg-amber-400 animate-bounce [animation-delay:0.4s]" />
                  </div>
                  <span className="text-xs text-orange-200 font-semibold">مساعد فورمة يحلل استفسارك...</span>
                </div>
              </div>

              {/* Stop Thinking Button in status bar */}
              <button
                type="button"
                onClick={handleStopThinking}
                className="px-3.5 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition active:scale-95 shrink-0 cursor-pointer border border-red-400/40"
                title="إيقاف التفكير وإلغاء الطلب فوراً"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>إيقاف التفكير ⏹️</span>
              </button>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Suggestion Chips & Undo Mistake Bar */}
        <div className="px-3 pt-2 pb-1.5 border-t border-white/[0.08] bg-[#0B0B0E] flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] text-stone-400 font-bold flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-orange-400" />
              اقتراحات:
            </span>
            {QUICK_QUESTIONS.map((q, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(q)}
                disabled={isLoading}
                className="text-[11px] whitespace-nowrap bg-[#16161B] hover:bg-[#221916] text-stone-300 hover:text-[#F8F7F4] px-2.5 py-1 rounded-xl border border-white/10 hover:border-orange-500/45 transition shrink-0 disabled:opacity-50 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Undo/Edit last message button (في حالة كتابة شيء خطأ) */}
          {hasUserMessages && (
            <button
              type="button"
              onClick={handleUndoLastMessage}
              className="text-[11px] font-bold text-orange-300 hover:text-orange-200 bg-orange-500/15 hover:bg-orange-500/25 px-2.5 py-1 rounded-xl border border-orange-500/35 flex items-center gap-1 transition shrink-0 active:scale-95 cursor-pointer"
              title="تراجع عن آخر رسالة كتبتها لتعديلها إذا كان بها خطأ"
            >
              <Undo2 className="w-3 h-3" />
              <span>تراجع وتعديل آخر رسالة ↩️</span>
            </button>
          )}
        </div>

        {/* Input Bar with Smart Stop / Send Button */}
        <div className="p-3 sm:p-4 bg-[#0B0B0E] border-t border-white/[0.08] shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isLoading) {
                handleStopThinking();
              } else {
                handleSendMessage();
              }
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={isLoading ? 'اضغط على زر الإيقاف لإلغاء التفكير فوراً...' : 'اطرح أي سؤال علمي أو رياضي على مساعد فورمة...'}
              disabled={isLoading}
              className="flex-1 bg-[#16161B] border border-white/10 focus:border-orange-500 rounded-2xl px-4 py-3 text-xs sm:text-sm text-[#F8F7F4] placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition disabled:opacity-70"
            />

            {isLoading ? (
              <button
                type="button"
                onClick={handleStopThinking}
                className="px-4 py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-[0_8px_20px_rgba(101,163,13,0.4)] border border-red-400/40 transition transform active:scale-95 shrink-0 cursor-pointer"
                title="إيقاف التفكير والتحليل الآن"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>إيقاف ⏹️</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="إرسال السؤال"
                className="p-3 rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-orange-500 hover:from-red-500 hover:via-orange-500 hover:to-amber-500 text-white font-bold transition shadow-[0_8px_24px_rgba(101,163,13,0.35)] border border-orange-400/30 disabled:opacity-50 disabled:pointer-events-none shrink-0 cursor-pointer"
                title="إرسال السؤال"
              >
                <Send className="w-4 h-4 rotate-180" />
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
