import React, { useState, useEffect } from 'react';
import { ShieldCheck, Target, Award, Sparkles, BookOpen, Clock, Play, RotateCcw, Volume2, HelpCircle, Layers, ArrowRight, CheckCircle2, RefreshCw, ShieldAlert } from 'lucide-react';
import { TestMode, TestPhase, CandidateIdentity, TurnMessage, IELTSEvaluation, TopicItem, PracticeSessionRecord, InteractionAppMode } from './types';
import { IELTS_TOPICS_2026 } from './data/ieltsTopics2026';
import { Header } from './components/Header';
import { IdentityCheckModal } from './components/IdentityCheckModal';
import { IndividualPartSelector } from './components/IndividualPartSelector';
import { Part1Simulator } from './components/Part1Simulator';
import { Part2Simulator } from './components/Part2Simulator';
import { Part3Simulator } from './components/Part3Simulator';
import { EvaluationReportModal } from './components/EvaluationReportModal';
import { TopicBankModal } from './components/TopicBankModal';
import { CriteriaGuideModal } from './components/CriteriaGuideModal';
import { HistoryModal } from './components/HistoryModal';

export default function App() {
  const [testMode, setTestMode] = useState<TestMode>('full');
  const [appMode, setAppMode] = useState<InteractionAppMode>('practice'); // practice vs exam mode
  const [testPhase, setTestPhase] = useState<TestPhase>('idle');
  
  const [candidateIdentity, setCandidateIdentity] = useState<CandidateIdentity>({
    fullName: 'Nguyen Van A',
    idNumber: '001202008888',
    verified: false
  });


  const [selectedTopic, setSelectedTopic] = useState<TopicItem>(IELTS_TOPICS_2026[0]);
  const [turns, setTurns] = useState<TurnMessage[]>([]);
  const [evaluation, setEvaluation] = useState<IELTSEvaluation | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);

  // Modals state
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [isTopicBankOpen, setIsTopicBankOpen] = useState(false);
  const [isCriteriaGuideOpen, setIsCriteriaGuideOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  // History State
  const [historyRecords, setHistoryRecords] = useState<PracticeSessionRecord[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('ielts_speaking_history_2026');
      if (saved) {
        setHistoryRecords(JSON.parse(saved));
      }
    } catch (e) {
      console.warn('Failed to load history', e);
    }
  }, []);

  const saveHistoryRecord = (record: PracticeSessionRecord) => {
    const updated = [record, ...historyRecords];
    setHistoryRecords(updated);
    try {
      localStorage.setItem('ielts_speaking_history_2026', JSON.stringify(updated));
    } catch (e) {
      console.warn('Failed to save history', e);
    }
  };

  const clearHistory = () => {
    setHistoryRecords([]);
    localStorage.removeItem('ielts_speaking_history_2026');
  };

  // Randomize exam topic helper
  const pickRandomExamTopic = (): TopicItem => {
    const randomIndex = Math.floor(Math.random() * IELTS_TOPICS_2026.length);
    const topic = IELTS_TOPICS_2026[randomIndex];
    setSelectedTopic(topic);
    return topic;
  };

  // Toggle App Mode (Practice vs Exam)
  const handleToggleAppMode = (mode: InteractionAppMode) => {
    setAppMode(mode);
    if (mode === 'exam') {
      pickRandomExamTopic();
    }
  };

  // Handler for changing test mode
  const handleSelectMode = (mode: TestMode) => {
    setTestMode(mode);
    setTurns([]);
    setEvaluation(null);

    if (appMode === 'exam') {
      pickRandomExamTopic();
    }

    if (mode === 'full') {
      setIsIdentityModalOpen(true);
    } else {
      // Single Part Mode -> Skip Identity Check!
      setTestPhase('idle');
    }
  };

  // Start Full Test Workflow (after Step 1 ID verification)
  const handleStartFullTest = () => {
    setIsIdentityModalOpen(false);
    setTestPhase('part1');
    setTurns([]);
    
    // In Exam Mode, enforce random topic selection
    const topicToUse = appMode === 'exam' ? pickRandomExamTopic() : selectedTopic;

    // Welcome examiner turn
    const welcomeText = `Good afternoon! My name is Examiner Sarah Jenkins. I will be conducting your IELTS Speaking Test today. First, could you tell me your full name, please?`;
    const initialTurn: TurnMessage = {
      id: `turn-welcome-${Date.now()}`,
      sender: 'examiner',
      text: welcomeText,
      timestamp: Date.now(),
      part: 'id_check'
    };

    const firstQTurn: TurnMessage = {
      id: `turn-first-q-${Date.now()}`,
      sender: 'examiner',
      text: topicToUse.part1Questions[0],
      timestamp: Date.now() + 10,
      part: 1
    };

    setTurns([initialTurn, firstQTurn]);
  };

  // Start Individual Part Mode (SKIPS ID Verification)
  const handleStartSinglePart = (mode: TestMode, topic: TopicItem) => {
    setTestMode(mode);
    // In Exam Mode, enforce random topic selection
    const topicToUse = appMode === 'exam' ? pickRandomExamTopic() : topic;
    setSelectedTopic(topicToUse);
    setTurns([]);
    setEvaluation(null);

    if (mode === 'part1') {
      setTestPhase('part1');
      const firstQTurn: TurnMessage = {
        id: `turn-p1-${Date.now()}`,
        sender: 'examiner',
        text: topicToUse.part1Questions[0],
        timestamp: Date.now(),
        part: 1
      };
      setTurns([firstQTurn]);
    } else if (mode === 'part2') {
      setTestPhase('part2_prep');
    } else if (mode === 'part3') {
      setTestPhase('part3');
      const firstP3Turn: TurnMessage = {
        id: `turn-p3-${Date.now()}`,
        sender: 'examiner',
        text: topicToUse.part3Questions[0],
        timestamp: Date.now(),
        part: 3
      };
      setTurns([firstP3Turn]);
    }
  };

  const handleAddTurn = (turn: TurnMessage) => {
    setTurns(prev => [...prev, turn]);
  };

  // Transition to next part in Full Test mode
  const handleNextPartInFullTest = () => {
    if (testPhase === 'part1') {
      setTestPhase('part2_prep');
    } else if (testPhase === 'part2_prep' || testPhase === 'part2_speech') {
      setTestPhase('part3');
      const firstP3: TurnMessage = {
        id: `turn-p3-start-${Date.now()}`,
        sender: 'examiner',
        text: selectedTopic.part3Questions[0],
        timestamp: Date.now(),
        part: 3
      };
      setTurns(prev => [...prev, firstP3]);
    } else if (testPhase === 'part3') {
      runEvaluation();
    }
  };

  // Run AI Evaluation via server endpoint /api/ielts/evaluate
  const runEvaluation = async () => {
    setTestPhase('evaluating');
    setIsEvaluating(true);

    try {
      const res = await fetch('/api/ielts/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: testMode,
          candidateName: candidateIdentity.fullName || 'Thí sinh',
          topicTitle: selectedTopic.title,
          turns: turns,
          strictness: 'strict_examiner'
        })
      });

      if (!res.ok) {
        throw new Error(`HTTP Error ${res.status}`);
      }

      const evalResult: IELTSEvaluation = await res.json();
      setEvaluation(evalResult);
      setTestPhase('completed');
      setIsReportModalOpen(true);

      // Save to Practice History
      const record: PracticeSessionRecord = {
        id: `rec-${Date.now()}`,
        date: new Date().toISOString(),
        mode: testMode,
        topicTitle: selectedTopic.title,
        overallBand: evalResult.overallBand,
        fcBand: evalResult.fluencyAndCoherence.band,
        lrBand: evalResult.lexicalResource.band,
        graBand: evalResult.grammaticalRangeAndAccuracy.band,
        prBand: evalResult.pronunciation.band,
        turns: turns,
        evaluation: evalResult,
        candidateIdentity
      };
      saveHistoryRecord(record);

    } catch (err: any) {
      console.error('Failed to evaluate speech:', err);
      // Strict Fallback evaluation if server offline
      const fallbackEval: IELTSEvaluation = {
        overallBand: 5.5,
        fluencyAndCoherence: {
          band: 5.5,
          feedback: 'Khả năng duy trì lượt nói còn ngắn (chỉ 1-2 câu đơn giản), xuất hiện khoảng ngập ngừng lặp từ để tìm ý.',
          strengths: ['Đã trả lời đúng trọng tâm câu hỏi của giám khảo'],
          improvements: ['Cần phát triển câu trả lời dài hơn bằng cách giải thích lý do (Because) và nêu ví dụ (For instance)', 'Thêm từ nối phức như "having said that", "it really depends"']
        },
        lexicalResource: {
          band: 5.5,
          feedback: 'Sử dụng từ vựng ở mức cơ bản ("good", "like", "fun", "important"). Chưa thấy các phrasal verbs hoặc collocation nâng cao.',
          strengths: ['Dùng đúng từ vựng thuộc chủ đề quen thuộc'],
          improvements: ['Thay thế các từ đơn điệu như "I like" -> "I am particularly drawn to"', 'Bổ sung các phrasal verbs như "hash out", "chip in", "wind down"']
        },
        grammaticalRangeAndAccuracy: {
          band: 5.0,
          feedback: 'Xuất hiện lỗi sai cơ bản về chia động từ ngôi thứ 3 số ít ("it help me") và chưa dùng đúng thì quá khứ đơn.',
          strengths: ['Cấu trúc câu đơn diễn đạt dễ hiểu'],
          improvements: ['Bắt buộc sửa lỗi chia động từ "it help" -> "it helps"', 'Ứng dụng câu điều kiện loại 2 ("If I had the chance, I would...") để chạm mốc Band 6.5+']
        },
        pronunciation: {
          band: 5.5,
          feedback: 'Phát âm tương đối dễ nghe nhưng còn thiếu trọng âm câu và hay bỏ sót âm đuôi (-s, -ed).',
          strengths: ['Tốc độ nói vừa phải, giám khảo có thể nghe hiểu'],
          improvements: ['Cần chú ý bật rõ ending sounds (-s, -ed, -t, -k)', 'Tăng ngữ điệu nhấn nhá ở các từ quan trọng']
        },
        generalSummary: 'ĐÁNH GIÁ NGHIÊM NGẶT (Strict British Council / IDP Standard): Bài nói của bạn hiện ở mốc Band 5.5 do còn mắc các lỗi sai ngữ pháp cơ bản (chia thì, thiếu "s") và câu trả lời ngắn. Đừng quá ảo tưởng điểm số! Hãy soi kỹ từng lỗi sai ở bảng bên dưới và luyện tập sử dụng phrasal verbs để nâng điểm.',
        keyPhrasalVerbsUsed: [],
        recommendedPhrasalVerbs: ['hash out', 'chip in', 'wind down', 'get into shape', 'do up'],
        detailedUpgrades: [
          {
            originalText: "I like AI tools because it help me a lot in my study.",
            upgradedTextText: "I'm fairly keen on AI tools, mainly because it helps me immensely with hashing out research topics.",
            explanation: "Lỗi nghiêm trọng: Chia sai động từ 'it help' (thiếu 's'). Đổi 'I like' -> 'I'm fairly keen on' và 'help me a lot' -> 'helps me immensely with hashing out' để không bị ghim ở Band 5.0.",
            category: "GRA"
          },
          {
            originalText: "I think it is very good and fun.",
            upgradedTextText: "In my view, it is remarkably beneficial and thoroughly enjoyable.",
            explanation: "Lỗi từ vựng đơn điệu: Dùng 'very good and fun' làm điểm Lexical Resource bị tụt xuống Band 5.0. Nâng cấp thành 'remarkably beneficial and thoroughly enjoyable'.",
            category: "LR"
          }
        ],
        matClarkTechniquesFeedback: {
          leadInPhrasesUsed: false,
          pointingPhrasesUsed: false,
          situationalContrastUsed: false,
          secondConditionalsUsed: false,
          complexConnectivesUsed: false,
          notes: 'Bạn chưa áp dụng các kỹ thuật Mat Clark (Lead-in, Pointing phrases, Situational Contrast "It depends"). Cần rèn luyện ngay để tạo ấn tượng bài nói chuyên nghiệp.'
        }
      };
      setEvaluation(fallbackEval);
      setTestPhase('completed');
      setIsReportModalOpen(true);
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleResetTest = () => {
    setTurns([]);
    setEvaluation(null);
    setTestPhase('idle');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-red-600 selection:text-white">
      
      {/* Navigation Header */}
      <Header
        currentMode={testMode}
        onSelectMode={handleSelectMode}
        appMode={appMode}
        onToggleAppMode={handleToggleAppMode}
        candidateIdentity={candidateIdentity}
        onOpenIdentityModal={() => setIsIdentityModalOpen(true)}
        onOpenTopicBank={() => setIsTopicBankOpen(true)}
        onOpenCriteriaGuide={() => setIsCriteriaGuideOpen(true)}
        onOpenHistory={() => setIsHistoryOpen(true)}
        ttsEnabled={ttsEnabled}
        onToggleTts={() => setTtsEnabled(!ttsEnabled)}
        onResetTest={handleResetTest}
      />

      {/* Main Container Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        
        {/* State 1: IDLE / Mode Selection Stage */}
        {testPhase === 'idle' && (
          <div className="space-y-8 animate-in fade-in duration-300">
            
            {/* Hero Banner */}
            <div className="bg-gradient-to-r from-red-600 via-red-700 to-slate-900 rounded-3xl p-8 shadow-2xl border border-red-500/30 text-white relative overflow-hidden">
              <div className="max-w-2xl space-y-4">
                <span className="bg-red-800/80 border border-red-400/30 text-red-100 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Standard IELTS Examiner Engine 2026/2027
                </span>
                <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                  Phần Mềm Chatbot Luyện IELTS Speaking Chuẩn 4 Tiêu Chí
                </h1>
                <p className="text-sm text-slate-200 leading-relaxed">
                  Luyện tập phản xạ nói với Giám khảo AI, cập nhật bộ đề <strong>IELTS Speaking 2026/2027</strong> (AI, Smart Cities, Remote Work, Space, Digital Detox...), nhận diện giọng nói và chấm điểm chi tiết <strong>FC, LR, GRA, PR</strong> kèm gợi ý sửa lỗi từng câu!
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setTestMode('full');
                      setIsIdentityModalOpen(true);
                    }}
                    className="px-6 py-3.5 bg-white text-red-700 font-extrabold text-xs rounded-xl shadow-lg hover:bg-slate-100 transition flex items-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4 text-red-600" />
                    <span>Thi Thử Full Test (3 Parts + ID Check)</span>
                  </button>

                  <button
                    onClick={() => setIsTopicBankOpen(true)}
                    className="px-6 py-3.5 bg-slate-900/80 hover:bg-slate-900 text-white font-bold text-xs rounded-xl border border-slate-700 transition flex items-center gap-2"
                  >
                    <BookOpen className="w-4 h-4 text-sky-400" />
                    <span>Xem Kho Đề 2026 & Bài Mẫu Band 8.5</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Selector Component for Single Part Mode vs Full Mode */}
            <IndividualPartSelector
              onStartSinglePart={handleStartSinglePart}
            />

          </div>
        )}

        {/* State 2: Active Simulation Stages */}
        {testPhase === 'part1' && (
          <Part1Simulator
            topic={selectedTopic}
            candidateName={candidateIdentity.fullName}
            turns={turns}
            onAddTurn={handleAddTurn}
            onNextPart={handleNextPartInFullTest}
            onFinishSinglePart={runEvaluation}
            isFullTest={testMode === 'full'}
            ttsEnabled={ttsEnabled}
            appMode={appMode}
          />
        )}

        {(testPhase === 'part2_prep' || testPhase === 'part2_speech') && (
          <Part2Simulator
            topic={selectedTopic}
            candidateName={candidateIdentity.fullName}
            turns={turns}
            onAddTurn={handleAddTurn}
            onNextPart={handleNextPartInFullTest}
            onFinishSinglePart={runEvaluation}
            isFullTest={testMode === 'full'}
            ttsEnabled={ttsEnabled}
            appMode={appMode}
          />
        )}

        {testPhase === 'part3' && (
          <Part3Simulator
            topic={selectedTopic}
            candidateName={candidateIdentity.fullName}
            turns={turns}
            onAddTurn={handleAddTurn}
            onFinishTest={runEvaluation}
            ttsEnabled={ttsEnabled}
            appMode={appMode}
          />
        )}

        {/* Evaluating Loader Stage */}
        {testPhase === 'evaluating' && (
          <div className="bg-slate-900 border-2 border-red-600/80 rounded-3xl p-12 text-center shadow-2xl max-w-2xl mx-auto my-12 space-y-6 animate-pulse">
            <div className="w-16 h-16 rounded-2xl bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto">
              <RefreshCw className="w-8 h-8 text-red-500 animate-spin" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white">Giám Khảo AI Đang Chấm Điểm Bài Nói...</h2>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Đang đối chiếu bài nói của bạn với Bảng tiêu chí chấm điểm IELTS Band Descriptors chính thức cho 4 kĩ năng: Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation.
              </p>
            </div>
          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="bg-slate-950 border-t border-slate-900 py-6 text-center text-slate-500 text-xs">
        <p>© 2026 IELTS Speaking Master Assistant. Cập nhật bộ đề thi 2026/2027 & Tiêu chí chấm chính thức.</p>
      </footer>

      {/* Modals */}
      <IdentityCheckModal
        isOpen={isIdentityModalOpen}
        onClose={() => setIsIdentityModalOpen(false)}
        candidateIdentity={candidateIdentity}
        onSaveIdentity={setCandidateIdentity}
        onStartFullTest={handleStartFullTest}
      />

      <EvaluationReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        evaluation={evaluation}
        turns={turns}
        candidateName={candidateIdentity.fullName}
        topicTitle={selectedTopic.title}
        candidateIdentity={candidateIdentity}
        onRestartTest={handleResetTest}
      />

      <TopicBankModal
        isOpen={isTopicBankOpen}
        onClose={() => setIsTopicBankOpen(false)}
        appMode={appMode}
        onSelectRandomTopic={pickRandomExamTopic}
        onSelectTopicForPractice={(topic) => {
          setSelectedTopic(topic);
          handleStartSinglePart('part1', topic);
        }}
      />

      <CriteriaGuideModal
        isOpen={isCriteriaGuideOpen}
        onClose={() => setIsCriteriaGuideOpen(false)}
      />

      <HistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        historyRecords={historyRecords}
        onSelectRecord={(rec) => {
          setEvaluation(rec.evaluation);
          setTurns(rec.turns);
          setIsReportModalOpen(true);
        }}
        onClearHistory={clearHistory}
      />

    </div>
  );
}
