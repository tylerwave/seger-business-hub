import { useState } from "react";
import { useAskSecretary } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Bot, User, Sparkles } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const SUGGESTED_PROMPTS = [
  "What's urgent today?",
  "Summarize today's calls",
  "Are there any follow-ups due?",
  "Draft a polite decline email"
];

export default function Secretary() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Good morning, Ms. Tyler. I'm your AI Secretary. How can I help you run the business today?" }
  ]);
  const [input, setInput] = useState("");
  
  const askMutation = useAskSecretary();

  const handleSend = (text: string = input) => {
    if (!text.trim()) return;
    
    const newMsgs: Message[] = [...messages, { role: "user", content: text }];
    setMessages(newMsgs);
    setInput("");

    // Format history for the API (skip the initial greeting if we want, or pass it)
    const history = newMsgs.slice(0, -1).map(m => ({ role: m.role, content: m.content }));

    askMutation.mutate({ data: { message: text, history } }, {
      onSuccess: (res) => {
        setMessages(prev => [...prev, { role: "assistant", content: res.reply }]);
      }
    });
  };

  return (
    <div className="h-[calc(100vh-6rem)] max-w-4xl mx-auto flex flex-col pb-6">
      <div className="mb-6">
        <h2 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <Sparkles className="w-8 h-8 text-primary" />
          AI Secretary
        </h2>
        <p className="text-muted-foreground mt-1">Your dedicated business assistant</p>
      </div>

      <Card className="flex-1 flex flex-col overflow-hidden border-primary/20 shadow-sm">
        <ScrollArea className="flex-1 p-6">
          <div className="space-y-6">
            <AnimatePresence initial={false}>
              {messages.map((msg, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-4 max-w-[80%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-sidebar text-sidebar-foreground'
                  }`}>
                    {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`p-4 rounded-2xl ${
                    msg.role === 'user' 
                      ? 'bg-primary text-primary-foreground rounded-tr-sm' 
                      : 'bg-muted rounded-tl-sm text-foreground/90'
                  }`}>
                    <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                  </div>
                </motion.div>
              ))}
              {askMutation.isPending && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4 max-w-[80%]">
                  <div className="w-8 h-8 rounded-full bg-sidebar text-sidebar-foreground flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="p-4 rounded-2xl bg-muted rounded-tl-sm flex gap-1 items-center">
                    <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce delay-100" />
                    <div className="w-2 h-2 bg-primary/40 rounded-full animate-bounce delay-200" />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </ScrollArea>

        <div className="p-4 border-t bg-card">
          {messages.length === 1 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {SUGGESTED_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleSend(prompt)}
                  className="inline-flex items-center rounded-full border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground hover:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  data-testid={`prompt-${prompt.slice(0, 12)}`}
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-3">
            <Input 
              value={input} 
              onChange={e => setInput(e.target.value)} 
              onKeyDown={e => e.key === 'Enter' && handleSend()}
              placeholder="Ask anything..." 
              className="flex-1 bg-muted/50 border-primary/20 focus-visible:ring-primary h-12"
            />
            <Button size="icon" className="h-12 w-12 shrink-0" onClick={() => handleSend()} disabled={askMutation.isPending || !input.trim()}>
              <Send className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

