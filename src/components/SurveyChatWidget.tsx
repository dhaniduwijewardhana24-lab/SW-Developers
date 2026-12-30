import { useState, type FormEvent } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';

interface ChatMessage {
  sender: 'tom' | 'user';
  text: string;
}

interface SurveyChatWidgetProps {
  onOpenBooking: (service?: string) => void;
  onJumpToSection: (sectionId: string) => void;
}

const QUICK_OPTIONS = [
  'Book a free drone survey',
  'Storm damage repair',
  'Ask about pricing',
  '3D studio help',
] as const;

export default function SurveyChatWidget({
  onOpenBooking,
  onJumpToSection,
}: SurveyChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: 'tom',
      text: "Hi there, I'm Tom from the SW Developers survey team. How can we help with your roof today?",
    },
  ]);

  const replyForTopic = (query: string) => {
    const q = query.toLowerCase();
    if (q.includes('storm') || q.includes('leak') || q.includes('urgent')) {
      return "Our emergency crew responds within 4 hours across London and the Home Counties. We make the roof weather-tight and supply full photo reports for your insurer. Call 020 7946 0921 or book an urgent visit.";
    }
    if (q.includes('price') || q.includes('cost') || q.includes('quote')) {
      onJumpToSection('calculator');
      return "I've scrolled you to our 3-step calculator for an instant guide range. Most full 3–4 bed slate or clay re-roofs fall between £14,500 and £21,000 including scaffolding, skip hire, and our 25-year guarantee.";
    }
    if (q.includes('3d') || q.includes('studio') || q.includes('photo')) {
      onJumpToSection('studio');
      return "In the 3D Studio you can explore Garden Estate, UK City (with red buses, black cabs & Night View), and US Suburb, fly the Drone Tour, test 10 roof finishes, or upload a photo of your home.";
    }
    if (q.includes('survey') || q.includes('drone') || q.includes('book')) {
      onOpenBooking('Roof Survey & Leak Inspection');
      return "I've opened our free drone survey booking form. You'll receive high-resolution aerial roof photos and a fixed written quote with zero obligation.";
    }
    return "Thanks for getting in touch. For an exact answer from our Weybridge office, call us 24/7 on 020 7946 0921 or book a free drone survey.";
  };

  const handleSend = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: clean },
      { sender: 'tom', text: replyForTopic(clean) },
    ]);
    setInput('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    handleSend(input);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="w-[330px] sm:w-[360px] rounded-2xl bg-[#121826] border border-white/15 shadow-2xl shadow-black/50 overflow-hidden flex flex-col max-h-[500px] text-white">
          <div className="bg-[#0b0f19] border-b border-white/10 px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-white">Tom — Survey Desk</p>
              <p className="text-[11px] text-[#f59e0b]">SW Developers · Weybridge Office</p>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 overflow-y-auto flex-1 bg-[#121826]">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  msg.sender === 'tom'
                    ? 'bg-[#0b0f19] border border-white/10 text-white/90'
                    : 'ml-auto bg-[#d97706] text-[#0b0f19] font-medium'
                }`}
              >
                {msg.text}
              </div>
            ))}

            <div className="pt-1 flex flex-wrap gap-1.5">
              {QUICK_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSend(opt)}
                  className="px-2.5 py-1.5 rounded-full bg-white/5 border border-[#f59e0b]/35 text-[11px] font-medium text-[#fde68a] hover:bg-[#d97706] hover:text-[#0b0f19] transition-colors cursor-pointer"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="p-2.5 border-t border-white/10 bg-[#0b0f19] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your roof…"
              className="flex-1 px-3 py-2 text-[13px] bg-[#121826] border border-white/15 rounded-xl text-white placeholder:text-white/40 focus:outline-none focus:border-[#f59e0b]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="p-2 rounded-xl bg-[#d97706] text-[#0b0f19] hover:bg-[#f59e0b] transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[#d97706] px-5 py-3 text-[13px] font-bold text-[#0b0f19] shadow-[0_0_28px_-4px_rgba(245,158,11,0.7)] hover:bg-[#f59e0b] transition-transform hover:-translate-y-0.5 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4" />
          <span>Speak with Tom</span>
        </button>
      )}
    </div>
  );
}
